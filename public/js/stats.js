/* Stats page: counts what happened on the registry and vault contracts, read in the browser from the
   network's public RPC (Site.rpc). Nothing is cached or sent anywhere else. */
(() => {
  "use strict";
  const { esc, explorerUrl, formatEth, EVM } = window.Site;
  const V = window.Qeyward;
  const root = document.querySelector("main.tool-page");
  if (!root) return;
  const $ = (k) => root.querySelector(`[data-stats="${k}"]`);
  const grid = $("grid");
  const list = $("events");
  const message = $("message");
  const net = $("net");
  const blockNote = $("block");
  const refresh = $("refresh");
  const CONTRACTS = V?.deployments?.contracts || {};

  // The registry and vault events counted here, by topic. Named one by one because another contract's event can
  // have the same signature (the recovery vault's Deposited is identical to the vault's).
  const COUNTED = ["IdentityRegistered", "IdentityRevoked", "ProofPublished", "TransferAttested", "Deposited", "Withdrawn"];
  const T = V ? Object.fromEntries(COUNTED.map((name) => [V.topic(V.EVENTS[name]), name])) : {};
  const ZERO32 = /^0x0{64}$/;
  const word = (data, i) => "0x" + String(data || "0x").slice(2 + i * 64, 2 + (i + 1) * 64);
  const addr = (topic) => "0x" + String(topic || "").slice(-40);
  const short = (a) => (a ? `${a.slice(0, 8)}…${a.slice(-6)}` : "");
  const fmtInt = (n) => Number(n).toLocaleString("en-US");

  function setValue(k, html) {
    const el = root.querySelector(`[data-k="${k}"]`);
    if (el) el.innerHTML = html;
  }

  const LABEL = {
    IdentityRegistered: "Identity registered",
    Rotation: "Key rotated",
    IdentityRevoked: "Identity revoked",
    ProofPublished: "Proof published",
    TransferAttested: "Attested transfer",
    Deposited: "Vault deposit",
    Withdrawn: "Vault withdrawal",
  };
  function describe(log) {
    const name = T[log.topics?.[0]];
    if (!name) return null;
    const ev = { name, label: LABEL[name], block: Number.parseInt(log.blockNumber, 16), index: Number.parseInt(log.logIndex, 16), tx: log.transactionHash, who: "", detail: "" };
    if (name === "IdentityRegistered") {
      ev.who = addr(log.topics[1]);
      if (!ZERO32.test(word(log.data, 0))) (ev.name = "Rotation"), (ev.label = LABEL.Rotation);
      ev.detail = `identity ${short(V.identityFromId(log.topics[2]).slice(V.PREFIX.length))}`;
    } else if (name === "IdentityRevoked" || name === "ProofPublished") {
      ev.who = addr(log.topics[1]);
      ev.detail = `identity ${short(V.identityFromId(log.topics[2]).slice(V.PREFIX.length))}`;
    } else if (name === "TransferAttested") {
      ev.who = addr(log.topics[1]);
      const asset = addr(log.topics[3]);
      ev.detail = asset === V.NATIVE ? `${formatEth(BigInt(word(log.data, 0)))} ${EVM.currency} to ${short(addr(log.topics[2]))}` : /*tr*/ `token ${short(asset)} to ${short(addr(log.topics[2]))}`;
    } else {
      ev.who = addr(log.topics[3]);
      const asset = addr(log.topics[2]);
      ev.detail = `${asset === V.NATIVE ? `${formatEth(BigInt(word(log.data, 0)))} ${EVM.currency}` : /*tr*/ `token ${short(asset)}`} · identity ${short(String(log.topics[1]).slice(2))}`;
    }
    return ev;
  }

  let current = null;
  async function load() {
    current?.abort();
    const controller = new AbortController();
    current = controller;
    const { signal } = controller;
    refresh.disabled = true;
    grid.setAttribute("aria-busy", "true");
    message.textContent = "";
    message.removeAttribute("data-error");
    net.textContent = `Reading ${EVM.name}…`;
    try {
      if (!V) throw Object.assign(new Error("The contract library did not load. Reload the page."), { plain: true });
      const registry = CONTRACTS.registry?.address;
      const vault = CONTRACTS.vault?.address;
      const st = await V.status(signal);
      if (!st.registry || !st.vault) {
        net.textContent = `${EVM.name} · chain ${EVM.chainId}`;
        throw Object.assign(new Error(`The ${window.SITE.short} contracts are not deployed on ${EVM.name}, so there is nothing to count.`), { plain: true });
      }
      const latest = Number.parseInt(await window.Site.rpc("eth_blockNumber", [], signal), 16);
      // The totals are counters kept by the contracts. The latest events come from each contract's log index
      // (the blocks recorded under ALL_LOGS), read one block at a time.
      const total = (address, name) => V.read(address, `${name}()`, [], [], ["uint256"], signal).then(([n]) => n);
      const REGISTRY_EVENTS = COUNTED.slice(0, 4).map((n) => V.EVENTS[n]);
      const VAULT_EVENTS = COUNTED.slice(4).map((n) => V.EVENTS[n]);
      const [size, rotations, revocations, proofs, transfers, deposits, withdrawals, vaultWei, regLogs, vaultLogs] = await Promise.all([
        total(registry, "directorySize"),
        total(registry, "rotations"),
        total(registry, "revocations"),
        total(registry, "proofsPublished"),
        total(registry, "transfersAttested"),
        total(vault, "deposits"),
        total(vault, "withdrawals"),
        window.Site.rpc("eth_getBalance", [vault, "latest"], signal),
        V.logs(registry, REGISTRY_EVENTS, [], { key: V.ALL_LOGS, limit: 12, signal }),
        V.logs(vault, VAULT_EVENTS, [], { key: V.ALL_LOGS, limit: 12, signal }),
      ]);
      const events = [...regLogs, ...vaultLogs].map(describe).filter(Boolean);
      setValue("wallets", fmtInt(size));
      setValue("rotations", fmtInt(rotations));
      setValue("revocations", fmtInt(revocations));
      setValue("proofs", fmtInt(proofs));
      setValue("transfers", fmtInt(transfers));
      setValue("deposits", fmtInt(deposits));
      setValue("withdrawals", fmtInt(withdrawals));
      setValue("vaultEth", `${esc(formatEth(BigInt(vaultWei || "0x0")))} <small>${esc(EVM.currency)}</small>`);
      net.textContent = `${EVM.name} · chain ${EVM.chainId}`;
      blockNote.textContent = `Read at block ${fmtInt(latest)}, ${window.Site.when(Date.now())}`;
      await renderEvents(events, signal);
    } catch (err) {
      if (signal.aborted) return;
      net.textContent = `${EVM.name} · chain ${EVM.chainId}`;
      for (const el of grid.querySelectorAll("dd")) if (el.textContent === "…") el.textContent = "–";
      list.innerHTML = `<li class="deploy-empty">No events could be read.</li>`;
      message.dataset.error = "true";
      message.textContent =
        err instanceof Error && !(err instanceof TypeError)
          ? err.plain
            ? err.message
            : `${EVM.name} RPC could not answer (${err.message}). Press Read again.`
          : `Could not reach ${EVM.name}. Check your connection and read again.`;
    } finally {
      if (current === controller) {
        refresh.disabled = false;
        grid.setAttribute("aria-busy", "false");
      }
    }
  }

  async function renderEvents(events, signal) {
    const latest = events.sort((a, b) => b.block - a.block || b.index - a.index).slice(0, 12);
    if (!latest.length) {
      list.innerHTML = `<li class="deploy-empty">No events yet on ${esc(EVM.name)}. The first registration will appear here.</li>`;
      return;
    }
    // Block times for the rows shown (one request per distinct block).
    const blocks = [...new Set(latest.map((e) => e.block))];
    const times = new Map(
      await Promise.all(
        blocks.map((b) =>
          window.Site.rpc("eth_getBlockByNumber", ["0x" + b.toString(16), false], signal)
            .then((blk) => [b, Number.parseInt(blk?.timestamp, 16) * 1000])
            .catch(() => [b, NaN]),
        ),
      ),
    );
    list.innerHTML = latest
      .map((e) => {
        const t = times.get(e.block);
        const when = Number.isFinite(t) ? window.Site.when(t) : `block ${fmtInt(e.block)}`;
        return (
          `<li class="tool-event"><span class="tool-event-name">${esc(e.label)}</span>` +
          `<span class="tool-event-who"><a href="${esc(explorerUrl("address", e.who))}" target="_blank" rel="noreferrer" title="${esc(e.who)}"><code>${esc(short(e.who))}</code></a> <small>${esc(e.detail)}</small></span>` +
          `<span class="tool-event-when"><a href="${esc(explorerUrl("tx", e.tx))}" target="_blank" rel="noreferrer">${esc(when)} ↗</a></span></li>`
        );
      })
      .join("");
  }

  refresh.addEventListener("click", load);
  load();
})();
