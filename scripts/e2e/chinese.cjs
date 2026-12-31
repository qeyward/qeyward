// End-to-end test of the Chinese pages (/zh/) against a local chain, with real ML-DSA-44 keys.
//   node scripts/dev-chain.mjs            (in another terminal; deploys every contract)
//   node build.mjs --no-privy && node scripts/e2e/chinese.cjs   (the test wallet connects through the built-in dialog)
// The other suites test every step in English; this one walks the main path in Chinese, because the scripts of
// those pages are translated copies: the language switch and links stay in the language, the docs search, a new
// identity made in the signer frame, registered and proven on the chain, the Scanner, the Verify page, a vault
// deposit and withdrawal, and an error message. The expected texts come from the phrase books in src/i18n/zh.
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { mkdtempSync, readFileSync, readdirSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { chainPage, connect, LOCAL } = require("./harness.cjs");

const root = join(__dirname, "..", "..");
const PORT = Number(process.env.E2E_PORT || 4399);
const ORIGIN = `http://127.0.0.1:${PORT}`;
const PASS = "correct horse battery staple";
const dir = mkdtempSync(join(tmpdir(), "qeyward-chinese-e2e-"));
const books = join(root, "src", "i18n", "zh");
const book = Object.assign({}, ...readdirSync(books).map((f) => JSON.parse(readFileSync(join(books, f), "utf8"))));
// The Chinese of an English phrase.
function zh(en) {
  if (!book[en]) throw new Error(`no translation of "${en}"`);
  return book[en];
}
const HAN = /[\u3400-\u9fff]/;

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
async function waitForServer() {
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(ORIGIN + "/")).ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error("the local server did not start");
}
const frameOf = async (page) => (await page.waitForSelector(".vq-signer iframe", { state: "attached" })).contentFrame();
// Fills the passphrase (when the frame asks for one) and clicks the frame's main button.
async function sign(page, title, { pass, twice } = {}) {
  const f = await frameOf(page);
  await f.waitForSelector(`h1:text-is(${JSON.stringify(zh(title))})`);
  if (pass) await f.fill("#pass", pass);
  if (twice) await f.fill("#pass2", pass);
  const view = await f.textContent("#view");
  await f.click("#go");
  return view;
}

