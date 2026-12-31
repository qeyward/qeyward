/* Protection report: for one wallet, the assets its ECDSA key alone guards (OKB, and the tokens its vault has
   held, at the address) beside the ones the vault holds under its registered identity, which move only with an
   ML-DSA-44 signature. Then the next steps, ticked from the same reads. Everything is read from the public RPC;
   nothing is signed, saved or published. Amounts are never converted into a currency. */
(() => {
  "use strict";
  const { esc, explorerUrl, validAddress, EVM } = window.Site;
  const V = window.Qeyward;
  const SITE = window.SITE;
  const root = document.querySelector("main.protection-page");
  if (!root || !V) return;
  const $ = (k) => root.querySelector(`[data-protect="${k}"]`);
  const input = $("wallet");
  const message = $("message");
  const short = (a) => (a ? `${a.slice(0, 8)}…${a.slice(-6)}` : "");
  const shortId = (id) => `${V.PREFIX}${String(id).replace(/^0x/, "").slice(0, 8)}…`;
  const link = (path) => window.Site.href(window.Site.withNetwork(path));
  const fmt = (v, d, digits = 6) => V.formatUnits(v, d, digits);
  $("net").textContent = EVM.name;

  let current = null;
  let shown = null; // the wallet whose report is on the page
  function hideReport() {
    $("report").hidden = true;
    $("next-box").hidden = true;
    shown = null;
  }

  // One line of the report: a label and an amount (null when nothing can be held there yet).
  function amountRow(label, value, decimals, unit, digits) {
    const empty = value === null || value === 0n;
    const text = value === null ? "—" : `${fmt(value, decimals, digits)} ${unit}`;
    return `<li class="${empty ? "is-empty" : ""}"><span>${esc(label)}</span><b>${esc(text)}</b></li>`;
  }

  // Share of one asset that sits under the ML-DSA-44 key, drawn as two bars (no prices, no totals across assets).
  function shareBlock(label, exposed, guarded, decimals, unit) {
    const total = exposed + guarded;
    if (total === 0n) return "";
    const pct = Number((guarded * 10000n) / total) / 100;
    const w = (v) => `${Math.max(0, Math.min(100, (Number((v * 10000n) / total) / 100))).toFixed(2)}%`;
    return (
      `<div class="pqt-size"><p class="pqt-size-label">${esc(label)} · ${esc(pct.toLocaleString("en-US", { maximumFractionDigits: 2 }))}% under ML-DSA-44</p>` +
      `<div class="pqt-size-row"><span>ECDSA alone</span><i style="--w: ${w(exposed)}"></i><b>${esc(fmt(exposed, decimals, 4))}</b></div>` +
      `<div class="pqt-size-row is-pq"><span>ML-DSA-44</span><i style="--w: ${w(guarded)}"></i><b>${esc(fmt(guarded, decimals, 4))}</b></div>` +
      `<p class="pqt-hint">${esc(unit)}</p></div>`
    );
  }

  const STEP_DEFS = [
    { key: "identity", title: "Create and register an identity", text: "An ML-DSA-44 key made in your browser, bound to this wallet in the registry.", action: ["/identity", "Open Identity"] },
    { key: "backup", title: "Test your backup", text: "Open the encrypted backup with its passphrase and check it holds the registered key. No page can see your backup, so this one stays open for you to tick yourself.", action: ["/backup", "Test your backup"], manual: true },
    { key: "proof", title: "Publish a proof", text: "A signed, on-chain statement that this wallet holds the key of its identity, which anyone can check.", action: ["/verify", "Open Verify"] },
    { key: "vault", title: "Move something into the vault", text: "Deposits there leave only with a withdrawal signed by the ML-DSA-44 key.", action: ["/vault", "Open Vault"] },
  ];

  function renderSteps(states) {
    let firstOpen = true;
    const done = states.filter((st) => st.done).length;
    $("next-progress").textContent = `${done} of ${STEP_DEFS.length} done`;
    $("steps").innerHTML = STEP_DEFS.map((step, i) => {
      const s = states[i];
      const label = s.done ? "Done" : s.label || "To do";
      let action = "";
      if (!s.done && !s.noAction) {
        action = `<div class="deploy-actions"><a class="deploy-button${firstOpen ? " deploy-button--primary" : ""}" href="${esc(link(step.action[0]))}">${esc(step.action[1])}</a></div>`;
        firstOpen = false;
      }
      return (
        `<li class="deploy-item" data-step="${step.key}" data-done="${!!s.done}" data-state="${s.done ? "done" : s.label === /*tr*/ "Your call" ? "info" : "todo"}"><div class="deploy-item-main"><span class="deploy-index">${s.done ? "✓" : i + 1}</span>` +
        `<div><h3>${esc(step.title)}</h3><p>${esc(step.text)}</p>${s.note ? `<small>${s.note}</small>` : ""}</div>` +
        `<span class="deploy-state">${esc(label)}</span></div>${action}</li>`
      );
    }).join("");
    $("next-box").hidden = false;
  }

  // The tokens ever deposited to the identity's vault: what the vault still holds of each, and what the wallet
  // holds at its address (null when the token cannot be read). Tokens with neither are left out.
  async function vaultTokens(identity, wallet, signal) {
    const vault = V.deployments.contracts.vault;
    const deposits = await V.logs(vault.address, V.EVENTS.Deposited, [identity], { limit: 200, signal });
    const assets = [...new Set(deposits.map((l) => "0x" + String(l.topics[2]).slice(26).toLowerCase()))].filter((a) => a !== V.NATIVE);
    const tokens = await Promise.all(
      assets.map(async (address) => {
        const [meta, guarded, exposed] = await Promise.all([
          V.erc20.meta(address, signal),
          V.vault.balanceOf(identity, address, signal),
          V.erc20.balanceOf(address, wallet, signal).catch(() => null),
        ]);
        // A token without a readable decimals() is shown in base units.
        const decimals = meta.decimals != null && meta.decimals <= 36 ? meta.decimals : 0;
        return { address, symbol: meta.symbol ? meta.symbol.slice(0, 16) : short(address), decimals, guarded, exposed };
      }),
    );
    return tokens.filter((t) => t.guarded > 0n || t.exposed > 0n);
  }

  async function report(wallet) {
    current?.abort();
    const controller = new AbortController();
    current = controller;
    const { signal } = controller;
    message.textContent = "Reading…";
    message.dataset.error = "false";
    $("go").disabled = true;
    if (shown !== wallet) hideReport();
    try {
      const st = await V.status(signal);
      if (!st.registry) throw new Error(`The ${SITE.short} contracts are not deployed on ${EVM.name}.`);
      const [wei, txCount, code, rec] = await Promise.all([
        window.Site.rpc("eth_getBalance", [wallet, "latest"], signal),
        window.Site.rpc("eth_getTransactionCount", [wallet, "latest"], signal),
        window.Site.rpc("eth_getCode", [wallet, "latest"], signal),
        V.registry.identityOf(wallet, signal),
      ]);
      const eth = BigInt(wei || "0x0");
      const sent = Number.parseInt(txCount || "0x0", 16);
      // EIP-7702: a wallet that delegates to contract code carries 0xef0100 + address as its code. Its ECDSA key still controls it.
      const delegated = /^0xef0100[0-9a-f]{40}$/i.test(code || "");
      const isContract = !!code && code !== "0x" && !delegated;

      let vEth = 0n;
      let tokens = [];
      if (rec.registered && st.vault) [vEth, tokens] = await Promise.all([V.vault.balanceOf(rec.identity, V.NATIVE, signal), vaultTokens(rec.identity, wallet, signal)]);
      if (signal.aborted) return;

      // ECDSA side
      const keyNote = isContract
        ? "This address is a contract (a smart account): its own code decides who can move what it holds."
        : delegated
          ? "This wallet delegates to contract code under EIP-7702. Setting the delegation took an ECDSA signature, so its public key is visible, and its ECDSA key still controls it."
          : sent > 0
            ? `Public key visible on-chain: this wallet has sent ${sent.toLocaleString("en-US")} transaction${sent === 1 ? "" : "s"}, and each one reveals it.`
            : `Public key not visible yet on ${EVM.name}: the wallet has not sent a transaction here, so only a hash of it is public. Its first transaction reveals it, and so does signing on another chain or signing a message with the same key.`;
      $("exposed").innerHTML =
        amountRow(`${EVM.currency} at the address`, eth, 18, EVM.currency, 6) +
        tokens.map((t) => amountRow(`${t.symbol} at the address`, t.exposed, t.decimals, t.symbol, 4)).join("") +
        `<li><span>Public key</span><b>${isContract ? "Contract" : delegated || sent > 0 ? "Visible" : "Not yet visible"}</b><small>${esc(keyNote)} <a href="${esc(link(`/scanner?address=${wallet}`))}">Full scan&nbsp;→</a></small></li>`;

      // ML-DSA-44 side
      if (rec.registered) {
        $("guarded-lead").innerHTML = `Held by the ${esc(SITE.short)} vault under identity <code>${esc(shortId(rec.identity))}</code>. It moves only with a signature from its ML-DSA-44 key.`;
        $("guarded").innerHTML =
          amountRow(`${EVM.currency} in the vault`, vEth, 18, EVM.currency, 6) + tokens.map((t) => amountRow(`${t.symbol} in the vault`, t.guarded, t.decimals, t.symbol, 4)).join("");
      } else {
        $("guarded-lead").textContent = `No identity is registered for this wallet on ${EVM.name}, so nothing is held under an ML-DSA-44 key yet.`;
        $("guarded").innerHTML = amountRow(`${EVM.currency} in the vault`, null);
      }

      // Per-asset shares
      $("shares").innerHTML =
        shareBlock(EVM.currency, eth, vEth, 18, `${EVM.currency} at the address and in the vault`) +
        tokens.map((t) => shareBlock(t.symbol, t.exposed || 0n, t.guarded, t.decimals, `${t.symbol} at the address and in the vault`)).join("");
      $("shares").hidden = !$("shares").innerHTML;

      // Summary
      const vaultHolds = vEth > 0n || tokens.some((t) => t.guarded > 0n);
      const anyExposed = eth > 0n || tokens.some((t) => t.exposed > 0n);
      const sum = $("summary");
      const alone = isContract ? "its contract code, not by an ML-DSA-44 key" : "its ECDSA key alone";
      sum.hidden = false;
      if (!rec.registered && !anyExposed) {
        sum.dataset.state = "warn";
        sum.innerHTML = `<strong>Nothing is held at this address, and no identity is registered for it on ${esc(EVM.name)}.</strong>`;
      } else if (!rec.registered) {
        sum.dataset.state = "warn";
        sum.innerHTML = `<strong>Everything this wallet holds is guarded by ${alone}.</strong> Register an ML-DSA-44 identity to start moving part of it under a post-quantum key.`;
      } else if (vaultHolds && anyExposed) {
        sum.dataset.state = "ok";
        sum.innerHTML = `<strong>Part of this wallet’s assets is under its ML-DSA-44 key</strong>, and part is still guarded by ${alone}. The bars compare each asset only with itself.`;
      } else if (vaultHolds) {
        sum.dataset.state = "ok";
        sum.innerHTML = `<strong>Everything this report reads for this wallet is under its ML-DSA-44 key.</strong> Network fees are still paid from the wallet, so it needs a little ${esc(EVM.currency)}.`;
      } else {
        sum.dataset.state = "warn";
        sum.innerHTML = `<strong>The identity is registered, but nothing is held under it yet.</strong> A vault deposit moves assets under the ML-DSA-44 key.`;
      }
      $("read-at").innerHTML = `<a href="${esc(explorerUrl("address", wallet))}" target="_blank" rel="noreferrer">${esc(short(wallet))}</a> · read ${esc(window.Site.when(Date.now(), "time"))}`;
      $("report").hidden = false;
      shown = wallet;

      // Next steps
      const states = [
        rec.registered ? { done: true, note: `Identity <code>${esc(shortId(rec.identity))}</code>` } : { done: false },
        { done: false, label: "Your call", note: "Nothing about your backup is on-chain or sent to any server." },
        rec.registered ? (rec.proofCount > 0 ? { done: true, note: `${rec.proofCount.toLocaleString("en-US")} proof${rec.proofCount === 1 ? "" : "s"} published.` } : { done: false }) : { done: false, note: "Comes after step 1." },
        rec.registered ? (vaultHolds ? { done: true, note: "The vault holds assets under this identity." } : { done: false, note: "Nothing in the vault under this identity yet." }) : { done: false, note: "Comes after step 1." },
      ];
      renderSteps(states);
      message.textContent = "";
    } catch (err) {
      if (signal.aborted) return;
      hideReport();
      message.dataset.error = "true";
      message.textContent = err instanceof Error && !(err instanceof TypeError) ? err.message : `Could not reach ${EVM.name}. Check your connection and try again.`;
    } finally {
      if (current === controller) $("go").disabled = false;
    }
  }

  $("form").addEventListener("submit", (e) => {
    e.preventDefault();
    const wallet = validAddress(input.value);
    if (!wallet) {
      message.dataset.error = "true";
      message.textContent = "Enter a wallet address: 0x followed by 40 hexadecimal characters.";
      input.focus();
      return;
    }
    report(wallet);
  });

  function prefill() {
    if (input.value.trim()) return false;
    const connected = window.Site.wallet?.address;
    if (connected && validAddress(connected)) {
      input.value = validAddress(connected);
      return true;
    }
    return false;
  }
  const asked = new URLSearchParams(window.Site.search()).get("wallet");
  if (asked && validAddress(asked)) {
    input.value = validAddress(asked);
    report(input.value);
  } else if (prefill()) report(input.value);
  window.addEventListener("site:wallet", () => {
    if (prefill()) report(input.value);
  });
})();
