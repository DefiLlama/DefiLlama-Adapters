const ADDRESSES = require('../helper/coreAssets.json')
const FACTORIES = {
    monad: [
        '0x606556A6B544ecDcbf15aF73A63B67516dc16Ad7',
        '0x8a5Caf00C3EB20aEC11Fc35C153a8601Cd127fEd',
        '0x2f5CAc28cf80D465d7C8D67a49c8e36710a4B83B',
        '0x4927Ce3402035b801A1bEdDC498b7fb2fe9eA181',
        '0x9f1EB2be7b6a7e611c270bbdb0A3358786769518', // yield factory
        '0x8731e1caf2b8159C9dbcd496C07211A20B5f277A', // collateral fixed term factory
    ],
    ethereum: [
        '0x333a12e2B519DA16EBE75012d54574C16ef4463f',
        '0xDAc0e7EffB16B249d1Bb672D25D7827481Be2081',
        '0x2A7F22f81A3d301b8f0EAf4f09a78558c91Fc69a',
        '0xB4082B8126AF8B5345CfB159AC5d4b4F05F54bC5',
        '0xC0f778b51bF9751BBccBF4e78A107026aDaDbe43', // yield factory
        '0xcC2Af6B6B3a888D96166205B9bA27d7dba3a67DE', // collateral fixed term factory
    ],
    arbitrum: [
        '0x2A7F22f81A3d301b8f0EAf4f09a78558c91Fc69a',
        '0xB4082B8126AF8B5345CfB159AC5d4b4F05F54bC5',
        '0xC0f778b51bF9751BBccBF4e78A107026aDaDbe43', // yield factory
    ],
    citrea: [
        '0x4927Ce3402035b801A1bEdDC498b7fb2fe9eA181',
        '0x2f5CAc28cf80D465d7C8D67a49c8e36710a4B83B',
        '0x9f1EB2be7b6a7e611c270bbdb0A3358786769518', // yield factory
    ],
    robinhood: [
        '0x017273Eeb06Ee9f863020269417DB9559FD94173',
        '0x474B612F970491801743BF0e4B9153620FC36096',
        '0xA4d6a4aD35fc632aEE1dC48A2aEc2aaa37B51F9f', // yield factory
    ],
    base: [
        '0x2A7F22f81A3d301b8f0EAf4f09a78558c91Fc69a',
        '0xB4082B8126AF8B5345CfB159AC5d4b4F05F54bC5',
        '0xC0f778b51bF9751BBccBF4e78A107026aDaDbe43', // yield factory
        '0xcC2Af6B6B3a888D96166205B9bA27d7dba3a67DE', // collateral fixed term factory
    ],
    bsc: [
        '0xd51FaCdE443729A8302A8138f3e050e831Db413D',
        '0x6E659cD796aAB41419C70def7748Fff37Bf3967a',
        '0xdBdbb4F6B80CA00B2a8B1f929C1957eCecd1BAaB', // yield factory
        '0xF9a0197f9dB6bd8171EBa53D21cb098597D23871', // collateral fixed term factory
    ],
    pharos: [
        '0x2A7F22f81A3d301b8f0EAf4f09a78558c91Fc69a',
        '0xB4082B8126AF8B5345CfB159AC5d4b4F05F54bC5',
        '0xC0f778b51bF9751BBccBF4e78A107026aDaDbe43', // yield factory
    ],
}

// Strategies deployed directly by an EOA rather than by a registered factory, so
// strategyProxies/strategyVaults never return them.
const EXTRA_VAULTS = {
    monad: [
        '0x23b148d8f389C5821739381f1FF87bB7e1162566', // aHyperLoop
        '0x721928108fA84aE8A13545BFEe3e6958626Cee60', // aHyperBTCLoop
    ],
}