(async () => {
  await rpc("eth_chainId");
  const server = spawn(process.execPath, [join(root, "scripts", "serve.mjs"), String(PORT)], { stdio: "ignore" });
  let browser;
  try {
    await waitForServer();
    browser = await chromium.launch();
    const page = await chainPage(browser, { account: Number(process.env.E2E_ACCOUNT || 5) });
    page.setDefaultTimeout(30000);
    const wallet = page.account;

    /* ---------- Language switch, links, search ---------- */
    await page.goto(ORIGIN + "/scanner/");
    await page.click('.site-actions .lang-switch a[hreflang="zh-CN"]');
    await page.waitForURL(ORIGIN + "/zh/scanner/");
    check("the switch opens the same page in Chinese", (await page.getAttribute("html", "lang")) === "zh-CN" && HAN.test(await page.textContent("h1")));
    await page.click(".desktop-nav a >> nth=0");
    await page.waitForURL(/\/zh\/identity\/$/);
    check("the menu stays in Chinese", HAN.test(await page.title()));
    const out = await page.evaluate(() => [...document.querySelectorAll("a[href]")].filter((a) => a.origin === location.origin && !a.hasAttribute("hreflang") && !/^\/zh\//.test(a.pathname) && !/\.\w+$/.test(a.pathname)).map((a) => a.pathname));
    check("no link leaves the Chinese pages", !out.length, out.join(" "));
    await page.goto(ORIGIN + "/zh/docs/");
    const index = await page.evaluate(() => fetch("/zh/docs-index.json").then((r) => r.json()));
    check("the docs search index is in Chinese", index.length > 200 && index.filter((e) => HAN.test(e.title + e.text)).length > index.length * 0.95);
    await page.click('.site-actions .lang-switch a[hreflang="en"]');
    await page.waitForURL(ORIGIN + "/docs/");
    check("the switch goes back to English", (await page.getAttribute("html", "lang")) === "en");

    /* ---------- Identity ---------- */
    await page.goto(ORIGIN + "/zh/identity/");
    await page.waitForFunction(() => window.Qeyward?.signer && window.Site?.wallet);
    await connect(page);
    await page.waitForSelector('[data-action="create"]');
    await page.click('[data-action="create"]');
    const view = await sign(page, "Create your identity key", { pass: PASS, twice: true });
    check("the signer frame is in Chinese and shows the wallet", HAN.test(view) && view.includes(wallet));
    await page.waitForSelector('.identity-console[data-session="unlocked"]');
    const address = (await page.locator(".identity-profile-main code").textContent()).trim();
    check("the identity address keeps its format", /^qeyward:v1:ml-dsa-44:[0-9a-f]{64}$/.test(address), address);
    const [dl] = await Promise.all([page.waitForEvent("download"), page.click('.identity-recovery [data-action="export"]')]);
    const file = join(dir, dl.suggestedFilename());
    await dl.saveAs(file);
    const backup = JSON.parse(readFileSync(file, "utf8"));
    check("the backup file is the same as in English", backup.version === 1 && backup.identity.address === address && !HAN.test(JSON.stringify(backup)), Object.keys(backup).join());
    await page.click('.identity-commitment [data-action="prepare"]');
    await sign(page, "Link your identity to this wallet");
    await page.waitForSelector('[data-action="prove"]:not([disabled])');
    let registered = false;
    for (let i = 0; i < 60 && !registered; i++) {
      registered = await page.evaluate(async (w) => (await Qeyward.registry.identityOf(w)).registered, wallet);
      if (!registered) await page.waitForTimeout(500);
    }
    check("the wallet is registered on the chain", registered);
    await page.click('[data-action="prove"]');
    await sign(page, "Sign a proof that you hold this key");
    await page.waitForSelector(".identity-proof-list li");
    const status = await page.locator(".identity-preview-context [role=status]").textContent();
    check("the status line is in Chinese", HAN.test(status) && !/[a-z]{4,} [a-z]{3,}/.test(status), status);

    /* ---------- Verify and Scanner ---------- */
    const [proofFile] = await Promise.all([page.waitForEvent("download"), page.click('[data-action="download-proof"]')]);
    const proofPath = join(dir, proofFile.suggestedFilename());
    await proofFile.saveAs(proofPath);
    check("the proof file has no Chinese in it", !HAN.test(readFileSync(proofPath, "utf8")));
    const nonce = JSON.parse(readFileSync(proofPath, "utf8")).nonce;
    await page.goto(`${ORIGIN}/zh/verify/?wallet=${wallet}&nonce=${nonce}`);
    await page.waitForFunction((t) => document.body.innerText.includes(t), zh("The identity is still registered to this wallet."));
    check("a shared proof verifies on the Chinese page", true);
    await page.goto(`${ORIGIN}/zh/scanner/?address=${wallet}`);
    await page.waitForFunction((t) => document.querySelector("main").innerText.includes(t), zh("Identity Linked"));
    check("the Scanner shows the linked identity", true);
    await page.goto(ORIGIN + "/zh/scanner/");
    await page.fill("main form input", "0x1234");
    await page.click("main form button[type=submit]");
    await page.waitForFunction(() => /[\u3400-\u9fff]/.test(document.querySelector("main [role=alert]")?.textContent || ""));
    check("a wrong address is refused in Chinese", true);

    /* ---------- Vault ---------- */
    await page.goto(ORIGIN + "/zh/vault/");
    await page.waitForFunction(() => window.Site?.wallet?.address);
    await page.click('.vault-session [data-action="unlock"]');
    await sign(page, "Unlock your identity", { pass: PASS });
    await page.waitForFunction(() => document.querySelector('form[data-form="deposit"] input[name="target"][value="mine"]')?.checked);
    await page.fill('form[data-form="deposit"] input[name=amount]', "0.5");
    await page.click('form[data-form="deposit"] button[type=submit]');
    const held = () => page.evaluate(async (a) => String(await Qeyward.vault.balanceOf("0x" + a.split(":").pop())), address);
    for (let i = 0; i < 60 && (await held().catch(() => "0")) !== "500000000000000000"; i++) await page.waitForTimeout(500);
    check("a deposit reaches the vault", (await held()) === "500000000000000000", await held());
    await page.click('[data-mode="withdraw"]');
    await page.fill('form[data-form="withdraw"] input[name=to]', page.accounts[1]);
    await page.fill('form[data-form="withdraw"] input[name=amount]', "0.2");
    await page.click('form[data-form="withdraw"] button[type=submit]');
    const f = await frameOf(page);
    await f.waitForFunction((to) => document.querySelector("#view")?.textContent.toLowerCase().includes(to), page.accounts[1].toLowerCase());
    check("the signer shows the withdrawal in Chinese", HAN.test(await f.textContent("h1")));
    await f.click("#go");
    for (let i = 0; i < 120 && (await held()) !== "300000000000000000"; i++) await page.waitForTimeout(500);
    check("the signed withdrawal is paid out", (await held()) === "300000000000000000", await held());

    const errors = page.errors.filter((e) => !/Failed to load resource|net::ERR/.test(e));
    check("no script errors", !errors.length, errors.slice(0, 3).join(" | "));
  } catch (err) {
    failures.push(err.stack || String(err));
    console.log("FAIL", err.message);
  } finally {
    await browser?.close();
    server.kill();
  }
  console.log(failures.length ? `\n${failures.length} failed, ${passed} passed:\n- ${failures.join("\n- ")}` : `\n${passed} checks passed`);
  process.exit(failures.length ? 1 : 0);
})();
