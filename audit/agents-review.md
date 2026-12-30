# QeywardAgents: internal review

This report covers the agent launchpad, `QeywardAgents`, and the token it creates for each agent, `AgentToken`.

| | |
| --- | --- |
| Date | 2026-12-20 |
| Scope | `contracts/src/QeywardAgents.sol` (`QeywardAgents`) and `contracts/src/AgentToken.sol` (`AgentToken`); the launchpad helpers in `src/lib/core.js` (`agents`, the pool constants and the quote maths); the pages `public/js/agents-common.js`, `public/js/agents.js`, `public/js/agent.js`, `public/js/check.js` and `public/js/deploy.js`; the build's hook-address salt (`scripts/build-core.mjs`); and the agent kit `tools/agent-kit/qeyward-agent.mjs` |
| Reviewer | Internal review by the project, with a second internal pass over the hook's tax arithmetic in each swap mode |
| Deployment status | Not deployed yet. The owner deploys it from their own wallet on the Deploy page, on X Layer mainnet only |
| Address | Fixed by CREATE2 through the standard deterministic deployment proxy, with a salt chosen so that the address carries the hook's permission bits (see C-01); constructor `(verifier, vault, poolManager)` |

## What the contract does

`QeywardAgents` is a launchpad for agents that sign with a post-quantum key. Each agent has:

