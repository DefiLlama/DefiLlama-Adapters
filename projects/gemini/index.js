const { cexExports } = require('../helper/cex')

const config = {
    bitcoin: {
        owners: [
            "bc1quq29mutxkgxmjfdr7ayj3zd9ad0ld5mrhh89l2",
            "3Kzh9qAqVWQhEsfQz7zEQL1EuSx5tyNLNS",
            "3MgEAFWu1HKSnZ5ZsC8qf61ZW18xrP5pgd",
            "38UmuUqPCrFmQo4khkomQwZ4VbY2nZMJ67",
            "bc1qsxuc362y6u5d64jlxas9qssv295zffdgtaxxmz",
            "bc1que7e3xgkneryjhvpws643nlxnstrnuasnavd4t",
            "bc1qsv9nh8nm57sh3r5jdx863slurwraka8ste7yyd",
            "bc1qvle7xzx96v7m9mf7dn5alszptj2hzne8t9hsnq",
            "bc1qgksneln0yeegd7ulkcmp88dn73788xksa8vsy8",
            "bc1qfgzsl8cknza07mmlddu9mf74mpp4ek4gjzctkf",
            "bc1qe245yv8y64snrvu0sadvdfet6s496utdqzxe7t",
            "bc1qmt8m9k0as73rg76n8c79zxzqg7q7h3encmjp2p",
            "bc1qmc2ydnj6ykdar9fzlnelk6wt3ej040cf7ujard",
            "bc1qgntdfc5xa2pw506jegwgwkhm7dlrd3c7mjnjck",
            "bc1q53m8w47p9n07tzavjfhrtfzqf95054gx0wlt2g",
            "bc1qn5xr00mwd43xtfv406d06lsqqyah5eauxyp6va",
            "bc1q02pr36v0eqwkess59gwdwtju4r9rzzyx0d8yp4"
        ]
    },
    ethereum: {
        owners: [
            "0xF51710015536957A01f32558402902A2D9c35d82",
            "0xd24400ae8BfEBb18cA49Be86258a3C749cf46853",
            "0x07Ee55aA48Bb72DcC6E9D78256648910De513eca",
            "0xAFCD96e580138CFa2332C632E66308eACD45C5dA",
            "0x61EDCDf5bb737ADffE5043706e7C5bb1f1a56eEA"
        ],
    },
}

module.exports = {
    ...cexExports(config), methodology: 'https://www.gemini.com/trust-center/'
}
Object.defineProperty(module.exports, '_rawConfig', { value: config, enumerable: false })
