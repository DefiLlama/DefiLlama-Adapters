const sdk = require('@defillama/sdk');
const abi = require('./abis/masterchef.json')
const { unwrapUniswapLPs, unwrapLPsAuto, isLP } = require('./unwrapLPs')
const tokenAbi = 'address:token'
const token0Abi = 'address:token0'
const token1Abi = 'address:token1'
const getReservesAbi = 'function getReserves() view returns (uint112 _reserve0, uint112 _reserve1, uint32 _blockTimestampLast)'
const userInfoAbi = 'function userInfo(uint256, address) view returns (uint256 amount, uint256 rewardDebt)'
const { default: BigNumber } = require('bignumber.js');
const { getChainTransform, } = require('../helper/portedTokens');

async function getPoolInfo(masterChef, block, chain, poolInfoAbi = abi.poolInfo) {
    const poolLength = (
        await sdk.api.abi.call({
            abi: abi.poolLength,
            target: masterChef,
            block,
            chain,
        })
    ).output;

    const count = Number(poolLength);
    if (!(count > 0)) return [];

    const calls = new Array(count);
    for (let i = 0; i < count; i++) {
        calls[i] = {
            target: masterChef,
            params: i,
        };
    }

    const poolInfo = (
        await sdk.api.abi.multiCall({
            block,
            calls,
            abi: poolInfoAbi,
            chain,
        })
    ).output;

    return poolInfo
}

async function getSymbolsAndBalances(masterChef, block, chain, poolInfo) {
    if (!poolInfo || !poolInfo.length) return [{ output: [] }, { output: [] }];

    const len = poolInfo.length;
    const symbolCalls = new Array(len);
    const balanceCalls = new Array(len);
    for (let i = 0; i < len; i++) {
        const target = poolInfo[i].output[0];
        symbolCalls[i] = { target };
        balanceCalls[i] = { target, params: masterChef };
    }

    const [symbols, tokenBalances] = await Promise.all([
        sdk.api.abi.multiCall({
            block,
            calls: symbolCalls,
            abi: 'erc20:symbol',
            chain,
            permitFailure: true,
        }),
        sdk.api.abi.multiCall({
            block,
            calls: balanceCalls,
            abi: 'erc20:balanceOf',
            chain,
            permitFailure: true,
        })
    ])
    return [symbols, tokenBalances]
}

function isYV(symbol) {
    return typeof symbol === 'string' && symbol.includes('yv')
}

async function addFundsInMasterChef(balances, masterChef, block, chain = 'ethereum', transformAddress = undefined, poolInfoAbi = abi.poolInfo, ignoreAddresses = [], includeLPs = true, excludePool2 = false, stakingToken = undefined) {
    const poolInfo = await getPoolInfo(masterChef, block, chain, poolInfoAbi)
    if (!transformAddress) transformAddress = getChainTransform(chain)
    const [symbols, tokenBalances] = await getSymbolsAndBalances(masterChef, block, chain, poolInfo);

    const ignoreSet = ignoreAddresses.length ? new Set(ignoreAddresses.map(addr => addr.toLowerCase())) : null;
    const lpPositions = [];
    const lpTokens = [];

    const symbolsOut = symbols.output;
    const tokenBalancesOut = tokenBalances.output;

    for (let idx = 0; idx < symbolsOut.length; idx++) {
        const symbol = symbolsOut[idx];
        const balance = tokenBalancesOut[idx].output;
        const token = symbol.input.target;
        if (!token || ignoreSet?.has(token.toLowerCase()) || symbol.output === null) {
            continue;
        }
        if (isLP(symbol.output, token, chain)) {
            if (includeLPs && balance && +balance > 0) {
                if (excludePool2) {
                    lpTokens.push({ balance, token });
                } else {
                    lpPositions.push({ balance, token });
                }
            }
        } else {
            sdk.util.sumSingleBalance(balances, transformAddress(token), balance)
        }
    }

    if (excludePool2 && lpTokens.length) {
        const stakingTokenLower = stakingToken ? stakingToken.toLowerCase() : null;
        if (stakingTokenLower) {
            const len = lpTokens.length;
            const lpTokenCalls = new Array(len);
            const lpContractCalls = new Array(len);
            for (let i = 0; i < len; i++) {
                const token = lpTokens[i].token;
                lpTokenCalls[i] = { target: token };
                lpContractCalls[i] = { params: [], contract: token };
            }

            const [token0, token1] = await Promise.all([
                sdk.api.abi.multiCall({
                    calls: lpTokenCalls,
                    contractCalls: lpContractCalls,
                    abi: token0Abi,
                    block,
                    chain
                }),
                sdk.api.abi.multiCall({
                    calls: lpTokenCalls,
                    contractCalls: lpContractCalls,
                    abi: token1Abi,
                    block,
                    chain
                }),
            ]);

            const token0Out = token0.output;
            const token1Out = token1.output;
            for (let idx = 0; idx < len; idx++) {
                const t0 = token0Out[idx]?.output;
                const t1 = token1Out[idx]?.output;
                if ((t0 && t0.toLowerCase() === stakingTokenLower) || (t1 && t1.toLowerCase() === stakingTokenLower)) {
                    continue;
                }
                lpPositions.push(lpTokens[idx]);
            }
        } else {
            for (let idx = 0; idx < lpTokens.length; idx++) {
                lpPositions.push(lpTokens[idx]);
            }
        }
    }

    if (lpPositions.length) {
        await unwrapUniswapLPs(
            balances,
            lpPositions,
            block,
            chain,
            transformAddress
        );
    }
}

