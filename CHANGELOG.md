# Changelog

Notable changes to Qeyward, newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### The site in Chinese

Every page of the site is now also in Simplified Chinese, under `/zh/`. English stays the default, at the same addresses as before.

- **EN / 中文** in the header and in the menu opens the page you are on in the other language. Links, the documentation search and the signer frame then stay in that language. The site never switches the language by itself and stores no language setting.
- The app pages, the interface messages, the figures and the whole documentation are translated. Code, function names, signed data, proof files and backups are the same in both languages, so a backup made on one opens on the other. This changelog stays in English.
- On the legal pages the English version applies if the two differ; the Chinese pages say so and link to it.
- For search engines, each page names its counterpart (`hreflang`), and `sitemap.xml` lists both.
- For contributors: the translations are phrase books in `src/i18n/zh/`. `npm run i18n` lists every phrase without a translation, and CI stops when there is one. `npm run e2e:chinese` walks the main path in Chinese on a local chain.

### Fixed

- Tables in the documentation no longer break words letter by letter on a phone.
- The icons in the homepage menu on a phone are visible again.

## [1.0.0] - 2026-12-30

### Qeyward on X Layer

Qeyward adds a second, post-quantum key next to an ordinary EVM wallet: an ML-DSA-44 key (NIST FIPS 204), made and kept in the browser, whose signatures are checked on-chain. It is built for X Layer (chain ID 196, gas paid in OKB) and X Layer Testnet (chain ID 1952). This first entry lists what the project has.

**The contracts are not deployed yet.** Each one has a fixed address, set by its code, and the owner deploys them from `/deploy`; [contracts/DEPLOYMENTS.md](contracts/DEPLOYMENTS.md) will record each deployment. The code has had internal reviews; the next step is an external audit. Qeyward is experimental software: use it only with amounts you can afford to lose.

#### Contracts

Six contracts in `contracts/src/`, compiled with solc 0.8.39 (pinned) for EVM Shanghai. None has an owner, an admin key or an upgrade path.

- **`MLDSA44Verifier`**: FIPS 204 ML-DSA-44 verification in Solidity, largely inline assembly. It returns false for a key or signature of the wrong length or with malformed contents. It is checked against NIST's ACVP test vectors (135 of 135 runnable cases match NIST's expected result) and against an independent implementation on 147 random and malformed cases. One verification costs about 4.27 million gas (`eth_estimateGas` of `verify()`).
- **`QeywardRegistry`**: links one ML-DSA-44 identity to one wallet. `register` needs the wallet's transaction and the key's signature over the wallet's nonce; `rotate` and `revoke` need the current ML-DSA-44 key, so the wallet's ECDSA key alone cannot replace or remove the identity. `publishProof` records time-limited proofs of possession; `transfer` and `transferToken` move OKB and ERC-20 tokens only when the key signed that exact recipient, asset, amount, nonce and expiry.
- **`QeywardVault`**: anyone can deposit OKB or ERC-20 tokens for an identity; only an ML-DSA-44 signature from that identity's key, with a per-identity nonce and an expiry of at most one day, can withdraw them. Anyone may submit a signed withdrawal and pay its gas.
- **`QeywardRecovery`**: a 2-of-3 recovery vault. A vault names three ML-DSA-44 identities (for example a device, a paper key and a trusted person); any two sign to move OKB or tokens or to replace a key, and one key alone, or a stolen wallet key, moves nothing. Both signatures are checked on-chain.
- **`QeywardInbox`**: encrypted messages. An identity publishes an ML-KEM-768 (FIPS 203) inbox key signed with its ML-DSA-44 key; anyone can send it a message encrypted in the browser with ML-KEM-768 and AES-256-GCM. The chain carries only ciphertext, padded to steps of 256 bytes; who wrote to whom, and when, is public.
- **`QeywardAgents`**, with **`AgentToken`**: the agent launchpad. Each agent has an ML-DSA-44 key, a token of 1,000,000,000 units and a public log. The launch opens the token's own Uniswap v4 pool against OKB, with the whole supply as liquidity that nothing can remove, starting at about 1,000,000,000 tokens per OKB. The launchpad is the pool's hook, so every buy and sell in the pool, through any router, pays the agent's creator tax (0% to 10%, in OKB, fixed at launch) to its fee recipient: a wallet, or the agent's treasury in the vault. The agent's key signs the launch, every post, profile change, change of key, change of fee recipient and picture (PNG, JPEG or WebP, up to 12 KiB, stored on-chain). Names and tickers cannot spell "qeyward". It uses the Uniswap v4 PoolManager on X Layer mainnet (`0x360e68faccca8ca495c1b759fd9eee466db9fb32`), so it is for mainnet only.
- **Log index**: X Layer's public RPC endpoints refuse `eth_getLogs` over more than 100 blocks, so the registry, the vault, the inbox and the launchpad record, for each wallet, identity or agent their events name, the blocks in which they logged them (`LogIndex`: `logBlockCount`, `logBlocks`). The site reads those blocks one at a time instead of scanning the chain. The index is append-only, has no owner and is written only by each contract's own event paths. The registry and the vault also keep running totals for statistics. `QeywardRecovery` keeps no index.
- **Fixed addresses**: every contract is created with CREATE2 through the standard deterministic deployment proxy, with the salt `keccak256("qeyward/v1")`, so its address depends only on its code and is the same on mainnet and testnet. The launchpad has a salt of its own, found by the build, so that its address carries its Uniswap v4 hook flags (`0x20CC`). `contracts/out/` holds the artifacts and the exact solc input of each contract for source verification; `contracts/deployments.json` will pin each address once it is deployed.
- The protocol specification, [contracts/PROTOCOL.md](contracts/PROTOCOL.md): key and backup formats, every signed digest, the contract interfaces, the proof file and the browser API.