// Deployed on-chain but not yet publicly listed on the Accountable platform —
// excluded from TVL until they are.
const EXCLUDED_STRATEGIES = {
    ethereum: [
        '0x6378767e76ab068b6b1a01bd6e200beca339d21c',
        '0x93f0b21693bf992417317b4074af4ee10d4e7d3a',
        '0x8a5afc1d1efccf72cbb6daa885112f36da2682b4',
        '0xc3edd8b28c41749eed38c2a33a78e3e046dfb876',
        '0xb072cb45e87bb8704c38297b9f6ad02f8acc82a7',
        '0x4dd0b9f9776eb782b3803af18bdd22e0d710d049',
        '0xd080ce7f88acef0879c7fa6495d9c880fb0461d6',
        '0x6f055f7b883e9cb929885263b8779393bf7e394b',
        '0x2a0e9dbd3e7dd64fdb74e7099cb1c3260846d58c',
        '0xf3cb1521472b1c4cae6e7fc792f63a28370f02ad',
        '0xa02e30b7f8c5bfd03d97e346d653c78a88c878a8',
        '0xd4f6eb93b039951a3bc65d5a9a55fef3056ddbd5',
        '0x90902fa4cb06b46c0808f90d069c3b13f3868b17',
        '0xc4f741479d2403ce87c81a615789737411937f6d',
    ],
    monad: [
        '0xb66adea8a43d5c1d2f962a8c69f67a859425c293',
        '0xb52fb6b4fda374859a21988ed48bf0ddc8d95e30',
        '0x78f9486c71371bb5af50cbcdf4bacdc298ec8a97',
        '0x0d58d3a21adc8f60c81c00c13e7363cc56c6e061',
        '0xa783b87047dcdaf5d84f4843fae85a6c9e3343af',
        '0x33ca98cfca7f25735d8719e67f616fcc44d7771e',
        '0xf9b3f6e4e21bffc54b97ca7cbe8e3c1b7a573a51',
        '0x98794d4519996a4b661f83278b24a91bcfc7e91d',
        '0xa62cbcd904e95ff552699276b111a1c3a79e4907',
        '0xdf5e1fe08d1f248e623c108499624e133cd5627e',
        '0xbf0d141a2da86dabc7aeddfbb5ca6c9678ef33aa',
        '0x22334d08b4528cfdea75c21ee6b53c1d8b514744',
        '0xcf654036ef5085eef133eeb8efb53d35e7883e2e',
        '0x9736748fa9498b42ec6e1a47215f679c92707a2f',
        '0xa43e8d2aa50e14704603d07394f80c93e76ae85f',
        '0xb22eae5c20bb41d8bd604b0e95a4f7aac091901e',
        '0xf1fdad937f12072a7cb700b874c449c015a2730a',
        '0x2554f1c6b93c0b87ffacf8ca1e477074093e09cb',
        '0xf5e7d3b685bbcc26ab9b7dfcf3e0198e2a2d4de2',
        '0xeee62e5b2b8d2ada52dc5b0302a5da0bc0f5dd18',
        '0x017d3dc2f035347a1f5c6896a9ea3960b0fbc0c7',
        '0xda3fd06abd7e947b71ac332ae81e684c8ddcc99c',
    ],
    base: [
        '0x7a0a0428f34661dd4d2130791e2c70ff96e28150',
        '0xf747a93337a37a29a94aa0affb3e2aa1ae6f14ef',
    ],
    robinhood: [
        '0xad4ab78af9d9f566c38197f2b41910ea7bcea21a',
    ],
    citrea: [
        '0x57452cbdafd62fb520c9ec1df929d9a3d0595306',
    ],
}

const abis = {
    strategyVaults: 'function strategyVaults(address) view returns (address)',
    convertToAssets: 'function convertToAssets(uint256) view returns (uint256)',
    asset: 'function asset() view returns (address)',
}

const NULL_ADDRESS = ADDRESSES.null

/**
 * Collects vault addresses for the given chain by reading each registered
 * factory's strategy count (getStrategiesCount) and enumerating the full
 * strategy list through api.fetchList, which fails the run on a read error
 * instead of silently truncating the list. Excluded strategies are skipped;
 * EXTRA_VAULTS are added directly.
 * @returns {Promise<string[]>} lowercase vault addresses
 */
