// sBTC's bitcoin reserve sits in a P2TR output controlled by the signer set.
// - v1 (WSTS/FROST): key-path-only P2TR output = BIP341 tweak of the aggregate key with an
//   empty merkle root.
// - v2 (Taproot script-path multisig): single-leaf P2TR output `tr(NUMS_V2, multi_a(k, ...))`
//   where each signer's signing key is the unhardened BIP32 `/0/0` child of its configured
//   pubkey with chain code SHA256("sbtc/signer/chain-code/v1" || pubkey), and `NUMS_V2` is the
//   `/0/0` child of the BIP341 NUMS point with an all-zero chain code. In v2, the registry's
//   `current-aggregate-pubkey` stores `0xff || bitcoin_block_hash` as a non-pubkey marker.

const crypto = require('crypto')
const { call } = require('../chain/stacks-api')

const SBTC_REGISTRY = 'SM3VDXK3WZZSA84XXFKAFAF15NNZX32CTSG82JFQ4.sbtc-registry'
const BIP341_NUMS = Buffer.from('0250929b74c1a04954b78b4b6035e97a5e078a5a0f28ec96d547bfee9ace803ac0', 'hex')
const V2_CHAIN_CODE_PREFIX = Buffer.from('sbtc/signer/chain-code/v1')

// Reserve addresses used by earlier signer keys. They hold dust today, but a rotation is a
// bitcoin transaction like any other, so keep reading them in case a sweep is still in flight.
const RETIRED_RESERVES = [
  'bc1pl033nz4lj7u7wz3l2k2ew3f7af4sdja8r25ernl00thflwempayswr5hvc',
  'bc1prcs82tvrz70jk8u79uekwdfjhd0qhs2mva6e526arycu7fu25zsqhyztuy',
  'bc1p6ys2ervatu00766eeqfmverzegg9fkprn3xjn0ppn70h53qu5vus3yzl0x',
  'bc1psptt20t7g8u0sz629k4y27c8lqd3kh6zqds4937s2hxecl7d7afsrhteyx',
]

// secp256k1
const P = 0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2fn
const N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n
const G = [
  0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n,
  0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n,
]

const mod = (a, m) => ((a % m) + m) % m
const inverse = (a) => modPow(mod(a, P), P - 2n)

function modPow(base, exp) {
  let result = 1n
  base = mod(base, P)
  while (exp > 0n) {
    if (exp & 1n) result = (result * base) % P
    base = (base * base) % P
    exp >>= 1n
  }
  return result
}

function pointAdd(a, b) {
  if (!a) return b
  if (!b) return a
  if (a[0] === b[0] && mod(a[1] + b[1], P) === 0n) return null
  const slope = a[0] === b[0] && a[1] === b[1]
    ? mod(3n * a[0] * a[0] * inverse(2n * a[1]), P)
    : mod((b[1] - a[1]) * inverse(b[0] - a[0]), P)
  const x = mod(slope * slope - a[0] - b[0], P)
  return [x, mod(slope * (a[0] - x) - a[1], P)]
}

function pointMul(scalar, point) {
  let result = null
  let addend = point
  while (scalar > 0n) {
    if (scalar & 1n) result = pointAdd(result, addend)
    addend = pointAdd(addend, addend)
    scalar >>= 1n
  }
  return result
}

// BIP340 lift_x: the point with the given x coordinate and an even y coordinate.
function liftX(x) {
  const ySquared = mod(modPow(x, 3n) + 7n, P)
  const y = modPow(ySquared, (P + 1n) / 4n)
  if (mod(y * y, P) !== ySquared) throw new Error('sbtc: aggregate key is not a valid curve point')
  return [x, y % 2n === 0n ? y : P - y]
}

function decompressPoint(pubkey) {
  const point = liftX(BigInt('0x' + pubkey.subarray(1).toString('hex')))
  if (pubkey[0] === 0x02) return point
  if (pubkey[0] === 0x03) return [point[0], P - point[1]]
  throw new Error(`sbtc: invalid compressed pubkey prefix 0x${pubkey[0].toString(16)}`)
}

function compressPoint(point) {
  const prefix = point[1] % 2n === 0n ? 0x02 : 0x03
  return Buffer.concat([Buffer.from([prefix]), Buffer.from(point[0].toString(16).padStart(64, '0'), 'hex')])
}

// BIP32 unhardened child public key derivation (CKDpub)
function ckdPub(pubkey, chainCode, index) {
  const indexBuf = Buffer.alloc(4)
  indexBuf.writeUInt32BE(index)
  const I = crypto.createHmac('sha512', chainCode).update(Buffer.concat([pubkey, indexBuf])).digest()
  const tweak = BigInt('0x' + I.subarray(0, 32).toString('hex'))
  if (tweak >= N) throw new Error('sbtc: invalid BIP32 tweak')
  const childPoint = pointAdd(pointMul(tweak, G), decompressPoint(pubkey))
  if (!childPoint) throw new Error('sbtc: BIP32 child point at infinity')
  return [compressPoint(childPoint), I.subarray(32)]
}

function deriveXOnlyChild00(pubkey, chainCode) {
  const [p1, c1] = ckdPub(pubkey, chainCode, 0)
  const [p2] = ckdPub(p1, c1, 0)
  return p2.subarray(1)
}

const NUMS_V2 = deriveXOnlyChild00(BIP341_NUMS, Buffer.alloc(32))

function compactSize(n) {
  if (n < 0xfd) return Buffer.from([n])
  const buf = Buffer.alloc(3)
  buf[0] = 0xfd
  buf.writeUInt16LE(n, 1)
  return buf
}

