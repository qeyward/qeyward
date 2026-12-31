/* Test your backup: the Qeyward signer (V.signer), a sandboxed frame with no network access that this page cannot
   read, opens an encrypted identity backup with its passphrase, exactly as it does for a restore on the Identity
   page (PBKDF2-SHA-256, 600,000 rounds → AES-256-GCM, the identity as additional data), rebuilds the ML-DSA-44 key
   from the seed, checks it against the file, signs a fresh test message and wipes the key. This page checks the
   public key it returns against the file and the test signature against that public key, then reads the registry
   and the vault for that identity. Nothing is imported, saved or sent from a wallet. */
(() => {
  "use strict";
  const { esc, explorerUrl, EVM } = window.Site;
  const V = window.Qeyward;
  const SITE = window.SITE;
  const root = document.querySelector("main.backup-page");
  if (!root || !V) return;
  const $ = (k) => root.querySelector(`[data-backup="${k}"]`);
  const fileInput = $("file");
  const form = $("form");
  const testBtn = $("test");
  const list = $("steps");
  const summary = $("summary");
  const message = $("message");
  const progress = $("progress");
  const short = (a) => (a ? `${a.slice(0, 8)}…${a.slice(-6)}` : "");
  const shortId = (id) => `${V.PREFIX}${String(id).replace(/^0x/, "").replace(V.PREFIX, "").slice(0, 8)}…`;
  const when = (iso) => {
    const d = new Date(iso);
    return Number.isFinite(d.getTime()) ? window.Site.when(d, "datetime") : "";
  };

  /* ---------- Steps ---------- */
  const STEPS = [
    { key: "format", title: "The file is an identity backup", text: "Version 1, with the identity, a salt, an IV and the encrypted 32-byte seed." },
    { key: "open", title: "The passphrase opens it", text: "In the Qeyward signer, AES-256-GCM decrypts the seed only with the right passphrase and only if no byte of the file was changed." },
    { key: "key", title: "The key matches its identity", text: "The seed rebuilds the ML-DSA-44 key pair; its public key and identity must equal the ones in the file." },
    { key: "sign", title: "The key signs", text: "The rebuilt key signs a fresh test message in the signer, and this page checks the signature against the public key in the file." },
    { key: "registry", title: `Registered on ${EVM.name}`, text: "The registry is asked which identity the backup’s wallet is registered with." },
    { key: "held", title: `What this key controls on ${EVM.name}`, text: "Assets that only an ML-DSA-44 signature from this key can move." },
  ];
  const LABEL = { done: "Passed", fail: "Failed", warn: "Check", info: "Read", skip: "Not run", busy: "Checking", todo: "To do" };
  let states = STEPS.map(() => ({ state: "todo" }));
  function render() {
    const done = states.slice(0, 4).filter((s) => s.state === "done").length;
    list.innerHTML = STEPS.map((step, i) => {
      const s = states[i];
      return (
        `<li class="deploy-item" data-step="${step.key}" data-done="${s.state === "done"}" data-state="${s.state}"><div class="deploy-item-main"><span class="deploy-index">${s.state === "done" ? "✓" : s.state === "fail" ? "✕" : i + 1}</span>` +
        `<div><h3>${esc(step.title)}</h3><p>${esc(step.text)}</p>${s.note ? `<small>${s.note}</small>` : ""}</div>` +
        `<span class="deploy-state">${esc(LABEL[s.state] || s.state)}</span></div></li>`
      );
    }).join("");
    if (states.some((s) => s.state !== "todo")) progress.textContent = `${done} of 4 backup checks passed`;
  }
  function set(i, state, note = "") {
    states[i] = { state, note };
    render();
  }
  function conclude(kind, html) {
    summary.hidden = false;
    summary.dataset.state = kind;
    summary.innerHTML = html;
  }

  /* ---------- File ---------- */
  let backup = null;
  let running = null;
  let loadSeq = 0;
  function reset({ keepFile = false } = {}) {
    loadSeq++;
    running?.abort();
    running = null;
    if (!keepFile) {
      backup = null;
      fileInput.value = "";
      $("file-facts").hidden = true;
      $("file-state").textContent = "No file yet";
      $("open-state").textContent = "Choose a file first";
    }
    testBtn.disabled = !backup;
    states = STEPS.map(() => ({ state: "todo" }));
    list.innerHTML = '<li class="deploy-empty">Choose a backup file, then open it in the Qeyward signer.</li>';
    progress.textContent = "Not tested yet";
    summary.hidden = true;
    summary.textContent = "";
    message.textContent = "";
    message.dataset.error = "false";
  }

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    if (!file) return reset(); // the picker was cancelled
    backup = null;
    reset({ keepFile: true });
    const seq = loadSeq;
    try {
      if (file.size > 1e4) throw Error("This file is larger than an identity backup.");
      const text = await file.text();
      if (seq !== loadSeq) return;
      backup = V.identityBackup.parse(text);
    } catch (err) {
      if (seq !== loadSeq) return;
      $("file-facts").hidden = true;
      $("file-state").textContent = "Not a backup";
      $("open-state").textContent = "Choose a file first";
      testBtn.disabled = true;
      states[0] = { state: "fail", note: esc(err.code === "backup-format" ? `${err.message} It may be a proof or another file.` : err.message) };
      render();
      progress.textContent = "Stopped at step 1";
      conclude("bad", "This file cannot be tested. Choose the file the Identity page saved when you exported the backup.");
      return;
    }
    const id = backup.identity;
    $("f-wallet").innerHTML = `<code>${esc(id.wallet)}</code>`;
    $("f-identity").innerHTML = `<code>${esc(shortId(id.address))}</code>`;
    $("f-created").textContent = when(id.createdAt);
    $("file-facts").hidden = false;
    $("file-state").textContent = file.name.length > 42 ? `${file.name.slice(0, 40)}…` : file.name;
    testBtn.disabled = false;
    $("open-state").textContent = "Ready";
    states[0] = { state: "done", note: `Wallet <code>${esc(short(id.wallet))}</code> · identity <code>${esc(shortId(id.address))}</code>` };
    render();
    V.signer.preload();
    testBtn.focus();
  });

  /* ---------- The test ---------- */
  // What the vault holds for an identity: OKB, and each token ever deposited to it that is still there.
  async function vaultHoldings(idHex, signal) {
    const vault = V.deployments.contracts.vault;
    const [okb, deposits] = await Promise.all([
      V.vault.balanceOf(idHex, V.NATIVE, signal),
      V.logs(vault.address, V.EVENTS.Deposited, [idHex], { limit: 200, signal }),
    ]);
    const tokens = [...new Set(deposits.map((l) => "0x" + String(l.topics[2]).slice(26).toLowerCase()))].filter((a) => a !== V.NATIVE);
    const held = await Promise.all(
      tokens.map(async (token) => {
        const [value, meta] = await Promise.all([V.vault.balanceOf(idHex, token, signal), V.erc20.meta(token, signal)]);
        if (value === 0n) return null;
        const symbol = meta.symbol ? meta.symbol.slice(0, 16) : short(token);
        return meta.decimals == null || meta.decimals > 36 ? `${value} base units of ${symbol}` : `${V.formatUnits(value, meta.decimals, 4)} ${symbol}`;
      }),
    );
    return [`${V.formatUnits(okb, 18, 6)} ${EVM.currency}`, ...held.filter(Boolean)].map((amount) => `Vault: ${amount}`);
  }
  async function onChain(idHex, wallet, signal) {
    const st = await V.status(signal);
    if (!st.registry) throw Error(`The ${SITE.short} contracts are not deployed on ${EVM.name}.`);
    const rec = await V.registry.identityOf(wallet, signal);
    if (rec.registered && rec.identity.toLowerCase() === idHex) {
      const since = rec.registeredAt ? /*tr*/ ` since ${window.Site.when(rec.registeredAt * 1000, "long")}` : "";
      set(4, "done", `Wallet <a href="${esc(explorerUrl("address", wallet))}" target="_blank" rel="noreferrer"><code>${esc(short(wallet))}</code></a> is registered with this identity${esc(since)}.`);
    } else if (rec.registered) {
      set(4, "warn", `Wallet <code>${esc(short(wallet))}</code> is now registered with another identity, <code>${esc(shortId(rec.identity))}</code>. This backup holds a different key (an earlier one, or one never registered): keep it while anything below is still held under its identity.`);
    } else {
      const other = window.Site.NETWORKS?.testnet ? ` If you registered on ${EVM.testnet ? /*tr*/ "mainnet" : /*tr*/ "the testnet"}, switch networks in the menu and test again.` : "";
      set(4, "warn", `No identity is registered for wallet <code>${esc(short(wallet))}</code> on ${esc(EVM.name)}.${esc(other)}`);
    }

    // What only this key can move: its vault balances.
    if (st.vault) set(5, "info", esc((await vaultHoldings(idHex, signal)).join(" · ")));
    else set(5, "skip", `The vault is not deployed on ${esc(EVM.name)}.`);
    return rec;
  }

  // The person typed the passphrase in the signer and then cancelled there (or the page stopped the test).
  function cancelled() {
    for (let i = 1; i < STEPS.length; i++) states[i] = { state: "todo" };
    render();
    progress.textContent = "Not tested yet";
    message.dataset.error = "false";
    message.textContent = "Cancelled in the Qeyward signer, so the test did not finish. If the signer refused the passphrase or the file, it said why there.";
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!backup || running) return;
    const controller = new AbortController();
    running = controller;
    const { signal } = controller;
    message.textContent = "";
    message.dataset.error = "false";
    summary.hidden = true;
    for (let i = 1; i < STEPS.length; i++) states[i] = { state: "todo" };
    testBtn.disabled = true;
    const id = backup.identity;
    try {
      set(1, "busy", "Type the passphrase of this backup in the Qeyward signer…");
      message.textContent = "Confirm in the Qeyward signer.";
      // The signer opens the file, rebuilds the key, refuses it if it does not match the file, signs a message of
      // its own choosing and wipes the key. A wrong passphrase is refused there, and the person can try again.
      let res;
      try {
        res = await V.signer.open({ format: "identity", file: backup, keep: false, probe: true }, { signal });
      } catch (err) {
        if (signal.aborted) return;
        if (err?.code === "cancelled") return cancelled();
        throw err;
      }
      if (signal.aborted) return;
      message.textContent = "";
      set(1, "done", "Opened in the Qeyward signer with your passphrase.");

      const pk = V.fromHex(id.publicKey);
      const same = res.publicKey === id.publicKey && res.address === id.address && V.identityAddress(pk) === id.address && res.identity === V.identityId(id.address);
      if (!same) {
        set(2, "fail", "The rebuilt public key differs from the one in the file. The file may have been altered.");
        for (let i = 3; i < STEPS.length; i++) states[i] = { state: "skip", note: "Needs step 3." };
        render();
        conclude("bad", "This backup does not match its identity. Do not rely on it.");
        return;
      }
      set(2, "done", `Public key ${V.PUBLIC_KEY_BYTES.toLocaleString("en-US")} bytes, identical · identity <code>${esc(shortId(id.address))}</code>`);
      const probe = res.probe;
      let valid = false;
      try {
        valid = probe?.message instanceof Uint8Array && probe.message.length > 0 && probe.signature instanceof Uint8Array && V.pq.verify(probe.signature, probe.message, pk);
      } catch {
        valid = false;
      }
      if (!valid) {
        set(3, "fail", "The test signature did not verify.");
        for (let i = 4; i < STEPS.length; i++) states[i] = { state: "skip", note: "Needs step 4." };
        render();
        conclude("bad", "The key in this backup did not produce a valid signature. Do not rely on it.");
        return;
      }
      const text = new TextDecoder().decode(probe.message);
      set(3, "done", `A ${V.SIGNATURE_BYTES.toLocaleString("en-US")}-byte signature over <code>${esc(text.length > 48 ? `${text.slice(0, 46)}…` : text)}</code>, a message the signer chose, valid under the public key in the file.`);

      set(4, "busy", `Reading the registry on ${esc(EVM.name)}…`);
      states[5] = { state: "busy", note: "" };
      render();
      let rec = null;
      try {
        rec = await onChain(V.identityId(id.address).toLowerCase(), id.wallet, signal);
      } catch (err) {
        if (signal.aborted) return;
        for (const i of [4, 5]) if (states[i].state === "busy" || states[i].state === "todo") states[i] = { state: "warn", note: "Could not be read." };
        render();
        message.dataset.error = "true";
        message.textContent = err instanceof Error && !(err instanceof TypeError) ? err.message : `Could not reach ${EVM.name}. The backup itself passed; check your connection to read the registry.`;
      }
      if (signal.aborted) return;
      const matches = rec?.registered && rec.identity.toLowerCase() === V.identityId(id.address).toLowerCase();
      if (rec?.registered && !matches) {
        conclude(
          "warn",
          `<strong>This backup opens, but it is not the key registered to your wallet now.</strong> It holds the ML-DSA-44 key of identity <code>${esc(shortId(id.address))}</code>; ` +
            `on ${esc(EVM.name)} the wallet is registered with <code>${esc(shortId(rec.identity))}</code>. Keep this file while anything is held under its identity, and test the backup of the current key too.`,
        );
        return;
      }
      conclude(
        "ok",
        `<strong>This backup works.</strong> It opens with your passphrase and holds the ML-DSA-44 key of identity <code>${esc(shortId(id.address))}</code>` +
          (matches ? `, the identity registered to your wallet on ${esc(EVM.name)}` : "") +
          ". Keep it where it is, with a second copy somewhere else.",
      );
    } catch (err) {
      if (signal.aborted) return;
      for (let i = 0; i < STEPS.length; i++) if (states[i].state === "busy") states[i] = { state: "fail", note: "Stopped by the error below." };
      render();
      message.dataset.error = "true";
      message.textContent = err instanceof Error ? err.message : "The test stopped.";
    } finally {
      if (running === controller) {
        running = null;
        testBtn.disabled = !backup;
      }
    }
  });

  $("clear").addEventListener("click", () => reset());
  // The signer wipes what it opened when the page is hidden; stop a test that is waiting for it.
  window.addEventListener("pagehide", () => running && reset({ keepFile: true }));
})();