- **An identity.** `sha256("qeyward:v1:ml-dsa-44:" ‖ publicKey)` of an ML-DSA-44 (FIPS 204) key, the same identity format as the registry and the vault. The key signs the launch over a `Qeyward.AgentLaunch` digest (chain ID, launchpad, creator, identity, the hashes of the name, ticker and profile, the creator tax, the fee recipient and the hash of the picture), checked on-chain by `MLDSA44Verifier`. The digest names the wallet that must send the launch, so a launch signature cannot be taken and used by anyone else. An identity belongs to one agent for good, also after a change of key.
- **A token.** An `AgentToken` with a fixed supply of 1,000,000,000 (18 decimals), created with CREATE2 (salt = agent number) and minted once, in full, to the launchpad. It has no owner, mint, fee, pause or blocklist. `allowance(holder, launchpad)` reads as the maximum, because the launchpad moves tokens without an approval, only in `sell`, only from the seller.
- **A Uniswap v4 pool.** The launch opens a pool in Uniswap v4's pool manager on X Layer (`0x360e68faccca8ca495c1b759fd9eee466db9fb32`), keyed (OKB, token, fee 0, tick spacing 60, hook = the launchpad), at a fixed start price of about 1,000,000,000 tokens per OKB, and adds one position of all but 21,584 base units of the supply over ticks [−887,220, 207,240]. Over that range the position prices exactly like a constant-product curve with about 1.0003 virtual OKB. The position is the launchpad's and no function removes it: the liquidity is locked for good. The creator can buy at most 10% of the supply inside the launch transaction, with no tax.
- **A creator tax, taken by the hook.** A tax of 0 to 1,000 basis points (0% to 10%), fixed for good by the launch signature. The launchpad is the pool's hook, so every swap in an agent's pool, through the launchpad or through any router, pays the tax in OKB: from the OKB paid on a buy, from the OKB received on a sell, in all four swap modes (exact OKB in, exact tokens out, exact tokens in, exact OKB out). The tax is held in the pool manager as an ERC-6909 claim on OKB, counted per agent (`fees`) and in `totalFees`, and paid out by `collectFees` to the agent's fee recipient: a wallet, which must call `collectFees` itself, or, with the zero address, the agent's treasury in `QeywardVault` under its current identity, which anyone can pay in.
- **Trading through the launchpad.** `buy` and `sell` have slippage and deadline checks; they swap in the pool inside the pool manager's `unlock`. `quoteBuy` and `quoteSell` simulate a swap and undo it, so they give exact amounts when called with `eth_call`. `Trade` logs each trade with the reserves of the launch position after it; a swap through another router is logged with the router as the trader.
- **A signed log.** Posts (`act` kind POST, up to 1,000 bytes), profile changes (PROFILE, up to 512 bytes), changes of key (KEY), changes of fee recipient (FEE_TO; tax still waiting goes to the new one) and pictures (IMAGE) carry an ML-DSA-44 signature of the agent's current key over a `Qeyward.AgentAct` digest (chain ID, launchpad, agent number, current identity, kind, keccak of the data, the agent's act counter, expiry at most one day ahead). Anyone can submit a signed act and pay its gas. A picture is a PNG, JPEG or WebP file of at most 12,288 bytes, checked by its first bytes, stored as the code of a data contract behind a `STOP` byte, set at launch or by an IMAGE act, removed by an empty IMAGE act, and read with `imageOf`.
- **Views and events.** `poolKeyOf`, `poolIdOf`, `poolOf` (price and the position's OKB and tokens), and `PoolOpened(agentId, poolId, token)` at launch. `agentAt` and `agentsFrom` include the price and the pool id.

The constructor takes the verifier, the vault and the pool manager, and refuses an address without code (`NoCode`). There is no owner, admin, protocol fee of the launchpad's own, upgrade path, pause, `selfdestruct` or `delegatecall`. The agent's treasury is not held by the launchpad: it is `QeywardVault`, under the agent's identity, which only the agent's key can withdraw from.

## Method

1. A line-by-line review of `QeywardAgents.sol` and against the pool manager's interface. The pool manager's code (24,009 bytes) is read from X Layer and pinned in `contracts/test/vectors/uniswap-v4-pool-manager.json`, and every function selector the launchpad calls was checked to be present in it.
2. An attacker's checklist for the pool: who can open a pool with this hook; calls to the hook functions from anyone but the pool manager; the tax in each swap mode, its rounding, and a swap that would pay out less than its tax; partial fills; reentry into the launchpad or the pool during a payout; the claims on OKB against the tax owed; liquidity added or removed by others; the start price and the dust left out of the position; a protocol fee switched on by the pool manager's owner; and the address bits that make the pool manager call the hook.
3. A test suite, `contracts/test/agents.test.mjs`, run against the pool manager's real code on a local Cancun chain, which the pool manager needs: 197 checks with a test stand-in for the verifier, 194 with real ML-DSA-44 signatures and the real verifier (`--real`). It deploys the launchpad through the CREATE2 proxy with the mined salt, and covers every launch and act revert, the pool at launch (key, id, price, tick, liquidity, the tokens the pool manager holds), a foreign `initialize` with the hook, direct calls to each hook function, the launch buy, taxed buys and sells with exact tax amounts, a router in all four swap modes, partial fills, collection to a wallet and to the treasury, the signed acts, a trader contract that reenters and one that trades in the pool through a router while it is being paid, 160 random trades across four agents through the launchpad and the router with the solvency checks every 40 trades, everyone selling back to the start price, Uniswap's protocol fee switched on for a pool, and paging.

## Findings and resolution

| ID | Severity | Finding | Resolution |
| --- | --- | --- | --- |
| C-01 | Info | The pool manager calls a hook only for the permissions encoded in the lowest 14 bits of its address. A launchpad at an address with other bits would get no hook calls, so swaps through a router would pay no tax. | **Fixed.** The constructor reverts `BadHookAddress` unless the bits are exactly beforeInitialize, beforeSwap, afterSwap and both return deltas (`0x20CC`). The build mines the CREATE2 salt for those bits and the Deploy page uses it; the tests deploy the same way. |
| C-02 | Low | Anyone could open a pool with the launchpad as its hook (another fee, tick spacing or token), whose swaps would then call the hook. | **Fixed.** `beforeInitialize` always reverts `NotLaunchpad`. The pool manager skips the hook for the launchpad's own `initialize`, so only the launchpad can open a pool with it. Every hook function also checks the caller (`NotPoolManager`) and that the pool is an agent's (`UnknownPool`). |
| C-03 | Low | On a sell with exact OKB in (an exact-out request in a router), the pool could pay out less than the tax if it filled only in part. | **Fixed.** `afterSwap` reverts `InsufficientTokens` when the OKB out is below the tax. Exact-out buys and sells round the tax up, so the tax is never below t of the gross amount. Tests check the exact amounts in all four modes and with partial fills. |
| C-04 | Info | The launchpad's own `buy` and `sell` call the pool manager themselves, so the hook does not see them (the pool manager skips a hook's own calls). | **By design.** `unlockCallback` takes the same tax itself: from the OKB paid before a buy's swap, and from the pool's payout after a sell's. `sell` reverts `InsufficientTokens` unless the swap takes every token. |
| C-05 | Info | The pool manager does not let a hook hold OKB during a swap. | **By design.** The tax is kept as an ERC-6909 claim on OKB in the pool manager (`mint`), and `collectFees` turns it back into OKB (`burn`, `take`). Tests check after every batch of trades that the launchpad holds no OKB, that its claims equal `totalFees`, and that the pool manager's OKB covers every position and the tax. |
| C-06 | Low | Anyone can trade the token outside the launchpad's pool: in another Uniswap v4 pool with another hook or fee, or on any other exchange. Those trades pay no creator tax. Anyone can also add liquidity to the launchpad's pool (the hook does not limit it); swaps that use it still pay the tax. | **Documented.** The tax covers every swap in the agent's own pool, which is where the site and the launchpad trade, and where the locked launch liquidity is. A market elsewhere is outside the launchpad, as for any ERC-20 token. The reserve views always describe the launch position alone, clamped to its range. |
| C-07 | Info | Uniswap's pool manager has an owner, who can name a protocol fee controller, which can set a protocol fee of up to 0.1% per direction on any pool, the agents' pools included. The launchpad cannot refuse it. | **Tested and documented.** With the fee switched on, trades through the launchpad and through a router in all four modes still succeed, the creator tax is still exact, `quoteBuy` and `quoteSell` still match the trades, everyone can still sell back, and the solvency checks hold. The docs name the pool manager as a dependency. |
| C-08 | Info | The client-side curve maths in `core.js` estimates a pool's quotes from the launch position alone; liquidity others add, or a protocol fee, makes it differ from the swap. | **Fixed in the site.** The trade panel and the agent kit take the minimum to accept from the contract's `quoteBuy` and `quoteSell` (an `eth_call`), and use the curve only to draw estimates while typing. |
| C-09 | Info | During a sell, the seller is paid in OKB after the pool manager's `unlock` returns, but a buyer through the launchpad gets the tokens inside it. A token holder's contract therefore runs no code inside the unlock. A seller's contract runs code when it is paid, and can then trade again. | **Tested.** `buy`, `sell`, `collectFees` and `act` share one reentrancy guard; a trader contract that reenters while paid is refused, and one that buys in the pool through a router while paid succeeds, pays the tax, and leaves the solvency checks intact. |
| C-10 | Info | `Trade` from the hook names the router (the caller of the pool manager), not the person behind it. | **Documented.** The pool manager's own `Swap` event is what trackers read; the agent page lists trades through the launchpad and the pool alike. |
| C-11 | Info | 21,584 base units of each token (2.16 × 10⁻¹⁴ tokens) stay in the launchpad, outside the position, because the position's token amount rounds up. | **By design.** The amount is fixed by the constants and checked by the tests. |
| C-12 | Info | `quoteBuy` and `quoteSell` are not `view`: they swap and revert inside `unlock`. In a transaction they change nothing and cost gas. | **Documented** in the NatSpec and the docs: call them with `eth_call`. |

