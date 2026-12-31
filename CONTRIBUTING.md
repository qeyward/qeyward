# Contributing

Issues and pull requests are welcome.

## Making a change

1. Fork the repository and create a branch from `main`.
2. Run `npm install`, then `npm run dev` to see your change at http://localhost:4173.
3. If you touch the contracts or `src/lib/core.js`, run `npm run contracts` and `npm test`. For changes to the verifier, also run `npm run test:mldsa` and `npm run test:acvp`. These tests need anvil from Foundry: `curl -L https://foundry.paradigm.xyz | bash`, then `foundryup` (see [Getting started](README.md#getting-started)).
4. Open a pull request that says what changed and how you checked it.

## Checks

CI runs these on every pull request. You can run them yourself first:

| Command | What it checks |
|---|---|
| `npm run build`, then `npm run check` | Every internal link, script, image and `#anchor` in `dist/` resolves, no template text is left, and every page has its metadata |
| `npm run i18n` | Every phrase of the site has its Chinese translation in `src/i18n/zh/` (see [Languages](README.md#languages)). If you do not write Chinese, say so in the pull request |
| `npm run test:smoke` | Opens every page of the built site in a browser, on a desktop and on a phone, and fails on page errors, files that do not load or horizontal overflow. Needs Playwright with Chromium: `npm i --no-save playwright && npx playwright install chromium` |
| `npm test` | The contract tests: `npm run test:contracts`, `npm run test:adversarial`, `npm run test:recovery`, `npm run test:inbox` and `npm run test:agents`. They start a local anvil chain, so they need Foundry (`foundryup`); set `ANVIL` to use an anvil binary that is not on your `PATH`. CI also runs the last three with `-- --real` (real ML-DSA-44 signatures) |
| `npm run test:agent-kit` | The agent kit end to end on a local chain. Also needs anvil |
| `npm run test:mldsa`, `npm run test:acvp` | The ML-DSA-44 verifier against an independent implementation and against NIST's ACVP test vectors, for changes to the verifier. Also needs anvil |
| `npm run contracts` | Recompiles `contracts/src/` with the pinned compiler; CI fails if the result differs from the committed `contracts/out/` |

Never put private keys, seed phrases, API keys or other secrets in a commit, an issue or a pull request.

## License

By contributing, you agree that your contribution is released under the [MIT license](LICENSE).

## Security issues

Please do not report security issues in a public issue. Open a [private security advisory](https://github.com/qeyward/qeyward/security/advisories/new) instead, as described in [SECURITY.md](SECURITY.md). Auditors can start from [audit/README.md](audit/README.md).