function masterChefExports(masterChef, chain, stakingTokenRaw, tokenIsOnCoingecko = true, poolInfoAbi = abi.poolInfo, includeYVTokens = false) {
    const stakingToken = stakingTokenRaw.toLowerCase();
    const balanceResolves = new Map();

    async function getTvl(timestamp, ethBlock, {[chain]: block}) {
        const transformAddress = getChainTransform(chain);

        const poolInfo = await getPoolInfo(masterChef, block, chain, poolInfoAbi)
        const [symbols, tokenBalances] = await getSymbolsAndBalances(masterChef, block, chain, poolInfo);

        const balances = {
            staking: {},
            pool2: {},
            tvl: {}
        }

        const lpPositions = [];
        const yvPositions = [];

        const symbolsOut = symbols.output;
        const tokenBalancesOut = tokenBalances.output;

        for (let idx = 0; idx < symbolsOut.length; idx++) {
            const symbol = symbolsOut[idx];
            const balance = tokenBalancesOut[idx].output;
            // the balance call is made with permitFailure: a pool token that is not an ERC20 has no balance, skip that pool
            if (balance === null || balance === undefined) continue;
            const rawToken = symbol.input.target;
            const token = rawToken.toLowerCase();
            if (token === stakingToken) {
                sdk.util.sumSingleBalance(balances.staking, transformAddress(token), balance)
            } else if (isLP(symbol.output, rawToken, chain)) {
                lpPositions.push({
                    balance,
                    token
                });
            } else if (includeYVTokens && isYV(symbol.output)) {
                if (+balance > 0) {
                    yvPositions.push({
                        balance,
                        token
                    });
                }
            } else {
                sdk.util.sumSingleBalance(balances.tvl, transformAddress(token), balance)
            }
        }

        if (lpPositions.length || yvPositions.length) {
            const lpLen = lpPositions.length;
            const rpcCalls = [];
            if (lpLen) {
                const lpTokenCalls = new Array(lpLen);
                const lpContractCalls = new Array(lpLen);
                for (let i = 0; i < lpLen; i++) {
                    const token = lpPositions[i].token;
                    lpTokenCalls[i] = { target: token };
                    lpContractCalls[i] = { params: [], contract: token };
                }
                rpcCalls.push(
                    sdk.api.abi.multiCall({
                        calls: lpTokenCalls,
                        contractCalls: lpContractCalls,
                        abi: token0Abi,
                        block,
                        chain
                    }),
                    sdk.api.abi.multiCall({
                        calls: lpTokenCalls,
                        contractCalls: lpContractCalls,
                        abi: token1Abi,
                        block,
                        chain
                    }),
                );
            }

            if (yvPositions.length) {
                rpcCalls.push(
                    sdk.api.abi.multiCall({
                        calls: yvPositions.map(p => ({ target: p.token })),
                        abi: tokenAbi,
                        block,
                        chain,
                    })
                );
            }

            const rpcResults = await Promise.all(rpcCalls);
            const token0 = lpLen ? rpcResults[0] : null;
            const token1 = lpLen ? rpcResults[1] : null;
            const yvUnderlying = yvPositions.length ? rpcResults[lpLen ? 2 : 0] : null;

            if (yvPositions.length && yvUnderlying) {
                const yvOut = yvUnderlying.output;
                for (let i = 0; i < yvPositions.length; i++) {
                    sdk.util.sumSingleBalance(balances.tvl, transformAddress(yvOut[i].output), yvPositions[i].balance);
                }
            }

            if (lpLen) {
                const pool2LpPositions = []
                const outsideLpPositions = []
                const poolTokensByAddr = new Map()
                const token0Out = token0.output
                const token1Out = token1.output

                for (let idx = 0; idx < lpLen; idx++) {
                    const position = lpPositions[idx];
                    const t0 = token0Out[idx].output;
                    const t1 = token1Out[idx].output;
                    if (!poolTokensByAddr.has(position.token)) {
                        poolTokensByAddr.set(position.token, { token0: t0, token1: t1 });
                    }
                    if (t0.toLowerCase() === stakingToken || t1.toLowerCase() === stakingToken) {
                        pool2LpPositions.push(position);
                    } else {
                        outsideLpPositions.push(position);
                    }
                }

                const tasks = [];
                if (outsideLpPositions.length) {
                    tasks.push(unwrapUniswapLPs(
                        balances.tvl,
                        outsideLpPositions,
                        block,
                        chain,
                        transformAddress
                    ));
                }
                if (pool2LpPositions.length) {
                    tasks.push(unwrapUniswapLPs(
                        balances.pool2,
                        pool2LpPositions,
                        block,
                        chain,
                        transformAddress
                    ));
                }

                let pool2PriceData = null;
                if (!tokenIsOnCoingecko && pool2LpPositions.length) {
                    tasks.push((async () => {
                        const response = (await sdk.api.abi.multiCall({
                            calls: pool2LpPositions.map(p => ({
                                target: stakingToken,
                                params: [p.token]
                            })),
                            abi: "erc20:balanceOf",
                            block,
                            chain
                        })).output
                        let maxPool2ByToken = response[0];
                        for (let i = 1; i < response.length; i++) {
                            if (BigNumber(response[i].output).gt(maxPool2ByToken.output)) {
                                maxPool2ByToken = response[i];
                            }
                        }
                        const poolAddress = maxPool2ByToken.input.params[0].toLowerCase()
                        const poolReserves = await sdk.api.abi.call({
                            block,
                            chain,
                            abi: getReservesAbi,
                            target: poolAddress
                        })
                        pool2PriceData = { poolAddress, poolReserves };
                    })());
                }

                if (tasks.length) await Promise.all(tasks);

                if (pool2PriceData) {
                    const { poolAddress, poolReserves } = pool2PriceData;
                    const res0 = +poolReserves.output[0];
                    const res1 = +poolReserves.output[1];
                    if (res0 > 0 && res1 > 0) {
                        const { token0: posToken0, token1: posToken1 } = poolTokensByAddr.get(poolAddress);
                        let price, otherToken;
                        if (posToken0.toLowerCase() === stakingToken) {
                            price = poolReserves.output[1] / poolReserves.output[0]
                            otherToken = transformAddress(posToken1)
                        } else {
                            price = poolReserves.output[0] / poolReserves.output[1]
                            otherToken = transformAddress(posToken0)
                        }
                        const transformedStakingTokenLower = transformAddress(stakingToken).toLowerCase()
                        const buckets = [balances.staking, balances.pool2, balances.tvl]
                        for (let b = 0; b < buckets.length; b++) {
                            const balance = buckets[b]
                            const addrs = Object.keys(balance)
                            for (let i = 0; i < addrs.length; i++) {
                                const addr = addrs[i]
                                if (addr.toLowerCase() === transformedStakingTokenLower) {
                                    const bal = balance[addr]
                                    delete balance[addr]
                                    sdk.util.sumSingleBalance(balance, otherToken, BigNumber(bal).times(price).toFixed(0))
                                }
                            }
                        }
                    }
                }
            }
        }

        return balances
    }

    function getTvlPromise(key) {
        return async (ts, _block, chainBlocks) => {
            const block = chainBlocks[chain];
            let promise = balanceResolves.get(block);
            if (!promise) {
                promise = getTvl(ts, _block, chainBlocks).catch((err) => {
                    if (balanceResolves.get(block) === promise) balanceResolves.delete(block);
                    throw err;
                });
                balanceResolves.set(block, promise);
            }
            return (await promise)[key]
        }
    }

    return {
        methodology: "TVL includes all farms in MasterChef contract",
        [chain]: {
            staking: getTvlPromise("staking"),
            pool2: getTvlPromise("pool2"),
            // masterchef: getTvlPromise("tvl"),
            tvl: getTvlPromise("tvl"),
        }
    };
}

