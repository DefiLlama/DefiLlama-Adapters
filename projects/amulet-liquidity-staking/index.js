const BN = require("bn.js");
const { PublicKey } = require("@solana/web3.js")
const { getConnection } = require("../helper/solana");

// Program-owned stake account list: 8-byte header followed by 48-byte records
// [32-byte stake account pubkey][u64 last_updated_delegated_lamports][u64 deactivation epoch or u64::MAX].
// The list is append-only and keeps records of already withdrawn stake accounts, so only accounts
// that still exist on-chain are summed.
const STAKE_LIST_ACCOUNT = new PublicKey("57s8eSZWRXXBesFtEzzf4EzPkBp8gj9yzKHg6vfH3s3L");
const STAKE_LIST_HEADER_SIZE = 8;
const STAKE_LIST_RECORD_SIZE = 48;

async function getStakedLamports(connection) {
    const stakeList = await connection.getAccountInfo(STAKE_LIST_ACCOUNT);
    const data = stakeList.data;
    const stakeAccountKeys = new Set();
    for (let offset = STAKE_LIST_HEADER_SIZE; offset + STAKE_LIST_RECORD_SIZE <= data.length; offset += STAKE_LIST_RECORD_SIZE) {
        if (data.readBigUInt64LE(offset + 32) === 0n) continue;
        stakeAccountKeys.add(new PublicKey(data.subarray(offset, offset + 32)).toBase58());
    }
    const accounts = await connection.getMultipleAccountsInfo([...stakeAccountKeys].map((key) => new PublicKey(key)));
    return accounts.reduce((acc, account) => account ? acc.add(new BN(account.lamports)) : acc, new BN(0));
}

async function tvl() {
    const connection = getConnection();
    const metadataState = await connection.getAccountInfo(new PublicKey("DEg9mNnxwqJQiYz2mXpVJmq8Yyx14oZ2SaYpHS7mB2mx"));
    const posSolVirtualAmount = metadataState.data.slice(129, 137);
    posSolVirtualAmount.reverse();

    const liqSolAmount = metadataState.data.slice(307, 315);
    liqSolAmount.reverse();

    const stakedLamports = await getStakedLamports(connection);

    const accountList = ["632JbevHriKtPvxncKJYa5asT76Rm77Tnrvncscufusg", "3eXy94aq5sGN3pZiJBzM6LVP4W7vNPoNbyPkpqSwBn8u", "3snom88cEW4WtXH7pHEyYHr76oMVtYqAMdJ4BtBWWaC9"]
    const accountSolBalances = await Promise.all(accountList.map(async(x) => new BN((await connection.getAccountInfo(new PublicKey(x))).lamports)))
    const solAmount = [new BN(posSolVirtualAmount), new BN(liqSolAmount), stakedLamports, ...accountSolBalances]

    const tvlSOL = solAmount.reduce((acc,x) => acc.add(x), new BN(0)).div(new BN(1000000000)).toNumber()

    return {
        'solana': tvlSOL
    }
}

module.exports = {
    timetravel: false,
    solana:{
        tvl
    },
    methodology: `Amulet enables users to earn PoS staking rewards on Solana by staking SOL and mint amtSOL. Hence, the amount of SOL staked are counted as our TVL for Amulet Liquidity Staking which the value are calculated based on the price get from Coingecko.`,
    hallmarks: [
        ['2022-11-06', "FTX collapse"]
    ],
}