async function getVaults(api) {
    const vaults = new Set()
    const factories = FACTORIES[api.chain]
    const excludedStrategies = new Set(
        (EXCLUDED_STRATEGIES[api.chain] || []).map((s) => s.toLowerCase())
    )

    // all factories are read in the same multicalls
    const strategies = await api.fetchList({
        targets: factories,
        lengthAbi: 'getStrategiesCount',
        itemAbi: 'strategyProxies',
        groupedByInput: true,
    })
    const calls = strategies.map((factoryStrategies, i) => factoryStrategies
        .filter((s) => s && s !== NULL_ADDRESS && !excludedStrategies.has(s.toLowerCase()))
        .map((strategy) => ({ target: factories[i], params: [strategy] }))
    ).flat()

    const factoryVaults = await api.multiCall({ abi: abis.strategyVaults, calls })

    factoryVaults.forEach((vault) => {
        if (!vault || vault === NULL_ADDRESS) return
        vaults.add(vault.toLowerCase())
    })

    for (const vault of (EXTRA_VAULTS[api.chain] || []))
        vaults.add(vault.toLowerCase())

    return Array.from(vaults)
}

/**
 * Builds a TVL or borrowed handler for Accountable vaults.
 * @param {boolean} isBorrowed When true, counts supplied assets minus idle vault liquidity.
 * @returns {Function} DefiLlama adapter handler.
 */
async function fetchVaultData(api) {
    const vaults = await getVaults(api)
    if (!vaults.length) return { vaults }

    const [supplies, underlyings] = await Promise.all([
        api.multiCall({ abi: 'erc20:totalSupply', calls: vaults, permitFailure: true }),
        api.multiCall({ abi: abis.asset, calls: vaults, permitFailure: true }),
    ])

    const [totalAssets, liquidity] = await Promise.all([
        api.multiCall({
            abi: abis.convertToAssets,
            calls: vaults.map((vault, i) => ({ target: vault, params: [supplies[i] || 0] })),
            permitFailure: true,
        }),
        api.multiCall({ abi: 'erc20:balanceOf', calls: vaults.map((vault, i) => ({ target: underlyings[i], params: vault })), permitFailure: true })
    ])
    return { vaults, underlyings, totalAssets, liquidity }
}

// tvl and borrowed are built from the same reads, fetch them once per chain/block
const vaultDataCache = {}
function getVaultData(api) {
    const key = `${api.chain}-${api.block}`
    if (!vaultDataCache[key]) vaultDataCache[key] = fetchVaultData(api)
    return vaultDataCache[key]
}

function tvl(isBorrowed) {
    return async (api) => {
        const { vaults, underlyings, totalAssets, liquidity } = await getVaultData(api)
        if (!vaults.length) return

        vaults.forEach((vault, i) => {
            if (!underlyings[i] || !totalAssets[i]) return
            if (liquidity[i] == null) throw new Error(`balanceOf failed for vault ${vault}`)
            isBorrowed ? api.add(underlyings[i], totalAssets[i] - liquidity[i]) : api.add(underlyings[i], liquidity[i])
        })
    }
}

module.exports = {
    methodology: 'TVL converts each vault totalSupply to underlying via convertToAssets(). Vaults are discovered from factory strategyProxies/strategyVaults.',
    monad: {
        tvl: tvl(false),
        borrowed: tvl(true)
    },
    ethereum: {
        tvl: tvl(false),
        borrowed: tvl(true)
    },
    arbitrum: {
        tvl: tvl(false),
        borrowed: tvl(true)
    },
    citrea: {
        tvl: tvl(false),
        borrowed: tvl(true)
    },
    robinhood: {
        tvl: tvl(false),
        borrowed: tvl(true)
    },
    base: {
        tvl: tvl(false),
        borrowed: tvl(true)
    },
    bsc: {
        tvl: tvl(false),
        borrowed: tvl(true)
    },
    pharos: {
        tvl: tvl(false),
        borrowed: tvl(true)
    },
}