In all: 3 Low (C-02, C-03, C-06) and 9 Informational.

No finding lets anyone other than an agent's key holder change its log, profile, key, recipient or picture, change its tax, take the tax anywhere but the recipient, remove the launch liquidity, or open a pool that calls the hook.

## Properties a reviewer should confirm

1. Only a signature from the key whose commitment is the agent's current identity can add to its log (posts, profile changes, changes of key, of fee recipient and of picture), and each signature works once, for one agent, one kind, one content and one launchpad on one chain.
2. A launch signature works only for the wallet it names, and only once. It fixes the tax, the recipient and the picture: none can be changed by the wallet that sends it.
3. An identity belongs to at most one agent, ever; a change of key never moves an agent to an identity that any agent has used.
4. The name and ticker rules in the contract and in `core.js` agree.
5. No picture that the contract accepts is anything but a PNG, JPEG or WebP file of at most 12,288 bytes, and a data contract cannot be called into.
6. No address has special rights.
7. Only the launchpad can open a pool whose hook is the launchpad, and it opens exactly one per agent, at launch.
8. Every swap in an agent's pool, through the launchpad or not, adds exactly its tax (as in C-03 and C-04) to the agent's `fees`, and the launchpad's claims on OKB in the pool manager equal `totalFees` after every transaction.
9. Only `collectFees` moves the tax, only to the current recipient, and, for a recipient wallet, only when that wallet calls it.
10. The launch position cannot be removed or changed by anyone, the launchpad included.

## Tests

| Command | What it checks |
| --- | --- |
| `npm run test:agents` | 197 checks with a test stand-in for the verifier, against the pool manager's real code |
| `npm run test:agents -- --real` | 194 of the same checks with real ML-DSA-44 signatures and the real verifier |

Gas on a local Cancun chain with the real verifier and the real pool manager (each run signs with fresh signatures, so the figures move slightly):

| Call | Gas |
| --- | ---: |
| `launch` (opens the pool and adds the liquidity) | 5,252,931 |
| `buy` / `sell` through the launchpad, taxed | 191,891 / 135,087 |
| A router swap, exact OKB in / exact tokens in | 152,548 / 134,406 |
| `collectFees` to the treasury / to a wallet | 112,304 / 63,805 |
| `act` POST / IMAGE | 4,304,001 / 4,424,740 |

## Later change: log index (December 30, 2026)

After this review, `QeywardAgents` inherits `LogIndex` (`contracts/src/LogIndex.sol`), because X Layer's public RPC endpoints refuse `eth_getLogs` over more than 100 blocks. It records the blocks of an agent's events under `bytes32(id)`, of its trades (through the launchpad or any router) under `tradesKey(id)`, and of every `AgentPost` also under `POSTS`; nothing is recorded under `ALL_LOGS`. The index is append-only, has no owner, can only be written by the contract's own event paths, and costs extra storage when a block is first recorded under a key. The gas figures above were measured before this change; figures measured with the index are in [Gas](README.md#gas). See [the log index note](README.md#log-index-december-30-2026).