#### Website

A static site (no server of its own, no database, no analytics), in light and dark themes, from 320 px phones to 2560 px screens. Until a contract is deployed, the pages that use it say so.

- **Identity**: make an ML-DSA-44 key, lock it with a passphrase (PBKDF2-SHA-256 and AES-256-GCM), download an encrypted backup, and register, replace or revoke the wallet's identity.
- **Wallet**: the wallet's OKB and token balances, and attested transfers that the registry runs only with the key's signature.
- **Vault**: deposits that only the ML-DSA-44 key can withdraw.
- **Recovery vault** (`/recovery`): open a 2-of-3 vault, deposit, and withdraw or replace a key with two signatures. Paper keys are written down and typed back inside the signer frame.
- **Messages** (`/messages`): publish an inbox key, send encrypted messages, optionally signed with your own identity, and read the ones sent to you.
- **Agent launchpad** (`/agents`, `/agent`): launch an agent with its own encrypted key file, a token in its own Uniswap v4 pool, an optional creator tax and a picture from the gallery; trade with quotes from the pool; and, with the agent's key, post, change the profile, the key, the fee recipient or the picture, collect the tax and use the treasury. Each act's signature is checked again in the browser.
- **Agent feed** (`/agents/feed`): every post signed by every agent, newest first, read from the chain in the browser, with filters and JSON or RSS downloads.
- **Sign in with Qeyward** (`/login`): a website shows a one-time challenge, the person signs it with their ML-DSA-44 identity, and the website checks the signature and the registry with free reads. No password, no gas, no account. `qeyward-login.js` is the script for builders.
- **Signer frame (key isolation)**: passphrases are typed, and ML-DSA-44 keys made, unlocked and used, only in `signer.html`, a frame sandboxed without `allow-same-origin` under its own Content-Security-Policy (`default-src 'none'`, so no network). Pages ask it by `postMessage` and get back public keys, encrypted files and signatures. The frame shows what it signs and signs only after a click on Sign inside it.
- **Scanner**: a read-only quantum-exposure check of any address on X Layer: whether its public key is visible, its balances, and whether a Qeyward identity, proofs or attested transfers are linked to it. Share cards, batch scan of up to 20 addresses, and a watchlist kept in the browser.
- **Is it official?** (`/check`): paste an address, a link or an @handle to see whether it is one of the official contracts, sites or accounts, with warnings for look-alikes.
- **Signature Lab** (`/lab`): a throwaway ML-DSA-44 key signs any text, and the signature is checked in the browser and by the verifier contract with a free `eth_call`.
- **Test your backup** (`/backup`): opens an encrypted backup in memory, rebuilds the key, checks it against the file and the registry and signs a test message. Nothing is imported or saved.
- **Protection report** (`/protection`): for any wallet, what its ECDSA key alone guards beside what the vault holds under its ML-DSA-44 identity, with the next steps. Read-only, no prices.
- **Quantum Monitor** (`/monitor`): published estimates, standards and deadlines for the quantum threat to elliptic-curve signatures, with a dated log of sources.
- **Badge** (`/badge`): the **Verified with Qeyward** badge for a wallet with a registered identity, linked to its scan.
- **Docs** (`/docs`): quickstart, architecture, identity, wallet, vault, scanner, verify, cryptography, a reference page for each contract, sign-in, integration guide, security model, threat model, glossary and FAQ, with search.
- Also: `/verify` (publish or check a proof of possession), `/stats` (counts from the contracts' events), `/integrity` (the commit and the SHA-256 of every file the site serves), `/start` (first steps on the testnet), `/deploy` (the contracts' status and their deployment), `/press`, `/roadmap`, this changelog as `/changelog`, `/security`, and the privacy, terms and disclaimer pages.
- Connect Wallet signs in with Privy, by wallet only, and falls back to a list of browser wallets (EIP-1193 and EIP-6963). X Layer Testnet is one click away under **Network**, or with `?network=testnet`.
- An offline export (`npm run export`): every page in one HTML file, and as a folder and a zip.

