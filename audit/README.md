# Audit preparation

This folder is for anyone reviewing the Qeyward contracts, including an external auditor. It says what is in scope, how to rebuild the exact bytecode, how to run every test suite, and what is already known.

**Status:** the contracts are **not deployed yet**, on X Layer (chain ID 196) or X Layer Testnet (1952). Their addresses are fixed by their code through CREATE2 (see [Build and reproduce](#build-and-reproduce)); [`contracts/DEPLOYMENTS.md`](../contracts/DEPLOYMENTS.md) will record each deployment. Their reviews so far are internal, done in December 2026; **the next step is an external audit**. Each report lists its findings and how each was fixed, accepted or documented.

## Contents

| File | What it is |
| --- | --- |
| [`internal-review.md`](internal-review.md) | The internal security review of the verifier, the registry and the vault: scope, method, 14 findings (1 Medium, 2 Low, 11 Informational), Slither triage, what was checked, and section 9, the resolution |
| [`tools-review.md`](tools-review.md) | The internal review of the post-quantum browser tools (Signature Lab, backup test, protection report, Quantum Monitor): 6 Low and 9 Informational findings, each fixed before publication, and the documented limitations. No contract was added or changed |
| [`full-review.md`](full-review.md) | The full internal review of the verifier, registry and vault, the website code, the build and CI, and the documentation. No finding above Informational in the contracts; 1 Medium (fixed later by the signer frame), 9 Low and 9 Informational in all |
| [`agents-review.md`](agents-review.md) | The internal review of the agent launchpad (`QeywardAgents`, a Uniswap v4 pool per agent with the launchpad as the pool's hook, and `AgentToken`) and the Agents pages: 3 Low and 9 Informational findings, each fixed, tested, accepted or documented |
| [`recovery-review.md`](recovery-review.md) | The internal review of the 2-of-3 recovery vault (`QeywardRecovery`) and the Recovery page: 2 Low and 10 Informational findings, each fixed or documented |
| [`inbox-review.md`](inbox-review.md) | The internal review of the post-quantum inbox (`QeywardInbox`: ML-KEM-768 keys signed with ML-DSA-44, encrypted messages) and its browser code: 1 Low and 14 Informational findings, each fixed, accepted or documented |
| [`../contracts/PROTOCOL.md`](../contracts/PROTOCOL.md) | The specification: keys, signed digests, contract interfaces, proof file format, and "Limits and trust assumptions" |
| [`../SECURITY.md`](../SECURITY.md) | How to report a vulnerability |

## Scope

Six contracts, the token each agent gets, one library and the log index the contracts share: 2,996 lines of Solidity.

| File | Lines | Contents |
| --- | ---: | --- |
| `contracts/src/MLDSA44Verifier.sol` | 1,167 | `MLDSA44Verifier`: FIPS 204 ML-DSA-44 verification, largely inline assembly |
| `contracts/src/IMLDSA44Verifier.sol` | 35 | The verifier's interface and the `Qeyward` library (`commitment`, `verify`) |
| `contracts/src/LogIndex.sol` | 42 | `LogIndex`: the blocks in which a contract logged events under each lookup key, for readers whose RPC limits `eth_getLogs` to 100 blocks (see `PROTOCOL.md`) |
| `contracts/src/QeywardRegistry.sol` | 292 | `QeywardRegistry`: identities, proofs of possession, attested transfers |
| `contracts/src/QeywardVault.sol` | 152 | `QeywardVault`: deposits that only the identity's ML-DSA-44 key can withdraw |
| `contracts/src/QeywardRecovery.sol` | 226 | `QeywardRecovery`: vaults held by three ML-DSA-44 keys, any two of which sign |
| `contracts/src/QeywardInbox.sol` | 95 | `QeywardInbox`: ML-KEM-768 inbox keys signed with ML-DSA-44, and encrypted messages |
| `contracts/src/QeywardAgents.sol` | 910 | `QeywardAgents`: the agent launchpad, the hook of each agent's Uniswap v4 pool |
| `contracts/src/AgentToken.sol` | 77 | `AgentToken`: the fixed-supply ERC-20 the launchpad creates for each agent |

`LogIndex.sol`, the index writes in the registry, the vault, the inbox and the launchpad, and the registry's and vault's running totals were added on December 30, 2026, after the internal reviews listed above; see [the log index note](#log-index-december-30-2026).

Print the hashes of the files you review with:

```bash
sha256sum contracts/src/*.sol
```

Closely related, and worth reading alongside:

| File | Why |
| --- | --- |
| `contracts/tools/gen-mldsa44.mjs` | Writes the machine-generated parts of the verifier (Keccak rounds, round constants, zetas, NTT, inverse NTT). CI checks that it reproduces the committed source byte for byte |
| `contracts/compile.mjs` | The compiler settings that fix the bytecode, and therefore the addresses |
| `src/lib/core.js` | The browser library that builds every digest, calldata and inbox message. Its digests and pool constants are tested against the contracts |
| `src/lib/signer.js` | The signer frame, where keys are unlocked and used |
| `scripts/build-core.mjs` | Computes the CREATE2 addresses, including the search for the launchpad's hook salt |
| `contracts/test/vectors/uniswap-v4-pool-manager.json` | The Uniswap v4 PoolManager's runtime code, read from X Layer mainnet, that the launchpad tests run against |

## Log index (December 30, 2026)

X Layer's public RPC endpoints (`rpc.xlayer.tech`, `xlayerrpc.okx.com`) refuse `eth_getLogs` over more than 100 blocks, and the chain makes about one block per second, so the site cannot scan a contract's history. The registry, the vault, the inbox and the launchpad now inherit `LogIndex`: under each value a reader looks their events up by (a wallet, an identity, an agent's number, `ALL_LOGS`), they record the blocks in which they logged an event with that value, and a reader asks for each of those blocks' logs on its own. The keys of each contract are listed in [PROTOCOL.md](../contracts/PROTOCOL.md#log-index-logindex). `QeywardRecovery` is unchanged and keeps no index. The registry also keeps running totals (`registrations`, `rotations`, `revocations`, `proofsPublished`, `transfersAttested`) and the vault keeps `deposits` and `withdrawals`.

The change was reviewed internally. Covered:

- The index is append-only: `_logAt` records the current block once per block per key, and nothing removes or rewrites an entry.
- It has no owner and no function that writes to it from outside: a key can only be written by the contract's own event paths.
- The cost is the extra storage written when a block is first recorded under a key.

The tests give `src/lib/core.js` an RPC that refuses log ranges over 100 blocks, as X Layer's does (`limitedRpc` in `contracts/test/chain.mjs`), and the end-to-end harness refuses them too (`scripts/e2e/harness.cjs`).

## The system in one paragraph

A user creates an ML-DSA-44 (FIPS 204) key in the browser. `QeywardRegistry` links that key to an EVM wallet, once both the wallet (by sending the transaction) and the key (by signing a `Binding` digest) agree. After that, the key can publish proofs of possession and attested OKB and ERC-20 transfers for the wallet, and only the key can replace (`rotate`) or remove (`revoke`) the link. `QeywardVault` holds OKB and tokens per identity, where an identity is `sha256("qeyward:v1:ml-dsa-44:" ‖ publicKey)`, and pays out only against an ML-DSA-44 signature over a `Withdraw` digest. `QeywardRecovery` holds OKB and tokens for three identities and pays out, or replaces one of them, only against signatures from two. `QeywardInbox` records an identity's ML-KEM-768 inbox key against its ML-DSA-44 signature and carries encrypted messages to it. `QeywardAgents` launches agents: each has an identity, an `AgentToken` traded in its own Uniswap v4 pool with locked liquidity, an optional creator tax taken by the launchpad as the pool's hook, and a log of acts signed by the agent's key. All of them call `MLDSA44Verifier`, a FIPS 204 verifier written in inline assembly. There is no owner, admin, upgrade path, pause, `selfdestruct` or `delegatecall` in any contract.

## Build and reproduce

Requirements: Node.js 20.19 or later (`package.json` engines; CI uses 22) and npm.

```bash
npm ci
```

The verifier generator reproduces the committed source:

```bash
node contracts/tools/gen-mldsa44.mjs && git diff --exit-code -- contracts/src
```

The pinned compiler (solc-js 0.8.39 from `package-lock.json`, with the settings in `contracts/compile.mjs`) reproduces the committed artifacts:

```bash
npm run contracts && git diff --exit-code -- contracts/out
```

| Contract | Pipeline | Optimizer runs | EVM | Runtime size |
| --- | --- | ---: | --- | ---: |
| `MLDSA44Verifier` | legacy | 1,000,000 | Shanghai | 14,787 bytes |
| `QeywardRegistry` | via-IR | 200 | Shanghai | 10,451 bytes |
| `QeywardVault` | via-IR | 200 | Shanghai | 4,348 bytes |
| `QeywardRecovery` | via-IR | 200 | Shanghai | 5,354 bytes |
| `QeywardInbox` | via-IR | 200 | Shanghai | 3,713 bytes |
| `QeywardAgents` | via-IR | 200 | Shanghai | 22,904 bytes |
| `AgentToken` (created by `QeywardAgents`) | via-IR | 200 | Shanghai | 1,648 bytes |

The verifier is compiled on its own; every other contract is compiled in one group. The metadata hash and CBOR are turned off, so comments do not change the bytecode.

Print the deterministic addresses:

```bash
node --input-type=module -e 'import {deployments} from "./scripts/build-core.mjs"; for (const c of deployments(process.cwd(), 196).list) console.log(c.contract, c.address)'
```

Every contract is created through the standard deterministic deployment proxy with the salt `keccak256("qeyward/v1")`, except `QeywardAgents`, whose salt is the first one counting up from that salt that gives an address with the Uniswap v4 hook flags `0x20CC` in its lowest 14 bits. The verifier's address is a constructor argument of the registry, the vault, the recovery vault and the inbox, and the verifier's and the vault's addresses are constructor arguments of the launchpad (with the Uniswap v4 PoolManager on X Layer mainnet, `0x360e68faccca8ca495c1b759fd9eee466db9fb32`), so they are part of their addresses. Every address is the same on X Layer mainnet and testnet; the launchpad is for mainnet only, because the pool manager exists there only. The chain ID inside every digest keeps signatures on the two networks apart.

## Run the tests

All suites run on a local [anvil](https://github.com/foundry-rs/foundry) chain (chain ID 196) that each test starts on a free port and stops at the end, and need no network. Install Foundry first, which includes anvil: `curl -L https://foundry.paradigm.xyz | bash`, then `foundryup` (CI uses Foundry v1.5.1). Set `ANVIL` to use an anvil binary that is not on your `PATH`.

| Command | What it checks | Time |
| --- | --- | --- |
| `npm run test:contracts` | 93 protocol checks: first registration, rotation with the current key's approval, revocation signed by the key, proofs, attested OKB and token transfers, `transferCount`, vault deposits and withdrawals, nonces, expiry, replay, the log index, and digests computed by `core.js` against the contracts. Uses a test stand-in for the verifier | a few seconds |
| `npm run test:contracts -- --real` | The same checks with real ML-DSA-44 signatures and the real verifier. Prints gas | a few seconds |
| `npm run test:adversarial` | 46 checks from the internal review: hostile receivers and tokens, replays across functions, chains and contracts, identity takeover with the wallet key alone, nonce and gas griefing, vault accounting fuzzing, malformed verifier input | under a minute |
| `npm run test:adversarial -- --real` | The same with real signatures for every registry and vault test | under a minute |
| `npm run test:recovery` | 98 checks of the recovery vault (`-- --real`: with real ML-DSA-44 signatures) | under a minute |
| `npm run test:inbox` | 108 checks of the inbox and the browser library's encryption (`-- --real`: with real ML-DSA-44 signatures) | under a minute |
| `npm run test:agents` | 207 checks of the agent launchpad against the real code of Uniswap v4's pool manager on X Layer: the pool opened at launch, nobody else opening a pool with the hook, the creator tax in every swap mode (through the launchpad and through a router), partial fills, collection, the signed acts, reentry during a payout, random trades with the solvency checks, and Uniswap's protocol fee switched on (`-- --real`: with real ML-DSA-44 signatures) | under a minute |
| `npm run test:mldsa` | Differential test of the Solidity verifier against an independent implementation on 147 cases: valid signatures, flipped bytes, wrong lengths, malformed hints, the z bound. Prints its seed; set `MLDSA_SEED` to replay a run | under a minute |
| `npm run test:acvp` | Known-answer test of the Solidity verifier against NIST's ACVP test vectors for ML-DSA-44 (sigVer and sigGen, ACVP-Server v1.1.0.44): 135 of 135 runnable cases match NIST's expected result. Pure, empty-context cases run on the verifier as compiled; the rest on a test build that takes M' whole. The 45 external-mu cases are not run | seconds |

CI ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)) runs the generator and compiler reproduction checks, `test:contracts`, `test:adversarial`, `test:recovery`, `test:inbox` and `test:agents` (the last three in both modes), the agent kit test, `test:mldsa` and `test:acvp` on every push and pull request, and weekly. The site is published only after all of them pass.

For a local chain with the contracts at their addresses, run `npm run chain` (port 8545).

## Gas

Measured with the real verifier on a local chain by the tests (`--real`), with the log index in place, on December 30, 2026. The first record under a new key writes new storage, so the first call for a key costs more than later ones. Figures move by a few thousand gas from run to run because each run signs with new keys.

| Call | Gas |
| --- | ---: |
| One `verify` (`eth_estimateGas`) | about 4.27 million |
| `register` | 5,508,615 |
| `rotate` | 8,845,817 |
| `revoke` | 4,352,893 |
| `publishProof` | 4,556,141 |
| `transfer` / `transferToken` | 4,526,234 / 4,485,324 |
| vault `deposit` (OKB, first for its keys) | 224,913 |
| vault `withdraw` (OKB / token) | 4,405,175 / 4,379,492 |
| recovery `withdraw` / `replaceKey` | 8,600,246 / 8,565,517 |
| inbox `publishKey` | 5,182,235 |
| inbox message (short unsigned / 52 characters signed / longest signed) | 109,631 / 261,670 / 295,168 |
| agents `launch` / `act` POST | 5,296,721 / 4,357,673 |
| agents `buy` / `sell`, taxed | 203,239 / 146,441 |
| agents `collectFees` (wallet / treasury) | 73,674 / 279,760 |

## Properties a review should confirm

1. **Verifier.** `MLDSA44Verifier.verify(publicKey, message, signature)` returns true exactly when FIPS 204 ML-DSA-44 verification (pure, empty context) accepts. For a well-formed call it never reverts, whatever the key and signature bytes.
2. **Binding.** An identity is linked to a wallet only with both the wallet's transaction and the key's `Binding` signature over the wallet's current nonce.
3. **Key control.** After registration, only the registered key can replace (`rotate`, with an `Unbind` naming the new identity) or remove (`revoke`, with an `Unbind` naming zero) the link. The wallet's ECDSA key alone cannot.
4. **No replay.** Every signature covers the chain ID, the contract address, a per-kind type hash, the wallet or identity, and a nonce (or key version, or act counter) that is consumed on use. Proof, transfer, unbind, withdraw, recovery, inbox key and agent act signatures also carry an expiry.
5. **Vault custody.** Only a signature from the key whose commitment is the identity can move that identity's balance, and only to the signed recipient, asset and amount. In a recovery vault, only signatures from two different keys of the vault can.
6. **Vault solvency.** For each asset, the sum of balances equals `totalHeld`, which is at most what the vault holds, for standard tokens, tokens that return no data, and tokens that take a fee on either side of a transfer. The same holds for the recovery vault.
7. **Launchpad.** The launch liquidity cannot be removed; every swap in an agent's pool pays the agent's creator tax; the launchpad's claims on OKB in the pool manager are never below `totalFees`; the tax goes only to the agent's fee recipient.
8. **No admin.** No address has special rights, and no code path can change the verifier or move funds without a signature.

## Known limits and trust assumptions

These are by design and are listed in [PROTOCOL.md, "Limits and trust assumptions"](../contracts/PROTOCOL.md#limits-and-trust-assumptions):

- A lost ML-DSA-44 key freezes its identity: it can be neither rotated nor revoked.
- Vault identities cannot be rotated. If a vault key leaks, the owner can only race to withdraw first. A recovery vault can replace a key with two signatures.
- Expiries trust the sequencer's `block.timestamp`.
- Degenerate public keys (t1 = 0) can be forged by anyone; honestly generated keys cannot.
- Rebasing tokens are not supported. `TransferAttested.amount` is the signed amount, not what a fee-on-transfer token delivers.
- There is no sweep function, so assets sent to the contracts directly, or deposited for an identity nobody holds, stay there.
- An unpublished proof is a live claim on the wallet nonce until it expires, and anyone holding it can publish it.
- The launchpad trusts Uniswap's pool manager, whose owner can switch on a Uniswap protocol fee of at most 0.1% a swap.

## Suggested focus

- The inline-assembly verifier: decoding, hint unpacking, the z bound, SampleInBall, ExpandA, NTT bounds and the memory map (the internal review's section 8 lists what was checked).
- `rotate` and `revoke` in `QeywardRegistry`: nonce handling, the directory's swap-and-pop bookkeeping, and `walletOf`.
- The balance-difference accounting in `QeywardVault` and `QeywardRecovery` (`withdraw` and `depositToken`).
- The hook callbacks of `QeywardAgents` (`beforeSwap`, `afterSwap`): the tax in each swap mode, and the accounting of ERC-6909 claims.
- Agreement between `src/lib/core.js`, PROTOCOL.md and the contracts.

## Contact

Report security issues privately, as described in [SECURITY.md](../SECURITY.md). Please do not open a public issue.
