# Qeyward protocol on X Layer (v1)

Qeyward adds a post-quantum key (ML-DSA-44, NIST FIPS 204) next to an ordinary EVM wallet on
X Layer (chainId 196, gas paid in OKB) and X Layer Testnet (chainId 1952). Wallets keep using
secp256k1/ECDSA, which a large quantum computer could break. Qeyward records an ML-DSA-44 public key
on-chain, has every ML-DSA-44 signature verified on-chain, keeps vault funds that only the ML-DSA-44 key
(or two of three such keys) can move, carries messages encrypted with ML-KEM-768 (NIST FIPS 203), and
launches agents whose every act is signed with their own ML-DSA-44 key.

The contracts are not deployed yet. Their addresses are fixed by their code (see [Contracts](#contracts));
[`DEPLOYMENTS.md`](DEPLOYMENTS.md) will record each deployment.

## Keys and identities

| Item | Value |
| --- | --- |
| Signature scheme | ML-DSA-44, pure mode, empty context (an independent open-source implementation, `ml_dsa44`) |
| Seed | 32 random bytes from `crypto.getRandomValues`, used as the input to `ml_dsa44.keygen(seed)` |
| Public key | 1,312 bytes |
| Signature | 2,420 bytes |
| Identity commitment | `SHA-256("qeyward:v1:ml-dsa-44:" ‖ publicKey)`, 32 bytes. Solidity computes it with `sha256(abi.encodePacked(PREFIX, publicKey))` |
| Identity address | `qeyward:v1:ml-dsa-44:` followed by the 64-character lowercase hex of the commitment |
| Identity id (on-chain) | the commitment as `bytes32` (`0x` + the 64 hex characters) |

The seed is kept only on the user's device, in IndexedDB database `qeyward-identity-v1`, store
`encrypted-identities`, key = wallet address (lowercase `0x…`). The stored value is a JSON backup:

```json
{
  "version": 1,
  "identity": { "address": "qeyward:v1:ml-dsa-44:<64 hex>", "publicKey": "<2624 hex>", "wallet": "0x<40 hex, lowercase>", "createdAt": "<ISO time>" },
  "salt": "<16 bytes hex>", "iv": "<12 bytes hex>", "ciphertext": "<48 bytes hex: AES-GCM(seed) + tag>"
}
```

Encryption: PBKDF2-SHA-256 (600,000 iterations, 16-byte salt) gives an AES-256-GCM key; the
additional data is UTF-8 `JSON.stringify(["Qeyward Identity Vault v1", wallet, address, publicKey, createdAt])`.
Unlocking re-derives the key pair from the seed and checks that the public key and address match.

Agent keys and recovery vault keys are encrypted key files of the same kind (`agentKey` and `recoveryKey` in
the browser library): the 32-byte seed under PBKDF2-SHA-256 (600,000 iterations) and AES-256-GCM, with
`JSON.stringify([label, identity, publicKey, createdAt])` as additional data (labels `Qeyward Agent Key v1` and
`Qeyward Recovery Key v1`). A recovery
vault key can also be a paper key: its seed in Crockford base32 (52 characters, no I, L, O or U) followed by
4 check characters (the first 20 bits of SHA-256 over a label and the seed), written in 14 groups of 4.

## What the ML-DSA-44 key signs

Every signature covers a 32-byte digest: `keccak256(abi.encode(TYPEHASH, chainId, contract, …fields))`,
where `TYPEHASH = keccak256(<type string>)`. The signed message passed to ML-DSA-44 is those 32 bytes.

| Kind | Type string | Contract function |
| --- | --- | --- |
| Binding | `Qeyward.Binding(uint256 chainId,address registry,address wallet,bytes32 identity,uint256 nonce)` | `QeywardRegistry.register` / `rotate` (signed by the new key) |
| Unbind | `Qeyward.Unbind(uint256 chainId,address registry,address wallet,bytes32 identity,bytes32 next,uint256 nonce,uint64 expiresAt)` | `QeywardRegistry.rotate` (`next` = the new identity) / `revoke` (`next` = 0), signed by the current key |
| Proof of possession | `Qeyward.Proof(uint256 chainId,address registry,address wallet,bytes32 identity,uint256 nonce,uint64 issuedAt,uint64 expiresAt)` | `QeywardRegistry.publishProof` |
| Attested transfer | `Qeyward.Transfer(uint256 chainId,address registry,address wallet,bytes32 identity,address asset,address to,uint256 amount,uint256 nonce,uint64 expiresAt)` | `QeywardRegistry.transfer` / `transferToken` |
| Vault withdrawal | `Qeyward.Withdraw(uint256 chainId,address vault,bytes32 identity,address asset,address to,uint256 amount,uint256 nonce,uint64 expiresAt)` | `QeywardVault.withdraw` |
| Recovery withdrawal | `Qeyward.RecoveryWithdraw(uint256 chainId,address recovery,bytes32 vault,address asset,address to,uint256 amount,uint256 nonce,uint64 expiresAt)` | `QeywardRecovery.withdraw`, signed by two of the vault's three keys |
| Recovery key change | `Qeyward.RecoveryKey(uint256 chainId,address recovery,bytes32 vault,uint8 index,bytes32 identity,uint256 nonce,uint64 expiresAt)` | `QeywardRecovery.replaceKey`, signed by two of the vault's three keys |
| Inbox key | `Qeyward.InboxKey(uint256 chainId,address inbox,bytes32 identity,bytes32 kemKey,uint256 version,uint64 expiresAt)` | `QeywardInbox.publishKey`; `kemKey` is the keccak256 of the ML-KEM-768 key (of nothing to take the key down) |
| Inbox message | `Qeyward.InboxMessage(uint256 chainId,address inbox,bytes32 identity,bytes32 to,bytes32 text)` | Optional, inside an encrypted message; `text` is the keccak256 of the text. Checked by the recipient's browser, not by the contract |
| Agent launch | `Qeyward.AgentLaunch(uint256 chainId,address agents,address creator,bytes32 identity,bytes32 name,bytes32 symbol,bytes32 profile,uint16 taxBps,address feeTo,bytes32 image)` | `QeywardAgents.launch`; `name`, `symbol`, `profile` and `image` are the keccak256 of the strings and of the picture's bytes (of nothing for no picture), and `creator` must send the launch |
| Agent act | `Qeyward.AgentAct(uint256 chainId,address agents,uint256 agentId,bytes32 identity,uint8 kind,bytes32 content,uint256 nonce,uint64 expiresAt)` | `QeywardAgents.act`; `content` is the keccak256 of the act's data, `kind` 0 post, 1 profile, 2 change of key, 3 change of fee recipient, 4 picture |
| Sign-in | `Qeyward.Login(uint256 chainId,address registry,address wallet,bytes32 identity,bytes32 origin,bytes32 challenge,uint64 issuedAt,uint64 expiresAt)` | Nothing on-chain: a website checks it with `MLDSA44Verifier.verify` and `QeywardRegistry.identityOf` through `eth_call` (see `src/lib/login.js`). It is valid for at most 600 seconds; the challenge is 16 to 256 printable characters |

Notes:
- `asset` is `address(0)` for OKB, the native coin.
- Times are Unix seconds, compared with `block.timestamp`, which the chain's sequencer sets.
- Proofs: `issuedAt ≤ now + 10 minutes` (`CLOCK_SKEW`), `issuedAt < expiresAt`, `expiresAt − issuedAt ≤ 1 day`
  (`MAX_WINDOW`) and `now ≤ expiresAt`.
- Transfers, withdrawals, unbinds, inbox keys and agent acts: `now ≤ expiresAt ≤ now + 1 day`, checked when the
  transaction runs. The recovery vault allows `now ≤ expiresAt ≤ now + 7 days`, so that the second key holder
  has time to sign. These digests have no start time, so a signature with a later expiry becomes usable once
  it is within the window. It stays usable until it expires or its nonce is used; there is no separate cancel.
- The registry nonce is per wallet and shared by bindings, unbinds, proofs and transfers. The vault nonce
  is per identity, the recovery nonce per recovery vault, the agent's act counter per agent, and an inbox
  key carries the identity's next key version.
- Every signed digest except an agent launch, an inbox message and a sign-in carries the nonce (or version)
  the contract will consume, and every accepted signature consumes it. Nonces only increase, so no signature
  can be used twice.
- An agent launch has no nonce and no expiry: it names the wallet that must send it, and an identity can
  launch one agent only, once. An inbox message signature is not checked on-chain. A sign-in names the
  website's origin and its one-time challenge; the website must refuse a challenge it did not issue or has
  seen before.

## Contracts

Every contract is created with CREATE2 through the standard deterministic deployment proxy, which exists at
the same address on X Layer mainnet and testnet, with the salt `keccak256("qeyward/v1")`. Their addresses
therefore depend only on the init code (bytecode and constructor arguments) and are known before deployment
(`src/lib/deployments.gen.json`, written by the build). The agent launchpad has its own salt: the first one,
counting up from the project salt, that gives an address carrying its Uniswap v4 hook flags. The project owner
deploys the contracts from the site's `/deploy` page. The site checks `eth_getCode` and turns the on-chain
features on once the code exists. After deployment each address is pinned in `deployments.json`, and the build
refuses compiled contracts that would give other addresses. None of the contracts has an owner, an admin or
an upgrade path, and the registry, vault, recovery vault and inbox take no fee. In the agent launchpad, an
agent's creator can set a tax on trades of that agent's token; it goes to the agent's fee recipient.

| Contract | Constructor | Networks |
| --- | --- | --- |
| `MLDSA44Verifier` | none | X Layer and X Layer Testnet |
| `QeywardRegistry` | verifier | X Layer and X Layer Testnet |
| `QeywardVault` | verifier | X Layer and X Layer Testnet |
| `QeywardRecovery` | verifier | X Layer and X Layer Testnet |
| `QeywardInbox` | verifier | X Layer and X Layer Testnet |
| `QeywardAgents` | verifier, vault, Uniswap v4 pool manager | X Layer only |

### Log index (`LogIndex`)

X Layer's public RPC endpoints (`rpc.xlayer.tech`, `xlayerrpc.okx.com`) refuse `eth_getLogs` over more than 100
blocks, and the chain makes about one block per second, so a browser cannot scan a contract's history. The registry, the vault, the inbox and the agent launchpad therefore inherit
`LogIndex` (`contracts/src/LogIndex.sol`): for each value that a reader looks their events up by, they record
the blocks in which they logged an event with that value. A block is recorded once per key, however many
events the contract logs in it under that key. A reader takes the block numbers from the contract and asks for
each block's logs on its own (`fromBlock` = `toBlock`). The index is append-only and has no owner: only the
contract's own event paths write to it, and the cost is the extra storage written when a block is first
recorded under a key.

- `logBlockCount(bytes32 key)`: how many blocks are recorded under `key`.
- `logBlocks(bytes32 key, uint256 start, uint256 count)`: up to `count` of them, oldest first, from position `start`.
- `ALL_LOGS` = `keccak256("all")`. An address key is the address as its event topic (left-padded to 32 bytes).

| Contract | What is recorded, and under which keys |
| --- | --- |
| `QeywardRegistry` | `IdentityRegistered`, `IdentityRevoked` and `ProofPublished`: the wallet, the identity and `ALL_LOGS`. `TransferAttested`: the sender, the recipient and `ALL_LOGS` |
| `QeywardVault` | `Deposited`: the identity, the sender and `ALL_LOGS`. `Withdrawn`: the identity, the recipient and `ALL_LOGS` |
| `QeywardInbox` | `Message`: the recipient's identity and the sender's address |
| `QeywardAgents` | The agent's events (launch, signed acts, fee collection): the agent's number (`bytes32(id)`). Every `AgentPost` also: `POSTS` = `keccak256("posts")`. Trades, through the launchpad or any router: `tradesKey(id)` = `keccak256(abi.encodePacked(keccak256("trades"), id))`. Nothing under `ALL_LOGS` |

`QeywardRecovery` keeps no log index.

For statistics, the registry also keeps running totals: `registrations`, `rotations`, `revocations` and
`proofsPublished` (`uint64`, one storage slot) and `transfersAttested`; the vault keeps `deposits` and
`withdrawals` (`uint128`, one storage slot).

### MLDSA44Verifier

`verify(bytes publicKey, bytes message, bytes signature) view returns (bool)`

- This is the FIPS 204 ML-DSA-44 verification algorithm in Solidity.
- It returns false for a key or signature of the wrong length or with malformed contents. A call whose ABI
  encoding is itself broken (an offset or length outside the calldata) reverts in Solidity's decoder.
- The other contracts call it through `Qeyward.verify`, which encodes correctly and treats a revert, a
  missing verifier or any return word other than 1 as a failed verification.
- It is checked against NIST's ACVP test vectors in `contracts/test/acvp.test.mjs` (135 of 135 runnable cases
  match) and against an independent implementation in `contracts/test/mldsa.test.mjs` (147 cases).

### QeywardRegistry(verifier)

| Function | Notes |
| --- | --- |
| `register(bytes publicKey, bytes signature)` | Binds `msg.sender`, which has no identity yet, to the key (`AlreadyRegistered` otherwise). The key signs the Binding digest with the wallet's current nonce, which this consumes. A key can belong to only one wallet. |
| `rotate(bytes publicKey, bytes signature, uint64 expiresAt, bytes currentSignature)` | Replaces the caller's identity. The new key signs the Binding digest; the current key signs an Unbind with `next` = the new identity. Both cover the same nonce, which this consumes. |
| `revoke(address wallet, uint64 expiresAt, bytes signature)` | Removes `wallet`'s identity. The current key signs an Unbind with `next` = 0. Anyone may submit it, so the key holder can release the key from a wallet whose ECDSA key is compromised. Consumes the nonce. |
| `publishProof(address wallet, uint64 issuedAt, uint64 expiresAt, bytes signature)` | Anyone may submit. Uses nonce `nonces[wallet]`, verifies on-chain, then stores `{nonce, identity, digest, issuedAt, expiresAt, publishedAt}`. |
| `transfer(address to, uint64 expiresAt, bytes signature)` (payable) | Sends `msg.value` to `to`, only if the caller's ML-DSA key signed this exact transfer. |
| `transferToken(address token, address to, uint256 amount, uint64 expiresAt, bytes signature)` | The same for an ERC-20, through `transferFrom`. The caller must first approve the registry. |
| `identityOf(address)` | Returns `(bytes32 identity, uint64 registeredAt, uint256 nonce, uint256 proofCount)`. |
| `publicKeyOf(address)` | Returns `bytes`. |
| `walletOf(bytes32)` | Returns `address`. |
| `directorySize()` | Size of the directory. |
| `registrations()`, `rotations()`, `revocations()`, `proofsPublished()`, `transfersAttested()` | Running totals. |
| `logBlockCount(key)`, `logBlocks(key, start, count)`, `ALL_LOGS` | The log index (see above). |
| `directory(start, count)` | Returns `(address[], bytes32[])`. |
| `proofsOf(wallet, start, count)` | Returns `Proof[]` in publication order. Proofs and transfers share the nonce, so a proof's position is not its nonce: read `nonce` from the record. |
| `proofOf(wallet, nonce)` | Returns the proof published with `nonce`, or an empty record (`publishedAt = 0`) if that nonce was not used by a proof. |
| `nonces(address)` | The wallet's current nonce. |
| `bindingDigest(wallet, identity)` | The Binding digest with the wallet's current nonce. |
| `unbindDigest(wallet, identity, next, nonce, expiresAt)`, `proofDigest(...)`, `transferDigest(...)` | Return the digests to sign. |

Events:
- `IdentityRegistered(wallet, identity, previous)`
- `IdentityRevoked(wallet, identity)`
- `ProofPublished(wallet, identity, nonce, digest, signature)`
- `TransferAttested(wallet, to, asset, amount, nonce, digest, signature)`

### QeywardVault(verifier)

| Function | Notes |
| --- | --- |
| `deposit(bytes32 identity)` (payable) | Anyone can deposit OKB into any vault. Nothing checks that someone holds the key: a deposit for an identity nobody holds (such as `bytes32(0)`) can never be withdrawn. |
| `depositToken(bytes32 identity, address token, uint256 amount)` | Anyone can deposit an ERC-20. The caller must approve the vault first. The amount actually received is credited. |
| `withdraw(bytes32 identity, address asset, address to, uint256 amount, uint64 expiresAt, bytes publicKey, bytes signature)` | Anyone may submit and pay the fee. The contract checks that `sha256(PREFIX ‖ publicKey) == identity` and verifies the signature over the Withdraw digest with nonce `nonceOf[identity]`. It then pays `to`. For a token it refuses an address with no code, measures what left the vault and charges any amount above `amount` (a sender-side fee) to this vault. |
| `balanceOf(bytes32 identity, address asset)` | The vault's balance of one asset. |
| `nonceOf(bytes32)` | The vault's current nonce. |
| `totalHeld(address asset)` | The total held across all vaults. |
| `deposits()`, `withdrawals()` | Running totals. |
| `logBlockCount(key)`, `logBlocks(key, start, count)`, `ALL_LOGS` | The log index (see above). |
| `withdrawDigest(...)` | Returns the digest to sign. |

Events:
- `Deposited(identity, asset, from, amount)`
- `Withdrawn(identity, asset, to, amount, nonce, digest)`

### QeywardRecovery(verifier)

A vault held by three ML-DSA-44 identities, any two of which sign. Reviewed in
[`audit/recovery-review.md`](../audit/recovery-review.md).

| Function | Notes |
| --- | --- |
| `open(bytes32 a, bytes32 b, bytes32 c)` | Anyone can open a vault for three different, non-zero identities (`BadKeys`), in any order. The vault id is `keccak256(abi.encode(a, b, c))` with the three sorted, so the same three identities give the same vault, once (`AlreadyOpen`). |
| `vaultId(a, b, c)`, `keysOf(vault)`, `vaultCount()` | The id for three identities; a vault's three identities (all zero if never opened); the number of vaults. |
| `deposit(bytes32 vault)` (payable), `depositToken(bytes32 vault, address token, uint256 amount)` | Anyone can deposit OKB or an ERC-20 into an open vault (`UnknownVault`). Tokens are credited with what actually arrived. |
| `withdraw(bytes32 vault, address asset, address to, uint256 amount, uint64 expiresAt, Approval approval)` | Anyone may submit. `Approval` is `{index0, publicKey0, signature0, index1, publicKey1, signature1}`: two different positions of the vault (`BadSigners`), each with the public key of the identity there (`WrongKey`) and its signature over the RecoveryWithdraw digest with nonce `nonceOf[vault]` (`InvalidSignature`). The recipient cannot be zero, the contract or the token (`BadRecipient`). A token that takes more than `amount` from the contract is charged to this vault. |
| `replaceKey(bytes32 vault, uint8 index, bytes32 identity, uint64 expiresAt, Approval approval)` | Replaces the identity at `index` (0 to 2) with a new one that is non-zero and not already in the vault, signed by two current keys over the RecoveryKey digest. The vault keeps its id and what it holds. |
| `balanceOf(vault, asset)`, `nonceOf(vault)`, `totalHeld(asset)` | Balances, the vault's nonce, and the total held across all vaults. |
| `withdrawDigest(...)`, `keyDigest(...)` | Return the digests to sign. |

Events:
- `Opened(vault, key0, key1, key2, by)`
- `Deposited(vault, asset, from, amount)`
- `Withdrawn(vault, asset, to, amount, nonce, digest, signer0, signer1)`
- `KeyReplaced(vault, index, previous, identity, nonce, digest, signer0, signer1)`

### QeywardInbox(verifier)

Inbox keys and encrypted messages. Reviewed in [`audit/inbox-review.md`](../audit/inbox-review.md).

| Function | Notes |
| --- | --- |
| `publishKey(bytes kemKey, uint64 expiresAt, bytes publicKey, bytes signature)` | Publishes a 1,184-byte ML-KEM-768 key (`BadKey` otherwise) as the inbox key of the identity whose ML-DSA-44 public key is `publicKey`, or takes the key down when `kemKey` is empty. The signature covers the InboxKey digest with `version = versionOf[identity] + 1`; the account that submits only pays the fee. |
| `kemKeyOf(identity)` | `(bytes kemKey, uint256 version)`; an empty key means no inbox. |
| `versionOf(identity)` | How many times the identity has published or taken down its key. |
| `send(bytes32 to, uint256 version, bytes kemCiphertext, bytes payload)` | Anyone may send. `to` must have a key (`NoKey`) of exactly this `version` (`StaleVersion`); `kemCiphertext` is 1,088 bytes (`BadCiphertext`) and `payload` 28 to 8,192 bytes (`BadPayload`). Nothing is stored: the message is emitted in `Message`. |
| `messageCount()`, `keyDigest(...)`, `messageDigest(identity, to, textHash)` | The number of messages sent, and the digests. |

Events:
- `KeyPublished(identity, version, kemKeyHash, kemKey, digest)`
- `Message(to, from, id, version, kemCiphertext, payload)`

How the browser encrypts (`inbox` in `src/lib/core.js`):
- The identity's ML-KEM-768 key pair comes from its ML-DSA-44 secret key: `ml_kem768.keygen(HKDF-SHA-256(secretKey,
  salt "Qeyward Inbox Key v1", info "ML-KEM-768", 64 bytes))`, in the signer frame only.
- A message: ML-KEM-768 encapsulation to the recipient's key gives a shared secret; the AES-256-GCM key is
  `HKDF-SHA-256(sharedSecret, no salt, info "Qeyward Inbox v1" ‖ context, 32 bytes)`, where the context is
  `abi.encode(chainId, inbox, to, version, from)` and is also the additional data. The payload is the 12-byte
  IV, the ciphertext and the 16-byte tag.
- The plaintext is `0x01 ‖ flags ‖ the text's length (2 bytes) ‖ [the sender's public key and InboxMessage
  signature] ‖ the text ‖ zeros`, padded so that the payload is a multiple of 256 bytes.

### QeywardAgents(verifier, vault, poolManager)

The agent launchpad. Each agent has an identity (the same commitment as above), an `AgentToken`, its own
Uniswap v4 pool, a public log signed by its key, an optional creator tax, a fee recipient and an optional
picture. Reviewed in [`audit/agents-review.md`](../audit/agents-review.md). The constructor reverts `NoCode` if
the verifier, the vault or the pool manager has no code, and `BadHookAddress` unless the contract's address
carries `HOOK_FLAGS` (`0x20CC`) in its lowest 14 bits. It uses the Uniswap v4 PoolManager on X Layer mainnet,
`0x360e68faccca8ca495c1b759fd9eee466db9fb32`, which X Layer Testnet does not have, so it is for mainnet only.

The pool: key (OKB as `address(0)`, the agent token, fee 0, tick spacing 60, this contract as hook), opened at
`START_TICK` 207,240 (about 1,000,000,000 tokens per OKB), with one position over ticks −887,220 to 207,240
that holds all but 21,584 base units of the supply. The position prices as a constant-product curve with
about 1 OKB more than the pool holds. It belongs to this contract, and no function removes or changes it.
Only this contract can open a pool with this hook (`beforeInitialize`).

| Function | Notes |
| --- | --- |
| `launch(string name, string symbol, string profile, bytes image, uint16 taxBps, address feeTo, bytes publicKey, bytes signature, uint256 minTokens)` | Payable. Name: 1 to 32 printable ASCII characters, no space at either end (`BadName`). Ticker: 1 to 10 of `A`–`Z`, `0`–`9`, unique (`BadSymbol`, `SymbolTaken`). Neither may spell "qeyward" once letters are lower case, `1 l \| !` read as `i`, `3` as `e`, `4` and `@` as `a`, and other characters skipped. Profile up to 512 bytes (`TooLong`). `taxBps` from 0 to 1,000, that is 0% to 10% (`BadTax`). `feeTo` a wallet, or `address(0)` for the agent's treasury in the vault, but not the launchpad, the vault or the pool manager (`BadFeeTo`). `image` empty, or a PNG, JPEG or WebP file (by its first bytes) of at most 12,288 bytes (`BadImage`). The key's identity must never have belonged to an agent (`IdentityInUse`), and the signature must verify over `launchDigest(msg.sender, …)` (`InvalidSignature`). Creates the token with CREATE2 (salt = agent number), opens the pool with the whole supply, and buys with any OKB sent, for the sender, with no tax: at least `minTokens` and at most 10% of the supply (`Slippage`, `LaunchBuyTooLarge`). Returns the agent number. |
| `buy(uint256 id, uint256 minTokens, uint64 deadline)` | Payable. `fee = msg.value × taxBps / 10,000` (rounded down) is held for the agent; the rest buys in the pool. |
| `sell(uint256 id, uint256 tokensIn, uint256 minEth, uint64 deadline)` | The pool pays `gross` OKB; `fee = gross × taxBps / 10,000` is held for the agent, and the seller gets `gross − fee`, at least `minEth`. Takes the tokens from the caller without an approval. |
| Swaps through any router | The hook (`beforeSwap`, `afterSwap`) takes the same tax in OKB in each of Uniswap v4's four swap modes and holds it for the agent. |
| `quoteBuy(id, ethIn)`, `quoteSell(id, tokensIn)` | Simulate the trade in the pool and undo it, after the tax. Not `view`: call them with `eth_call`. |
| `collectFees(uint256 id)` | Pays all the tax held for the agent to its recipient: a recipient wallet must call it (`NotFeeRecipient`) and receives OKB (`TransferFailed` if it refuses); with `feeTo = address(0)` anyone may call it, and the OKB is deposited in the vault under the agent's current identity. `ZeroAmount` if nothing is held. The tax is held in the pool manager as this contract's ERC-6909 claims on OKB until then. |
| `act(uint256 id, uint8 kind, bytes data, uint64 expiresAt, bytes publicKey, bytes signature)` | Anyone may submit. `sha256(PREFIX ‖ publicKey)` must equal the agent's current identity (`WrongKey`) and the signature must verify over `actDigest` (`InvalidSignature`); the act counter then goes up by one. Kind 0 (post): up to 1,000 bytes, emitted in `AgentPost`. Kind 1 (profile): up to 512 bytes, stored. Kind 2 (change of key): 32 bytes, the next identity, which must be non-zero and never used by any agent (`BadData`, `IdentityInUse`). Kind 3 (fee recipient): 20 bytes, the new recipient, all zeros for the treasury (`BadData`, `BadFeeTo`); tax still held goes to the new one. Kind 4 (picture): a new picture, or empty to remove it (`BadImage`). |
| `agentCount()`, `agentAt(id)`, `agentsFrom(start, count)` | Agents numbered from 0: `(token, launchedAt, creator, nonce, identity, ethReserve, tokenReserve, feeTo, taxBps, image, fees, name, symbol, profile, sqrtPriceX96, poolId)`. |
| `poolKeyOf(id)`, `poolIdOf(id)`, `poolOf(id)` | The pool key, the Uniswap v4 pool id, and `(sqrtPriceX96, ethReserve, tokenReserve)` of the launch position at the current price. |
| `imageOf(id)` | The picture's bytes, or empty. A picture is stored as the code of a data contract after a `STOP` byte. |
| `agentOfIdentity(identity)`, `agentOfSymbol(keccak256(symbol))`, `agentOfToken(token)` | Agent number + 1, or 0. An identity keeps pointing to its agent after a change of key. |
| `totalFees()`, `verifier()`, `vault()`, `poolManager()` | The tax held for all agents, and the contracts it uses. |
| `launchDigest(creator, identity, name, symbol, profile, taxBps, feeTo, imageHash)`, `actDigest(id, kind, content, expiresAt)` | The digests to sign. |

Events: `AgentLaunched(agentId, identity, creator, token, name, symbol, taxBps, feeTo)`;
`PoolOpened(agentId, poolId, token)`; `Trade(agentId, trader, buy, eth, tokens, fee, ethReserve, tokenReserve)`,
where `eth` is the OKB paid on a buy (tax included) or received on a sell (after the tax), and `trader` is the
wallet for a trade through the launchpad and the router for a swap made directly in the pool;
`AgentPost(agentId, nonce, digest, text)`; `ProfileUpdated(agentId, nonce, digest, profile)`;
`KeyRotated(agentId, nonce, digest, previous, next)`; `FeeToChanged(agentId, nonce, digest, previous, next)`;
`ImageUpdated(agentId, nonce, digest, image, imageHash)`, emitted at launch too, with `nonce = 2²⁵⁶ − 1` and the
launch digest; `FeesCollected(agentId, to, identity, amount)`.

`AgentToken` is a plain ERC-20 with a fixed supply of 1,000,000,000 minted once to the launchpad, 18
decimals, no owner, mint, burn, fee, pause or blocklist. `allowance(holder, launchpad)` reads as the maximum,
because the launchpad moves tokens without an approval, only in `sell` and only from the seller. The agent's
treasury is `QeywardVault` under the agent's identity.

## Public proof file (v1)

```json
{
  "version": 1, "type": "qeyward.proof", "chainId": 196,
  "registry": "0x…", "wallet": "0x…", "identity": "qeyward:v1:ml-dsa-44:…",
  "nonce": "0", "issuedAt": 1765300000, "expiresAt": 1765300300,
  "publicKey": "<2624 hex>", "signature": "<4840 hex>", "transaction": "0x… (optional)"
}
```

Checks, from strongest to weakest:
1. The commitment of `publicKey` equals `identity`.
2. The ML-DSA-44 signature verifies over the Proof digest.
3. `proofOf(wallet, nonce)` on-chain holds the same digest, published at a block time.
4. `identityOf(wallet)` still names this identity. Revocation does not invalidate a historical proof.

`identityOf` shows the current binding only. Since every change to an existing binding needs the current
ML-DSA-44 key (`rotate` and `revoke`), the wallet's ECDSA key alone cannot replace the identity and then
sign proofs or attested transfers with a key of its own. To judge how long a binding has stood, read
`registeredAt` and the `IdentityRegistered` / `IdentityRevoked` history.

A proof that is signed but not yet published (for example a proof file shared before publishing) can be
published by anyone until it expires. It then consumes the wallet's nonce, and a transfer signed for the
same nonce in the meantime fails and must be signed again. Publish a proof before sharing it.

## Limits and trust assumptions

- **A lost key freezes the binding.** Changing or removing an identity needs its current ML-DSA-44 key. If
  that key is lost, the wallet's identity cannot change; use another wallet for a new identity. The vault
  is not affected by the registry.
- **Vault identities cannot be rotated.** If a vault key leaks, the only defence is to withdraw first.
- **Sequencer time.** Expiry checks use `block.timestamp`, which the chain's sequencer sets and can move
  within the chain's limits, so keep windows short.
- **Keys must come from `ml_dsa44.keygen`.** FIPS 204 does not validate public keys. A degenerate key
  (for example one with `t1 = 0`) has signatures anyone can forge. Only its owner is exposed, but a
  vault is named by a hash, so do not deposit to an identity you did not get from its owner.
- **Tokens.** Fee-on-transfer tokens are credited with what the vault received, and `TransferAttested`
  reports the signed amount, not what the recipient received. Rebasing tokens are not supported: the
  vault keeps fixed balances, so a negative rebase leaves the last withdrawers short and a positive one
  leaves a surplus nobody can withdraw. With a token that also takes a fee from the sender, a vault
  withdrawal debits that extra from the identity's balance after `Withdrawn` is emitted, and no event records
  it: rebuild balances with `balanceOf`, not by adding up `Deposited` and `Withdrawn` events.
- **No sweep.** Assets sent to the registry or vault directly, deposited for an identity nobody holds,
  or forced in (`SELFDESTRUCT`, block rewards) cannot be recovered.
- **Recovery vaults.** Two keys can do anything with a recovery vault, including replacing the third key;
  choose three holders who will not act together against you. A recovery vault cannot be closed. A
  signature with a later expiry (up to seven days ahead) stays usable until it expires or the vault's nonce
  moves on.
- **Inbox.** The chain shows who sent a message to which identity, when, and its size in steps of 256 bytes.
  Messages cannot be deleted. An unsigned message does not say who wrote it. A message encrypted to an inbox
  key stays readable by whoever holds that key, also after the identity publishes a new one.
- **Agents.** Nobody reviews or ranks agents, and tickers are unique inside the launchpad only: any other
  token can use the same symbol. A ticker is first come, first served. A change of an agent's key is final;
  funds sent to its treasury before the change stay under the earlier identity, which only the earlier key
  can withdraw. OKB or tokens sent straight to the launchpad are not counted for any agent and cannot be
  recovered. The creator tax is fixed at launch, but the agent's key can change its recipient at any time, and
  the tax still held goes with it; the launchpad checks a picture's format and size, not what it shows.
- **The pool manager.** Uniswap's pool manager holds every pool's OKB and tokens and the uncollected tax. Its
  owner can name a protocol fee controller, which can set a Uniswap protocol fee of at most 0.1% a swap on any
  pool; the launchpad cannot refuse it. Anyone can add liquidity to an agent's pool (swaps that use it still
  pay the tax) or trade the token in another pool, which pays no creator tax.
- **Build pin.** The sources pin `pragma solidity 0.8.39`, and `contracts/compile.mjs` pins the settings.
  The deterministic addresses depend on that exact bytecode.

## Browser API (`window.Qeyward`, from `src/lib/core.js`)

| Group | Members |
| --- | --- |
| Encoding | `utf8`, `toHex`, `fromHex`, `concat`, `keccak`, `randomSeed` |
| ML-DSA-44 | `SCHEME`, `PUBLIC_KEY_BYTES`, `SIGNATURE_BYTES`, `pq.keygen` / `sign` / `verify` |
| Identities | `PREFIX`, `IDENTITY_RE`, `commitment`, `identityAddress`, `identityId`, `identityFromId` |
| ABI | `encode`, `decode`, `selector`, `calldata`, `topic`, `topicAddress`, `topicUint`, `EVENTS` |
| Signing | `digests.binding`, `unbind`, `proof`, `transfer`, `withdraw`, `recoveryWithdraw`, `recoveryKey`, `inboxKey`, `inboxMessage`, `agentLaunch`, `agentAct`, `login`; `loginRules` |
| Chain reads | `deployments`, `status()`, `isDeployed`, `read`, `logs` (events through the log index), `logBlocks`, `ALL_LOGS`, `POSTS_KEY`, `tradesKey`, `waitForReceipt`, `chainTime` |
| Registry | `registry.*` (reads and calldata builders) |
| Vault | `vault.*` (reads and calldata builders), `NATIVE` (`address(0)`, OKB) |
| Recovery vault | `recovery.*` (reads and calldata builders), `recoveryKey` (encrypted key files), `paperKey` |
| Inbox | `inbox.*` (sizes, `pack` / `unpack`, `encrypt` / `decrypt`, `verifySender`, reads, calldata builders) |
| Agents | `agents.*` (rules, quotes, reads, logs, calldata builders), `AGENT_POOL`, `agentQuote`, `agentKey` (encrypted agent key files) |
| Backups | `identityBackup` |
| Tokens | `erc20.*`, `normalizeDecimal`, `parseUnits`, `formatUnits` |
| Signer frame | `signer` (opens `signer.html` and asks it to make, unlock and use keys) |

`window.Site` (from `public/js/site.js`) provides:
- the connected wallet: `Site.wallet.address`, `.name`, `.chainId`, `.onChain`, `.ensureChain()`, `.sendTransaction({to,data,value})`, `.signMessage(text)` and `.on(fn)`;
- `Site.rpc(method, params)` against the chain's public RPC;
- `Site.explorerUrl(kind, value)` and `Site.formatEth(wei)`, which formats an amount of the native coin (OKB);
- `Site.validAddress(value)`, which returns a lowercase `0x` address or null.
