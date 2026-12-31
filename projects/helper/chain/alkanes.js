// Alkanes: the smart-contract metaprotocol on Bitcoin (https://github.com/kungfuflex/alkanes-rs).
// Contract state is a deterministic function of Bitcoin blocks, computed by an open-source indexer
// (metashrew + alkanes-rs, MIT). Read-only contract views are served over JSON-RPC by
// `metashrew_view("simulate", <request>, <height>)`: the node executes the call against its indexed
// state AS OF `height` and returns the response bytes. Any self-hosted alkanes-rs node answers the
// same calls, so ALKANES_RPC can point at it.
// Note: the convenience method `alkanes_simulate` ignores its `height` field and always reads the
// latest state, so this helper uses `metashrew_view`, which honours the height.
const { PromisePool } = require('@supercharge/promise-pool')
const { post } = require('../http')
const { getEnv } = require('../env')

function endpoints() {
  return getEnv('ALKANES_RPC').split(',').map(i => i.trim()).filter(Boolean)
}

async function call(method, params) {
  let lastError
  for (const endpoint of endpoints()) {
    try {
      const res = await post(endpoint, { jsonrpc: '2.0', id: 1, method, params })
      if (res.error) throw new Error(`alkanes ${method}: ${JSON.stringify(res.error)}`)
      return res.result
    } catch (e) {
      lastError = e
    }
  }
  throw lastError
}

// Latest height the indexer has processed.
async function getHeight() {
  return Number(await call('metashrew_height', []))
}

function leb128(value) {
  let n = BigInt(value)
  const out = []
  do {
    let byte = Number(n & 0x7fn)
    n >>= 7n
    if (n) byte |= 0x80
    out.push(byte)
  } while (n)
  return out
}

// Protobuf MessageContextParcel: field 4 height, field 5 calldata (LEB128 of block, tx, opcode, args...), field 6 txindex.
function encodeSimulateRequest({ target, inputs, height }) {
  const [block, tx] = target.split(':')
  const calldata = [block, tx, ...inputs].flatMap(leb128)
  const bytes = [0x20, ...leb128(height), 0x2a, ...leb128(calldata.length), ...calldata, 0x30, 0x01]
  return '0x' + Buffer.from(bytes).toString('hex')
}

// Minimal protobuf reader (varint and length-delimited fields are all a simulate response uses).
function decodeFields(buf) {
  const fields = []
  let i = 0
  const varint = () => {
    let shift = 0n
    let value = 0n
    for (;;) {
      if (i >= buf.length) throw new Error('alkanes: truncated protobuf')
      const b = buf[i++]
      value |= BigInt(b & 0x7f) << shift
      if (!(b & 0x80)) return value
      shift += 7n
    }
  }
  while (i < buf.length) {
    const key = Number(varint())
    const field = key >> 3
    const wire = key & 7
    if (wire === 0) fields.push({ field, value: varint() })
    else if (wire === 2) {
      const len = Number(varint())
      fields.push({ field, value: buf.subarray(i, i + len) })
      i += len
    } else throw new Error(`alkanes: unexpected protobuf wire type ${wire}`)
  }
  return fields
}

// Executes a read-only call on contract `target` ("block:tx") with `inputs` (opcode first) against the
// state at `height`, and returns the response bytes. Throws when the contract reverts.
// Response: SimulateResponse { execution = 1 { data = 3 }, gas_used = 2, error = 3 }.
async function simulate({ target, inputs = [], height }) {
  const hex = await call('metashrew_view', ['simulate', encodeSimulateRequest({ target, inputs, height }), String(height)])
  const top = decodeFields(Buffer.from(String(hex).replace(/^0x/, ''), 'hex'))
  const error = top.find(f => f.field === 3)
  if (error && error.value.length) throw new Error(`alkanes simulate ${target} [${inputs.join(',')}] at ${height}: ${Buffer.from(error.value).toString()}`)
  const execution = top.find(f => f.field === 1)
  const data = execution ? decodeFields(execution.value).find(f => f.field === 3) : undefined
  return data ? Buffer.from(data.value) : Buffer.alloc(0)
}

// Many simulate calls pinned to the same height, with bounded concurrency, results in input order.
async function multiSimulate({ calls, height, concurrency = 8 }) {
  const { results, errors } = await PromisePool.withConcurrency(concurrency)
    .for(calls.map((c, index) => ({ ...c, index })))
    .process(async ({ index, ...c }) => ({ index, data: await simulate({ ...c, height }) }))
  if (errors.length) throw errors[0]
  return results.sort((a, b) => a.index - b.index).map(i => i.data)
}

// Alkanes encodes numbers as little-endian u128.
function readU128(buf, offset) {
  if (buf.length < offset + 16) throw new Error(`alkanes: response is ${buf.length} bytes, need ${offset + 16}`)
  let value = 0n
  for (let i = 15; i >= 0; i--) value = (value << 8n) | BigInt(buf[offset + i])
  return value
}

// An alkane id is two u128 (block, tx), written "block:tx".
function readAlkaneId(buf, offset) {
  return `${readU128(buf, offset)}:${readU128(buf, offset + 16)}`
}

module.exports = {
  call,
  getHeight,
  simulate,
  multiSimulate,
  readU128,
  readAlkaneId,
}