const standardPoolInfoAbi = 'function poolInfo(uint256) view returns (address lpToken, uint256 allocPoint, uint256 lastRewardBlock, uint256 accWeVEPerShare)'

async function getUserMasterChefBalances({ balances = {}, masterChefAddress, userAddres, block, chain = 'ethereum', transformAddress, excludePool2 = false, onlyPool2 = false, pool2Tokens= [], poolInfoABI = abi.poolInfo, getLPAddress = null }) {
    if (!transformAddress)
        transformAddress = getChainTransform(chain)

    const poolLength = (await sdk.api.abi.call({ abi: abi.poolLength, target: masterChefAddress, block, chain, })).output
    const count = Number(poolLength)
    if (!(count > 0)) return balances

    const poolInfoCalls = new Array(count)
    const userInfoCalls = new Array(count)
    for (let i = 0; i < count; i++) {
        poolInfoCalls[i] = { target: masterChefAddress, params: i }
        userInfoCalls[i] = { target: masterChefAddress, params: [i, userAddres] }
    }

    const [poolInfoRes, userInfoRes] = await Promise.all([
        sdk.api.abi.multiCall({ block, calls: poolInfoCalls, abi: poolInfoABI, chain, }),
        sdk.api.abi.multiCall({ block, calls: userInfoCalls, abi: userInfoAbi, chain, }),
    ])

    const poolInfoOut = poolInfoRes.output
    const userInfoOut = userInfoRes.output
    const tempBalances = {}
    let hasBalances = false

    for (let idx = 0; idx < count; idx++) {
        const balance = userInfoOut[idx].output[0]
        if (isNaN(+balance) || +balance <= 0) continue;
        const poolOut = poolInfoOut[idx].output
        const lpToken = getLPAddress ? getLPAddress(poolOut) : (poolOut && poolOut[0])
        if (!lpToken) continue;
        sdk.util.sumSingleBalance(tempBalances, transformAddress(lpToken), balance)
        hasBalances = true
    }

    if (!hasBalances) return balances

    await unwrapLPsAuto({ balances: tempBalances, chain, block, transformAddress, excludePool2, onlyPool2, pool2Tokens })

    const keys = Object.keys(tempBalances)
    for (let i = 0; i < keys.length; i++) {
        const key = keys[i]
        sdk.util.sumSingleBalance(balances, key, tempBalances[key])
    }

    return balances
}


module.exports = {
    addFundsInMasterChef,
    masterChefExports,
    getPoolInfo,
    isLP,
    standardPoolInfoAbi,
    getSymbolsAndBalances,
    isYV,
    getUserMasterChefBalances,
}