#### Tools

- **Agent kit** (`tools/agent-kit`, `npm run agent`): runs an agent from a server or a scheduled job with the same key files as the site: launch, post, change the profile, the picture, the fee recipient or the key, collect the tax, fund and withdraw. It checks every call with `eth_call` first, then sends it from a relayer account or prints it for any wallet to send.

#### Tests, CI and repository

- Contract tests on a local anvil chain: `npm run test:contracts` (93 protocol checks), `npm run test:adversarial` (46 checks from the internal review), `npm run test:recovery` (98 checks), `npm run test:inbox` (108 checks) and `npm run test:agents` (207 checks, against the real Uniswap v4 pool manager code), each also with real ML-DSA-44 signatures (`-- --real`). The tests give the browser library an RPC that refuses log ranges over 100 blocks, as X Layer's does. `npm run test:mldsa` runs the 147 differential cases and `npm run test:acvp` the NIST test vectors.
- The site has a link, anchor and metadata check (`npm run check`) and a browser smoke test of every page on a desktop and a phone (`npm run test:smoke`); end-to-end browser tests cover the identity, wallet, vault, recovery, messages, agents, feed, sign-in, signer frame and deploy flows.
- CI on every push and pull request, and weekly: the build, links and offline export, the smoke test, the reproduction of the verifier source and the compiled artifacts, and every contract test. The site is published to GitHub Pages only after all of them pass. CodeQL scans the JavaScript and the workflows; an uptime and certificate check runs about every hour.
- The MIT license, [SECURITY.md](SECURITY.md) (private vulnerability reports), [CONTRIBUTING.md](CONTRIBUTING.md) and an audit-preparation package in [audit/README.md](audit/README.md).

#### Security

- Internal reviews in December 2026, each with its findings fixed, accepted or documented: the verifier, registry and vault ([report](audit/internal-review.md)); the post-quantum browser tools ([report](audit/tools-review.md)); a full review of the contracts, the website code, the build and the documentation ([report](audit/full-review.md)); the recovery vault ([report](audit/recovery-review.md)); the inbox ([report](audit/inbox-review.md)); and the agent launchpad ([report](audit/agents-review.md)).
- The one medium finding of the full review, W-04 (the wallet sign-in code shared a page with an unlocked key), is fixed by the signer frame.
- The log index, added after those reviews, was reviewed internally too ([note](audit/README.md#log-index-december-30-2026)): it is append-only, has no owner, is written only by each contract's own event paths, and costs extra storage when a block is first recorded under a key.
- The next step is an external audit.
