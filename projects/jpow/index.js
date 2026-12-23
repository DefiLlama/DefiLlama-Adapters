const { PublicKey } = require("@solana/web3.js");
const { sumTokens2, getConnection } = require('../helper/solana');

const JPOW_PROGRAM_ID = new PublicKey('3APJcbC2iHEFGv4y6a8Fi5nQ5u75ML85TQreSr7cpRDs');

const DEPOSITORY_SEED = "DEPOSITORY";
const DEPOSITORY_TYPE1_SEED = "DEPOSITORY_TYPE_1";
const DEPOSITORY_ACCOUNT_SIZE = 162;
const COLLATERAL_MINT_OFFSET = 8; // right after the anchor discriminator

// collateral tokens supported by the JPOW lending protocol, read from the on-chain depository accounts
// (api.jpow.ai/lending/metrics, used before, answers 502 with an HTML page)
async function fetchCollateralTokens() {
    const accounts = await getConnection().getProgramAccounts(JPOW_PROGRAM_ID, {
        filters: [{ dataSize: DEPOSITORY_ACCOUNT_SIZE }],
        dataSlice: { offset: COLLATERAL_MINT_OFFSET, length: 32 },
    });
    const collaterals = [];
    for (const { pubkey, account } of accounts) {
        const mint = new PublicKey(account.data);
        const [depositoryPda] = PublicKey.findProgramAddressSync(
            [Buffer.from(DEPOSITORY_SEED), mint.toBuffer()],
            JPOW_PROGRAM_ID
        );
        // keep only accounts that really are the depository of the mint they hold
        if (depositoryPda.equals(pubkey)) collaterals.push({ mint, depositoryPda });
    }
    if (!collaterals.length) throw new Error('JPOW: no depository accounts found');
    return collaterals;
}

async function tvl() {
    const tokensAndOwners = [];
    const collaterals = await fetchCollateralTokens();

    const [depositoryType1Pda] = PublicKey.findProgramAddressSync(
        [Buffer.from(DEPOSITORY_TYPE1_SEED)],
        JPOW_PROGRAM_ID
    );

    // get depository of each collateral
    for (const { mint, depositoryPda } of collaterals) {
        tokensAndOwners.push([mint, depositoryPda]);
        tokensAndOwners.push([mint, depositoryType1Pda]);
    }
    return sumTokens2({ tokensAndOwners });
}


module.exports = {
    timetravel: false,
    solana: {
      tvl,
    }
  };
