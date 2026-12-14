// Pool layout and fee rules: https://github.com/Lean-Client/lean-amm/tree/v2/LeanAmmV2
// Sale deployments and accounting: https://github.com/Lean-Client/lean-launch/blob/main/DEPLOY.md
const { getConnection } = require('../helper/solana')
const { PublicKey } = require('@solana/web3.js')
const { svm } = require('@defillama/sdk').chains
const sales = require('./leanLaunch.json')

const V1 = 'AMXwyCL9aEBrbEWdMEi1ro89VCwPhNrQPdeRkGCf9n8E'
const V2 = 'E7t84KhzNoYonT5UmzYKPVvW3WJKazj2Q34A1fhiCDJs'
const LEAN = 'B2HU7PEkoKmhkMhfZa5tFN3YJdwLeLq6Fg85saoo111'
const SOL = 'So11111111111111111111111111111111111111112'
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
const tokens = new Set(['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA','TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'])
const key = (data,offset) => new PublicKey(data.subarray(offset,offset+32)).toBase58()
const min = (a,b) => a < b ? a : b
const u = (data,i) => data.readBigUInt64LE(i)

// V2 virtual reserves are price offsets on both concentrated and launch
// pools. Only exclude supply minted directly into a one-sided launch.
// The pool is a signer at creation, and there is no ClosePool instruction.
const launches = new Map()
async function inventory(connection, address, data) {
  const pool = address.toBase58()
  if (launches.has(pool)) return launches.get(pool)
  const rows = []
  let before
  for (;;) {
    const page = await connection.getSignaturesForAddress(address, { limit: 1000, before }, 'finalized')
    rows.push(...page.filter(r => !r.err))
    if (page.length < 1000) break
    const last = page[page.length - 1].signature
    if (before === last) throw Error('Repeated Lean signature page')
    before = last
  }
  // Earlier references to the account can precede creation. Require a
  // successful CreatePool instruction for this exact pair and pool.
  for (const { signature } of rows.reverse()) {
    // web3.js 1.x rejects v1 in its parsed-transaction response schema.
    // The SDK's raw transport preserves both v1 and legacy instructions.
    const tx = await svm.call({ method:'getTransaction', params:[signature,
      { encoding:'jsonParsed', commitment:'finalized', maxSupportedTransactionVersion:1 }] })
    if (!tx?.meta || tx.meta.err) throw Error('Missing finalized Lean creation history')
    const ixs = [...tx.transaction.message.instructions,...(tx.meta.innerInstructions || []).flatMap(g=>g.instructions)]
    for (const ix of ixs) {
      if (String(ix.programId)!==V2 || String(ix.accounts?.[1])!==pool) continue
      const raw = Buffer.from(svm.base58Decode(ix.data))
      if (raw[0]!==0) continue
      let side = -1
      for (const i of [0,1]) {
        const mint = key(data,16+32*i), deposit = u(raw,64+8*i)
        if (String(ix.accounts[3+i])!==mint || String(ix.accounts[5+i])!==key(data,80+32*i)) throw Error('Lean creation mismatch')
        if (!deposit || u(raw,64+8*(1-i))) continue
        if (ixs.some(a=>{
          const info=a.parsed?.info
          return tokens.has(String(a.programId)) && ['mintTo','mintToChecked'].includes(a.parsed?.type) &&
            info?.mint===mint && info.account===String(ix.accounts[10+i]) &&
            BigInt(info.amount ?? info.tokenAmount.amount)===deposit
        })) side=i
      }
      launches.set(pool,side)
      return side
    }
  }
  throw Error('Lean pool creation unavailable')
}

