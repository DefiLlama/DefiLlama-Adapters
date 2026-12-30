# Acki Nacki

The adapter reports the redeemable eccUSDC reserve of the NACKL Exchange.

```text
TVL = _usdcBalance - owedUsdcTotal()
```

The adapter reads the `ShellAccumulatorRootUSDC` BOC from the public Acki Nacki account API and decodes the accumulator storage locally. The queried account uses `account_id=3535353535353535353535353535353535353535353535353535353535353535` and `dapp_id=0000000000000000000000000000000000000000000000000000000000000001`.

Public sources

- [Account API](https://mainnet.ackinacki.org/v2/account?account_id=3535353535353535353535353535353535353535353535353535353535353535&dapp_id=0000000000000000000000000000000000000000000000000000000000000001)
- [GraphQL API](https://mainnet.ackinacki.org/graphql)
- [Accumulator overview](https://dev.ackinacki.com/accumulator-contract-system/overview.md)
- [Accumulator API reference](https://dev.ackinacki.com/accumulator-contract-system/api-reference.md)
- [Tokenomics](https://tokenomics.ackinacki.com/tokenomics.pdf)
- [ShellAccumulatorRootUSDC.sol](https://github.com/ackinacki/ackinacki/blob/main/contracts/accumulator/ShellAccumulatorRootUSDC.sol)

The adapter is current-state only and sets `timetravel: false`.

Tests

```bash
node projects/acki-nacki/test-local.js
node test.js projects/acki-nacki/index.js ackinacki
```
