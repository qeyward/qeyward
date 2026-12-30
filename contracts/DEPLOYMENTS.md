# Deployments

This file is the record of where the Qeyward contracts are deployed. **Nothing is deployed yet.** Each contract gets a section here, with the checks listed below, once it is deployed.

| Network | Chain ID | Gas token | Explorer | Status |
|---|---|---|---|---|
| X Layer | 196 | OKB | [OKLink](https://www.oklink.com/x-layer) | Not deployed yet |
| X Layer Testnet | 1952 | OKB (no value; [faucet](https://web3.okx.com/xlayer/faucet)) | [OKLink](https://www.oklink.com/x-layer-testnet) | Not deployed yet |

`contracts/deployments.json` lists no network yet. The site reads `eth_getCode` at each contract's fixed address and shows every on-chain feature as "not deployed yet" until code is there.

## The contracts

| Contract | Constructor | Networks |
|---|---|---|
| `MLDSA44Verifier` | none | X Layer and X Layer Testnet |
| `QeywardRegistry` | the verifier | X Layer and X Layer Testnet |
| `QeywardVault` | the verifier | X Layer and X Layer Testnet |
| `QeywardRecovery` | the verifier | X Layer and X Layer Testnet |
| `QeywardInbox` | the verifier | X Layer and X Layer Testnet |
| `QeywardAgents` | the verifier, the vault and the Uniswap v4 pool manager | X Layer only |

`AgentToken` is not deployed on its own: `QeywardAgents` creates one for each agent it launches.

None of the contracts has an owner, an admin key or an upgrade path. The wallet that pays for a deployment gets no rights over the contract.

## How the addresses are fixed

Every contract is created with CREATE2 through the standard deterministic deployment proxy, which exists at the same address on X Layer and X Layer Testnet. A CREATE2 address depends only on the proxy, the salt and the init code (the compiled bytecode followed by the constructor arguments), so:

- each address is known before deployment and is the same on mainnet and on the testnet;
- anyone who sends the same init code through the proxy gets the same contract at the same address, whoever pays;
- a change to a contract's source, to the compiler or to its settings gives a new address. The sources pin `pragma solidity 0.8.39` and `contracts/compile.mjs` pins the settings, so a rebuild gives the same bytecode, and CI checks that the pinned compiler reproduces the committed artifacts in `contracts/out/` byte for byte.

The salt is `keccak256("qeyward/v1")` for every contract except the agent launchpad. The verifier's address is a constructor argument of the other contracts, so it is part of their addresses too.

`QeywardAgents` is the hook of each agent's Uniswap v4 pool, and Uniswap v4 reads a hook's permissions from the lowest 14 bits of its address, which must be `0x20CC`. Its constructor refuses any other address (`BadHookAddress`). The build (`scripts/build-core.mjs`) therefore takes the first salt counting up from `keccak256("qeyward/v1")` that gives an address with those bits and writes it next to the init code; the search is the same on every build, so the address still depends only on the init code. The launchpad takes the address of the Uniswap v4 PoolManager on X Layer mainnet, `0x360e68faccca8ca495c1b759fd9eee466db9fb32`. That pool manager does not exist on X Layer Testnet, so the launchpad is for mainnet only.

The build writes every address, salt and init code to `src/lib/deployments.gen.json`. To print the addresses from a checkout:

```bash
node --input-type=module -e 'import {deployments} from "./scripts/build-core.mjs"; for (const c of deployments(process.cwd(), 196).list) console.log(c.contract, c.address, c.salt || "")'
```

## How a deployment is done

The project owner deploys the contracts from the site's [/deploy](https://qeyward.com/deploy/) page, with a wallet that holds a little OKB on that network to pay for gas:

1. Pick the network: X Layer Testnet first, then X Layer.
2. Deploy the verifier first. The registry, the vault, the recovery vault and the inbox wait for it; the agent launchpad waits for the verifier and the vault, and the page also checks that the Uniswap v4 pool manager is there, so it is offered on mainnet only.
3. For each contract, the page sends the committed init code, with its salt, to the deployment proxy, then reads `eth_getCode` at the fixed address.

The page shows the estimated fee from the network before each step. `npm run e2e:deploy` runs the same page in a browser against a local chain started with `npm run chain -- --no-deploy`.

## What is recorded after deployment

For each contract and network, this file will record:

| Item | What is checked |
|---|---|
| Address | The address the contract landed at, which must equal the one in `src/lib/deployments.gen.json` |
| Block and transaction | The block number and the deployment transaction hash, linked to OKLink |
| Runtime code | The code at the address, compared with `deployedBytecode` in `contracts/out/<Contract>.json` (contracts with immutables differ only in the slots the constructor fills) |
| Source verification | The source verified on [OKLink](https://www.oklink.com/x-layer) and on [Sourcify](https://sourcify.dev/), from the solc standard JSON input in `contracts/out/<Contract>.input.json` |
| Pin | The address added to `contracts/deployments.json` under the network's chain ID, and its deployment block under that network's `blocks`. The pages read event history through each contract's log index ([PROTOCOL.md](PROTOCOL.md#log-index-logindex)), not by scanning from that block |

Once an address is pinned in `contracts/deployments.json`, the build stops if the addresses it derives from `contracts/out/` differ from it, so a change that would move the site to new contracts has to update that file in the same commit. The uptime check (`scripts/uptime.mjs`) also confirms that every pinned contract has code on its network.

## Before and after

The contracts have had internal reviews (see [`audit/`](../audit/README.md)); the next step is an external audit. Until then, keep amounts small.
