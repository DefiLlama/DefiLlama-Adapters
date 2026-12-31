const sdk = require('@defillama/sdk')
const crypto = require('crypto')
const { SigningKey } = require('ethers')
const bs58 = require('bs58').default || require('bs58')
const { get, post } = require('../http')

// Contract views are read straight from the public aelf nodes (POST /api/blockChain/executeTransaction).
// The explorer api this helper used (explorer.aelf.io/api/viewer/balances) is gone (404), and aelf ships no
// library here, so the few protobuf messages needed are encoded by hand.
const NODES = {
  AELF: 'https://aelf-public-node.aelf.io',
  tDVV: 'https://tdvv-public-node.aelf.io',
}
const TOKEN_CONTRACT = {
  AELF: 'JRmBduh4nXWi1aXgdUsj5gJrzeZb2LxmrAbf7W99faZSvoAaE',
  tDVV: '7RzVGiuVWkvL4VfVHdZfQF2Tri3sgLe9U991bohHFfSRZXuGX',
}

const sha256 = (bytes) => crypto.createHash('sha256').update(bytes).digest()

// ---- protobuf wire format (varint and length-delimited fields are all aelf views need)
function varint(n) {
  n = BigInt(n)
  const out = []
  while (n > 127n) { out.push(Number(n & 127n) | 128); n >>= 7n }
  out.push(Number(n))
  return Buffer.from(out)
}
const tag = (field, wireType) => varint((BigInt(field) << 3n) | BigInt(wireType))
const bytesField = (field, value) => { const buf = Buffer.from(value); return Buffer.concat([tag(field, 2), varint(buf.length), buf]) }
const intField = (field, n) => Buffer.concat([tag(field, 0), varint(n)])
const addressField = (field, address) => bytesField(field, bytesField(1, addressBytes(address)))

/** Decodes one message into [{ field, value }]: BigInt for varints, Buffer for length-delimited fields. */
function decode(buf) {
  const out = []
  let i = 0
  const readVarint = () => { let r = 0n, shift = 0n; for (;;) { const b = buf[i++]; r |= BigInt(b & 127) << shift; if (!(b & 128)) return r; shift += 7n } }
  while (i < buf.length) {
    const key = readVarint()
    const field = Number(key >> 3n), wireType = Number(key & 7n)
    if (wireType === 0) out.push({ field, value: readVarint() })
    else if (wireType === 2) { const len = Number(readVarint()); out.push({ field, value: buf.subarray(i, i + len) }); i += len }
    else if (wireType === 1) { out.push({ field, value: buf.subarray(i, i + 8) }); i += 8 }
    else if (wireType === 5) { out.push({ field, value: buf.subarray(i, i + 4) }); i += 4 }
    else throw new Error(`aelf: unsupported protobuf wire type ${wireType}`)
  }
  return out
}

/** base58check address -> its 32 raw bytes */
function addressBytes(address) {
  const raw = Buffer.from(bs58.decode(address))
  return raw.subarray(0, raw.length - 4)
}

// The node checks that a view transaction is signed by its sender, nothing else, so any key does. This one holds nothing.
const VIEW_KEY = new SigningKey('0x' + '11'.repeat(32))
const VIEW_SENDER = sha256(sha256(Buffer.from(VIEW_KEY.publicKey.slice(2), 'hex')))

const refBlocks = {}
async function getRefBlock(chain) {
  if (!refBlocks[chain]) refBlocks[chain] = get(`${NODES[chain]}/api/blockChain/chainStatus`).then(status => ({
    height: status.BestChainHeight,
    prefix: Buffer.from(status.BestChainHash, 'hex').subarray(0, 4),
  }))
  return refBlocks[chain]
}

/** Calls a contract view at the chain head. `params` is the encoded input message; returns the encoded output message. */
async function call({ chain = 'AELF', target, method, params = Buffer.alloc(0) }) {
  if (!NODES[chain]) throw new Error(`aelf: unknown chain ${chain}`)
  const ref = await getRefBlock(chain)
  const body = Buffer.concat([
    bytesField(1, bytesField(1, VIEW_SENDER)),
    addressField(2, target),
    intField(3, ref.height),
    bytesField(4, ref.prefix),
    bytesField(5, method),
    // proto3 leaves empty fields out, and the node hashes its own re-encoding of the transaction
    params.length ? bytesField(6, params) : Buffer.alloc(0),
  ])
  const sig = VIEW_KEY.sign(sha256(body))
  const signature = Buffer.concat([Buffer.from(sig.r.slice(2), 'hex'), Buffer.from(sig.s.slice(2), 'hex'), Buffer.from([sig.yParity])])
  const rawTransaction = Buffer.concat([body, bytesField(10000, signature)]).toString('hex')
  const result = await post(`${NODES[chain]}/api/blockChain/executeTransaction`, { RawTransaction: rawTransaction })
  if (typeof result !== 'string') throw new Error(`aelf: unexpected response from ${method}`)
  return Buffer.from(result, 'hex')
}

/** Balance of `symbol` held by `owner`, in token units (ELF has 8 decimals). */
async function getBalance(owner, { chain = 'AELF', symbol = 'ELF', decimals = 8 } = {}) {
  // MultiToken.GetBalance(GetBalanceInput { symbol = 1, owner = 2 }) -> GetBalanceOutput { symbol = 1, owner = 2, balance = 3 }
  const out = await call({ chain, target: TOKEN_CONTRACT[chain], method: 'GetBalance', params: Buffer.concat([bytesField(1, symbol), addressField(2, owner)]) })
  const balance = decode(out).find(i => i.field === 3)?.value ?? 0n
  return Number(balance) / 10 ** decimals
}

async function sumTokens({ balances = {}, owners = [] }) {
  let total = 0
  for (const owner of owners) {
    const balance = await getBalance(owner)
    total += balance
  }
  sdk.util.sumSingleBalance(balances, 'aelf', total)
  return balances
}

module.exports = {
  sumTokens,
  call,
  getBalance,
  decode,
  bytesField,
  intField,
  addressField,
}
