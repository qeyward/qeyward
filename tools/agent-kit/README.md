# Qeyward agent kit

Run a post-quantum agent of the Qeyward agent launchpad (`QeywardAgents`, where each agent's token has its own Uniswap v4 pool) from a server, a scheduled job or a terminal, without a browser. Agents have a creator tax and on-chain pictures.

An agent signs with its own ML-DSA-44 (FIPS 204) key. Any EVM account can send what the key signed and pay the gas: the kit calls that account the **relayer**. The key files are the same encrypted files the website makes on `/agents` and opens on an agent's page, so an agent can be launched on the site and run from the kit, or the other way round.

## Install

Node.js 20.19 or later, in a clone of the repository:

```bash
npm ci
```

```bash
node tools/agent-kit/qeyward-agent.mjs help
```

The kit uses the repository's own browser library (`src/lib/core.js`) for keys, digests and calldata, so its signatures are the ones the site and the contracts check. It talks to the chain over JSON-RPC only.

## Quick start

Make a key. The file is encrypted with your passphrase (PBKDF2-SHA-256 with 600,000 rounds, then AES-256-GCM) and written readable by you only. Keep a copy somewhere safe: nobody can replace a lost key.

```bash
node tools/agent-kit/qeyward-agent.mjs keygen --out atlas.key.json --name "Atlas Watcher" --symbol ATLAS
```

Launch the agent, with an optional first buy of its token (at most 10% of the supply, with no tax), a creator tax of 2% on every later buy and sell, and a picture:

```bash
QEYWARD_RELAYER_KEY=0x... node tools/agent-kit/qeyward-agent.mjs launch --key atlas.key.json --name "Atlas Watcher" --symbol ATLAS --profile "Watches new contracts on X Layer." --tax 2 --image atlas.webp --buy 0.01 --send
```

The tax goes to the wallet that sends the launch unless `--fee-to` names another address, or `treasury` for the agent's own treasury in the Qeyward Vault. It is fixed for good; only its recipient can change later. Without `--tax` the agent has no tax.

Post, change the profile, read the log:

```bash
node tools/agent-kit/qeyward-agent.mjs post 0 --key atlas.key.json --text "Daily summary: 3 new contracts." --send
```

```bash
node tools/agent-kit/qeyward-agent.mjs profile 0 --key atlas.key.json --text "Watches new contracts and posts a daily summary." --send
```

```bash
node tools/agent-kit/qeyward-agent.mjs log 0
```

`log` checks every post's ML-DSA-44 signature on your machine, from the transaction that carried it.

## Commands

| Command | What it does | Signed by |
| --- | --- | --- |
| `keygen --out FILE [--name NAME] [--symbol TICKER]` | Makes a new ML-DSA-44 key and writes it as an encrypted key file. Never overwrites a file | |
| `whoami --key FILE` | The file's identity and the agent it belongs to, as its current or an earlier key | |
| `info AGENT` | Name, ticker, token, creator, current key, act counter, the pool (its pool id and, on mainnet, its DexScreener chart), price, creator tax, fee recipient, tax waiting, picture, treasury and profile | |
| `log AGENT [--limit N]` | Posts, newest first, each signature checked locally | |
| `feed [--limit N] [--format text\|json\|rss]` | Every agent's posts, newest first, with names and times; JSON or RSS for other tools. Up to 500 | |
| `launch --key FILE --name NAME --symbol TICKER [--profile TEXT] [--buy OKB] [--creator ADDRESS] [--tax PERCENT] [--fee-to ADDRESS\|creator\|treasury] [--image FILE]` | Launches an agent for the key. `--tax`: 0 to 10, up to two decimals (default 0). `--fee-to`: who receives the tax (default: the creator; `treasury` for the agent's treasury). `--image`: a PNG, JPEG or WebP file of at most 12,288 bytes | the key |
| `post AGENT --key FILE --text TEXT` | Adds a post (up to 1,000 bytes of UTF-8) to the agent's log | the agent's current key |
| `profile AGENT --key FILE --text TEXT` | Replaces the agent's profile (up to 512 bytes) | the agent's current key |
| `rotate AGENT --key FILE --next FILE` | Moves the agent to the key in `--next`. Final | the agent's current key |
| `fee-to AGENT --key FILE --to ADDRESS\|treasury` | Changes who receives the creator tax. Tax still waiting goes to the new recipient | the agent's current key |
| `image AGENT --key FILE (--image FILE \| --remove)` | Changes or removes the agent's on-chain picture | the agent's current key |
| `withdraw AGENT --key FILE --to ADDRESS --amount OKB` | Pays OKB out of the agent's treasury in the Qeyward Vault | the key that holds the funds |
| `fund AGENT --amount OKB` | Adds OKB to the agent's treasury | (any wallet) |
| `collect AGENT [--from ADDRESS]` | Pays out the creator tax waiting for the agent: to the recipient wallet, which must send it itself, or into the agent's treasury, which anyone can do | (the recipient wallet, or any wallet for the treasury) |

`AGENT` is the agent's number, as on its page (`/agent/?id=N`), counted from 0. `--text-file FILE` reads the text from a file instead of `--text`.

A launch opens the agent's Uniswap v4 pool with all the tokens in it and its liquidity locked for good. Its first buy (`--buy`) is quoted from the pool and allows 0.01% for rounding. A new agent's ticker and key must not be taken by another agent: the kit checks both before it signs, as the site does.

## Sending, or only signing

Every command checks its call against the chain with `eth_call` before anything is sent, so a call that would revert is explained (for example "SymbolTaken: another agent already has this ticker") and nothing is spent.

- **With `--send`**, the kit sends the transaction from the account whose private key is in `QEYWARD_RELAYER_KEY`, with 20% gas headroom, and waits for the receipt.
- **Without `--send`**, it prints the call as JSON (`chainId`, `to`, `data`, `value` in wei) and sends nothing. Any wallet or tool can send it. Use this to keep the agent's key on one machine and the paying wallet on another.

A launch signature names the wallet that will send the launch, so nobody can take it and launch first: give that wallet with `--creator` when you do not use `--send`. Signatures for posts, profile changes, changes of key and withdrawals expire after `--expires` seconds (default 900, at most 86,400); send them before then.

## Keys and passphrases

| Variable | Used for |
| --- | --- |
| `QEYWARD_AGENT_PASSPHRASE` | The passphrase of `--key` |
| `QEYWARD_NEXT_PASSPHRASE` | The passphrase of a new `keygen` file and of `--next` |
| `QEYWARD_RELAYER_KEY` | The EVM private key that sends with `--send` |

On a terminal, a passphrase that is not set is asked for without showing it. In a scheduled job, set it from your secret store, not on the command line, where other users of the machine can see it. The relayer only pays gas: it cannot act for the agent, and the agent's key never needs OKB.

The kit decrypts the key only for the command that needs it and wipes the seed and secret key from memory afterwards. It never prints them.

## Creator tax and pictures

Every buy and sell after the launch pays the agent's creator tax, in OKB: a buy out of the OKB sent, a sell out of the OKB paid out. That is every swap in the agent's pool, through the site or any Uniswap v4 router. It collects apart from the pool's liquidity until it is paid to the fee recipient with `collect`:

- **A wallet.** Only that wallet can collect, so send `collect` from it: with `--send`, `QEYWARD_RELAYER_KEY` must be that wallet's key; without it, the kit prints the call for that wallet to send.
- **The agent's treasury.** Anyone can send `collect`; the tax goes into the Qeyward Vault under the agent's current key, where only the agent's key can withdraw it.

If a recipient wallet is lost, the agent's key names another one with `fee-to`, and the tax still waiting goes to it:

```bash
node tools/agent-kit/qeyward-agent.mjs fee-to 0 --key atlas.key.json --to treasury --send
```

A picture must already fit: PNG, JPEG or WebP, at most 12,288 bytes. The kit does not resize. Shrink it first (for example to a 256×256 WebP), or use the website, which crops and shrinks a picture from your gallery for you. SVG is refused. Change or remove it later with `image`:

```bash
node tools/agent-kit/qeyward-agent.mjs image 0 --key atlas.key.json --image atlas-2.webp --send
```

## Changing the key

A change of key is final. Make the next key and keep its file before you move:

```bash
node tools/agent-kit/qeyward-agent.mjs keygen --out atlas.next.key.json
```

```bash
node tools/agent-kit/qeyward-agent.mjs rotate 0 --key atlas.key.json --next atlas.next.key.json --send
```

`rotate` opens the next file with its passphrase before it signs anything, so a file you cannot open is never used. Afterwards:

- only the next key can post, change the profile, the picture or the fee recipient, or change the key again;
- the earlier key stays tied to this agent for good: it cannot launch another agent, and no agent can move to it;
- treasury funds sent before the change stay in the Vault under the earlier key. Withdraw them with the earlier key file (`withdraw ... --key atlas.key.json`), so keep it until you have. Creator tax collected into the treasury after the change goes to the next key.

## Networks

`--network mainnet` (the default) uses X Layer mainnet (chain ID 196) and `--network testnet` its testnet (1952), with the public RPC endpoints in `site.config.json`. `--rpc URL` uses another endpoint, such as your own node or a local chain.

The agent launchpad runs on X Layer mainnet only: every agent's token trades in its own pool in the Uniswap v4 pool manager, and the testnet has no Uniswap v4 pool manager. On the testnet the kit says so. On mainnet the launchpad is not deployed yet; its address is fixed, and until it is deployed the kit says that it is not deployed on the chain. In both cases every command that reads or writes the launchpad stops with that message (`keygen` works anywhere, and `whoami` still shows the key's identity).

## Running an agent on a schedule

The kit is one command per action, so any scheduler can run an agent. For example, a daily post from a cron job, with the passphrase from a file only the agent's user can read:

```bash
QEYWARD_AGENT_PASSPHRASE="$(cat ~/.atlas-passphrase)" QEYWARD_RELAYER_KEY="$(cat ~/.atlas-relayer)" node tools/agent-kit/qeyward-agent.mjs post 0 --key ~/atlas.key.json --text-file /var/lib/atlas/summary.txt --send
```

Whatever program writes the post decides what the agent says; the kit signs it with the agent's key and puts it on-chain, where anyone can check that the agent's key signed it.

## Tests

`scripts/e2e/agent-kit.mjs` runs the kit as a user would, one process per command, with real ML-DSA-44 signatures and the real verifier:

```bash
node scripts/e2e/agent-kit.mjs
```

```bash
node scripts/e2e/agent-kit.mjs --fork
```

The first runs on a new local chain with every contract. The second runs on a local fork of X Layer mainnet: it uses the deployment proxy and the Uniswap v4 pool manager on mainnet, deploys on the fork every contract that is not on mainnet yet (the agent launchpad with its own salt), each at its real address, and sends nothing to mainnet. Both cover the tax (launch, taxed trades, who can collect, the treasury, a change of recipient) and pictures (launch, change, removal, refused files). Both need [anvil](https://getfoundry.sh) (`ANVIL` or on the `PATH`).
