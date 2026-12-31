// Builds the browser crypto/contract bundle (dist/js/qeyward-core.js) and the deploy data.
//
// Contract addresses are fixed before anything is deployed: every contract is created through the
// deterministic deployment proxy (CREATE2 factory 0x4e59…956c, present on X Layer) with a fixed
// salt, so its address depends only on the compiled bytecode. The site checks eth_getCode at those
// addresses and switches the on-chain features on as soon as the contracts exist.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { keccak_256 } from "@noble/hashes/sha3.js";
import { build } from "esbuild";
import { translatePlugin } from "./i18n.mjs";

export const FACTORY = "0x4e59b44847b379578588920ca78fbf26c0b4956c";
const hex = (b) => Buffer.from(b).toString("hex");
const SALT = "0x" + hex(keccak_256(new TextEncoder().encode("qeyward/v1")));
const word = (addr) => addr.replace(/^0x/, "").toLowerCase().padStart(64, "0");

function create2(initcode, salt = SALT) {
  const hash = keccak_256(Buffer.from(initcode.replace(/^0x/, ""), "hex"));
  const data = Buffer.concat([Buffer.from("ff", "hex"), Buffer.from(FACTORY.slice(2), "hex"), Buffer.from(salt.slice(2), "hex"), Buffer.from(hash)]);
  return "0x" + hex(keccak_256(data)).slice(24);
}

// The Uniswap v4 PoolManager on X Layer (listed in Uniswap's v4 deployments for chain 196). The agent
// launchpad opens each agent's pool in it.
export const POOL_MANAGER = "0x360e68faccca8ca495c1b759fd9eee466db9fb32";
// A Uniswap v4 hook's lowest 14 address bits say which hook calls the pool manager makes. Version 3's
// salt is the first one from the project salt upward (SALT + n) that gives an address with exactly its
// flags there; the search is the same on every build, so the address depends only on the init code.
export function hookSalt(initcode, flags) {
  const hash = keccak_256(Buffer.from(initcode.replace(/^0x/, ""), "hex"));
  const data = Buffer.concat([Buffer.from("ff", "hex"), Buffer.from(FACTORY.slice(2), "hex"), Buffer.alloc(32), Buffer.from(hash)]);
  const base = BigInt(SALT);
  for (let n = 0n; n < 4_000_000n; n++) {
    const salt = ((base + n) % (1n << 256n)).toString(16).padStart(64, "0");
    data.write(salt, 21, "hex");
    const h = keccak_256(data);
    if ((((h[30] << 8) | h[31]) & 0x3fff) === flags) return { salt: "0x" + salt, address: "0x" + hex(h).slice(24) };
  }
  throw new Error("No salt found for the hook flags.");
}
const HOOK_FLAGS = 0x20cc;

const readJson = (p) => (existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null);

export function deployments(root, chainId) {
  const art = (name) => {
    const p = join(root, "contracts", "out", `${name}.json`);
    return existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null;
  };
  const list = [];
  const verifier = art("MLDSA44Verifier");
  if (verifier) {
    const v = { key: "verifier", name: "ML-DSA-44 verifier", contract: "MLDSA44Verifier", initcode: verifier.bytecode, settings: verifier.settings };
    v.address = create2(v.initcode);
    list.push(v);
    for (const [key, name, contract] of [
      ["registry", "Identity registry", "QeywardRegistry"],
      ["vault", "Vault", "QeywardVault"],
    ]) {
      const a = art(contract);
      if (!a) continue;
      const initcode = a.bytecode + word(v.address); // constructor(IMLDSA44Verifier verifier)
      list.push({ key, name, contract, initcode, address: create2(initcode), settings: a.settings });
    }
    // The agent launchpad: constructor(verifier, vault, pool manager). Each agent's token trades in its own
    // Uniswap v4 pool, with the launchpad as the pool's hook, so its address must carry the hook flags: it has
    // a salt of its own (hookSalt). The pool manager is on X Layer mainnet only, so it is offered there only.
    const vault = list.find((c) => c.key === "vault");
    const agents = art("QeywardAgents");
    if (agents && vault) {
      const initcode = agents.bytecode + word(v.address) + word(vault.address) + word(POOL_MANAGER);
      const { salt, address } = hookSalt(initcode, HOOK_FLAGS);
      list.push({ key: "agents", name: "Agent launchpad", contract: "QeywardAgents", initcode, address, salt, settings: agents.settings, poolManager: POOL_MANAGER, mainnetOnly: true });
    }
    // The 2-of-3 recovery vault: constructor(verifier), the same address on every network.
    const recovery = art("QeywardRecovery");
    if (recovery) {
      const initcode = recovery.bytecode + word(v.address);
      list.push({ key: "recovery", name: "Recovery vault", contract: "QeywardRecovery", initcode, address: create2(initcode), settings: recovery.settings });
    }
    // The post-quantum inbox: constructor(verifier), the same address on every network.
    const inbox = art("QeywardInbox");
    if (inbox) {
      const initcode = inbox.bytecode + word(v.address);
      list.push({ key: "inbox", name: "Inbox", contract: "QeywardInbox", initcode, address: create2(initcode), settings: inbox.settings });
    }
  }
  const contracts = Object.fromEntries(
    list.map((c) => [
      c.key,
      {
        address: c.address,
        name: c.name,
        contract: c.contract,
        ...(c.mainnetOnly ? { mainnetOnly: true } : {}),
        ...(c.poolManager ? { poolManager: c.poolManager } : {}),
      },
    ]),
  );
  return { chainId, factory: FACTORY, salt: SALT, contracts, list };
}

