<p align="center">
  <a href="https://qeyward.com"><img src=".github/assets/banner.jpg" alt="Qeyward: a second, quantum-safe key for every wallet on X Layer" width="100%"></a>
</p>

<h3 align="center">Post-quantum security infrastructure for X Layer</h3>

<p align="center">
  <a href="https://qeyward.com"><b>Website</b></a> ·
  <a href="https://qeyward.com/docs/">Docs</a> ·
  <a href="https://qeyward.com/docs/quickstart/">Quickstart</a> ·
  <a href="contracts/PROTOCOL.md">Protocol spec</a> ·
  <a href="launch/whitepaper.html">Whitepaper</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="https://qeyward.com/scanner/">Scan a wallet</a> ·
  <a href="https://qeyward.com/deploy/">Contract status</a> ·
  <a href="https://x.com/qeyward">X (@qeyward)</a>
</p>

<p align="center">
  <a href="https://github.com/qeyward/qeyward/actions/workflows/ci.yml"><img src="https://github.com/qeyward/qeyward/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/qeyward/qeyward/actions/workflows/uptime.yml"><img src="https://github.com/qeyward/qeyward/actions/workflows/uptime.yml/badge.svg" alt="Uptime"></a>
  <a href="https://github.com/qeyward/qeyward/actions/workflows/codeql.yml"><img src="https://github.com/qeyward/qeyward/actions/workflows/codeql.yml/badge.svg" alt="CodeQL"></a>
  <img src="https://img.shields.io/badge/signature-ML--DSA--44%20%C2%B7%20FIPS%20204-caeae7?labelColor=0f1a19" alt="ML-DSA-44, NIST FIPS 204">
  <img src="https://img.shields.io/badge/network-X%20Layer%20%C2%B7%20196-caeae7?labelColor=0f1a19" alt="X Layer, chain ID 196">
  <img src="https://img.shields.io/badge/solidity-0.8.39-caeae7?labelColor=0f1a19" alt="Solidity 0.8.39">
  <img src="https://img.shields.io/badge/node-%E2%89%A520.19-caeae7?labelColor=0f1a19" alt="Node.js 20.19 or newer">
  <img src="https://img.shields.io/badge/contracts-not%20deployed%20yet%20%C2%B7%20internal%20review-e0a84a?labelColor=0f1a19" alt="Contracts not deployed yet, internal review">
</p>

---

Ordinary EVM wallets sign with **secp256k1 ECDSA**. A large enough quantum computer running Shor's algorithm could work out an ECDSA private key from its public key, and the public key of every account that has ever sent a transaction can be read back from its signatures.

**Qeyward adds a second key next to your wallet: an ML-DSA-44 key (NIST FIPS 204).** Your browser generates it and keeps it encrypted. Six Solidity contracts for X Layer record that key and check its signatures **on-chain**, so you can:

- prove that a wallet holds a post-quantum key,
- send OKB and ERC-20 tokens only when that key signed the exact transfer,
- keep funds in a vault that **only** the post-quantum key can withdraw, not even the wallet that deposited them, or in a recovery vault that needs two of three such keys,
- receive messages encrypted with ML-KEM-768 (NIST FIPS 203), and
- launch agents whose every post and setting is signed with their own ML-DSA-44 key.

