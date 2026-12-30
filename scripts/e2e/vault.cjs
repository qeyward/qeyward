// End-to-end test of the Vault page against a local chain, with real ML-DSA-44 signatures made in the
// Qeyward signer frame (dist/signer.html), never in the page.
//   node scripts/dev-chain.mjs            (in another terminal; deploys every contract)
//   node build.mjs --no-privy && node scripts/e2e/vault.cjs   (the test wallet connects through the built-in dialog)
// Set-up (as the Identity page would leave it): an ML-DSA-44 identity registered for the test wallet, its
// encrypted backup saved in the browser's IndexedDB, and two test ERC-20s, one with 18 decimals and one with 6.
// Then, through /vault the way a person would, every flow that unlocks or signs:
//   unlock in the frame (a wrong passphrase refused, then the right one); deposit OKB and both tokens; withdraw
//   part of each, signed in the frame (the frame shows the amount, recipient and token); cancel a withdrawal
//   in the frame (nothing moves, no error); sign a withdrawal to copy, then submit it from the relay panel; a
//   request refused because the frame locked; the frame's own 15-minute lock.
// Every step is checked on the chain as well as on the page.
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { readFileSync, mkdtempSync } = require("node:fs");
const { randomBytes } = require("node:crypto");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const solc = require("solc");
const { chainPage, connect, LOCAL } = require("./harness.cjs");

const root = join(__dirname, "..", "..");
const PORT = Number(process.env.E2E_PORT || 4398);
const ORIGIN = `http://127.0.0.1:${PORT}`;
const deployments = JSON.parse(readFileSync(join(root, "src", "lib", "deployments.gen.json"), "utf8"));
const VAULT = deployments.contracts.vault.address;
const REGISTRY = deployments.contracts.registry.address;
const OKB = "0x0000000000000000000000000000000000000000";
const PASS = "correct horse battery staple";
const E18 = 10n ** 18n;
const dir = mkdtempSync(join(tmpdir(), "qeyward-vault-e2e-"));
// Chromium logs this when the signer frame (src/lib/signer.js, not this page) moves focus to its passphrase
// field or Sign button while the frame has no user activation of its own. It is not an error of the page.
const FRAME_FOCUS = /focus-without-user-activation/;
const pageErrors = (p) => p.errors.filter((e) => !FRAME_FOCUS.test(e));

