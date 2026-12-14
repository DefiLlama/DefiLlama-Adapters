// Pool layout and fee rules: https://github.com/Lean-Client/lean-amm/tree/v2/LeanAmmV2
// Sale deployments and accounting: https://github.com/Lean-Client/lean-launch/blob/main/DEPLOY.md
const { getConnection } = require('../helper/solana')
const { PublicKey } = require('@solana/web3.js')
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

// Read pool state before sale liabilities to avoid counting a concurrent settlement twice.
async function collect(api, staking) {
  const connection = getConnection()
  const scan = (id,dataSize,bytes) => connection.getProgramAccounts(new PublicKey(id),{
    commitment:'finalized', filters:[{dataSize},{memcmp:{offset:0,bytes}}],
  })
  const vaults = new Map()
  const addVault = (vault,mint,cap,authority,protocol=0n) => {
    if ((mint===LEAN)!==staking) return
    if (vaults.has(vault)) throw Error('Duplicate Lean vault')
    vaults.set(vault,{mint,cap,authority,protocol})
  }
  // A virtual offset prices the launched inventory. Only its real quote side counts.
  for (const v2 of [false,true]) {
    const rows = v2 ? await scan(V2,1024,'DkvLjahoKds') : await scan(V1,256,'DkvLjahoKdr')
    for (const {account:{data:d}} of rows) {
      if (d.toString('ascii',0,8)!==(v2?'LEANAMM2':'LEANAMM1')) throw Error('Unknown pool')
      for (const i of [0,1]) {
        if (v2 ? u(d,192+8*(1-i))>0n : i===0 && u(d,240)>0n) continue
        // Cap v2 at the LP book. Protocol accruals, donations and withheld transfer taxes are excluded.
        const cap = v2 ? u(d,176+8*i)+u(d,256+8*i) : null
        addVault(key(d,80+32*i),key(d,16+32*i),cap,v2?key(d,144):null,v2?u(d,272+8*i):0n)
      }
    }
  }
  // Scan sales AFTER pools so a concurrent settlement cannot inflate both.
  if (!staking) for (const program of sales) {
    for (const {account:{data:d,lamports}} of await scan(program,744,'DmBj7UCX2BA')) {
      if (d.toString('ascii',0,8)!=='LLAUNCH1' || d[9]>1 || ![1,2,3].includes(d[11])) throw Error('Unknown sale')
      if (!u(d,264)) continue // no open receipts, ignore rent and rounding dust
      const owed = u(d,256)-u(d,272)-u(d,288)
      if (owed<0n) throw Error('Invalid quote liability')
      if (!owed) continue
      if (d[9]===1) addVault(key(d,80),USDC,owed,null)
      else {
        if (!Number.isSafeInteger(lamports)) throw Error('Unsafe lamport balance')
        const balance = BigInt(lamports)-u(d,312)
        if (balance<0n) throw Error('Invalid launch rent')
        api.add(SOL,min(balance,owed).toString())
      }
    }
  }
  const addresses = [...vaults.keys()]
  for (let i=0;i<addresses.length;i+=80) {
    const keys = addresses.slice(i,i+80)
    const rows = await connection.getMultipleAccountsInfo(keys.map(a=>new PublicKey(a)),'finalized')
    if (rows.length!==keys.length) throw Error('Missing vault response')
    rows.forEach((row,n)=>{
      const {mint,cap,authority,protocol}=vaults.get(keys[n])
      if (!row || !tokens.has(row.owner.toBase58()) || row.data.length<165 ||
          key(row.data,0)!==mint || (authority && key(row.data,32)!==authority)) throw Error('Mismatched Lean vault')
      const held = u(row.data,64)
      const balance = held>protocol ? held-protocol : 0n
      api.add(mint,(cap===null?balance:min(balance,cap)).toString())
    })
  }
}
module.exports = {
  timetravel:false,
  methodology:'Finalized Lean AMM v1 and v2 vaults plus unsettled Fair Launch SOL and USDC, including outstanding refunds. Virtual reserves, launch inventory on curves, rent, settled proceeds and v2 protocol fees are excluded. LEAN in eligible pools is reported separately as staking.',
  solana:{tvl:api=>collect(api,false), staking:api=>collect(api,true)},
}
