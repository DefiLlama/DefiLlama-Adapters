const sdk = require('@defillama/sdk')
const { function_view, getResource } = require("../helper/chain/aptos");
const { getStaticLookupCache } = require("../helper/cache");

const vaults = [
  '0x77d56ce63cf4d8c36a60a8a8f29e11ebbf7a1c0e22d6cd069d7f2e950d2fd0bd', // APT-USDC
  '0x7a6ef286a6d3f482dcb56d683678dadc7a18be133bf5f01626d5164a52e68eeb', // APT-USDt
  '0xab8fdae5dd99a4379362c01218cd7aef40758cd8111d11853ce6efd2f82b7cad', // USDt-USDC
  '0x41cfdef11efd671cbcffa66f57716ee5698308b233359481d52d6dac34b42af2', // APT-kAPT
  '0xfee3dc8a7d53e4ababf77033bb429ecbcaf2d58ba6c2809ab0f503bb14098ea7', // USDt-USDC private
  '0xb60a7fb8a217de3d44085cf37c680a99100e393005081545a5e237797e71952f', // APT-USDC private
  '0x9b72ae9cccc91591d41120df65cb85a143b57728f29d7e2c107d6c6f4cedd513', // xBTC-aBTC
  '0x13454d645be72dea56b4e2ce3c2f650435f7ce758032e433d96f93c1cc608acd', // xBTC-uniBTC
  '0xdb26bbfa121c60508f41da3084b343a175642bf9509e96154d7ac2bfa9c75ebe', // FIABTC-xBTC
  '0x109a94e8449ac26fc1f2a785fb0d1ca96aa2c0af9d500333fa7a9d31d0043363', // USD1-USDC
  '0x705360374b2fc0559d389e7f4cc7e2015c36ac210b2d097b2c45a62711d458db', // sUSDe-USDC
  '0xade4dfb09967f1a7210d8a4b41eba2ae0a972407d0389bcc40f289d070fc10aa', // APT-amAPT
  '0x588be5afa0572bfecd3fda1555eafebd8b918f8880c6ea682b4554ece4ca2210', // APT-goAPT
  '0x3f6d0c2044a7e0cfd8e07a89a884c1776e67c10580cf384c5ddceb4f51ead95f', // sUSDe-USDC private
  '0xb77d3cf996f088b574a5ec7ddd24aa56b413ffe8e861f734558a4cfd49d68d84', // xBTC-aBTC private
];

async function fetchCoinType(faType) {
  const coinInfo = await function_view({
    functionStr: "0x1::coin::paired_coin",
    args: [faType],
    type_arguments: [],
  });

  if (!coinInfo.vec.length) return faType
  const { account_address, module_name, struct_name } = coinInfo.vec[0]
  const module = Buffer.from(module_name.replace('0x', ''), 'hex').toString('utf-8');
  const struct = Buffer.from(struct_name.replace('0x', ''), 'hex').toString('utf-8');
  return `${account_address}::${module}::${struct}`
}

module.exports = {
  timetravel: false,
  methodology: "Counts the total vault position in the corresponding liquidity pool on Hyperion.",
  aptos: {
    tvl: async (api) => {
      // FA -> paired coin type is a fixed on-chain mapping and most vaults share the same
      // handful of assets, so it is fetched once per FA and cached
      const coinTypes = await getStaticLookupCache('goblin-aptos', api.chain)

      try {
        for (const vault of vaults) {
          const resource = await getResource(vault, '0x19bcbcf8e688fd5ddf52725807bc8bf455a76d4b5a6021cfdc4b5b2652e5cd55::vaults::Vault')
          let liquidity
          try {
            liquidity = await function_view({
              functionStr: "0x8b4a2c4bb53857c718a04c020b98f8c2e1f99a68b0f57389a8bf5434cd22e05c::router_v3::get_amount_by_liquidity",
              args: [resource.position_id],
              type_arguments: [],
            })
          } catch (e) {
            // a rate limit or node failure must fail the run, not silently drop the vault
            if (sdk.chains.rpc.isRetryableError(e)) throw e
            continue // closed/migrated positions abort on-chain - skip them
          }
          api.add(await coinTypes.get(resource.token_a.inner, fetchCoinType), liquidity[0]);
          api.add(await coinTypes.get(resource.token_b.inner, fetchCoinType), liquidity[1]);
        }
      } finally {
        await coinTypes.save()
      }
    },
  },
};