let passed = 0;
const failures = [];
function check(name, ok, detail = "") {
  if (ok) passed++;
  else failures.push(`${name}${detail ? `: ${detail}` : ""}`);
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${!ok && detail ? ` (${detail})` : ""}`);
}
async function rpc(method, params = []) {
  const r = await fetch(LOCAL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  const j = await r.json();
  if (j.error) throw new Error(j.error.message);
  return j.result;
}
let keccak;
async function selector(sig) {
  keccak ||= (await import("@noble/hashes/sha3.js")).keccak_256;
  return Buffer.from(keccak(Buffer.from(sig))).toString("hex").slice(0, 8);
}
const word = (v) => (typeof v === "bigint" || typeof v === "number" ? BigInt(v).toString(16) : String(v).replace(/^0x/, "").toLowerCase()).padStart(64, "0");
async function call(to, sig, ...args) {
  return rpc("eth_call", [{ to, data: "0x" + (await selector(sig)) + args.map(word).join("") }, "latest"]);
}
const words = (hex) => hex.slice(2).match(/.{64}/g) || [];
async function send(from, to, data, value = 0n) {
  const hash = await rpc("eth_sendTransaction", [{ from, ...(to ? { to } : {}), data, value: "0x" + value.toString(16), gas: "0x1c9c380" }]);
  let r = null;
  for (let i = 0; i < 100 && !r; i++) {
    r = await rpc("eth_getTransactionReceipt", [hash]);
    if (!r) await new Promise((ok) => setTimeout(ok, 100));
  }
  if (r?.status !== "0x1") throw new Error(`transaction to ${to} reverted`);
  return r;
}
const vaultBalance = async (identity, asset) => BigInt(await call(VAULT, "balanceOf(bytes32,address)", identity, asset));
const vaultNonce = async (identity) => BigInt(await call(VAULT, "nonceOf(bytes32)", identity));
const tokenBalance = async (token, owner) => BigInt(await call(token, "balanceOf(address)", owner));
const ethBalance = async (owner) => BigInt(await rpc("eth_getBalance", [owner, "latest"]));

// Two small ERC-20s, one with 18 decimals and one with 6.
const TOKENS = `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
abstract contract Base {
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;
    function mint(address to, uint256 amount) external { balanceOf[to] += amount; }
    function approve(address spender, uint256 amount) external returns (bool) { allowance[msg.sender][spender] = amount; return true; }
    function transfer(address to, uint256 amount) external returns (bool) { balanceOf[msg.sender] -= amount; balanceOf[to] += amount; return true; }
    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        allowance[from][msg.sender] -= amount; balanceOf[from] -= amount; balanceOf[to] += amount; return true;
    }
}
contract EightToken is Base {
    function name() external pure returns (string memory) { return "Eighteen Test Token"; }
    function symbol() external pure returns (string memory) { return "TEIGHT"; }
    function decimals() external pure returns (uint8) { return 18; }
}
contract SixToken is Base {
    function name() external pure returns (string memory) { return "Six Test Dollar"; }
    function symbol() external pure returns (string memory) { return "TSIX"; }
    function decimals() external pure returns (uint8) { return 6; }
}`;
function compileTokens() {
  const input = { language: "Solidity", sources: { "T.sol": { content: TOKENS } }, settings: { optimizer: { enabled: true, runs: 200 }, outputSelection: { "*": { "*": ["evm.bytecode.object"] } } } };
  const out = JSON.parse(solc.compile(JSON.stringify(input)));
  const errs = (out.errors || []).filter((e) => e.severity === "error");
  if (errs.length) throw new Error(errs.map((e) => e.formattedMessage).join("\n"));
  const c = out.contracts["T.sol"];
  return { eight: "0x" + c.EightToken.evm.bytecode.object, six: "0x" + c.SixToken.evm.bytecode.object };
}

async function waitForServer() {
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(ORIGIN + "/")).ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error("the local server did not start");
}
const signerFrame = async (page) => (await page.waitForSelector(".vq-signer iframe", { state: "attached" })).contentFrame();
const signerShown = (page) => page.evaluate(() => !!document.querySelector(".vq-signer") && !document.querySelector(".vq-signer").hidden);
async function waitText(page, sel, re, timeout = 120000) {
  await page.waitForFunction(([s, src]) => new RegExp(src).test(document.querySelector(s)?.textContent || ""), [sel, re.source], { timeout });
  return page.locator(sel).first().textContent();
}
// Waits for a flow to end: its result, or its error (thrown, so the test stops with the page's message).
async function flowResult(page, form, re, timeout = 120000) {
  const sel = `${form} .vault-flow`;
  await page.waitForFunction(
    ([s, src]) => {
      const f = document.querySelector(s);
      return !!f && (new RegExp(src).test(f.querySelector(".vault-result")?.textContent || "") || !!f.querySelector(".vault-error"));
    },
    [sel, re.source],
    { timeout },
  );
  const { err, result } = await page.evaluate((s) => ({ err: document.querySelector(`${s} .vault-error`)?.textContent, result: document.querySelector(`${s} .vault-result`)?.textContent }), sel);
  if (err) throw new Error(`${form}: ${err}`);
  return result;
}
// Saves an encrypted identity backup in this origin's IndexedDB, as the Identity page does.
async function saveBackup(page, wallet, json) {
  await page.evaluate(
    ({ wallet, json }) =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open("qeyward-identity-v1", 1);
        req.onupgradeneeded = () => req.result.createObjectStore("encrypted-identities");
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction("encrypted-identities", "readwrite");
          tx.objectStore("encrypted-identities").put(json, wallet);
          tx.oncomplete = () => (db.close(), resolve());
          tx.onerror = () => reject(tx.error);
        };
      }),
    { wallet, json },
  );
}
// Unlocks the saved identity through the page's button and the frame's passphrase field.
async function unlockInFrame(page, { wrongFirst = false } = {}) {
  await page.click('.vault-session [data-action="unlock"]');
  const f = await signerFrame(page);
  await f.waitForSelector("text=Unlock your identity");
  if (wrongFirst) {
    await f.fill("#pass", "not the right passphrase");
    await f.click("#go");
    await f.waitForFunction(() => document.querySelector("#err")?.textContent.length > 0, null, { timeout: 60000 });
    check("a wrong passphrase is refused in the frame", /incorrect/.test(await f.textContent("#err")));
    check("the page stays locked while the frame refuses the passphrase", !(await page.evaluate(() => Qeyward.signer.unlocked)) && /Vault session locked/.test(await page.textContent(".vault-session h2")));
  }
  await f.fill("#pass", PASS);
  await f.click("#go");
  await waitText(page, ".vault-session h2", /Identity unlocked/, 60000);
  return f;
}

(async () => {
  if ((await rpc("eth_getCode", [VAULT, "latest"])) === "0x") throw new Error(`No vault contract on ${LOCAL}: start node scripts/dev-chain.mjs first.`);

  // A static check: the page script holds no passphrase field, decrypts nothing and signs nothing itself.
  const source = readFileSync(join(root, "public", "js", "vault.js"), "utf8");
  check(
    "vault.js has no passphrase field, decryption, key generation or signing of its own",
    !/type="password"|crypto\.subtle|pq\.sign\(|pq\.keygen\(|secretKey|PBKDF2|\.decrypt\(|\.encrypt\(/.test(source),
  );

  const server = spawn(process.execPath, [join(root, "scripts", "serve.mjs"), String(PORT)], { stdio: "ignore" });
  let browser, page, me;
  try {
    await waitForServer();
    browser = await chromium.launch();

    /* ---------- Chain set-up: tokens ---------- */
    const accounts = await rpc("eth_accounts");
    const { eight, six } = compileTokens();
    const EIGHT = (await send(accounts[0], null, eight)).contractAddress.toLowerCase();
    const SIX = (await send(accounts[0], null, six)).contractAddress.toLowerCase();

    // A new wallet for every run (anvil signs for it once impersonated, and lists it in eth_accounts), so the
    // test registers a fresh identity each time, on a new chain or one an earlier run used.
    me = "0x" + randomBytes(20).toString("hex");
    await rpc("anvil_impersonateAccount", [me]);
    await rpc("anvil_setBalance", [me, "0x" + (100n * E18).toString(16)]);
    const pageFor = async (opts = {}) => {
      const p = await chainPage(browser, { account: (await rpc("eth_accounts")).map((a) => a.toLowerCase()).indexOf(me), ...opts });
      if (p.account.toLowerCase() !== me) throw new Error("The test wallet is not the new account.");
      p.setDefaultTimeout(120000);
      return p;
    };
    page = await pageFor();
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: ORIGIN });
    await send(accounts[0], EIGHT, "0x" + (await selector("mint(address,uint256)")) + word(me) + word(1000n * E18));
    await send(accounts[0], SIX, "0x" + (await selector("mint(address,uint256)")) + word(me) + word(1000n * 10n ** 6n));

    /* ---------- Identity set-up, as the Identity page leaves it (that page is tested on its own) ---------- */
    await page.goto(ORIGIN + "/lab/");
    await page.waitForFunction(() => window.Qeyward && window.Qeyward.identityBackup);
    const made = await page.evaluate(
      async ({ wallet, pass, registry }) => {
        const V = window.Qeyward;
        const seed = V.randomSeed();
        const keys = V.pq.keygen(seed);
        const address = V.identityAddress(keys.publicKey);
        const identity = V.identityId(address);
        const backup = await V.identityBackup.encrypt({ address, publicKey: V.toHex(keys.publicKey), wallet, createdAt: new Date().toISOString() }, seed, pass);
        const digest = V.digests.binding({ chainId: 196, registry, wallet, identity, nonce: 0n });
        const data = V.registry.registerData(keys.publicKey, V.pq.sign(digest, keys.secretKey));
        seed.fill(0);
        keys.secretKey.fill(0);
        return { address, identity, publicKey: V.toHex(keys.publicKey), backup: JSON.stringify(backup), data };
      },
      { wallet: me, pass: PASS, registry: REGISTRY },
    );
    await send(me, REGISTRY, made.data);
    check("the test identity is registered for the wallet", "0x" + words(await call(REGISTRY, "identityOf(address)", me))[0] === made.identity);
    await saveBackup(page, me, made.backup);
    const ID = made.identity;

    /* ---------- Unlock in the frame ---------- */
    await page.goto(ORIGIN + "/vault/");
    await waitText(page, "[data-fact=status]", /Live/);
    await connect(page);
    await page.waitForSelector('.vault-session [data-action="unlock"]');
    const sessionText = await page.textContent(".vault-session");
    check("the session panel offers Unlock in the signer, with the saved identity", sessionText.includes(made.address) && /Unlock in the signer/.test(sessionText) && /typed in the Qeyward signer/.test(sessionText));
    check("the page has no passphrase field", (await page.locator("main input[type=password]").count()) === 0);
    const f = await unlockInFrame(page, { wrongFirst: true });
    check("the right passphrase unlocks the identity", (await page.textContent(".vault-session code")) === made.address && (await page.evaluate(() => Qeyward.signer.unlocked && Qeyward.signer.identity)) === ID);
    check("the signer hides once unlocked", !(await signerShown(page)));
    check("the page still has no passphrase field", (await page.locator("main input[type=password]").count()) === 0);

    /* ---------- Deposits ---------- */
    const dep = 'form[data-form="deposit"]';
    await page.waitForFunction(() => document.querySelector('form[data-form="deposit"] input[name="target"][value="mine"]')?.checked);
    await page.fill(`${dep} input[name=amount]`, "1");
    await page.click(`${dep} button[type=submit]`);
    check("the OKB deposit completes on the page", /Deposited 1 OKB/.test(await flowResult(page, dep, /Deposited/)));
    check("the vault holds 1 OKB for the identity", (await vaultBalance(ID, OKB)) === E18);

    await page.check(`${dep} input[name=asset][value=token]`);
    await page.fill(`${dep} input[name=token]`, EIGHT);
    await waitText(page, `${dep} .vault-hint`, /TEIGHT/);
    await page.fill(`${dep} input[name=amount]`, "100");
    await page.click(`${dep} button[type=submit]`);
    check("the 18-decimal token's deposit (approve, then deposit) completes on the page", /Deposited 100 TEIGHT/.test(await flowResult(page, dep, /Deposited 100/)));
    check("the vault holds 100 TEIGHT for the identity", (await vaultBalance(ID, EIGHT)) === 100n * E18);

    await page.fill(`${dep} input[name=token]`, SIX);
    await waitText(page, `${dep} .vault-hint`, /TSIX/);
    await page.fill(`${dep} input[name=amount]`, "250");
    await page.click(`${dep} button[type=submit]`);
    check("the other token's deposit completes on the page", /Deposited 250 TSIX/.test(await flowResult(page, dep, /Deposited 250/)));
    check("the vault holds 250 TSIX for the identity", (await vaultBalance(ID, SIX)) === 250n * 10n ** 6n);

    /* ---------- Withdrawals signed in the frame ---------- */
    const wd = 'form[data-form="withdraw"]';
    const to = "0x" + [...crypto.getRandomValues(new Uint8Array(20))].map((b) => b.toString(16).padStart(2, "0")).join("");
    await page.click('[data-mode="withdraw"]');
    await page.waitForSelector(`${wd} select[name=asset] option[value="${EIGHT}"]`, { state: "attached" });
    await page.waitForSelector(`${wd} select[name=asset] option[value="${SIX}"]`, { state: "attached" });
    await page.fill(`${wd} input[name=to]`, to);

    async function withdrawInFrame(asset, amount, shows, label) {
      const nonce = await vaultNonce(ID);
      const before = await vaultBalance(ID, asset);
      const recipient = asset === OKB ? await ethBalance(to) : await tokenBalance(asset, to);
      await page.selectOption(`${wd} select[name=asset]`, asset === OKB ? "eth" : asset);
      await page.fill(`${wd} input[name=amount]`, amount.text);
      await page.click(`${wd} button[type=submit]`);
      await f.waitForSelector("text=Withdraw from your vault");
      check(`${label}: the page waits for the signer`, /Qeyward signer/.test(await page.textContent(`${wd} .vault-progress`)));
      const view = await f.textContent("#view");
      check(`${label}: the frame shows the amount, recipient and vault`, view.includes(shows) && view.includes(to) && view.includes("Vault") && view.includes("X Layer"), view.slice(0, 300));
      await f.click("#go");
      const result = await flowResult(page, wd, /Withdrew/);
      check(`${label}: the page reports the withdrawal`, result.includes(`Withdrew ${amount.shown}`), result);
      const recipientAfter = asset === OKB ? await ethBalance(to) : await tokenBalance(asset, to);
      check(`${label}: on-chain, the vault paid the recipient and the nonce moved`, (await vaultBalance(ID, asset)) === before - amount.units && recipientAfter === recipient + amount.units && (await vaultNonce(ID)) === nonce + 1n);
    }
    await withdrawInFrame(OKB, { text: "0.25", units: E18 / 4n, shown: "0.25 OKB" }, "0.25 OKB", "OKB withdrawal");
    await withdrawInFrame(EIGHT, { text: "40", units: 40n * E18, shown: "40 TEIGHT" }, "40 TEIGHT", "18-decimal token withdrawal");
    await withdrawInFrame(SIX, { text: "12.5", units: 12_500_000n, shown: "12.5 TSIX" }, "12.5 TSIX", "Other token withdrawal (decimals and symbol from the page)");

    /* ---------- Cancel in the frame: nothing moves ---------- */
    {
      const nonce = await vaultNonce(ID);
      const before = await vaultBalance(ID, OKB);
      const recipient = await ethBalance(to);
      await page.selectOption(`${wd} select[name=asset]`, "eth");
      await page.fill(`${wd} input[name=amount]`, "0.1");
      await page.click(`${wd} button[type=submit]`);
      await f.waitForSelector("text=Withdraw from your vault");
      await f.click("text=Cancel");
      await page.waitForFunction(() => !document.querySelector('form[data-form="withdraw"] .vault-pipeline'));
      await page.waitForFunction(() => !document.querySelector('form[data-form="withdraw"] button[type=submit]').disabled);
      check("Cancel in the frame goes back quietly: no error, no steps left on the page", (await page.locator(`${wd} .vault-error`).count()) === 0 && (await page.locator(`${wd} .vault-result`).count()) === 0);
      check("the signer hides after Cancel", !(await signerShown(page)));
      check("Cancel moved nothing on-chain", (await vaultBalance(ID, OKB)) === before && (await vaultNonce(ID)) === nonce && (await ethBalance(to)) === recipient);
      check("the key stays unlocked after Cancel", await page.evaluate(() => Qeyward.signer.unlocked));
    }

    /* ---------- Sign to copy, then submit from the relay panel ---------- */
    {
      const nonce = await vaultNonce(ID);
      const before = await vaultBalance(ID, OKB);
      const recipient = await ethBalance(to);
      await page.selectOption(`${wd} select[name=asset]`, "eth");
      await page.fill(`${wd} input[name=amount]`, "0.05");
      await page.click(`${wd} [data-action="sign-copy"]`);
      await f.waitForSelector("text=Withdraw from your vault");
      check("the copy flow asks the frame too, showing 0.05 OKB", (await f.textContent("#view")).includes("0.05 OKB"));
      await f.click("#go");
      await page.waitForFunction(() => document.querySelector("[data-signed]")?.value.includes("qeyward.withdrawal"));
      const signed = await page.inputValue("[data-signed]");
      const parsed = JSON.parse(signed);
      check("the signed withdrawal carries the frame's signature and the public key", parsed.signature.length === 4840 && parsed.publicKey === made.publicKey && parsed.amount === String(E18 / 20n));
      check("signing to copy moved nothing yet", (await vaultBalance(ID, OKB)) === before && (await vaultNonce(ID)) === nonce);
      await page.fill('textarea[name="relay"]', signed);
      await waitText(page, ".vault-relay-summary", /Valid ML-DSA-44/);
      await page.waitForFunction(() => !document.querySelector('[data-action="relay"]')?.disabled);
      await page.click('[data-action="relay"]');
      const relayed = await flowResult(page, ".vault-relay", /Submitted/);
      check("the relay panel submits the signed withdrawal", /Submitted\. 0\.05 OKB went to/.test(relayed), relayed);
      check("on-chain, the relayed withdrawal paid 0.05 OKB", (await vaultBalance(ID, OKB)) === before - E18 / 20n && (await ethBalance(to)) === recipient + E18 / 20n && (await vaultNonce(ID)) === nonce + 1n);
    }

    /* ---------- The frame locked behind the page: the request is refused, the page locks ---------- */
    {
      const nonce = await vaultNonce(ID);
      await page.evaluate(() => Qeyward.signer.lock());
      await page.selectOption(`${wd} select[name=asset]`, "eth");
      await page.fill(`${wd} input[name=amount]`, "0.01");
      await page.click(`${wd} button[type=submit]`);
      await waitText(page, ".vault-session", /locked/i);
      await page.waitForSelector('.vault-session [data-action="unlock"]');
      check("a request to a locked signer shows the locked state, ready to unlock again", /Unlock it again/.test(await page.textContent(".vault-session")) && /Unlock to withdraw/.test(await page.textContent(".vault-operation")));
      check("nothing was signed or sent while locked", (await vaultNonce(ID)) === nonce);
      await unlockInFrame(page);
      check("the identity unlocks again", await page.evaluate(() => Qeyward.signer.unlocked));
      check("the withdrawal form starts clean after unlocking again", (await page.locator(`${wd} .vault-error`).count()) === 0 && (await page.locator(`${wd} button[type=submit]`).isEnabled()));
    }

    /* ---------- Lock now ---------- */
    await page.click('.vault-session [data-action="lock"]');
    await waitText(page, ".vault-session h2", /Vault session locked/);
    check("Lock now locks the signer too", !(await page.evaluate(() => Qeyward.signer.unlocked)) && !(await page.evaluate(() => Qeyward.signer.status().then((s) => s.unlocked))));

    check("no errors in the page", pageErrors(page).length === 0, pageErrors(page).join(" | "));

    /* ---------- The frame's own 15-minute lock reaches the page ---------- */
    {
      const p2 = await pageFor();
      await p2.clock.install();
      await p2.goto(ORIGIN + "/lab/");
      await saveBackup(p2, me, made.backup);
      await p2.goto(ORIGIN + "/vault/");
      await connect(p2);
      await p2.waitForSelector('.vault-session [data-action="unlock"]');
      await unlockInFrame(p2);
      await p2.clock.fastForward("16:00");
      await waitText(p2, ".vault-session", /locked after 15 minutes/);
      check("after 15 minutes without use the frame locks the key and the page shows it", !(await p2.evaluate(() => Qeyward.signer.unlocked)) && (await p2.locator('.vault-session [data-action="unlock"]').count()) === 1);
      check("no errors in the second page", pageErrors(p2).length === 0, pageErrors(p2).join(" | "));
      await p2.context().close();
    }
  } catch (err) {
    failures.push(err.message);
    console.log("FAIL", err.message.split("\n")[0]);
    if (page) {
      const where = join(dir, "failure.png");
      await page.screenshot({ path: where, fullPage: true }).catch(() => {});
      console.log("  screenshot:", where);
      if (page.errors.length) console.log("  page errors:", page.errors.join(" | "));
    }
  } finally {
    await browser?.close();
    server.kill();
    if (me) await rpc("anvil_stopImpersonatingAccount", [me]).catch(() => {});
  }
  console.log(`\n${passed} passed, ${failures.length} failed`);
  process.exit(failures.length ? 1 : 0);
})();