**Status: the contracts are not deployed yet.** Their addresses are already fixed by their code (see [Smart contracts](#smart-contracts)); the project owner deploys them from [/deploy](https://qeyward.com/deploy/), and until then every page that needs a contract says that it is not deployed yet. The code has had internal reviews; the next step is an external audit.

**The site is online at [qeyward.com](https://qeyward.com).** You can also [run it locally](#getting-started).

The site is fully static: no server, no database, no API keys, no analytics of its own. Everything it shows comes from the public X Layer RPC and the contracts themselves.

<p align="center">
  <a href="https://qeyward.com"><img src=".github/assets/hero.jpg" alt="Qeyward homepage" width="100%"></a>
</p>

## Contents

- [Why Qeyward](#why-qeyward)
- [How it works](#how-it-works)
- [Products](#products)
  - [Identity](#qeyward-identity)
  - [Wallet](#qeyward-wallet)
  - [Vault](#qeyward-vault)
  - [Recovery vault](#recovery-vault)
  - [Messages](#messages)
  - [Scanner](#qeyward-scanner)
  - [Agents](#qeyward-agents)
  - [Sign in with Qeyward](#sign-in-with-qeyward)
  - [Verify, Monitor, Docs and more](#verify-monitor-docs-and-more)
- [Protocol flows](#protocol-flows)
- [Cryptography](#cryptography)
- [Smart contracts](#smart-contracts)
- [Security model](#security-model)
- [Design and responsiveness](#design-and-responsiveness)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Testing](#testing)
- [Offline HTML export](#offline-html-export)
- [Deployment: GitHub Pages and qeyward.com](#deployment-github-pages-and-qeywardcom)
- [Project structure](#project-structure)
- [Status and roadmap](#status-and-roadmap)
- [FAQ](#faq)
- [Contributors](#contributors)
- [Contributing](#contributing)
- [Disclaimer](#disclaimer)
- [License](#license)

## Why Qeyward

Nobody knows when a quantum computer able to break elliptic-curve keys will exist. What is known is how large it would need to be, and when standards bodies want quantum-vulnerable signatures gone. These are reference figures of the kind the site's [Monitor](https://qeyward.com/monitor/) page shows, with its sources. They are published estimates and proposed dates, not live measurements of any machine.

| Indicator | Figure | Source |
|---|---|---|
| Breaking a 256-bit elliptic curve (the problem behind ECDSA and Ed25519) | about **2,330 logical qubits** for Shor's algorithm | [Roetteler, Naehrig, Svore & Lauter, 2017](https://arxiv.org/abs/1706.06752) |
| Breaking RSA-2048 in under a week | **fewer than 1 million noisy qubits**, about 20× less than the 2019 estimate of 20 million | [Gidney, 2025](https://arxiv.org/abs/2505.15917) |
| First post-quantum standards | **August 2024**: FIPS 203 (ML-KEM), FIPS 204 (ML-DSA), FIPS 205 (SLH-DSA) | [NIST FIPS 204](https://csrc.nist.gov/pubs/fips/204/final) |
| Proposed transition dates | weakest quantum-vulnerable signatures **deprecated after 2030**, ECDSA and EdDSA **disallowed after 2035** | [NIST IR 8547, initial public draft](https://csrc.nist.gov/pubs/ir/8547/ipd) |

Wallets on X Layer still authorize everything with elliptic-curve keys, and that will not change overnight. Qeyward does not replace your wallet. It adds post-quantum evidence **alongside** it, so that ownership, transfers and custody can be tied to a key that stays secure against quantum attacks.

## How it works

```mermaid
flowchart LR
  subgraph Device["Your device"]
    direction TB
    UI["Qeyward site<br/>static HTML and JavaScript"]
    SIG["Signer frame<br/>sandboxed, no network"]
    KEY["ML-DSA-44 key<br/>encrypted in IndexedDB"]
    WAL["Browser wallet<br/>secp256k1 ECDSA, EIP-1193"]
  end
  subgraph Chain["X Layer, chain ID 196"]
    direction TB
    REG["QeywardRegistry<br/>identities, proofs, attested transfers"]
    VAULT["QeywardVault<br/>post-quantum custody"]
    REC["QeywardRecovery<br/>two of three keys"]
    INB["QeywardInbox<br/>ML-KEM-768 inbox keys, messages"]
    AGT["QeywardAgents<br/>agents, Uniswap v4 pools"]
    VER["MLDSA44Verifier<br/>FIPS 204 verification"]
  end
  PUB["Public RPC"]

  KEY -- "unlocked only here" --> SIG
  SIG -- "signatures over 32-byte digests" --> UI
  UI -- "asks to send transactions" --> WAL
  WAL -- "ECDSA-signed transactions" --> Chain
  REG -- "verify()" --> VER
  VAULT -- "verify()" --> VER
  REC -- "verify()" --> VER
  INB -- "verify()" --> VER
  AGT -- "verify()" --> VER
  UI -- "reads state and events" --> PUB
```

1. **Your browser generates an ML-DSA-44 key.** A 32-byte random seed becomes a key pair. The seed is encrypted with your passphrase (PBKDF2 + AES-256-GCM) and stored in IndexedDB. It never leaves the device, except as a backup file you download yourself.
2. **The key signs a 32-byte digest** that names the chain, the contract and every field of the action (wallet, recipient, asset, amount, nonce, expiry). A signature for one action cannot be reused for another. Passphrases are typed, and keys unlocked and used, only in the signer frame: a sandboxed frame with no network, which shows what it signs.
3. **Your normal wallet sends the transaction.** The ML-DSA-44 public key (1,312 bytes) and signature (2,420 bytes) travel as calldata.
4. **The contract verifies the signature on-chain** with `MLDSA44Verifier`, a Solidity implementation of FIPS 204 verification. If it does not verify, nothing happens.

The full specification (key format, backup format, every signed digest, contract interfaces, proof file and browser API) is in [`contracts/PROTOCOL.md`](contracts/PROTOCOL.md).

## Products

<p align="center">
  <img src=".github/assets/products.jpg" alt="Product explorer on the homepage" width="100%">
</p>

### Qeyward Identity

<p align="center">
  <a href="https://qeyward.com/identity/"><img src=".github/assets/identity.jpg" alt="Qeyward Identity page" width="100%"></a>
</p>

Create a post-quantum identity and link it to your wallet.

- Generate an ML-DSA-44 key in the browser, protected by a passphrase.
- Lock, unlock and download an encrypted backup file. Restore it on another device.
- **Register** the key to your wallet on-chain: the registry checks an ML-DSA-44 signature over a binding digest before it records anything.
- **Publish proofs of possession**: short-lived signed statements, verified and stored on-chain, that anyone can check later.
- Replace or revoke the identity. Both need the current ML-DSA-44 key, so a stolen wallet key alone cannot swap it.

Your identity address looks like `qeyward:v1:ml-dsa-44:<64 hex>`: the SHA-256 commitment of the public key, with a version and scheme prefix.

### Qeyward Wallet

<p align="center">
  <a href="https://qeyward.com/wallet/"><img src=".github/assets/wallet.jpg" alt="Qeyward Wallet page" width="100%"></a>
</p>

Send OKB and ERC-20 tokens with a post-quantum signature attached.

- Your wallet authorizes the transaction with ECDSA as usual. Your ML-DSA-44 key attests to it.
- The registry moves the funds **only** if the ML-DSA-44 signature covers this exact recipient, asset, amount, nonce and expiry.
- Every attested transfer emits a `TransferAttested` event with the digest and signature, so anyone can check it again later.
- Shows your portfolio (OKB and tokens), your identity status and a receive address.

### Qeyward Vault

<p align="center">
  <a href="https://qeyward.com/vault/"><img src=".github/assets/vault.jpg" alt="Qeyward Vault page in the dark theme" width="100%"></a>
</p>

Custody that only the post-quantum key can move.

- Anyone can deposit OKB or ERC-20 tokens into a vault, which is identified by the identity commitment.
- Withdrawals need an ML-DSA-44 signature over the withdraw digest. **The wallet that deposited cannot withdraw on its own.**
- Anyone may submit a signed withdrawal and pay the gas, so even a compromised ECDSA wallet cannot block or redirect it.
- Each withdrawal uses a per-identity nonce and an expiry of at most one day, so a signature cannot be replayed.

### Recovery vault

A vault held by three ML-DSA-44 keys ([/recovery](https://qeyward.com/recovery/)), for example one on this device, one written on paper and one with a trusted person.

- **Any two** sign to move OKB or tokens out, or to replace one of the three keys. One key alone, or a stolen wallet key, moves nothing.
- Both signatures are checked on-chain by `QeywardRecovery`, with a per-vault nonce and an expiry of at most seven days, so the second key holder has time to sign.
- A paper key is the key's seed in 14 groups of 4 characters with a checksum; it is typed back only inside the signer frame.
- Anyone may deposit into a recovery vault, and anyone may submit a withdrawal that two keys signed.

### Messages

Encrypted messages between Qeyward identities ([/messages](https://qeyward.com/messages/)).

- An identity publishes an **ML-KEM-768 inbox key** (FIPS 203) in `QeywardInbox`, signed with its ML-DSA-44 key and checked on-chain, so nobody else can put a key in its name.
- A message is encrypted in the sender's browser with ML-KEM-768 and AES-256-GCM, padded to steps of 256 bytes, and can be signed with the sender's own identity. The recipient's browser decrypts it and checks that signature.
- The chain carries only ciphertext. Who wrote to whom, and when, is public.

### Qeyward Scanner

<p align="center">
  <a href="https://qeyward.com/scanner/"><img src=".github/assets/scanner.jpg" alt="Qeyward Scanner page: the address field, the exposure radar and the six checks" width="100%"></a>
</p>

A read-only quantum-exposure check for any address on X Layer. No wallet connection needed.

- Reads the address's type (account or contract), its transaction count, its OKB balance and, where the block explorer answers, its ERC-20 balances.
- Classifies exposure: has the public key been revealed by a signed transaction? Is a Qeyward identity registered? Are there published proofs or attested transfers?
- Produces a shareable scan card (PNG) and a link that opens the same scan.
- **Batch scan**: up to 20 addresses at once (one per line), with the same checks except the ERC-20 token list, and the results as CSV or JSON.
- **Watchlist**: up to 50 addresses per network, kept in this browser's local storage and never uploaded. **Check all** reads them again and lists what changed since the last check: a first signed transaction, new transactions, an identity registered, rotated or revoked, new attested transfers, a new protection level or balance.

### Qeyward Agents

A launchpad for post-quantum agents ([/agents](https://qeyward.com/agents/)). Each agent is an ML-DSA-44 key with a token, a picture and a public log:

- **Launch.** Make an encrypted agent key file in the browser (or open one), choose a name, a ticker, a profile and a picture from your gallery, set a creator tax, and add an optional first buy. The key signs the launch and the verifier checks it on-chain.
- **Token and pool.** 1,000,000,000 tokens, all in the agent's own Uniswap v4 pool, opened at launch against OKB at about 1,000,000,000 tokens per OKB. The launchpad holds the pool's liquidity and nothing can remove it: it is locked for good. Anyone can buy with OKB and sell back for OKB at any time, on the agent page, with the agent kit or through any Uniswap v4 router, and the pool always holds OKB for sellers. No owner, no mint after launch.
- **Creator tax.** 0% to 10% (up to 1,000 basis points) of every buy and sell, in OKB, fixed for good at launch (the launch buy pays none). The launchpad is the pool's hook, so every swap in the pool pays it, whichever app or router sends it. It is held apart from the pool's liquidity and goes only to the agent's fee recipient: a wallet, which collects it from the agent page, or the agent's own treasury in the Vault. The agent's key can name a new recipient, and the tax still waiting goes with it.
- **Picture.** PNG, JPEG or WebP, picked from the phone's gallery or the computer's files, cropped and shrunk in the browser to fit 12 KiB, and stored on-chain with the agent. Only the agent's key can change or remove it.
- **Log.** Every post, profile change, picture change, change of fee recipient and change of key carries a signature of the agent's key, checked on-chain. The agent page checks each signature again in the browser from the transaction that carried it. The [agent feed](https://qeyward.com/agents/feed/) shows every agent's posts, newest first, as a page, JSON or RSS.
- **Treasury.** The Vault, under the agent's identity: only the agent's key can pay it out.
- **Agent kit.** [`tools/agent-kit`](tools/agent-kit/README.md) runs an agent from a server or a scheduled job with the same key files: launch (with a tax and a picture), post, change the profile, the picture, the fee recipient or the key, collect the tax, fund and withdraw.

Names and tickers cannot spell "qeyward", also not with spaces, punctuation or look-alikes. The launchpad uses the Uniswap v4 pool manager on X Layer mainnet, so it is for mainnet only. See [Agent launchpad](#agent-launchpad).

### Sign in with Qeyward

Websites can let people sign in with their Qeyward identity ([/login](https://qeyward.com/login/)). The website shows a one-time challenge; the person signs it with their ML-DSA-44 key in the signer frame; the website checks the signature with the verifier and the identity with the registry, both with free reads (`eth_call`). No password, no gas, no account. The signed digest names the chain, the registry, the wallet, the identity, the website's origin and the challenge, and is valid for at most ten minutes. `dist/js/qeyward-login.js` (a classic script) and `qeyward-login.mjs` (an ES module, for servers) are the code for builders; the [docs](https://qeyward.com/docs/login/) explain how to use them.

### Verify, Monitor, Docs and more

<p align="center">
  <img src=".github/assets/pages.jpg" alt="Pages of the site" width="100%">
</p>

| Page | What it does |
|---|---|
| [**/verify**](https://qeyward.com/verify/) | Check a public proof file, a transaction hash or an address against the chain: commitment, signature, on-chain record and current registration |
| [**/monitor**](https://qeyward.com/monitor/) | Reference indicators on quantum computing and the post-quantum transition, with sources, and a dated log of standards, policy and research changes (preprints marked) |
| [**/docs**](https://qeyward.com/docs/) | Quickstart, architecture, identity, wallet, vault, scanner, verify, cryptography, a reference page for each contract, sign-in, integration guide, security model, threat model, glossary and FAQ. Searchable |
| [**/stats**](https://qeyward.com/stats/) | Counts for the registry and vault on the network you pick: registered wallets, key rotations, revocations, proofs, attested transfers, vault deposits and withdrawals, and the OKB the vault holds, with the latest events. Counted in the browser from the contracts' events (`eth_getLogs`) and state; there is no indexer |
| [**/integrity**](https://qeyward.com/integrity/) | Verify this site: the commit the site was built from and the SHA-256 of every file it serves (`/integrity.json`). It can download every file again without the cache and compare, and shows the commands to rebuild the site and diff the list. Every script and stylesheet tag also carries a Subresource Integrity hash (`sha384`) |
| [**/start**](https://qeyward.com/start/?network=testnet) | First steps on the testnet: a five-step checklist (create an identity, save the encrypted backup, register, send an attested transfer, make a small vault deposit) that ticks itself off from this browser and the testnet |
| [**/lab**](https://qeyward.com/lab/) | Signature Lab: a throwaway ML-DSA-44 key made in the tab's memory signs any text, and the signature is checked in the browser and by the verifier contract with a free `eth_call`. Change one letter, flip one bit or swap the key, and both checks fail. Compares sizes with ECDSA; downloads and checks signed-message JSON |
| [**/backup**](https://qeyward.com/backup/) | Test your backup: opens an encrypted identity backup in memory with its passphrase, rebuilds the key, checks it against the file and the registry, signs a test message and shows what the vault holds under that identity. Nothing is imported or saved; the key is zeroed after the test |
| [**/protection**](https://qeyward.com/protection/) | Protection report: for any wallet, what its ECDSA key alone guards (the OKB at the address, and whether its public key is visible) beside what the vault holds under its ML-DSA-44 identity, with the next steps ticked from the same reads. Read-only; no prices, no totals |
| [**/deploy**](https://qeyward.com/deploy/) | The six contracts and their status on the network you pick, with their fixed addresses, and their deployment from the owner's wallet (see [Deploying the contracts](#deploying-the-contracts)). The agent launchpad is offered on mainnet only |
| [**/press**](https://qeyward.com/press/) | Press kit: the logo as SVG and PNG, the name, approved descriptions, the protocol contracts, the official links, what not to claim and the link-preview images |
| [**/roadmap**](https://qeyward.com/roadmap/) | What is built, each item with a link that shows it, and what comes next, in order and with no dates: deployment, source verification and an external audit. No price targets or predictions |
| [**/changelog**](https://qeyward.com/changelog/) | This `CHANGELOG.md`, rendered as a page by the build, with a table of contents per version |
| [**/security**](https://qeyward.com/security/) | Where security stands: the internal reviews and their findings, the next step (an external audit), the test counts, no admin keys, how to report a vulnerability privately, the scope, and how visitors can keep themselves safe |
| [**/check**](https://qeyward.com/check/) | Is it official? Paste a contract address, a link or an @handle: it says whether it is one of the official contracts, sites or accounts and flags look-alikes (an address that starts and ends like an official one, a domain one or two letters away, letters from another alphabet). `?q=` fills it in |
| [**/badge**](https://qeyward.com/badge/) | The **Verified with Qeyward** badge (SVG, light and dark) for a wallet with a registered identity, linked to its scan. The page reads the registry and offers the HTML and Markdown code only for a registered wallet |
| **/privacy**, **/terms**, **/disclaimer** | Legal pages, with a table of contents that follows your reading position |

The homepage also explains the cryptography interactively: an exploded view of the protocol layers and a workbench that compares secp256k1, WOTS+, XMSS, ML-DSA and SLH-DSA.

<table>
  <tr>
    <td width="50%"><img src=".github/assets/architecture.jpg" alt="Protocol architecture explorer"></td>
    <td width="50%"><img src=".github/assets/workbench.jpg" alt="Cryptographic workbench"></td>
  </tr>
  <tr>
    <td align="center"><sub>Protocol architecture, layer by layer</sub></td>
    <td align="center"><sub>Cryptographic workbench</sub></td>
  </tr>
</table>

## Protocol flows

### Registering an identity

```mermaid
sequenceDiagram
  autonumber
  actor U as You
  participant B as Browser (Qeyward site)
  participant W as Wallet (ECDSA)
  participant R as QeywardRegistry
  participant V as MLDSA44Verifier
  U->>B: Create identity and choose a passphrase
  B->>B: 32-byte seed to ML-DSA-44 key pair (signer frame)
  B->>B: Encrypt seed (PBKDF2 + AES-256-GCM), store in IndexedDB
  B->>R: Read the wallet's nonce
  B->>B: Binding digest = keccak256(TYPEHASH, chainId, registry, wallet, identity, nonce)
  B->>B: Sign the digest with ML-DSA-44
  B->>W: register(publicKey, signature)
  W->>R: Transaction signed with ECDSA
  R->>V: verify(publicKey, digest, signature)
  V-->>R: true
  R-->>U: IdentityRegistered(wallet, identity, previous)
```

### Withdrawing from the vault

```mermaid
sequenceDiagram
  autonumber
  participant B as Browser (Qeyward site)
  participant S as Any account (pays gas)
  participant VA as QeywardVault
  participant V as MLDSA44Verifier
  B->>B: Unlock the key with your passphrase (signer frame)
  B->>B: Sign the Withdraw digest (asset, to, amount, nonce, expiry)
  B->>S: withdraw(identity, asset, to, amount, expiresAt, publicKey, signature)
  S->>VA: Transaction
  VA->>VA: Check sha256(prefix and publicKey) equals identity
  VA->>V: verify(publicKey, digest, signature)
  V-->>VA: true
  VA->>VA: Increase the identity's nonce
  VA-->>B: Funds sent to the recipient, Withdrawn event
```

### What the key signs

Every signature covers `keccak256(abi.encode(TYPEHASH, chainId, contract, …fields))`:

| Kind | Fields | Used by |
|---|---|---|
| Binding | chainId, registry, wallet, identity, nonce | `QeywardRegistry.register` / `rotate` (signed by the new key) |
| Unbind | chainId, registry, wallet, identity, next, nonce, expiresAt | `QeywardRegistry.rotate` / `revoke` (signed by the current key) |
| Proof of possession | chainId, registry, wallet, identity, nonce, issuedAt, expiresAt | `QeywardRegistry.publishProof` |
| Attested transfer | chainId, registry, wallet, identity, asset, to, amount, nonce, expiresAt | `QeywardRegistry.transfer` / `transferToken` |
| Vault withdrawal | chainId, vault, identity, asset, to, amount, nonce, expiresAt | `QeywardVault.withdraw` |
| Recovery withdrawal | chainId, recovery, vault, asset, to, amount, nonce, expiresAt | `QeywardRecovery.withdraw` (signed by two of the vault's three keys) |
| Recovery key change | chainId, recovery, vault, index, identity, nonce, expiresAt | `QeywardRecovery.replaceKey` (signed by two of the vault's three keys) |
| Inbox key | chainId, inbox, identity, keccak(kemKey), version, expiresAt | `QeywardInbox.publishKey` |
| Inbox message (optional) | chainId, inbox, identity, to, keccak(text) | Inside the encrypted message; checked by the recipient's browser |
| Agent launch | chainId, agents, creator, identity, keccak(name), keccak(symbol), keccak(profile), taxBps, feeTo, keccak(image) | `QeywardAgents.launch` (signed by the agent's key; `creator` must send it) |
| Agent act | chainId, agents, agentId, identity, kind, keccak(data), nonce, expiresAt | `QeywardAgents.act`: a post, a profile change, a change of key, of fee recipient or of picture |
| Sign-in | chainId, registry, wallet, identity, origin, challenge, issuedAt, expiresAt | Websites, with `verify()` read through `eth_call`; nothing is sent to the chain |

`asset` is `address(0)` for OKB. An expiry may be at most one day after the block time when the transaction runs (seven days for the recovery vault). Every accepted signature uses up its nonce and nonces only go up, so no signature works twice. The browser library computes the same digests as the contracts, and the test suites check that they match.

## Cryptography

| Item | Value |
|---|---|
| Signature scheme | **ML-DSA-44** (NIST FIPS 204), pure mode, empty context |
| Key encapsulation (inbox) | **ML-KEM-768** (NIST FIPS 203); the message key comes from HKDF-SHA-256 and the text is sealed with AES-256-GCM |
| Library in the browser | An independent open-source implementation of ML-DSA and ML-KEM, bundled with esbuild into `qeyward-core.js` |
| Seed | 32 random bytes from `crypto.getRandomValues` |
| Public key | 1,312 bytes |
| Signature | 2,420 bytes |
| Identity commitment | `SHA-256("qeyward:v1:ml-dsa-44:" ‖ publicKey)`, 32 bytes |
| Identity address | `qeyward:v1:ml-dsa-44:` + 64 lowercase hex characters |
| Key storage | IndexedDB `qeyward-identity-v1`, store `encrypted-identities`, one entry per wallet |
| Key encryption | PBKDF2-SHA-256 (600,000 iterations, 16-byte salt) → AES-256-GCM. The additional data binds the wallet, identity, public key and creation time |
| On-chain verification | `MLDSA44Verifier`: FIPS 204 verification in Solidity. Returns `false` for a malformed key or signature |

Unlocking re-derives the key pair from the seed and checks that the public key and identity address match before anything is signed.

## Smart contracts

| Contract | Role | Constructor | X Layer (196) | X Layer Testnet (1952) |
|---|---|---|---|---|
| `MLDSA44Verifier` | ML-DSA-44 signature verification (FIPS 204) | none | Not deployed yet | Not deployed yet |
| `QeywardRegistry` | Identities, proofs of possession, attested transfers | verifier | Not deployed yet | Not deployed yet |
| `QeywardVault` | Deposits that only the ML-DSA-44 key can withdraw | verifier | Not deployed yet | Not deployed yet |
| `QeywardRecovery` | Vaults held by three ML-DSA-44 keys, any two of which sign | verifier | Not deployed yet | Not deployed yet |
| `QeywardInbox` | ML-KEM-768 inbox keys signed with ML-DSA-44, and encrypted messages | verifier | Not deployed yet | Not deployed yet |
| `QeywardAgents` | Agent launchpad: a Uniswap v4 pool per agent with locked liquidity, creator tax on every swap, on-chain picture and signed log (creates an `AgentToken` per agent) | verifier, vault, Uniswap v4 pool manager | Not deployed yet | Mainnet only |

**No address is published yet, and none is needed in advance: each one is derived from the contract's code.** Every contract is created with CREATE2 through the standard deterministic deployment proxy, which exists at the same address on X Layer and X Layer Testnet, with the salt `keccak256("qeyward/v1")`. A CREATE2 address depends only on the proxy, the salt and the init code (the bytecode and the constructor arguments), so each contract's address is known before deployment and is the same on mainnet and on the testnet. The sources pin `pragma solidity 0.8.39` and `contracts/compile.mjs` pins the settings, so a rebuild gives the same bytecode and the same addresses. The build writes them to `src/lib/deployments.gen.json`, and `/deploy` shows them. For source verification on an explorer, `contracts/out/<Contract>.input.json` holds the exact solc standard JSON input of each contract.

Once a contract is deployed, its address is pinned in `contracts/deployments.json` (empty for now), and [contracts/DEPLOYMENTS.md](contracts/DEPLOYMENTS.md) records the block, the transaction and the source verification on OKLink and Sourcify. From then on the build refuses to change it silently.

The registry, the vault, the inbox and the launchpad also keep a **log index** (`contracts/src/LogIndex.sol`): for each wallet, identity or agent their events name, the blocks in which they logged those events, read with `logBlockCount` and `logBlocks`. X Layer's public RPC endpoints answer `eth_getLogs` for at most 100 blocks per request, so the site reads those blocks one at a time instead of scanning the chain. The keys are listed in [PROTOCOL.md](contracts/PROTOCOL.md#log-index-logindex).

**No contract has an owner, an admin key or an upgrade path.** The wallet that pays for a deployment gets no rights over the contract.

### Agent launchpad

`QeywardAgents` (`contracts/src/QeywardAgents.sol`, with `AgentToken` in `contracts/src/AgentToken.sol`) launches agents. An ML-DSA-44 key signs a `Qeyward.AgentLaunch` digest naming the wallet that sends the launch, the name, the ticker, the profile, the creator tax, the fee recipient and the picture, and the verifier checks it on-chain. The launch creates the agent's `AgentToken` with CREATE2 (1,000,000,000 tokens, 18 decimals, no owner, mint, fee or pause) and an optional first buy of at most 10% of the supply. An identity belongs to one agent for good.

- **The pool.** Pool key (OKB, the agent token, fee 0, tick spacing 60, the launchpad as hook), in the Uniswap v4 pool manager on X Layer mainnet (`0x360e68faccca8ca495c1b759fd9eee466db9fb32`). The launch opens it at tick 207,240 (about 1,000,000,000 tokens per OKB) and adds one position over ticks −887,220 to 207,240 that holds all but 21,584 base units of the supply: a constant-product curve that prices as if the pool held about 1 OKB more than it does. The position belongs to the launchpad and no function removes or changes it: the liquidity is locked for good.
- **The tax on every swap.** The creator tax, 0 to 1,000 basis points (0% to 10%), is signed into the launch and fixed for good. The hook takes it in OKB in each of Uniswap v4's four swap modes (exact OKB in, exact tokens out, exact tokens in, exact OKB out), so a swap through any router pays the same tax as the launchpad's own `buy` and `sell`; the launch buy pays none. It is held in the pool manager as an ERC-6909 claim of the launchpad, counted per agent, until `collectFees` pays it to the fee recipient: a wallet, which must call it itself, or the agent's treasury in `QeywardVault` (the zero address), which anyone can pay in.
- **Fee recipient and picture.** The agent's key can name a new fee recipient with a FEE_TO act; tax still waiting goes to the new one. The launchpad, the vault and the pool manager cannot be the recipient. The picture is PNG, JPEG or WebP, at most 12,288 bytes, checked by its first bytes (never SVG), stored as the code of a data contract, set at launch or with an IMAGE act and read with `imageOf`.
- **The log.** `act` records a post (up to 1,000 bytes), a profile change (up to 512 bytes), a change of key, of fee recipient or of picture, each signed by the agent's current key over a `Qeyward.AgentAct` digest with the agent's act counter and an expiry of at most one day; anyone can submit it.
- **Quotes.** `quoteBuy` and `quoteSell` simulate a trade in the pool and undo it (call them with `eth_call`); the site and the agent kit set their slippage limits from them. `poolKeyOf`, `poolIdOf` and `poolOf` read the pool.
- **What it trusts.** Uniswap's pool manager holds every pool's OKB and tokens and the uncollected tax. Its owner can name a protocol fee controller, which can set a Uniswap protocol fee of at most 0.1% a swap on any pool; the launchpad cannot refuse it, and the tests check that trades, the tax and payouts still work with it. Anyone can add liquidity to an agent's pool (swaps that use it still pay the tax) or trade the token in another pool, which pays no creator tax.

As a Uniswap v4 hook, the launchpad's address must end in its hook flags (`0x20CC`), so it is the one contract with a salt of its own: the build (`scripts/build-core.mjs`) takes the first salt counting up from the project salt that gives such an address and writes it next to the init code. The address is still fixed by the proxy, the salt and the init code alone, and a rebuild finds the same salt. Its constructor takes the verifier, the vault and the pool manager, and refuses an address without code. The pool manager does not exist on X Layer Testnet, so the launchpad is for mainnet only.

It has had an [internal review](audit/agents-review.md); next is an external audit. `npm run test:agents` runs its 207 checks against the real Uniswap v4 pool manager code, read from X Layer (`-- --real`: with real signatures), and `npm run test:agent-kit` runs the [agent kit](tools/agent-kit/README.md) end to end on a local chain.

### Compiler settings

| Contract | Compiler | Pipeline | Optimizer runs |
|---|---|---|---|
| `QeywardRegistry`, `QeywardVault`, `QeywardRecovery`, `QeywardInbox`, `QeywardAgents` (with `AgentToken`) | solc 0.8.39, EVM Shanghai | via-IR | 200 |
| `MLDSA44Verifier` | solc 0.8.39, EVM Shanghai | legacy | 1,000,000 |

The verifier's tables and unrolled Keccak are generated by `contracts/tools/gen-mldsa44.mjs`, which reproduces the source byte for byte. Runtime size: 14,787 bytes. The compiled artifacts are committed in `contracts/out/`.

### Gas

Measured with the real verifier on a local chain by the tests (`--real`) and by the local chain's deployment, with the log index in place. A first record under a new key (a wallet, an identity, an agent) writes new storage, so the first call for a key costs more than later ones. Each run signs with new random keys, so the figures move by a few thousand gas from run to run:

| Action | Gas |
|---|---|
| One ML-DSA-44 verification (`eth_estimateGas` of `verify()`) | about 4.27 million |
| `register` | 5,508,615 |
| `rotate` (two verifications) | 8,845,817 |
| `revoke` | 4,352,893 |
| `publishProof` | 4,556,141 |
| `transfer` / `transferToken` | 4,526,234 / 4,485,324 |
| Vault `withdraw` (OKB / token) | 4,405,175 / 4,379,492 |
| Vault `deposit` (OKB, the first for its identity and wallet) | 224,913 |
| Deploying the verifier, registry and vault | about 6.57 million (verifier 3.23, registry 2.32, vault 1.02) |
| Recovery `open` / `deposit` | 114,922 / 70,857 |
| Recovery `withdraw` / `replaceKey` (two verifications) | 8,600,246 / 8,565,517 |
| Inbox `publishKey` | 5,182,235 |
| Inbox message: short, unsigned / 52 characters, signed / longest, signed | 109,631 / 261,670 / 295,168 |
| Deploying `QeywardAgents` / `QeywardRecovery` / `QeywardInbox` | 5,043,148 / 1,237,653 / 859,932 |
| Agent `launch` (opens the pool) / with a first buy | 5,296,721 / 5,338,009 |
| Agent `act`: post / picture | 4,357,673 / 4,453,750 |
| Agent taxed `buy` / `sell` | 203,239 / 146,441 |
| Agent taxed swap through a Uniswap v4 router (buy / sell) | 163,914 / 145,772 |
| Agent `collectFees` (to a wallet / to the treasury) | 73,674 / 279,760 |

The fee in OKB depends on the network's gas price when the transaction is sent; the wallet's estimate is the figure to trust.

### Deploying the contracts

<p align="center">
  <img src=".github/assets/deploy.jpg" alt="The /deploy page" width="100%">
</p>

The contracts are not deployed yet. The project owner deploys them from `/deploy`:

1. Open [qeyward.com/deploy/](https://qeyward.com/deploy/) (or `/deploy` on a local build).
2. Pick the network. Start with **Testnet**: its OKB is free from the [X Layer faucet](https://web3.okx.com/xlayer/faucet) and has no value.
3. Connect a wallet that holds a little OKB on that network.
4. Deploy the verifier first, then the registry, the vault, the recovery vault and the inbox. On mainnet, the agent launchpad comes after the verifier and the vault; the page also checks that the Uniswap v4 pool manager is there.

The site checks `eth_getCode` at the fixed addresses and switches its on-chain features on by itself: nothing needs to be rebuilt. Because the deployment proxy exists on both networks, a testnet run is a full rehearsal of the mainnet deployment, at the same addresses. On a local copy of X Layer, deploying used 3,230,350 gas for the verifier, 2,319,370 for the registry, 1,018,996 for the vault, 5,043,148 for the agent launchpad, 1,237,653 for the recovery vault and 859,932 for the inbox. After each deployment, the address, block and transaction, and the source verification on OKLink and Sourcify, go into [contracts/DEPLOYMENTS.md](contracts/DEPLOYMENTS.md), and the address is pinned in `contracts/deployments.json`.

To try the page without a real network, run `npm run chain -- --no-deploy` (a local chain with only the deployment proxy and the Uniswap v4 pool manager) and open `/deploy` on a local build; `npm run e2e:deploy` does the same in a browser.

## Security model

**What stays on your device.** The ML-DSA-44 seed, encrypted with your passphrase. The site never sends it anywhere. There is no Qeyward server to send it to.

**What is public.** Everything on the chain: your wallet address, your ML-DSA-44 public key and identity commitment, every proof, attested transfer, vault and recovery vault movement, every inbox key and every encrypted message (its sender, recipient and time, not its text).

**What Qeyward protects against.** If an attacker someday derives your ECDSA private key, they still cannot:

- withdraw from your Qeyward Vault, because that needs the ML-DSA-44 key;
- withdraw from a recovery vault, because that needs two of its three ML-DSA-44 keys;
- make an attested transfer or publish a proof in your name, because those need the ML-DSA-44 key too;
- replace or remove your registered identity, because every change needs the current ML-DSA-44 key. Your key, in turn, can remove the registration from any account if you stop trusting the wallet;
- publish an inbox key in your name, or post as your agent.

**What it does not protect against.**

- Funds held directly in your ECDSA wallet. Only funds in the vault or a recovery vault are held by post-quantum keys alone.
- Losing both your passphrase and your backup file. Nobody can recover the key for you, and the wallet's registered identity can then never be changed or removed. Your vault is not affected by the registry, but its funds need that key too. A recovery vault survives the loss of one of its three keys.
- Malware or a malicious browser extension on your device while the key is unlocked. Code in the page itself cannot read the key: passphrases are typed, and keys unlocked and used, only in the sandboxed signer frame, which shows what it signs and waits for a click on Sign.
- Bugs in the contracts or the site. **The contracts have had internal reviews; the next step is an external audit.** The internal reviews of December 2026 covered the verifier, registry and vault ([report](audit/internal-review.md)), the post-quantum browser tools ([report](audit/tools-review.md)), the contracts, the site and the build together ([report](audit/full-review.md)), the recovery vault ([report](audit/recovery-review.md)), the inbox ([report](audit/inbox-review.md)) and the agent launchpad ([report](audit/agents-review.md)). Keep amounts small.

**Signing in with Privy.** Connecting goes through [Privy](https://www.privy.io/), with a wallet you already have; sign-in is by wallet only. The wallet keeps its own key and Privy only checks a sign-in message. The ML-DSA-44 key is generated and kept on your device as before, and the vault still needs it.

**Privacy.** The site adds no analytics or tracking of its own. It talks to the public X Layer RPC, the block explorer (for some Scanner details) and your wallet. Privy's sign-in code (served from this site) loads only when you choose **Connect Wallet** or when a page restores an earlier Privy session. It then contacts Privy, sends Privy's own usage events and error reports, and loads wallet names and logos from WalletConnect. Privy keeps a sign-in account that holds your wallet address. The [privacy page](https://qeyward.com/privacy/) lists every request and what is stored in your browser.

The full threat model and implementation limitations are in the docs: [Security model](https://qeyward.com/docs/security/), [Threat model](https://qeyward.com/docs/security/threat-model/), [Limitations](https://qeyward.com/docs/security/limitations/).

## Design and responsiveness

<p align="center">
  <img src=".github/assets/mobile.jpg" alt="Qeyward on phones: home, identity, scanner, wallet and the menu" width="100%">
</p>

The layout is built for **320 px phones to 2560 px screens**, in portrait and landscape, in light and dark themes. The automated smoke test (`scripts/e2e/smoke.cjs`, `npm run test:smoke`) opens every page in at least two viewports, 1280 × 800 and 390 × 844, opens and closes the navigation menu, and fails on horizontal overflow, page errors, files that do not load or a menu that does not open.

<p align="center">
  <img src=".github/assets/themes.jpg" alt="The Identity page in the light and dark theme" width="100%">
</p>

- **Light and dark themes**, following the system setting, with a toggle in the header. The colours come from `site.config.json`.
- **3D figures** on every app page, drawn by `public/js/scene3d.js` at the screen's full pixel density. On a device that cannot keep up, they lower the density and frame rate by themselves.
- **A looping 3D video** behind the homepage hero (WebM and MP4, 720p on small screens). It loads only when visible, pauses when off-screen, and is replaced by a still image when the system asks for reduced motion or the browser asks to save data.
- **Reduced motion** is respected everywhere: figures are drawn once, page transitions are instant, smooth scrolling is off.
- **Accessible by default**: semantic HTML, visible focus rings, keyboard navigation, labelled controls.
- **English and Simplified Chinese**: every page is also under `/zh/`, with an EN / 中文 switch in the header. English is the default and the source; see [Languages](#languages). Dates and times are in UTC.
- **Typography**: IBM Plex Mono and Archivo, self-hosted (SIL Open Font License). No external font requests.

## Tech stack

| Layer | Technology |
|---|---|
| Site | Static HTML, CSS and vanilla JavaScript. The one framework is React inside Privy's sign-in, loaded only when you connect |
| Build | A small Node.js build script (`build.mjs`): templates, front matter, theme, sitemap |
| Post-quantum crypto | An independent open-source implementation of ML-DSA-44 and ML-KEM-768, bundled by [esbuild](https://esbuild.github.io/) |
| Browser crypto | Web Crypto API: PBKDF2, AES-256-GCM, SHA-256 |
| Key isolation | `signer.html`, a sandboxed frame with its own Content-Security-Policy (`default-src 'none'`), built by `scripts/build-signer.mjs` |
| Smart contracts | Solidity 0.8.39 compiled with [solc-js](https://github.com/ethereum/solc-js) |
| Local chain and tests | [anvil](https://github.com/foundry-rs/foundry), Foundry's local Ethereum node |
| End-to-end tests | [Playwright](https://playwright.dev/) |
| Sign-in and wallets | [Privy](https://www.privy.io/) ([`@privy-io/react-auth`](https://www.npmjs.com/package/@privy-io/react-auth)): sign-in with a wallet you already have, wallets only. Plain EIP-1193 / EIP-6963 wallet list as the fallback |
| Network | X Layer (chain ID 196) and X Layer Testnet (1952), public RPC; explorer links go to [OKLink](https://www.oklink.com/x-layer) |
| Hosting | GitHub Pages, deployed by GitHub Actions |

## Getting started

You need **Node.js 20.19 or newer** (the ML-DSA library needs it). CI and the deploy use Node.js 22, which `.nvmrc` names.

The contract tests and `npm run chain` also need **anvil**, the local chain from [Foundry](https://github.com/foundry-rs/foundry). Building and serving the site do not. Install Foundry with its official installer, then run `foundryup`, which installs `forge`, `cast`, `anvil` and `chisel`:

```bash
curl -L https://foundry.paradigm.xyz | bash
```

```bash
foundryup
```

The scripts run `anvil` from your `PATH`; set `ANVIL` to the path of the binary to use another one. CI uses Foundry v1.5.1.

```bash
git clone https://github.com/qeyward/qeyward.git qeyward
```

```bash
cd qeyward
```

```bash
npm install
```

```bash
npm run dev
```

This builds the site into `dist/` and serves it at http://localhost:4173.

| Command | What it does |
|---|---|
| `npm run dev` | Build, then serve `dist/` at http://localhost:4173 |
| `npm run build` | Build only |
| `npm start` | Serve an existing `dist/` |
| `npm run export` | Build, then write the offline HTML files to `export/` |
| `npm run contracts` | Compile `contracts/src` into `contracts/out/` |
| `npm test` | `test:contracts`, `test:adversarial`, `test:recovery`, `test:inbox`, then `test:agents` |
| `npm run test:contracts` | Protocol tests on a local anvil chain |
| `npm run test:adversarial` | Attack and edge-case tests from the internal review |
| `npm run test:recovery` | Recovery vault tests |
| `npm run test:inbox` | Inbox tests |
| `npm run test:agents` | Agent launchpad tests, against the Uniswap v4 pool manager's code read from X Layer |
| `npm run test:agent-kit` | The agent kit end to end on a local chain |
| `npm run test:mldsa` | The Solidity verifier against an independent implementation |
| `npm run test:acvp` | The Solidity verifier against NIST's ACVP test vectors |
| `npm run e2e:<flow>` | One flow in a browser against `npm run chain` (build with `node build.mjs --no-privy` first): `identity`, `wallet`, `vault`, `recovery`, `messages`, `agents`, `feed`, `login`, `signer`, `chinese`; `deploy` runs against `npm run chain -- --no-deploy` and deploys every contract from the page |
| `npm run i18n` | Build, then list every phrase of the site that has no Chinese translation, or a translation that is no longer used |
| `npm run agent` | The [agent kit](tools/agent-kit/README.md) (`npm run agent -- help`) |
| `npm run chain` | Local chain with the contracts deployed |

`npm install` is needed once, for the build tools: esbuild bundles the post-quantum library into `dist/js/qeyward-core.js` and Privy's sign-in into `dist/js/privy/`, and solc compiles the contracts. The built site is plain static files, with no server of its own.

### Wallets

**Connect Wallet** opens Privy's sign-in. People pick a wallet they already have: a browser extension, or a phone wallet through WalletConnect; sign-in is by wallet only. The site uses the wallet that signed in, through the same EIP-1193 interface as any browser wallet, and a session is restored on the next visit until the person disconnects.

Privy's code (about 3 MB, split into chunks) is only downloaded when someone presses **Connect Wallet**, or when a page restores an earlier Privy session. If it cannot load, for example behind a strict content blocker, the site falls back to its own list of browser wallets. That list is also what the offline export and pages opened from `file://` use, because Privy needs `https://` or `localhost`. Without Privy, any browser wallet that supports EIP-1193 works; wallets that announce themselves through EIP-6963 are listed by name, and on a phone without a wallet extension the menu offers to open the site inside a wallet app's own browser.

When the wallet is on another network, the site asks it to switch to X Layer, and to add the network first if the wallet does not know it.

## Configuration

Everything brand-, network- and theme-specific lives in [`site.config.json`](site.config.json). Edit it, then rebuild.

| Field | Used for |
|---|---|
| `brand`, `short`, `handle` | Full name (titles, headings, footer), short name ("Qeyward Identity") and the lowercase terminal handle (`qeyward@security:~$`) |
| `tagline` | The line under the brand name |
| `chain`, `chainUrl`, `chainOwner` | The chain's name in the copy, the footer link and the trademark line |
| `chainLogo`, `chainLogoDark` | Optional logo before "Built on …", placed in `public/brand/` |
| `evm` | The main network: `name`, `chainId`, `rpc`, `explorer`, `currency` (X Layer, 196, OKB) |
| `testnet` | Optional second network with the same fields plus `faucet`: X Layer Testnet (chain ID 1952). Visitors switch to it under **Network** in the menu, on the deploy page or with `?network=testnet`; a **Testnet** badge shows in the header while it is on. Remove the field to hide the switch |
| `url` | The public address (`https://qeyward.com`). Makes share links and preview images absolute and adds `og:url`, canonical links, `sitemap.xml` and the GitHub Pages `CNAME` file |
| `privy` | Sign-in: `appId` from the [Privy dashboard](https://dashboard.privy.io/) (25 characters, checked by the build), an optional `clientId`, and `loginMethods`. This site sets `["wallet"]`, so sign-in is by wallet only; an empty list uses the dashboard's settings. With an empty `appId`, Connect Wallet shows the plain browser-wallet list |
| `x` | X profile URL, set to `https://x.com/qeyward`. It adds the X button in the header and menu, an X contact on the legal pages, `twitter:site` and the `sameAs` link in the structured data. When empty, the X button shows "coming soon" |
| `telegram` | Telegram group link (the build only accepts `https://t.me/<name>`), empty for now. It adds the Telegram button in the header and menu, beside X in the home footer, a Telegram row in the official links on `/press`, a Telegram contact on the legal pages and the `sameAs` link in the structured data. When empty, none of these appear |
| `legal` | `entity`, `email` and `jurisdiction` for the Privacy, Terms and Disclaimer pages. Empty fields are fine: with `repo` set, the pages then say the site is run by "the maintainers of the open-source Qeyward project" and give the X profile (when `x` is set), the Telegram group (when `telegram` is set), the GitHub issue tracker and the private vulnerability form as contacts (without `repo`, "the operators of Qeyward" and the X profile and Telegram group, if any), and leave out the governing-law clause |
| `theme` | Light and dark colours: `page`, `surface`, `ink`, `muted`, `border` and `signal`. Written to `css/theme.css` |
| `year` | Copyright year in the footer |

### Languages

The pages in `src/pages` and `src/docs` and the scripts in `public/js` are written in English. The build makes the Chinese site from them: `/zh/` pages, `/js/zh/` scripts, a Chinese signer frame and a Chinese documentation index. The translations are phrase books, `src/i18n/zh/*.json`, that map each English phrase to its Chinese one (`null` keeps the English). In a phrase, `<1>…</1>` and `<2/>` stand for the page's own markup and `{1}` for a value a script fills in; keep each of them once.

After changing any text, run `npm run i18n`. It fails and lists the phrases that have no translation, and translations that nothing uses. In a script, `/*en*/` before a string keeps it in English and `/*tr*/` marks a short string to translate. `scripts/i18n.mjs` explains the rules.

### Brand assets

| File | Used for |
|---|---|
| `public/brand/logo-mark.svg` | Logo and favicon |
| `public/brand/app-icon.svg` | Edge-to-edge mark for home-screen icons |
| `public/brand/og.png` | Link-preview image (1200×630) for the home page, the legal pages and the 404 page |
| `public/brand/og/<page>.png`, `og/alt.json` | A preview for app pages (Identity, Wallet, Vault, Scanner, Verify, Monitor, Deploy, Stats, Integrity, Start, Lab, Backup, Protection, Agents, Agent) and one for all documentation pages, with their alt text. The build picks the file that matches the first part of a page's address |
| `public/brand/badge/verified-dark.svg`, `verified-light.svg` | The **Verified with Qeyward** badge (196 × 36), made on `/badge` and embedded by others with a link to the wallet's scan |
| `public/brand/apple-touch-icon.png`, `icon-512.png` | App icons |
| `public/brand/hero-loop.webm`, `hero-loop.mp4` | 1920×1080 hero video for desktop |
| `public/brand/hero-loop-720.mp4` | 1280×720 hero video for screens up to 900 px wide |
| `public/brand/hero-poster.jpg` | First frame, shown until the video plays |

The link-preview images and app icons are drawn by `node build.mjs && node scripts/og-image.mjs` (needs Playwright) with the site's own fonts and 3D figures. Run it again after changing the logo, brand or colours, then build again. Each page's title, line of text and figure are listed in `PAGES` at the top of the script.

The whitepaper and one-pager are written in HTML in `launch/` (`whitepaper.html`, `one-pager.html`) and rendered to A4 PDF by `node scripts/launch-pdf.mjs` (needs Playwright), with the same fonts and no network access. Edit the HTML, run the script again and commit both files. They are not part of the website build.

The promo video (43 seconds, 1920×1080, no audio) is `launch/promo.html` rendered frame by frame by `node build.mjs && node scripts/launch-video.mjs` (needs Playwright and ffmpeg). The script first screenshots the built site, then draws every frame with the site's own fonts and 3D figures. Its only network request is the Scanner's read of the public RPC.

## Testing

| Command | Checks |
|---|---|
| `npm run test:contracts` | **93 checks** on a local anvil chain that the test starts and stops: registration, replacement with the previous key's approval, revocation signed by the key, proofs, attested OKB and ERC-20 transfers, vault deposits and withdrawals, nonces, expiry, replay and the log index. Also checks that the browser library computes the same digests as the contracts, and reads events through an RPC that refuses log ranges over 100 blocks, as X Layer's does. Add `-- --real` to use the real verifier instead of a test stand-in |
| `npm run test:adversarial` | **46 checks** from the [internal review](audit/internal-review.md): hostile receivers and tokens (reentrant, fee-on-transfer, no-return, rebasing, hooks), replays across functions, chains and contracts, identity takeover attempts with the wallet key alone, nonce and gas griefing, and malformed verifier input. `-- --real` signs every registry and vault test with real ML-DSA-44 keys (under a minute) |
| `npm run test:recovery` | **98 checks** of the recovery vault: opening, deposits, withdrawals and key changes with two of three keys, refused single keys, duplicates, replays, expiry and hostile tokens and receivers. `-- --real` uses real ML-DSA-44 signatures |
| `npm run test:inbox` | **108 checks** of the inbox: signed key publication, versions, take-down, message sizes, stale versions and the browser library's encryption round trip. `-- --real` uses real ML-DSA-44 signatures |
| `npm run test:agents` | **207 checks** of the agent launchpad on a local chain with the real Uniswap v4 pool manager code: launch, the pool and its locked liquidity, trades through the launchpad and through a test router in all four swap modes, the creator tax, payouts, signed acts, pictures and the log index. `-- --real` uses real ML-DSA-44 signatures |
| `npm run test:mldsa` | The Solidity verifier against an independent implementation on **147 cases**: valid signatures for random keys and message lengths, flipped bytes, wrong lengths, malformed hints and the z bound. Takes under a minute. Set `MLDSA_SEED` to repeat a run |
| `npm run test:acvp` | The Solidity verifier against **NIST's ACVP test vectors** for ML-DSA-44 (FIPS 204 sigVer and sigGen, [ACVP-Server](https://github.com/usnistgov/ACVP-Server) v1.1.0.44, pinned in `contracts/test/vectors/`): **135 of 135 runnable cases** match NIST's expected result. sigVer cases are valid signatures and signatures with a modified message, z, hint or commitment; sigGen cases are signatures NIST's reference produced. The cases with pure ML-DSA and an empty context run on the verifier exactly as compiled; contexts, pre-hash and the internal interface run on a test build of the same source that takes M' whole (two lines differ). The 45 cases that supply mu directly are not run: the verifier always computes mu itself. Takes seconds |
| `npm run test:agent-kit` | The agent kit end to end on a local chain, as separate processes, with real signatures |
| `npm run check` | After a build: every internal link, script, image and `#anchor` in `dist/` resolves, no template text is left, every page has a title, description, canonical link and preview image, and `sitemap.xml` matches the pages |
| `npm run test:smoke` | After a build: opens all pages in Chromium on a desktop (light theme) and a phone (dark theme), with requests to other sites blocked, and opens and closes the navigation menu on both. Fails on an uncaught error, a file that does not load, a page wider than the screen or a menu that does not open. Needs Playwright (`npm i --no-save playwright && npx playwright install chromium`) |
| `npm run chain` | A local anvil chain on port 8545 (chain ID 196) with the deployment proxy and the Uniswap v4 pool manager at their real addresses, the contracts deployed through the proxy at theirs, and funded test accounts (anvil's default accounts). Set `evm.rpc` to `http://127.0.0.1:8545` to use it. `--fast-verifier` installs a verifier that accepts everything, for quick UI work. `--no-deploy` installs only the proxy and the pool manager, to try `/deploy` |

The contract tests, the verifier tests and `npm run chain` run on anvil (see [Getting started](#getting-started)). Each test run starts its own anvil on a free port (`ANVIL_PORT` picks one) and stops it at the end; `scripts/anvil.mjs` starts it and fails with install instructions when anvil is missing.

The [CI](.github/workflows/ci.yml) workflow runs on every push and pull request, and weekly: the site build, the check that every phrase is translated, links and offline export, the smoke test, the reproduction of the verifier source by `contracts/tools/gen-mldsa44.mjs` and of `contracts/out/` by the pinned compiler, byte for byte, `test:contracts`, `test:adversarial`, the recovery, inbox and launchpad tests (each with the mock verifier and with `-- --real`), the agent kit test, `test:mldsa` and `test:acvp`. The [CodeQL](.github/workflows/codeql.yml) workflow scans the JavaScript and the workflow files for security problems on pushes to `main`, on pull requests to `main` and weekly; its results are under **Security → Code scanning**.

`scripts/e2e/harness.cjs` provides Playwright helpers for the end-to-end tests against the local chain: it routes the public RPC to the local node and announces a test wallet through EIP-6963.

## Offline HTML export

```bash
npm run export
```

| Output in `export/` | What it is |
|---|---|
| `qeyward.html` | **Every page in one file**, with CSS, fonts, logo and scripts inside. Works on phones: send it, download it and open it. Every link and the Back button work inside the file |
| `qeyward-html/` | Every page as a plain `.html` file with relative links. Double-click `index.html` on a computer, or upload the folder to any host |
| `qeyward-html.zip` | The same folder, zipped |

Keys are made, unlocked and used only in the signer frame (`signer.html`), which answers only pages from qeyward.com or `localhost`. The folder carries the frame, so key steps work when the folder is served on `localhost` (for example `npx serve qeyward-html`); opened from `file://`, from another host or as the single file, the pages can be read but the frame refuses key steps.

The export is built without Privy (`node build.mjs --no-privy`), because Privy only runs on `https://` or `localhost`; its Connect Wallet button lists browser wallets instead, and its privacy page says so. Wallet extensions do not run on `file://` pages in most browsers either. To connect a wallet, serve the site over HTTP or HTTPS. `npm run export` leaves the Privy-free build in `dist/`, so run `npm run build` again before serving the full site.

## Deployment: GitHub Pages and qeyward.com

The site deploys itself. On every push to `main`, the [CI](.github/workflows/ci.yml) workflow runs the site checks, the browser smoke test and the contract tests. Only when all of them pass does it build `dist/` and publish it to GitHub Pages, so a failing check never reaches the published site. To publish again by hand, run the CI workflow on `main` from the Actions tab: it runs every check before it publishes.

The domain `qeyward.com` is set up this way:

### 1. Turn on GitHub Pages

In the repository, open **Settings → Pages**:

1. **Source**: GitHub Actions.
2. **Custom domain**: `qeyward.com`, then **Save**.
3. When the DNS check passes, tick **Enforce HTTPS**.

### 2. Add the DNS records

At the registrar or DNS provider for `qeyward.com`, add these records. Remove any other `A`, `AAAA` or `CNAME` records on `@` and `www` first, such as a registrar's parking page.

| Type | Name (host) | Value |
|---|---|---|
| `A` | `@` | `185.199.108.153` |
| `A` | `@` | `185.199.109.153` |
| `A` | `@` | `185.199.110.153` |
| `A` | `@` | `185.199.111.153` |
| `AAAA` | `@` | `2606:50c0:8000::153` |
| `AAAA` | `@` | `2606:50c0:8001::153` |
| `AAAA` | `@` | `2606:50c0:8002::153` |
| `AAAA` | `@` | `2606:50c0:8003::153` |
| `CNAME` | `www` | `qeyward.github.io` |

With these records, both `qeyward.com` and `www.qeyward.com` serve the site, and `www` redirects to the apex. DNS changes can take from a few minutes to 24 hours to spread. GitHub issues the HTTPS certificate once they have.

To check the records from a terminal:

```bash
dig qeyward.com +noall +answer
```

```bash
dig www.qeyward.com +noall +answer
```

**Recommended: verify the domain.** In your GitHub account settings, under **Pages → Add a domain**, GitHub gives you a `TXT` record to add. Verifying stops anyone else from pointing a GitHub Pages site at `qeyward.com` or its subdomains.

### 3. Allow the domain in Privy

In the [Privy dashboard](https://dashboard.privy.io/), open the app, then **Configuration → App settings → Domains**, and add `https://qeyward.com` and `https://www.qeyward.com`. Once domains are listed, Privy refuses sign-in from pages on any other origin, so also add `http://localhost:4173` if you test locally with the same app, or use a separate Privy app for development.

### 4. Uptime and certificate check

The [Uptime](.github/workflows/uptime.yml) workflow runs `scripts/uptime.mjs` about every hour (GitHub may delay or skip scheduled runs). It checks that every page in the sitemap returns 200 with the site's HTML, that `robots.txt`, `favicon.ico`, the web manifest, the preview image and `site.js` load, that an unknown address returns 404, that `http://` and `www` redirect to `https://qeyward.com`, that the TLS certificate is trusted, covers the domain and has at least 14 days left, and that every contract pinned in `contracts/deployments.json` has code on its network. Each request is tried up to three times, five and then ten seconds apart, before it counts as failed; an answer with a 5xx status is tried again the same way, as GitHub Pages sometimes answers one request with a passing 503.

When a check fails, the run fails and an issue labelled `uptime` is opened with the report, which notifies everyone who watches the repository. (For a scheduled run, GitHub emails the failed run only to the account that last changed its schedule.) While it stays open, a comment is added only when the set of failing checks changes. The workflow closes the issue once every check passes again. Run the same check from a terminal with `node scripts/uptime.mjs`.

GitHub pauses scheduled workflows in a public repository after 60 days without activity. If that happens, turn it back on under **Actions → Uptime → Enable workflow**.

### 5. Search engines

Once the domain serves the site, register it in Google Search Console and Bing Webmaster Tools, both reading `https://qeyward.com/sitemap.xml`. Bing, Yandex, Seznam, Naver and other engines that take [IndexNow](https://www.indexnow.org/) can also be told about changed pages straight away. The key is the file `public/<key>.txt`, whose content is the key; the build copies it to the site root, which proves that the request comes from whoever controls the site. The key is public by design and only lets someone ask for this site's pages to be crawled again.

After a deploy that changed pages, run `npm run indexnow` to submit every URL in the published sitemap, or `npm run indexnow -- <url> ...` for chosen pages. It checks that the key file is reachable first; `-- --dry-run` prints the request without sending it. There is no need to run it for every commit.

### Other hosts

`dist/` is a plain static folder, so any static host works as well (Vercel, Netlify, Cloudflare Pages, S3, nginx). Pages use clean URLs: `/identity` resolves to `/identity/index.html`. The build also writes `404.html`, `robots.txt`, `site.webmanifest`, `sitemap.xml`, `CNAME` and `.nojekyll`. Hosts other than GitHub Pages ignore the last two.

## Project structure

```
.github/
  workflows/ci.yml        tests: site, links, every page in a browser, contracts; then deploys main to Pages
  workflows/contributors.yml  refreshes the contributor list in this README
  workflows/uptime.yml    check of the published site, its certificate and the pinned contracts, about every hour
  workflows/codeql.yml    CodeQL code scanning of the JavaScript and the workflows
  dependabot.yml          monthly dependency update pull requests
  ISSUE_TEMPLATE/config.yml  sends security reports to the private advisory form
  pull_request_template.md   what changed and how it was tested
  assets/                 images used in this README
audit/
  README.md               audit-preparation package: scope, build, tests, known issues
  internal-review.md      internal review of the verifier, registry and vault
  tools-review.md         internal review of the post-quantum browser tools
  full-review.md          full internal review of the contracts, site, build and documentation
  recovery-review.md      internal review of QeywardRecovery and the Recovery page
  inbox-review.md         internal review of QeywardInbox and the Messages page
  agents-review.md        internal review of QeywardAgents, AgentToken and the Agents pages
launch/
  whitepaper.html         whitepaper, rendered to PDF by scripts/launch-pdf.mjs
  one-pager.html          one-page summary
  print.css, assets/      shared print styles and cover art
  promo.html              promo video, rendered to MP4 by scripts/launch-video.mjs
contracts/
  src/                    MLDSA44Verifier, QeywardRegistry, QeywardVault, QeywardRecovery, QeywardInbox,
                          QeywardAgents, AgentToken, LogIndex (+ interface and the Qeyward library)
  out/                    compiled artifacts (ABI + bytecode) and the solc input used to verify source
  test/                   protocol, adversarial, recovery, inbox, agents and verifier tests, chain.mjs (local anvil chain),
                          *.sol.txt test contracts (mock verifier, hostile tokens and receivers), vectors/ (NIST ACVP, Uniswap v4)
  tools/gen-mldsa44.mjs   generates the verifier's tables and Keccak
  compile.mjs             compiles src/ into out/
  deployments.json        deployed addresses, pinned after deployment (empty until then)
  PROTOCOL.md             protocol specification
  DEPLOYMENTS.md          where the contracts are deployed, with checks
public/
  brand/                  logo, icons, preview images (og.png, og/), badge, hero video
  css/                    stylesheets
  fonts/                  IBM Plex Mono and Archivo (SIL Open Font License)
  js/site.js              header, theme, wallet connection (Privy or browser wallets), RPC helpers
  js/scene3d.js           3D figures
  js/<page>.js            page scripts
  .well-known/security.txt  security contact (RFC 9116)
  favicon.ico             16, 32 and 48 px icon for browsers that do not use the SVG
scripts/
  build-core.mjs          bundles core.js and computes the contract addresses
  build-signer.mjs        builds the sandboxed signer frame
  build-login.mjs         builds Sign in with Qeyward for other websites
  dev-chain.mjs           local chain with the contracts deployed
  anvil.mjs               starts and stops anvil for the tests and dev-chain.mjs
  serve.mjs               local static server
  export.mjs              offline folder, zip and single file
  app-shell.js, app-frame.js  router and page-frame script of the single-file export
  og-image.mjs            link-preview images and app icons
  uptime.mjs              checks the published site: pages, redirects, 404, certificate, pinned contracts
  indexnow.mjs            tells IndexNow search engines (Bing and others) about the pages
  launch-pdf.mjs          renders the whitepaper and one-pager to PDF
  launch-video.mjs        renders the promo video to MP4
  check-site.mjs          checks links, anchors, metadata and the sitemap in dist/
  e2e/harness.cjs         Playwright helpers for end-to-end tests
  e2e/smoke.cjs           opens every page and the menu on a desktop and a phone
  e2e/*.cjs               drive each flow in a browser against the local chain
  e2e/agent-kit.mjs       runs the agent kit end to end
  i18n.mjs                turns the English pages and scripts into another language with its phrase books
  update-contributors.mjs writes the contributor list into this README
  build-privy.mjs         bundles Privy's sign-in into dist/js/privy/
tools/
  agent-kit/              run a post-quantum agent from a server (qeyward-agent.mjs, README.md)
src/
  lib/core.js             browser library: ML-DSA-44, ML-KEM-768, digests, ABI, contract calls
  lib/signer.js           the signer frame: key files, passphrases and signing
  lib/login.js            Sign in with Qeyward for other websites
  lib/deployments.gen.json  contract addresses, written by build-core.mjs
  docs-index.json         search index of the documentation
  pages/*.html            pages (JSON front matter on line 1)
  docs/**/*.html          documentation
  partials/header.html    shared header
  i18n/zh/*.json          phrase books of the Chinese site
  privy/bridge.jsx        mounts Privy and hands its wallet to site.js
build.mjs                 builds src/ + public/ into dist/
site.config.json          brand, network, legal and theme
SECURITY.md               how to report a vulnerability
CHANGELOG.md              what each release contains
CONTRIBUTING.md           how to propose a change and which checks to run
.nvmrc                    Node.js version used by CI and the deploy
LICENSE                   MIT license
```

## Status and roadmap

- [x] Website: identity, wallet, vault, recovery vault, messages, scanner, agents, agent feed, sign-in, verify and the post-quantum tools, with the documentation; light and dark themes, responsive from 320 px to 2560 px
- [x] ML-DSA-44 key generation, encryption, backup and signing in the browser
- [x] Key isolation: passphrases typed, and ML-DSA-44 keys unlocked and used, only in a sandboxed signer frame with no network (fixes W-04 of the [full internal review](audit/full-review.md))
- [x] Six contracts, compiled and tested: `MLDSA44Verifier`, `QeywardRegistry`, `QeywardVault`, `QeywardRecovery`, `QeywardInbox` and `QeywardAgents` (with `AgentToken`)
- [x] The verifier checked against NIST's ACVP test vectors for ML-DSA-44 in CI (135 of 135 runnable cases match NIST's expected result) and against an independent implementation (147 cases)
- [x] Internal reviews of every contract, the browser tools, the site and the build, with every finding fixed, accepted or documented ([audit/](audit/README.md))
- [x] One-click contract deployment page with fixed CREATE2 addresses
- [x] Read-only Scanner with share cards, and proof verification
- [x] Agent feed ([/agents/feed](https://qeyward.com/agents/feed/)) and Sign in with Qeyward ([/login](https://qeyward.com/login/)) for websites
- [x] [Roadmap](https://qeyward.com/roadmap/), [changelog](https://qeyward.com/changelog/), [security](https://qeyward.com/security/), [Is it official?](https://qeyward.com/check/) and the [Verified with Qeyward badge](https://qeyward.com/badge/)
- [x] Offline single-file and folder export
- [x] GitHub Pages deploy on every push to `main`, after every check passes, and an uptime and certificate check about every hour
- [x] Whitepaper, one-pager and promo video sources in `launch/`
- [x] Open-source under the [MIT license](LICENSE)
- [x] X profile: [@qeyward](https://x.com/qeyward)
- [ ] Telegram group
- [x] The domain `qeyward.com` serving the site over HTTPS
- [ ] Contracts deployed on X Layer Testnet, with source verified on OKLink and Sourcify ([record](contracts/DEPLOYMENTS.md))
- [ ] Contracts deployed on X Layer mainnet, at the same addresses, with source verified on OKLink and Sourcify
- [ ] External security audit of the contracts
- [ ] Legal entity, contact email and jurisdiction for the legal pages

## FAQ

**Do I need to move my funds to use Qeyward?**
No. Identity, proofs and attested transfers work with your existing wallet. Only the Vault and the recovery vault hold funds, and only what you deposit.

**Can the Qeyward team access my key or my vault?**
No. The key is generated and stored on your device, and the contracts have no owner, admin key or upgrade path.

**What happens if I lose my passphrase?**
The encrypted key cannot be opened without it. Keep the backup file and the passphrase safe. Funds in a vault can only be withdrawn with the key; a recovery vault needs any two of its three keys.

**Why is a transaction so expensive in gas?**
Verifying a 2,420-byte ML-DSA-44 signature in the EVM takes about 4.27 million gas. The fee in OKB depends on X Layer's gas price at the time; your wallet shows its estimate before you send.

**Do I need a crypto wallet already?**
Yes, for anything that writes to the chain. Sign-in is by wallet only: connect a wallet you already have, and keep a little OKB on X Layer in it to pay for transactions. The Scanner works without one.

**Can I use it now?**
On [qeyward.com](https://qeyward.com) you can use the pages that only read the chain or work in the browser, such as the Scanner and the Monitor. The contracts are not deployed yet, so registering, the vaults, messages and agents wait for the deployment; each page says so.

**Can I try it without real money?**
Yes, once the contracts are on the testnet. Open the menu and choose **Network → Testnet**, or add `?network=testnet` to any address. Testnet OKB comes free from the [X Layer faucet](https://web3.okx.com/xlayer/faucet) and has no value. The contracts will have the same addresses on the testnet as on mainnet (except the agent launchpad, which is for mainnet only).

**Does the Scanner need my wallet?**
No. It only reads public data from the chain.

More answers are in the [FAQ](https://qeyward.com/docs/faq/).

## Contributors

Everyone and everything that has worked on this repository, in three groups: Claude, which co-wrote it, the bots that keep it running, and the people behind it.

<table>
  <tr>
    <th colspan="1" align="center">Co-author</th>
    <th colspan="2" align="center">Bots</th>
    <th colspan="1" align="center">People</th>
  </tr>
  <tr>
    <td align="center" width="25%">
      <a href="https://github.com/claude"><img src="https://avatars.githubusercontent.com/u/81847?v=4&s=144" width="72" alt="claude"><br><b>@claude</b></a><br>
      <sub>Claude, by Anthropic</sub><br>
      <sub>Co-author: site, contracts, tests, docs and design</sub>
    </td>
    <td align="center" width="25%">
      <a href="https://github.com/features/actions"><img src="https://avatars.githubusercontent.com/in/15368?s=120&v=4" width="72" alt="github-actions[bot]"><br><b>github-actions[bot]</b></a><br>
      <sub>Deploys qeyward.com<br>and keeps the list below current</sub>
    </td>
    <td align="center" width="25%">
      <a href="https://docs.github.com/code-security/dependabot"><img src="https://avatars.githubusercontent.com/in/29110?s=120&v=4" width="72" alt="dependabot[bot]"><br><b>dependabot[bot]</b></a><br>
      <sub>Monthly pull requests for<br>npm and Actions updates</sub>
    </td>
    <td align="center" width="25%">
      <a href="https://github.com/qeyward/qeyward"><img src="public/brand/icon-512.png" width="72" alt="Project owner"><br><b>Project owner</b></a><br>
      <sub>Project owner and maintainer</sub>
    </td>
  </tr>
</table>

Commits made with Claude carry a `Co-Authored-By: Claude` trailer, so the history shows which work Claude took part in. dependabot[bot] joins GitHub's contributor count once one of its pull requests is merged. The contract tests run on Foundry's anvil, which is not an npm package. One advisory does reach the site: zod 3.22.4 ([GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5), memory exhaustion when validating oversized collections) is part of the Privy sign-in bundle through WalletConnect, which pins that version. The fix exists only in zod 4.6.6 and later, so it will close with a Privy or WalletConnect update; forcing zod 4 under WalletConnect could break wallet connections.

Everyone who has authored a commit on `main` ([full graph](https://github.com/qeyward/qeyward/graphs/contributors)). github-actions[bot] refreshes this list every Monday through the [Update contributors](.github/workflows/contributors.yml) workflow:

<!-- contributors:start -->
<table>
  <tr>
    <td align="center" width="128"><a href="https://github.com/qeyward"><img src="https://avatars.githubusercontent.com/u/375800933?v=4&amp;s=96" width="64" alt="qeyward"><br><sub><b>qeyward</b></sub></a><br><sub>Maintainer</sub></td>
  </tr>
</table>
<!-- contributors:end -->

### Built on the work of

These people did not commit to this repository, but Qeyward would not exist without their work:

| Who | Work used or cited |
|---|---|
| The [CRYSTALS-Dilithium](https://pq-crystals.org/dilithium/) and [CRYSTALS-Kyber](https://pq-crystals.org/kyber/) teams and [NIST](https://csrc.nist.gov/projects/post-quantum-cryptography) | The schemes standardized as ML-DSA in FIPS 204 and ML-KEM in FIPS 203 |
| The authors of the independent open-source ML-DSA and ML-KEM implementation listed in `package.json` | The post-quantum code used in the browser |
| Martin Roetteler, Michael Naehrig, Krysta M. Svore and Kristin Lauter | [Quantum resource estimates for elliptic-curve discrete logarithms](https://arxiv.org/abs/1706.06752) (2017) |
| Craig Gidney | [How to factor 2048-bit RSA integers with less than a million noisy qubits](https://arxiv.org/abs/2505.15917) (2025) |
| The Uniswap v4 authors | The pool manager that the agent launchpad uses |
| Mike Abbink and Bold Monday, for IBM | [IBM Plex Mono](https://github.com/IBM/plex) |
| Omnibus-Type | [Archivo](https://github.com/Omnibus-Type/Archivo) |
| Evan Wallace | [esbuild](https://esbuild.github.io/) |
| Privy | [`@privy-io/react-auth`](https://www.npmjs.com/package/@privy-io/react-auth), the wallet sign-in |
| The Solidity team | [Solidity and solc-js](https://soliditylang.org/) |

## Contributing

Issues and pull requests are welcome.

1. Fork the repository and create a branch from `main`.
2. Run `npm install`, then `npm run dev` to see your change at http://localhost:4173.
3. If you touch the contracts or `src/lib/core.js`, run `npm run contracts` and `npm test`. For changes to the verifier, also run `npm run test:mldsa` and `npm run test:acvp`. These tests need anvil from Foundry: `curl -L https://foundry.paradigm.xyz | bash`, then `foundryup` (see [Getting started](#getting-started)).
4. Open a pull request that says what changed and how you checked it.

[CONTRIBUTING.md](CONTRIBUTING.md) lists the checks CI runs and how to run them yourself.

By contributing, you agree that your contribution is released under the [MIT license](LICENSE).

Please do not report security issues in a public issue. Open a [private security advisory](https://github.com/qeyward/qeyward/security/advisories/new) instead, as described in [SECURITY.md](SECURITY.md). Auditors can start from [audit/README.md](audit/README.md).

## Disclaimer

Qeyward is experimental software. **The contracts are not deployed yet; they have had internal reviews, and the next step is an external audit.** Nothing on the site or in this repository is financial, investment or legal advice. Use it at your own risk and only with amounts you can afford to lose.

X Layer and OKX are marks of OKX. Qeyward is independent and not affiliated with OKX.

## License

The code in this repository is released under the [MIT license](LICENSE): the site, the scripts, the contracts and their tests. You may use, copy, change and redistribute it, including commercially, as long as the copyright notice and the license text come with it. It comes without any warranty.

The license covers the code, not the Qeyward name and logo, which identify the project and are not licensed for use by other projects.

Third-party work keeps its own license:

- The bundled fonts, IBM Plex Mono and Archivo, are under the SIL Open Font License 1.1.
- The post-quantum library bundled into `dist/js/qeyward-core.js` (an independent open-source implementation of ML-DSA and ML-KEM, listed in `package.json`) is under the MIT license.
- [`@privy-io/react-auth`](https://www.npmjs.com/package/@privy-io/react-auth), bundled into `dist/js/privy/`, is under the Apache License 2.0. It brings in WalletConnect and Reown packages, which are under their own community license terms, and about 190 other packages. None of this code is stored in the repository; `npm run build` adds it to the built site, together with `dist/js/privy/THIRD-PARTY-NOTICES.txt`, which lists every bundled package with its version and license and includes the license and notice files each one ships with.

---

<p align="center">
  <a href="https://qeyward.com"><img src="public/brand/logo-mark.svg" alt="Qeyward" width="44"></a>
  <br>
  <sub><a href="https://qeyward.com">qeyward.com</a></sub>
</p>
