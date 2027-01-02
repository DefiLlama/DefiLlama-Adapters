const { post } = require('../helper/http')

const VARA_RPC = 'https://rpc.vara.network'
const VARA_ARCHIVE_RPC = 'https://archive-rpc.vara.network'
const GAS_LIMIT = 750000000000
const TIMESTAMP_NOW_KEY = '0xf0c365c3cf59d671eb72da0e7a4113c49f1f0515f462cdcf84e0f1d6045dfcbb'

// https://rivrdex.io/docs/protocol/smart-contracts
const MIGRATION_TIME = 1798577880 // 2026-12-29 20:58 UTC
const OLD_PAIR = {
    address: '0x038534fe3ec91c4a9b4074f14908bfeca6358da0515772a428d8c489fdd134a1',
    prefix: Buffer.concat([scaleStr('Pair'), scaleStr('GetReserves')]),
}
const NEW_PAIR = {
    address: '0x3776946eed0fad97184cfa329d34b88015aa9b2861ab213749a2598c340c43c6',
    // Pair/GetReserves: https://github.com/gear-tech/sails/blob/master/docs/sails-header-v1-spec.md
    prefix: Buffer.from('474d0110b217c6e404887ecf0e000000', 'hex'),
}

function scaleStr(s) {
    const b = Buffer.from(s, 'utf8')
    return Buffer.concat([Buffer.from([b.length << 2]), b])
}

function decodeUintLE(bytes) {
    let bal = 0n
    for (let i = bytes.length - 1; i >= 0; i--) bal = (bal << 8n) | BigInt(bytes[i])
    return bal
}

async function rpc(url, method, params) {
    const { result, error } = await post(url, { jsonrpc: '2.0', id: 1, method, params })
    if (error || !result) throw new Error(`vara-rivrdex: ${method} failed: ${JSON.stringify(error)}`)
    return result
}

async function getBlockHash(timestamp) {
    let block = parseInt((await rpc(VARA_ARCHIVE_RPC, 'chain_getHeader', [])).number, 16)
    for (let i = 0; i < 20; i++) {
        const hash = await rpc(VARA_ARCHIVE_RPC, 'chain_getBlockHash', [block])
        const now = await rpc(VARA_ARCHIVE_RPC, 'state_getStorage', [TIMESTAMP_NOW_KEY, hash])
        const diff = timestamp - Number(decodeUintLE(Buffer.from(now.slice(2), 'hex'))) / 1e3
        if (diff >= 0 && diff <= 60) return hash
        block += Math.floor(diff / 3) // 3s block time
    }
    throw new Error(`vara-rivrdex: no block found for timestamp ${timestamp}`)
}

async function getReserves(timestamp) {
    const { address, prefix } = timestamp < MIGRATION_TIME ? OLD_PAIR : NEW_PAIR
    const params = ['0x' + '0'.repeat(64), address, '0x' + prefix.toString('hex'), GAS_LIMIT, 0]
    const isHistorical = Date.now() / 1e3 - timestamp > 3600
    if (isHistorical) params.push(await getBlockHash(timestamp))

    const { code, payload } = await rpc(isHistorical ? VARA_ARCHIVE_RPC : VARA_RPC, 'gear_calculateReplyForHandle', params)
    if (!code?.Success) throw new Error(`vara-rivrdex: failed to read pair reserves: ${JSON.stringify(code)}`)

    const bytes = Buffer.from(payload.slice(2), 'hex').subarray(prefix.length)
    if (bytes.length !== 64) throw new Error(`vara-rivrdex: unexpected payload length ${bytes.length} after prefix`)

    const reserve0 = decodeUintLE(bytes.subarray(0, 32))
    const reserve1 = decodeUintLE(bytes.subarray(32, 64))
    if (reserve0 === 0n || reserve1 === 0n) throw new Error('vara-rivrdex: pair has no reserves, was it migrated?')
    return { reserve0, reserve1 }
}

async function tvl(api) {
    const { reserve0, reserve1 } = await getReserves(api.timestamp)

    api.addCGToken('vara-network', Number(reserve0) / 1e12)
    api.addCGToken('tether', Number(reserve1) / 1e6)
}

module.exports = {
    methodology: 'TVL is the value of VARA and WUSDT reserves in the RivrDex VARA/WUSDT pair contract on Vara, excluding fee accrual on raw token balances.',
    start: '2026-07-07',
    vara: { tvl },
}