function encodeScriptNum(n) {
  if (n >= 1 && n <= 16) return Buffer.from([0x50 + n])
  const bytes = []
  let v = n
  while (v > 0) {
    bytes.push(v & 0xff)
    v >>= 8
  }
  if (bytes[bytes.length - 1] & 0x80) bytes.push(0x00)
  return Buffer.from([bytes.length, ...bytes])
}

function taggedHash(tag, message) {
  const tagHash = crypto.createHash('sha256').update(tag).digest()
  return crypto.createHash('sha256').update(Buffer.concat([tagHash, tagHash, message])).digest()
}

const BECH32_CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l'
const BECH32M_CONST = 0x2bc830a3

function polymod(values) {
  const generator = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3]
  let chk = 1
  for (const value of values) {
    const top = chk >> 25
    chk = ((chk & 0x1ffffff) << 5) ^ value
    for (let i = 0; i < 5; i++) if ((top >> i) & 1) chk ^= generator[i]
  }
  return chk
}

function hrpExpand(hrp) {
  const high = [], low = []
  for (const char of hrp) {
    high.push(char.charCodeAt(0) >> 5)
    low.push(char.charCodeAt(0) & 31)
  }
  return [...high, 0, ...low]
}

function toBase32(bytes) {
  const result = []
  let acc = 0, bits = 0
  for (const byte of bytes) {
    acc = (acc << 8) | byte
    bits += 8
    while (bits >= 5) {
      bits -= 5
      result.push((acc >> bits) & 31)
    }
  }
  if (bits) result.push((acc << (5 - bits)) & 31)
  return result
}

// Witness v1 addresses use bech32m (BIP350) rather than bech32.
function encodeSegwitAddress(hrp, version, program) {
  const data = [version, ...toBase32(program)]
  const checksum = polymod([...hrpExpand(hrp), ...data, 0, 0, 0, 0, 0, 0]) ^ BECH32M_CONST
  const tail = []
  for (let i = 0; i < 6; i++) tail.push((checksum >> (5 * (5 - i))) & 31)
  return `${hrp}1${[...data, ...tail].map((i) => BECH32_CHARSET[i]).join('')}`
}

// BIP341 P2TR: output key = internal key tweaked with merkleRoot (empty for key-path-only).
function taprootAddress(internalKey, merkleRoot = Buffer.alloc(0)) {
  const tweak = mod(BigInt('0x' + taggedHash('TapTweak', Buffer.concat([internalKey, merkleRoot])).toString('hex')), N)
  const outputKey = pointAdd(liftX(BigInt('0x' + internalKey.toString('hex'))), pointMul(tweak, G))
  return encodeSegwitAddress('bc', 1, Buffer.from(outputKey[0].toString(16).padStart(64, '0'), 'hex'))
}

// sBTC v2 signers' UTXO: tr(NUMS_V2, multi_a(k, XPUB_1/0/0, ..., XPUB_n/0/0))
function v2TaprootAddress(signerPubkeys, threshold) {
  const xOnlyKeys = signerPubkeys.map((hex) => {
    const pubkey = Buffer.from(hex.replace(/^0x/, ''), 'hex')
    if (pubkey.length !== 33) throw new Error(`sbtc: expected a 33 byte signer pubkey, got ${pubkey.length}`)
    const chainCode = crypto.createHash('sha256').update(Buffer.concat([V2_CHAIN_CODE_PREFIX, pubkey])).digest()
    return deriveXOnlyChild00(pubkey, chainCode)
  }).sort(Buffer.compare)

  const scriptParts = []
  xOnlyKeys.forEach((key, i) => {
    scriptParts.push(Buffer.from([0x20]), key, Buffer.from([i === 0 ? 0xac : 0xba]))
  })
  scriptParts.push(encodeScriptNum(threshold), Buffer.from([0x9c]))
  const script = Buffer.concat(scriptParts)
  const tapLeafHash = taggedHash('TapLeaf', Buffer.concat([Buffer.from([0xc0]), compactSize(script.length), script]))
  return taprootAddress(NUMS_V2, tapLeafHash)
}

async function getAggregatePubkey() {
  // call() returns clarity buffers as 0x-prefixed hex
  const result = await call({ target: SBTC_REGISTRY, abi: 'get-current-aggregate-pubkey' })
  const pubkey = Buffer.from(result.replace(/^0x/, ''), 'hex')
  if (pubkey.length !== 33) throw new Error(`sbtc: expected a 33 byte pubkey, got ${pubkey.length}`)
  return pubkey.subarray(1) // drop the compressed prefix, taproot uses the x coordinate only
}

async function stacksSBTC() {
  const data = await call({ target: SBTC_REGISTRY, abi: 'get-current-signer-data' })
  const aggPubkey = Buffer.from(data['current-aggregate-pubkey'].value.replace(/^0x/, ''), 'hex')
  if (aggPubkey.length !== 33) throw new Error(`sbtc: expected a 33 byte pubkey, got ${aggPubkey.length}`)

  let reserve
  if (aggPubkey[0] === 0xff) {
    const signerPubkeys = data['current-signer-set'].value.map((entry) => entry.value)
    const threshold = Number(data['current-signature-threshold'].value)
    reserve = v2TaprootAddress(signerPubkeys, threshold)
  } else {
    reserve = taprootAddress(aggPubkey.subarray(1))
  }

  return [...new Set([...RETIRED_RESERVES, reserve])]
}

module.exports = { stacksSBTC, taprootAddress, v2TaprootAddress, getAggregatePubkey }
