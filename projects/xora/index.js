// XORA custodial treasury TVL adapter.
// XORA is a custodial multi-asset account; TVL counts native on-chain custody only.
// The internal XRPL BTC IOU (issuer rcj4KrKzMTMX1JcQ2a7KsrEeEQKYSn3Rz) is deliberately excluded.

const ADDRESSES = require('../helper/coreAssets.json');
const { sumTokensExport } = require('../helper/sumTokens');

const XRPL_TREASURY = 'rhbErkS2d4H82tRbdGyFkhhc4LNtjKaC3o';
const TRON_TREASURY = 'T9zAm4AoDzKx8cuzMor7jUBQE8u56YpfQh';
const BTC_TREASURY = 'bc1qafp0jw2au2v3sxgrsehc5r7uutjm8j8exfq3g9';

module.exports = {
  methodology:
    'Counts native balances held in XORA custodial treasuries: the pooled XRPL treasury (XRP), the pooled TRON treasury (TRX), and the pooled Bitcoin treasury (BTC). User deposits are credited to internal ledger balances and swept into these treasuries, so treasury balances represent the real on-chain custody backing. The internal XRPL BTC IOU is excluded.',
  timetravel: false,
  ripple: {
    tvl: sumTokensExport({ owners: [XRPL_TREASURY] }),
  },
  tron: {
    tvl: sumTokensExport({ owners: [TRON_TREASURY], tokens: [ADDRESSES.null] }),
  },
  bitcoin: {
    tvl: sumTokensExport({ owners: [BTC_TREASURY] }),
  },
};