// The deployed addresses are pinned in contracts/deployments.json. A build whose compiled contracts would
// give other addresses stops here, instead of silently pointing the site at contracts that do not exist.
function checkPinned(root, d) {
  const file = join(root, "contracts", "deployments.json");
  if (!existsSync(file)) return;
  const pinned = JSON.parse(readFileSync(file, "utf8")).networks || {};
  for (const [chain, net] of Object.entries(pinned)) {
    for (const key of ["verifier", "registry", "vault", "agents", "recovery", "inbox"]) {
      const want = String(net[key] || "").toLowerCase();
      const got = String(d.contracts[key]?.address || "").toLowerCase();
      if (want && got !== want)
        throw new Error(
          `The ${key} address derived from contracts/out (${got || "none"}) is not the deployed one on chain ${chain} (${want}), pinned in contracts/deployments.json. ` +
            "Restore the deployed contracts, or redeploy and update that file in the same change.",
        );
    }
  }
}

// The deployment block of each pinned contract, by chain ID ({ "196": { "registry": 123, … } }), from the
// optional "blocks" object of each network in contracts/deployments.json. Pages read event history from there.
function pinnedBlocks(root) {
  const file = join(root, "contracts", "deployments.json");
  if (!existsSync(file)) return {};
  const pinned = JSON.parse(readFileSync(file, "utf8")).networks || {};
  const out = {};
  for (const [chain, net] of Object.entries(pinned)) {
    const blocks = Object.fromEntries(Object.entries(net.blocks || {}).filter(([, n]) => Number.isSafeInteger(n) && n >= 0));
    if (Object.keys(blocks).length) out[chain] = blocks;
  }
  return out;
}

// The same bundle with its messages in another language: dist/js/<code>/qeyward-core.js.
export async function buildCoreIn(root, dist, lang) {
  await build({ ...coreBundle(root), outfile: join(dist, "js", lang.code, "qeyward-core.js"), charset: "utf8", plugins: [translatePlugin(lang.tr)] });
}
const coreBundle = (root) => ({
  entryPoints: [join(root, "src", "lib", "core.js")],
  bundle: true,
  minify: true,
  format: "iife",
  globalName: "Qeyward",
  target: ["es2020"],
  legalComments: "eof",
  logLevel: "warning",
});
export async function buildCore(root, dist, chainId) {
  const d = deployments(root, chainId);
  checkPinned(root, d);
  const pub = { chainId: d.chainId, factory: d.factory, salt: d.salt, contracts: d.contracts, blocks: pinnedBlocks(root) };
  mkdirSync(join(root, "src", "lib"), { recursive: true });
  writeFileSync(join(root, "src", "lib", "deployments.gen.json"), JSON.stringify(pub, null, 2) + "\n");
  await build({ ...coreBundle(root), outfile: join(dist, "js", "qeyward-core.js") });
  // Init code for the /deploy page (only that page loads it).
  const data = {
    ...pub,
    items: d.list.map(({ key, name, contract, initcode, address, salt, settings, poolManager, mainnetOnly }) => ({
      key,
      name,
      contract,
      initcode,
      address,
      settings,
      ...(salt ? { salt } : {}),
      ...(poolManager ? { poolManager } : {}),
      ...(mainnetOnly ? { mainnetOnly } : {}),
    })),
  };
  writeFileSync(join(dist, "js", "deploy-data.js"), `window.QEYWARD_DEPLOY=${JSON.stringify(data)};\n`);
  return pub;
}