async function collect(api, staking) {
  const connection = getConnection()
  let minContextSlot=0
  const scan = (id,dataSize,bytes) => connection.getProgramAccounts(new PublicKey(id),{
    commitment:'finalized', minContextSlot, filters:[{dataSize},{memcmp:{offset:0,bytes}}],
  })
  const seen = new Set()
  function count(vault,row,mint,cap,authority,protocol=0n) {
    if ((mint===LEAN)!==staking) return
    if (seen.has(vault)) throw Error('Duplicate Lean vault')
    seen.add(vault)
    if (!row || !tokens.has(row.owner.toBase58()) || row.data.length<165 ||
        key(row.data,0)!==mint || (authority && key(row.data,32)!==authority)) throw Error('Mismatched Lean vault')
    const held=u(row.data,64)
    const balance=held>protocol ? held-protocol : 0n
    api.add(mint,(cap===null?balance:min(balance,cap)).toString())
  }
  // Read each pool and both vaults in one bank. Discovery only supplies
  // addresses. A later swap cannot change one side of the snapshot.
  const read = async keys => {
    const {context,value}=await connection.getMultipleAccountsInfoAndContext(keys,{commitment:'finalized',minContextSlot})
    if (value.length!==keys.length || !Number.isSafeInteger(context.slot) || context.slot<minContextSlot)
      throw Error('Incomplete Lean snapshot')
    minContextSlot=context.slot
    return value
  }
  for (const v2 of [false,true]) {
    const id=v2?V2:V1
    const rows=(v2 ? await scan(id,1024,'DkvLjahoKds') : await scan(id,256,'DkvLjahoKdr'))
      .filter(({account:{data:d}})=>[16,48].some(off=>(key(d,off)===LEAN)===staking))
    for (let n=0;n<rows.length;n+=32) {
      const batch=rows.slice(n,n+32)
      const keys=batch.flatMap(({pubkey,account:{data:d}})=>[pubkey,new PublicKey(key(d,80)),new PublicKey(key(d,112))])
      const snapshot=await read(keys)
      for (const [j,{pubkey}] of batch.entries()) {
        const row=snapshot[3*j], d=row?.data
        if (!d || String(row.owner)!==id || d.length!==(v2?1024:256) ||
            d.toString('ascii',0,8)!==(v2?'LEANAMM2':'LEANAMM1')) throw Error('Unknown pool')
        const omit=v2 ? await inventory(connection,pubkey,d) : u(d,240)>0n ? 0 : -1
        for (const i of [0,1]) {
          if (i===omit) continue
          const vault=key(d,80+32*i), offset=3*j+1+i
          if (vault!==keys[offset].toBase58()) throw Error('Changed Lean vault')
          const cap=v2 ? u(d,176+8*i)+u(d,256+8*i) : null
          count(vault,snapshot[offset],key(d,16+32*i),cap,v2?key(d,144):null,v2?u(d,272+8*i):0n)
        }
      }
    }
  }
  // All pool balances have already been counted. A concurrent settlement
  // can no longer include the same capital here and in a later pool read.
  if (staking) return
  for (const program of sales) {
    const salesRows=await scan(program,744,'DmBj7UCX2BA')
    for (let n=0;n<salesRows.length;n+=48) {
      const keys=salesRows.slice(n,n+48).flatMap(({pubkey,account:{data:d}})=>
        d[9]===1 ? [pubkey,new PublicKey(key(d,80))] : [pubkey])
      const snapshot=await read(keys)
      for (let i=0;i<snapshot.length;i++) {
        const record=snapshot[i], d=record?.data
        if (!d || String(record.owner)!==program || d.length!==744 ||
            d.toString('ascii',0,8)!=='LLAUNCH1' || d[9]>1 || ![1,2,3].includes(d[11])) throw Error('Unknown sale')
        const quote=d[9]===1 ? snapshot[++i] : null
        if (d[9]===1 && keys[i]?.toBase58()!==key(d,80)) throw Error('Changed quote vault')
        if (!u(d,264)) continue
        const owed=u(d,256)-u(d,272)-u(d,288)
        if (owed<0n) throw Error('Invalid quote liability')
        if (!owed) continue
        if (d[9]===1) count(key(d,80),quote,USDC,owed,null)
        else {
          if (!Number.isSafeInteger(record.lamports)) throw Error('Unsafe lamport balance')
          const balance=BigInt(record.lamports)-u(d,312)
          if (balance<0n) throw Error('Invalid launch rent')
          api.add(SOL,min(balance,owed).toString())
        }
      }
    }
  }
}
module.exports = {
  timetravel:false,
  methodology:'Finalized Lean AMM v1 and v2 vaults plus unsettled Fair Launch SOL and USDC, including outstanding refunds. Virtual reserves, v1 launch inventory and newly minted one-sided v2 launch supply, rent, settled proceeds and v2 protocol fees are excluded. LEAN in eligible pools is reported separately as staking.',
  solana:{tvl:api=>collect(api,false), staking:api=>collect(api,true)},
}
