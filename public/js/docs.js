/* Docs: sidebar navigation, search, "On this page" scrollspy and the interactive documentation widgets.
   Widget text lives in the page markup (data-* attributes and <template> elements). Pages that verify
   or encode load qeyward-core.js first, which provides window.Qeyward (ML-DSA-44, digests, ABI, contract reads). */
(() => {
  "use strict";
  const { esc, morph, validAddress } = window.Site;
  const SITE = window.SITE || {};
  const EVM = window.Site.EVM || { chainId: 196, name: "X Layer", explorer: "" };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const flag = (name, on) => (on ? ` ${name}=""` : "");
  const fragment = (html) => {
    const tpl = document.createElement("template");
    tpl.innerHTML = html;
    return tpl.content.firstElementChild;
  };
  const core = () => window.Qeyward || null;
  const NO_CORE = "The verification library (qeyward-core.js) did not load. Reload the page to try again.";

  /* ================================================================== */
  /* Test fixture                                                        */
  /* ================================================================== */

  // Unpublished test fixture: a version 1 proof file signed offline with an independent ML-DSA-44 implementation.
  // Seed: 32 bytes of 0x07. Wallet and registry are placeholder addresses. Deterministic signing
  // (extraEntropy: false), so anyone can reproduce it. Never published on any chain.
  const FIXTURE = {
    version: 1,
    type: "qeyward.proof",
    chainId: 196,
    registry: "0x2222222222222222222222222222222222222222",
    wallet: "0x1111111111111111111111111111111111111111",
    identity: "qeyward:v1:ml-dsa-44:ac8683f71f14f60f05fa5cc525a477b52f087d1c5fe4222b294604bfdc02c153",
    nonce: "0",
    issuedAt: 1765300000,
    expiresAt: 1765300300,
    publicKey: "224c619220720e1a170540ab01a770a466d3975ffe006bffc9c9aa18a7d165caaded4b21613ce8cfbf97f6d2c2d1560e1dae8eb89cc55addcee02b997fb9f4ccf7ea26bc9ffd8a17158f32e5da5597be2deeb0d0667547b6df36e24b7cd845df44d75ab8085f57b792932c466afcbdbfd16e3a272a8fd99fad9782b28fc210dc499a425f668b0204221fbe4883397e79818710d6add1822f71f53291e842677be80639a346302eee89c67246479e676609ec57e075a4c72d0f4f4e0fbcc35c26b893edc307c446cc06d02c61614ad137400e9b93e272734d98d407efd0cd2f2e4119749476f2fc81e5ad28027cdab005f667b1274c1b2e4e662be0814b097a4eff9fabc196928b2ecacf84db5ce8d910b0f50df75ca0ef5c838a5e1a87e12e5d01f2c6a74deff83265dbc2fba744aaad622e4784d4b6e29d5e477e47dfd11d4d30ba5bc4edbd312593a74bde5326b5a6abe87e36eb463872e1b6f8f7461975de613803b08da3469f2d41b23b3d97d23f3893191d99f7299e22f5c1c2b8138a7f3d9bbdc65d6ca894859399b5a5a75d6b8b44227f81f6ccbf8ca4f51d5435816f241ed3acfb817349ca7bc02ce1e70d12d9725f6f69ac04e023a11f96cb6c7d748f4d618a33a694c5b273b6f512832dd4deb452a393ea5ee0c25537361e78bade7894079d819597c30fe5b3e0cb750953840bf3cd3ea5d764748dade95383b743321ac2f211a7e4c7e363666712e0c4fdd90a0d522e62919cbd3c86124329cda46d01871b685c14ae119899e809549e0f0ef8fbf4d000cc1a988c3614477849ff4a042bed52357c98eb6ccbef7c4f5f11829878dbd5185ec5b935515a94aca02e006afcdd7004e729aaada294f02246f2c334a531f440a322d49b9f816a483d4d58d64192f5faf98719e2f81036c229e5644e780ff2ad90408599d8934312255ef0ce2baa2f4e0cc5600b436e7e7b26018236d934c7d28aeccc220f5c9d74fe68dee189ec922db22d5deefdd53896b68bc62dcc56d139abdfac12dc5dcb915972a9d9069070c6251e87310218082531b03cc1529fea52dd28a0b05680dab320d7fb46a2fcca5a7441faa90cd7e2467476b7f8867a3d8d845171aec90f2c5783cae573e52717c4f8deed31f9cf8937cfdaf4792a20c2b82a336607e887f004b2ff91f15af3e98b6552ac224ee08a2d2cea92f98fc90d547a7df7287325bbced147bc93c776651adb4bc0fcdbd83e61298d6796b59aa667005a6391b6876e153b4dcf7e2c73f9b280d0b4b64c3656bf1bdd73aeb02834e1631efa8a48003eda7eed0b6fff6d84183708abc552c1a5afd5136cfe378143299efec0ab5e36f30eade085b8b0e1cef0f2c06b4c899fe91b64c3f44d139fd88f687ae343ef58ff3ae21c32910a55a57e7d701393a964cd0671d08971425245117330ad9697f848a2539e05594572a30903a6ad12cf687628d16560d1fc8e837136f6278cae3725d4105f5cc330d513d3f0ed58d221dd1cae602834ee94649ff55455789c6f821bed82e699ff5a360d65ec2f2c77b4cc285a70953007089247b2937b9c7da3a7dc67de9e8f6517e57910389f6a449e42a42adb6eb46472ff7b18f036c03978c42f816f3302c2db7ec1923ba07aed1f93e0d06517901c3c2ac91ee60e4a1a4a67e554efa639c3c13027e8b7f5a7ce84acefdc3d75769d0a5626931cfb2bbcffba794cd588a662029a3735f7ded6784714e360a7c638c7495c888315ea4aa93ad919c7f88dd8f0477c5d15b6505774b06c37c9de0758a1b8b3ee2301be76cb8744c6ac123be21f7b1e694083b5eeb8cfa66b709747c3b9359621740981ede0046c2432c6f6",
    signature: "463940e1501a2d2e722a09f9ab818683edc1be66309c848b0351340d53f1de4f5ea77864f5ba2d1d7543c5c93f6d12564570e5bce47b4264e42f221886b53d1e2fea8ee96619b05066fe8375b7c8679d583693e5caf8e01084c07fc435c1c89f3cef29ccc04a693b5f847d1deaf5d48cd69e61f369c2a1f015f9c77baec6615de36ff7f964ce95ea5ca57f52e1ce61d2a15abef6ac21036e6e2948ecd4dbcb915b1ae142e1f9c10242c251eb21cfe0c7e3dc48b0d107a0c936e87750da93d06b96a287e625f13c0535a97f9852fc98bf2a3c200ff47394c483b04d61a3b8953930ac3f68930a6c564c82005ab17e917afe7cc5c13146f5a554d3417e93cabc774c92083731f317315e12802b86cffc74edaddb24f5a8ed40103fdaac7f1d67adaf6a45f60c0bc4da47d0716e3eddee936048677d617a4c30d52d0fbb42900b805333c62f4378eae17dc7657f2a1ad22bd43f6cade45e0552ad89fbe607813cf5e76053bb5d8aaad0cdab4a57293a7db17f61941e6631fbf540e670aafa29c1b4d3d2f9a42b061b153c4854d6ccb6f4f7cde21e02953b58cdf1c8cc52db88a525db0202028958d610b52243a05be571d57a2ef83c1c5c9f729fd692ab448c9b57872a3cf025c6557254b953ce5447685539c68a8938567fd74b685824fba98268efb5e5353567463e776262dbaa2f542dd169d2f47c72938a2b22c9c9db54a9c5b78137504b0ba809f99af370ac90ddbc2f4b5bac288f3361fde7fc186f627f1b2bf02827163d3d1238293ab7424fb8caabb1af04a9e04982666d559e94af631016319bfcad508493533c905ab5a733c4988e8bb83c7e6a9c6594b1c7b536a7b135be4ab55a5363cb2f03b7bf1df5d5b9a462ce15f63f3de42eeb8d587649402ca87e2988cce2611166049615dee13ac232406ecfd57afbdbf9af2cba0790d4cd2beb7f1787c18379aa8d7e8294a11d7ce480265e400c31e235b8ed87d9292e8d7102a3715211c5dbb8ab9dfafc9a228e7d3850893fbbba2cff7bc67e08ea148a81623b28be3ab5866bc1a7b2b75f7b01d1142bc9496ead3c32b2bf08d01389c95ee3c47a5fdd868caf71a5c42c8d58a089a0beb9a2cf2a6ef4773bce358350dca6f7cd53de893ec7a777ab586326785843c21fc02973ce359e08d4bb98bfa918660c9d6d0dc83f9f9a3a7c938e6676db0b757697f078e4eb4b11ffbb578b416d161fa25d1183ef8a596a64c95e3c2e03ce0431ea36ea1c3ae444921e01d2064c4445f29be5a7d02607a509e10d939aff6ca05dcc9f605504c81af49dc6e3f394832c524ee3c4e19daed03fc9df71a13baf9a6db7abe4d5e51906571295d262fd32d4c730b95b643b065790fd26554980d5c86fea0b868b3f708bee70358dfd9e5860060f249d4e7d1f90fd82226cfb58251c53192fe1a97528b86cf59c442d39a8296f0cf1a0bec97fb5db2258aa5efc95f9c9f5c7e09d654d574dfb744fd53950bbadbc84a445b3d707e8e1e86fdfb730e60d0d3dc58fc23e9c29d2cb3e97eec15020591639b623ad32ec23f1ef1908b0ee38788d9d53b76cd7fa9b0447958ba7d7c0ead1dc84b85c445cd0b8c8985a62dbd84c159b8a5bef991b814a907a94c21737bd063931b388a8eb3216c22d0a5ae348c34275aa42f88b334a3b80adc6eddad6e78a44733bbf78314d10f96001a3212ddd1f457fb7a1e92ee271ded9ab6d57336d1ab49679c786ffb78b71a7afa80b15cf40a173834bf3bb4b935c9d8ecf4b6cb0eec47f90d3f4fd480f369109a8cd521bfdee4bc6dba5d5faa6101ee9f93a499a1599597737254095786e9a975c74c9a5c5f5e3e304f5f43c64062c65408c356496a6ca4d18095095ce7cd6afab02f15a518b97517e9e220e0f5b68632bc2bd9590218726d4c63a12cd16ca0f4d58fa3ba1c4fb2eb90c648fbc27bc4bc483b2cb1de05c47ee0e38ae7a1d43084d41944f367999aedb29b82dd18b254b10104a22cda0835c3bcb4bbbd8814b600263f18b54945c160405bd802209296a88d19aaf16d184edaf822d0f21496092bac3d59bd54601b7f2a329361dd1d6f34bd40f56fdd687c9445706f695b0e5db5d87bf2b23bfbcf489e37fec8b0cd947c03710b6a48d67edb6a3d97fc8a5c401f8333eff891095194bb63ada67494ba8f049beed998aa2dd7ea72ce02d0b87cf17653370f59b1a13909a55b092ca4f1c2bfe2ea5b5499db07323f0c55af17804cc9860c773fead40b6e44ac4004a9cdc8a6707b32c5e92d007ddeb33f326720d77659aea504a155428ba4a16a2be197a1285b56ef0155adc3c64f09e093fd94cc578aacb93928525e7ceff1a5815c81baad8360e515c5c3f745783104fffc0e7df97aea6a31507917562101893946b905879246a12f7a731e254f063a5a2a897fbda499072afcbdb3670c8ca3307f3e15ed63e1e493a70ce76defc44bb670c5d4b7b9f162722cbb862f8f52b682dac91c27729e99fcf4dcfe8e4e78787094622ea9e61044c2da44eaed9cebcdc944e042ffbb5fff437bea5947c509de2d78f04d769a80a97914426c2f6d44c22c186f37380a36c677f58eb91efbc5c4c1c8fd9becf0fbfd520e2a86ed10f9c28db6ead6347fba2c0f1a0ec9c16297613c6ef85f0d05b45cf3332a0a5fdf6e2dafe815d27c538599741363c45f0764c46d694df1f5735ead6090ab95f7c2ada2763c132f011ed11dac4aeb1c884fdbddd3fe02dd19cd6d13b4303b5c07b5b1451925c028217fc91b58b905b4555e1544eecc33f7db810f16c6b4db12c039c7360166a81953a4558a5ae84e141a7ad58d00acd1d529dc897e415a947790ab72128b0ca5484100b3ec85622764b5825020e363e0c0b9b38471929a4509129b54e2478e5ac5a2792253dc2b198de4e534432262a8f71f1fb228c172ba9179eb2da722a5c234a04b2f423f7ba44a8cb13d0a84eae9e357dabfa48520151644f463523753c9c43b6c818499dc96c7fd94b3a1feff008813b06c866f2ba4abafdebad4442f60419d2d2318f8c98a9710f7b0bb76e0a99a81a9be6f49f0a1cca94bcf7db026e975022a9e283bf486d4cf26a3b06542d2cbd860b4da53effde7cabe0410579d4b0b232fd0999a696475729ff9c6ce5accbad9e6da58fcac71b9e801bfa2762383bb375f54d5441811cd0903fc4f124196f89174698d3d7204bb3a5be46d7c23a55b6d70cef175fa6265b268e0efa5c082f2af0a968738287a6353c1f26d42a7d3d26f463917b9d2aba61e919669b93b1697de801ffc8177fe291745f98046aa8b840437f9ea2abb0b6bcbd071723304045616b78989ba3e1f6f7030611171c20212b4348587e9599dddfe3ecfa3f434a5b6d6e97b2b6cad7f8fd00000000000000000000000000000000000000000000000a192c39",
  };
  const OKB = "0x0000000000000000000000000000000000000000";
  // Digest calculator defaults: the test vectors listed on the Signed digests page.
  const VECTORS = {
    binding: { chainId: "196", registry: "0x2222222222222222222222222222222222222222", wallet: "0x1111111111111111111111111111111111111111", identity: "", nonce: "0" },
    unbind: { chainId: "196", registry: "0x2222222222222222222222222222222222222222", wallet: "0x1111111111111111111111111111111111111111", identity: "", next: "0x" + "0".repeat(64), nonce: "3", expiresAt: "1765303600" },
    proof: { chainId: "196", registry: "0x2222222222222222222222222222222222222222", wallet: "0x1111111111111111111111111111111111111111", identity: "", nonce: "0", issuedAt: "1765300000", expiresAt: "1765300300" },
    transfer: { chainId: "196", registry: "0x2222222222222222222222222222222222222222", wallet: "0x1111111111111111111111111111111111111111", identity: "", asset: OKB, to: "0x4444444444444444444444444444444444444444", amount: "10000000000000000", nonce: "1", expiresAt: "1765303600" },
    withdraw: { chainId: "196", vault: "0x3333333333333333333333333333333333333333", identity: "", asset: OKB, to: "0x4444444444444444444444444444444444444444", amount: "50000000000000000", nonce: "0", expiresAt: "1765303600" },
  };

  /* ================================================================== */
  /* Code highlighting (same tokenizer as the docs generator)            */
  /* ================================================================== */

  const TOKEN =
    /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`|\/\/[^\n]*|#[^\n]*|\b(?:const|let|async|await|return|if|else|for|of|throw|import|from|export|function|new|true|false|null|curl)\b|\b0x[0-9a-fA-F]+\b|\b\d+(?:\.\d+)?n?\b)/g;
  function highlight(text) {
    return String(text)
      .split(TOKEN)
      .map((part, i) => {
        if (i % 2 === 0) return esc(part);
        const kind = /^["'`]/.test(part) ? "string" : /^\d|^0x/.test(part) ? "number" : /^(\/\/|#)/.test(part) ? "comment" : "keyword";
        return `<span class="docs-token-${kind}">${esc(part)}</span>`;
      })
      .join("");
  }
  const codeBlock = (text) => `<pre class="docs-pre" tabindex="0"><code>${highlight(text)}</code></pre>`;
  // JSON with BigInt values written as decimal strings.
  const toJson = (value) => JSON.stringify(value, (_, v) => (typeof v === "bigint" ? v.toString() : v), 2);

  /* ================================================================== */
  /* Public proof files (version 1)                                      */
  /* ================================================================== */

  const PREFIX = "qeyward:v1:ml-dsa-44:";
  const IDENTITY_RE = /^qeyward:v1:ml-dsa-44:[a-f0-9]{64}$/;
  const MAX_PROOF = 16384;
  const SECRET_FIELD = /^(ciphertext|recovery|private.?key|secret.?key|passphrase|seed|mnemonic)$/i;
  const isRecord = (v) => !!(v && typeof v === "object" && !Array.isArray(v));
  const hexOf = (v, bytes) => typeof v === "string" && v.length === 2 * bytes && /^[0-9a-f]+$/i.test(v);

  // Strict parser: returns a normalized proof file or throws a readable error. No network.
  function parseProof(text) {
    if (new TextEncoder().encode(text).length > MAX_PROOF) throw new Error("The file is larger than 16 KiB. A proof file is about 7.7 KB.");
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      throw new Error("The file is not valid JSON.");
    }
    if (!isRecord(json)) throw new Error("The file is not a proof file.");
    const stack = [json];
    while (stack.length) {
      const item = stack.pop();
      for (const [key, value] of Object.entries(item)) {
        if (SECRET_FIELD.test(key)) throw new Error("This file contains secret material, such as a backup. Open a public proof file instead.");
        if (value && typeof value === "object") stack.push(value);
      }
    }
    if (json.version !== 1 || json.type !== "qeyward.proof") throw new Error("This is not a version 1 proof file (type \"qeyward.proof\").");
    const wallet = validAddress(json.wallet);
    const registry = validAddress(json.registry);
    const time = (v) => Number.isSafeInteger(v) && v >= 0;
    if (!Number.isSafeInteger(json.chainId) || json.chainId <= 0) throw new Error("chainId must be a positive integer.");
    if (!registry || !wallet) throw new Error("registry and wallet must be 0x addresses.");
    if (typeof json.identity !== "string" || !IDENTITY_RE.test(json.identity)) throw new Error("identity must be qeyward:v1:ml-dsa-44: followed by 64 lowercase hex digits.");
    if (typeof json.nonce !== "string" || !/^(0|[1-9]\d{0,76})$/.test(json.nonce)) throw new Error("nonce must be a decimal string.");
    if (!time(json.issuedAt) || !time(json.expiresAt) || json.expiresAt <= json.issuedAt) throw new Error("issuedAt and expiresAt must be Unix seconds, with expiresAt after issuedAt.");
    if (!hexOf(json.publicKey, 1312)) throw new Error("publicKey must be 1,312 bytes as 2,624 hex characters.");
    if (!hexOf(json.signature, 2420)) throw new Error("signature must be 2,420 bytes as 4,840 hex characters.");
    if (json.transaction !== undefined && !(typeof json.transaction === "string" && /^0x[0-9a-f]{64}$/i.test(json.transaction)))
      throw new Error("transaction, when present, must be a 32-byte 0x hash.");
    const out = {
      version: 1,
      type: "qeyward.proof",
      chainId: json.chainId,
      registry,
      wallet,
      identity: json.identity,
      nonce: json.nonce,
      issuedAt: json.issuedAt,
      expiresAt: json.expiresAt,
      publicKey: json.publicKey.toLowerCase(),
      signature: json.signature.toLowerCase(),
    };
    if (json.transaction) out.transaction = json.transaction.toLowerCase();
    return out;
  }
  const proofFields = (V, p) => ({
    chainId: p.chainId,
    registry: p.registry,
    wallet: p.wallet,
    identity: V.identityId(p.identity),
    nonce: BigInt(p.nonce),
    issuedAt: p.issuedAt,
    expiresAt: p.expiresAt,
  });
  const proofDigest = (V, p) => "0x" + V.toHex(V.digests.proof(proofFields(V, p)));
  const registryAddress = (V) => V.deployments?.contracts?.registry?.address || null;

  /* ================================================================== */
  /* Shared rendering helpers                                            */
  /* ================================================================== */

  // Templates put <!-- --> between adjacent text runs so they become separate text nodes, as React renders them.


  // JSONTree: nested <details> with the root open.
  function jsonTree(value, name = "Response", depth = 0) {
    if (value && typeof value === "object") {
      const entries = Object.entries(value);
      return (
        `<details class="docs-json-node"${flag("open", depth === 0)}><summary><span>${esc(name)}</span> <small>${Array.isArray(value) ? "Array" : "Object"}<!-- --> · <!-- -->${entries.length}</small></summary>` +
        `<div>${entries.map(([k, v]) => jsonTree(v, k, depth + 1)).join("")}</div></details>`
      );
    }
    const json = JSON.stringify(value);
    const text = json === undefined ? "" : json;
    // Keys and signatures run to thousands of characters: show both ends, full value on demand.
    if (text.length > 80) {
      const length = typeof value === "string" ? value.length : text.length;
      return (
        `<div class="docs-json-value"><span>${esc(name)}</span><details class="docs-json-long"><summary><code>${esc(text.slice(0, 30) + "…" + text.slice(-9))}</code>` +
        ` <small>${length.toLocaleString("en-US")} characters</small></summary><code>${esc(text)}</code></details></div>`
      );
    }
    return `<div class="docs-json-value"><span>${esc(name)}</span><code>${esc(text)}</code></div>`;
  }

  // Patch an existing JSON tree in place (like React reconciling by key), keeping nested open/closed state.
  function patchJsonTree(details, value, name) {
    const open = new Set();
    const walk = (el, path) => {
      for (const child of el.children) {
        if (child.tagName !== "DETAILS") continue;
        const key = path + "/" + (child.querySelector(":scope > summary > span")?.textContent ?? "");
        if (child.open) open.add(key);
        const body = child.querySelector(":scope > div");
        if (body) walk(body, key);
      }
    };
    const rootBody = details.querySelector(":scope > div");
    if (rootBody) walk(rootBody, "");
    morph(details, jsonTree(value, name).replace(/^<details[^>]*>|<\/details>$/g, ""));
    details.open = true;
    const restore = (el, path) => {
      for (const child of el.children) {
        if (child.tagName !== "DETAILS") continue;
        const key = path + "/" + (child.querySelector(":scope > summary > span")?.textContent ?? "");
        if (open.has(key)) child.open = true;
        const body = child.querySelector(":scope > div");
        if (body) restore(body, key);
      }
    };
    const body = details.querySelector(":scope > div");
    if (body) restore(body, "");
  }

  // CopyButton: shows "Copied" / "Copy unavailable" until it loses focus.
  async function copyInto(value, setText) {
    try {
      await navigator.clipboard.writeText(typeof value === "string" ? value : value());
      setText("Copied");
    } catch {
      setText("Copy unavailable");
    }
  }
  function copyButton(btn, value, label = "Copy") {
    btn.addEventListener("click", () => copyInto(value, (t) => (btn.textContent = t)));
    btn.addEventListener("blur", () => (btn.textContent = label));
  }



  /* ================================================================== */
  /* Navigation: groups, drawer, search dialog                          */
  /* ================================================================== */

  function initNavigation() {
    // A sidebar taller than the screen scrolls on its own: start it at the current page's link.
    const sidebar = $(".docs-sidebar");
    const current = sidebar?.querySelector('a[aria-current="page"]');
    if (sidebar && current && sidebar.scrollHeight > sidebar.clientHeight + 4) {
      const offset = current.getBoundingClientRect().top - sidebar.getBoundingClientRect().top + sidebar.scrollTop;
      sidebar.scrollTop = Math.max(0, offset - sidebar.clientHeight / 3);
    }
    const drawer = $(".docs-drawer");
    const search = $(".docs-search");
    const input = $("#docs-query");
    const status = $(".docs-search-status");
    const list = $("#docs-search-results");

    // Sidebar and drawer render the same groups from one shared state.
    const groupButtons = $$(".docs-nav-group > button");
    const groupOf = (btn) => (btn.getAttribute("aria-controls") || "").replace(/^(sidebar|drawer)-/, "");
    function setGroup(name, open) {
      for (const btn of groupButtons) {
        if (groupOf(btn) !== name) continue;
        btn.setAttribute("aria-expanded", String(open));
        const sign = btn.querySelector("span");
        if (sign) sign.textContent = open ? "−" : "+";
        const ul = document.getElementById(btn.getAttribute("aria-controls"));
        if (ul) ul.hidden = !open;
      }
    }
    for (const btn of groupButtons) btn.addEventListener("click", () => setGroup(groupOf(btn), btn.getAttribute("aria-expanded") !== "true"));
    for (const a of $$(".docs-menu a")) a.addEventListener("click", () => drawer?.close());

    const closeOf = (dialog) => dialog && $(".docs-dialog-head button", dialog);
    closeOf(drawer)?.addEventListener("click", () => drawer.close());
    closeOf(search)?.addEventListener("click", () => search.close());

    function openSearch() {
      if (search && !search.open) search.showModal();
      input?.focus();
      loadIndex();
    }
    $(".docs-search-trigger")?.addEventListener("click", openSearch);
    const [menuButton, searchButton] = $$(".docs-mobile-bar button");
    menuButton?.addEventListener("click", () => drawer && !drawer.open && drawer.showModal());
    searchButton?.addEventListener("click", openSearch);
    window.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openSearch();
      }
    });
    if (!search || !input || !status || !list) return;

    // Search index is fetched once, on first use.
    let index = null;
    let loading = null;
    function loadIndex() {
      if (!loading)
        loading = (window.DOCS_INDEX
          ? Promise.resolve(window.DOCS_INDEX)
          : window.Site.route && typeof (window.SITE || {}).root === "string"
          ? new Promise((resolve) => {
              // Offline export: file:// pages cannot fetch JSON, so the index ships as a script.
              const s = document.createElement("script");
              s.src = (window.SITE.root || "") + "docs-index.js";
              s.onload = () => resolve(window.DOCS_INDEX || []);
              s.onerror = () => resolve([]);
              document.head.append(s);
            })
          : fetch(`${window.Site.base}/docs-index.json`).then((res) => (res.ok ? res.json() : []))
        )
          .catch(() => [])
          .then((data) => {
            index = Array.isArray(data) ? data : [];
            update();
          });
      return loading;
    }

    let query = input.value;
    let selected = 0;
    let terms = [];
    let results = [];
    function compute() {
      terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
      results = terms.length
        ? (index || [])
            .map((entry) => {
              const title = String(entry.title).toLowerCase();
              const page = String(entry.page).toLowerCase();
              const text = String(entry.text).toLowerCase();
              const scores = terms.map((t) => (title.includes(t) ? 8 : page.includes(t) ? 4 : 2 * !!text.includes(t)));
              return { entry, score: scores.every(Boolean) ? scores.reduce((a, b) => a + b, 0) : 0 };
            })
            .filter(({ score }) => score)
            .sort((a, b) => b.score - a.score)
            .slice(0, 10)
            .map(({ entry }) => entry)
        : [];
    }
    function mark(text) {
      text = String(text);
      if (!terms.length) return esc(text);
      const re = RegExp("(" + terms.map((t) => t.replace(/[.*+?^$(){}|[\]\\]/g, "\\$&")).join("|") + ")", "gi");
      return text
        .split(re)
        .map((part, i) => (i % 2 ? `<mark>${esc(part)}</mark>` : esc(part)))
        .join("");
    }
    function excerpt(text) {
      text = String(text);
      const hits = terms.map((t) => text.toLowerCase().indexOf(t)).filter((i) => i >= 0);
      const start = hits.length ? Math.max(0, Math.min(...hits) - 30) : 0;
      return (start ? "…" : "") + text.slice(start, start + 150) + (text.length > start + 150 ? "…" : "");
    }
    function renderStatus() {
      status.textContent = terms.length
        ? results.length
          ? results.length + " matching results · " + results[selected].title
          : "No matching documentation"
        : "Search headings, article text and contract functions.";
    }
    function update() {
      if (!index && query.trim()) {
        loadIndex();
        return;
      }
      compute();
      morph(
        list,
        results
          .map(
            (r, i) =>
              `<li><a data-selected="${i === selected}" href="${esc(r.href)}"><strong>${mark(r.title)}</strong><span>${mark(r.page)}<!-- --> · <!-- -->${mark(excerpt(r.text))}</span></a></li>`,
          )
          .join(""),
      );
      renderStatus();
    }
    const links = () => $$("a", list);
    function select(i) {
      if (i < 0 || i >= results.length) return;
      selected = i;
      links().forEach((a, j) => a.setAttribute("data-selected", String(j === i)));
      renderStatus();
    }

    input.addEventListener("input", () => {
      query = input.value;
      selected = 0;
      update();
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && results.length) {
        e.preventDefault();
        links()[selected]?.click();
      } else if (results.length && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
        e.preventDefault();
        const next = (selected + (e.key === "ArrowDown" ? 1 : -1) + results.length) % results.length;
        select(next);
        links()[next]?.scrollIntoView({ block: "nearest" });
      }
    });
    list.addEventListener("focusin", (e) => {
      const a = e.target.closest("a");
      if (a) select(links().indexOf(a));
    });
    list.addEventListener(
      "mouseenter",
      (e) => {
        if (e.target instanceof Element && e.target.matches("a")) select(links().indexOf(e.target));
      },
      true,
    );
    list.addEventListener("click", (e) => {
      if (!e.target.closest("a")) return;
      search.close();
      drawer?.close();
    });
  }

  /* ================================================================== */
  /* "On this page" scrollspy                                           */
  /* ================================================================== */

  function initContents() {
    const links = $$('.docs-toc a[href^="#"]');
    const ids = [...new Set(links.map((a) => a.getAttribute("href").slice(1)))];
    if (!ids.length) return;
    let current;
    function update() {
      let id = ids[0];
      for (const section of ids) {
        const el = document.getElementById(section);
        if (el && el.getBoundingClientRect().top <= 150) id = section;
      }
      if (Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight) {
        const hashed = ids.find((section) => window.Site.fragment() === "#" + section);
        if (hashed) id = hashed;
        else if (window.scrollY > 0) id = ids.at(-1) ?? id;
      }
      if (id === current) return;
      current = id;
      for (const a of links) {
        if (a.getAttribute("href") === "#" + id) a.setAttribute("aria-current", "location");
        else a.removeAttribute("aria-current");
      }
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    window.addEventListener("hashchange", update);
  }


  /* ================================================================== */
  /* Protocol map / trust-boundary explorer                             */
  /* ================================================================== */

  // Nodes come from the buttons' data attributes; "data-next" lists the arrows, in path order.
  function initArchitecture(panel) {
    const buttons = $$(".docs-boundary button", panel);
    const columns = $$(".docs-boundary", panel).map((b) => $("h3", b)?.textContent.trim() ?? "");
    const nodes = buttons.map((btn) => ({
      name: btn.textContent.trim(),
      boundary: columns[$$(".docs-boundary", panel).indexOf(btn.closest(".docs-boundary"))] || "",
      detail: btn.dataset.detail || "",
      input: btn.dataset.input || "",
      output: btn.dataset.output || "",
      link: btn.dataset.link || "/docs",
      next: (btn.dataset.next || "").split(",").filter(Boolean).map(Number),
    }));
    const edges = nodes.flatMap(({ next }, from) => next.map((to) => [from, to]));
    const paths = $$(".docs-map-lines > path", panel);
    const detail = $(".docs-node", panel);
    const pressed = buttons.findIndex((b) => b.getAttribute("aria-pressed") === "true");
    let selected = pressed >= 0 ? pressed : 0;

    function render() {
      const node = nodes[selected];
      buttons.forEach((btn, i) => {
        btn.setAttribute("aria-pressed", String(i === selected));
        btn.setAttribute("data-related", String(node.next.includes(i) || nodes[i].next.includes(selected)));
      });
      paths.forEach((path, k) => {
        if (!edges[k]) return;
        const [from, to] = edges[k];
        const cls = from === selected || to === selected ? "docs-active-path" : "";
        if (path.getAttribute("class") !== cls) path.setAttribute("class", cls);
      });
      if (detail)
        morph(
          detail,
          `<div><h3>${esc(node.name)}</h3><p>${esc(node.detail)}</p><a href="${esc(node.link)}">Related documentation →</a></div>` +
            `<dl><dt>Boundary</dt><dd>${esc(node.boundary)}</dd><dt>Inputs</dt><dd>${esc(node.input)}</dd><dt>Outputs</dt><dd>${esc(node.output)}</dd>` +
            `<dt>Direct connections</dt><dd>${esc(node.next.length ? node.next.map((i) => nodes[i].name).join(", ") : "End of this flow")}</dd></dl>`,
        );
    }
    buttons.forEach((btn, i) =>
      btn.addEventListener("click", () => {
        selected = i;
        render();
      }),
    );
  }

  /* ================================================================== */
  /* Sequence player                                                    */
  /* ================================================================== */

  function initSequence(panel) {
    const stepButtons = $$(".docs-sequence-grid ol button", panel);
    const steps = stepButtons.map((b) => [b.lastChild?.textContent.trim() ?? "", b.dataset.text || "", b.dataset.href || "", b.dataset.action || "", b.dataset.note || ""]);
    if (!steps.length) return;
    const count = $(".docs-panel-head .docs-muted", panel);
    const [prev, next, replay] = $$(".docs-controls button", panel);
    let stage = $(".docs-stage", panel);
    let step = 0;
    let replays = 0;
    let playing = false;
    let timer = 0;
    let stageKey = "0:0";

    function stageHTML() {
      const [title, text, href, action, note] = steps[step];
      let html = action
        ? `<div class="docs-preview" aria-label="Interface preview"><span>${esc(title)}</span><span aria-hidden="true">${esc(action)}</span></div>`
        : `<div class="docs-progress" aria-hidden="true">${steps.map((_, i) => `<i data-current="${i <= step}"></i>`).join("")}</div>`;
      html += `<h3>${esc(title)}</h3><p>${esc(text)}</p>`;
      if (note) html += `<p class="docs-muted">${esc(note)}</p>`;
      if (href) html += `<a href="${esc(href)}">Open <!-- -->${esc(href.slice(1))}<!-- --> →</a>`;
      return `<div class="docs-stage" aria-live="polite">${html}</div>`;
    }
    function render() {
      if (count) count.innerHTML = `${step + 1}<!-- --> / <!-- -->${steps.length}`;
      stepButtons.forEach((b, i) => (i === step ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")));
      const key = step + ":" + replays;
      if (key !== stageKey && stage) {
        // A new key re-mounts the stage so its entry animation runs again.
        const fresh = fragment(stageHTML());
        stage.replaceWith(fresh);
        stage = fresh;
        stageKey = key;
      }
      if (prev) prev.disabled = step === 0;
      if (next) next.disabled = step + 1 === steps.length;
      if (replay) replay.textContent = playing ? "Pause replay" : "Replay";
      schedule();
    }
    function schedule() {
      clearTimeout(timer);
      if (!playing) return;
      timer = setTimeout(() => {
        if (step + 1 === steps.length) playing = false;
        else step += 1;
        render();
      }, 2800);
    }
    function go(i) {
      playing = false;
      step = i;
      render();
    }
    stepButtons.forEach((b, i) => b.addEventListener("click", () => go(i)));
    prev?.addEventListener("click", () => go(step - 1));
    next?.addEventListener("click", () => go(step + 1));
    replay?.addEventListener("click", () => {
      if (playing) playing = false;
      else {
        step = 0;
        replays += 1;
        playing = true;
      }
      render();
    });
  }

  /* ================================================================== */
  /* Field anatomy tabs                                                 */
  /* ================================================================== */

  function initAnatomy(group) {
    const buttons = $$("button", group);
    const help = group.nextElementSibling;
    if (!help) return;
    buttons.forEach((btn, i) =>
      btn.addEventListener("click", () => {
        buttons.forEach((b, j) => b.setAttribute("aria-pressed", String(i === j)));
        help.textContent = btn.dataset.help || "";
      }),
    );
  }

  /* ================================================================== */
  /* Code examples (tabs + copy)                                        */
  /* ================================================================== */

  // The first tab is in the <pre>; the others are <template data-tab> elements in the same panel.
  function initCode(panel) {
    const buttons = $$('[aria-label="Example language"] button', panel);
    const copy = $(".docs-code-nav > button", panel);
    const code = $(".docs-pre code", panel);
    if (!buttons.length || !code) return;
    const labels = buttons.map((b) => b.textContent.trim());
    const texts = { [labels[0]]: code.textContent };
    for (const tpl of $$(":scope > template[data-tab]", panel)) texts[tpl.dataset.tab] = tpl.content.textContent;
    code.innerHTML = highlight(texts[labels[0]]);
    let current = labels[0];
    buttons.forEach((btn, i) =>
      btn.addEventListener("click", () => {
        if (!(labels[i] in texts)) return;
        current = labels[i];
        buttons.forEach((b, j) => b.setAttribute("aria-pressed", String(i === j)));
        code.innerHTML = highlight(texts[current]);
      }),
    );
    if (copy) copyButton(copy, () => texts[current], "Copy");
  }

  /* ================================================================== */
  /* Threat explorer                                                    */
  /* ================================================================== */

  function initThreats(select) {
    const out = select.nextElementSibling;
    if (!out) return;
    select.addEventListener("change", () => {
      const o = select.selectedOptions[0];
      if (!o) return;
      morph(out, `<h3>${esc(o.textContent.trim())}</h3><p>${esc(o.dataset.detail || "")}</p><p><strong>Precaution.</strong> <!-- -->${esc(o.dataset.precaution || "")}</p>`);
    });
  }

  /* ================================================================== */
  /* Scanner exposure classifier                                        */
  /* ================================================================== */

  const EXPOSURE = {
    exposed: "Public key exposed",
    hidden: "Public key not revealed",
    contract: "No key pair",
  };
  function initClassification(out) {
    const panel = out.closest(".docs-panel");
    const inputs = Object.fromEntries($$(".docs-check input[data-key]", panel).map((i) => [i.dataset.key, i]));
    const short = SITE.short || "";
    function render() {
      const s = Object.fromEntries(Object.entries(inputs).map(([k, i]) => [k, i.checked]));
      const state = s.code && !s.delegation ? "contract" : s.delegation || s.sent ? "exposed" : "hidden";
      const text =
        state === "contract"
          ? "The address holds contract code. No private key exists for it. Its safety depends on the code and on whoever can call or upgrade it."
          : state === "hidden"
            ? "The account has never sent a transaction on this chain, so only a keccak256 hash of its public key is public. Its first transaction reveals the key."
            : s.delegation
              ? "The account delegates to contract code under EIP-7702. Setting the delegation needed a signature from its key, so the secp256k1 public key can be recovered."
              : "The account has signed at least one transaction on this chain. Its secp256k1 public key can be recovered from that signature.";
      // Same order as Scanner: contract code, then attested transfers, then a registered identity.
      const level = state === "contract" ? "Undetermined" : s.attested ? "PQ Attested" : s.identity ? "Identity Linked" : "Classical";
      const summary = {
        /*tr*/ Undetermined: "The protection depends on the contract's rules and on the keys of whoever can call or upgrade it.",
        /*tr*/ "PQ Attested": "At least one transfer only executed because the registered ML-DSA-44 key signed it. The OKB at this address is still held by an ECDSA key.",
        /*tr*/ "Identity Linked": `A ${short} identity is registered. It adds a post-quantum key next to the wallet, and ECDSA still authorizes every transfer.`,
        /*tr*/ Classical: "A secp256k1 key controls this account. An ECDSA signature authorizes every transfer, and no post-quantum control was observed.",
      }[level];
      morph(
        out,
        `<p class="docs-muted">Protection level: <strong>${esc(level)}</strong></p><h3>${esc(EXPOSURE[state])}</h3><p>${esc(text)}</p><p class="docs-muted">${esc(summary)}</p>`,
      );
    }
    for (const [key, input] of Object.entries(inputs))
      input.addEventListener("change", () => {
        // A delegation is a kind of code: keep the two boxes consistent.
        if (key === "delegation" && input.checked && inputs.code) inputs.code.checked = true;
        if (key === "code" && !input.checked && inputs.delegation) inputs.delegation.checked = false;
        render();
      });
    render();
  }

  /* ================================================================== */
  /* Contract addresses of this build                                   */
  /* ================================================================== */

  function initDeployments(panel) {
    const rows = $$("tr[data-key]", panel);
    const V = core();
    if (!V) {
      rows.forEach((r) => ($("[data-state]", r).textContent = NO_CORE));
      return;
    }
    rows.forEach(async (row) => {
      const c = V.deployments?.contracts?.[row.dataset.key];
      const cell = $("[data-address]", row);
      const state = $("[data-state]", row);
      if (!c?.address) {
        cell.textContent = "Not listed in this build";
        state.textContent = "Unknown until the contracts are compiled into the build";
        return;
      }
      cell.parentElement.innerHTML = `<a href="${esc(window.Site.explorerUrl("address", c.address))}" target="_blank" rel="noopener noreferrer"><code>${esc(c.address)}</code></a>`;
      state.textContent = "Checking…";
      try {
        state.textContent = (await V.isDeployed(c.address)) ? "Deployed" : "No code yet. Deploy it from the deploy page.";
      } catch {
        state.textContent = "The RPC did not answer. Try again later.";
      }
    });
  }

  /* ================================================================== */
  /* Read playground (eth_call through the public RPC)                  */
  /* ================================================================== */

  // QeywardRegistry.Proof: { uint256 nonce; bytes32 identity; bytes32 digest; uint64 issuedAt; uint64 expiresAt; uint64 publishedAt; }
  const PROOF_FIELDS = ["uint256", "bytes32", "bytes32", "uint64", "uint64", "uint64"];
  const PROOF_NAMES = ["nonce", "identity", "digest", "issuedAt", "expiresAt", "publishedAt"];
  const OPS = {
    identityOf: { c: "registry", sig: "identityOf(address)", arg: "address", label: "Wallet address", returns: ["bytes32", "uint64", "uint256", "uint256"], names: ["identity", "registeredAt", "nonce", "proofCount"] },
    publicKeyOf: { c: "registry", sig: "publicKeyOf(address)", arg: "address", label: "Wallet address", returns: ["bytes"], names: ["publicKey"] },
    walletOf: { c: "registry", sig: "walletOf(bytes32)", arg: "bytes32", label: "Identity (address or bytes32)", returns: ["address"], names: ["wallet"] },
    nonces: { c: "registry", sig: "nonces(address)", arg: "address", label: "Wallet address", returns: ["uint256"], names: ["nonce"] },
    proofOf: { c: "registry", sig: "proofOf(address,uint256)", arg: "address", label: "Wallet address", nonce: true, returns: PROOF_FIELDS, names: PROOF_NAMES },
    proofsOf: { c: "registry", sig: "proofsOf(address,uint256,uint256)", arg: "address", label: "Wallet address", tail: [0, 10], returns: [`tuple(${PROOF_FIELDS})[]`], names: ["proofs"], fields: PROOF_NAMES },
    directorySize: { c: "registry", sig: "directorySize()", returns: ["uint256"], names: ["size"] },
    directory: { c: "registry", sig: "directory(uint256,uint256)", head: [0, 10], returns: ["address[]", "bytes32[]"], names: ["wallets", "identities"] },
    balanceOf: { c: "vault", sig: "balanceOf(bytes32,address)", arg: "bytes32", label: "Identity (address or bytes32)", tail: [OKB], returns: ["uint256"], names: ["balance"] },
    nonceOf: { c: "vault", sig: "nonceOf(bytes32)", arg: "bytes32", label: "Identity (address or bytes32)", returns: ["uint256"], names: ["nonce"] },
    totalHeld: { c: "vault", sig: "totalHeld(address)", arg: "address", label: "Asset (the zero address for OKB)", returns: ["uint256"], names: ["total"] },
  };
  const NAMES = { registry: "QeywardRegistry", vault: "QeywardVault" };
  function parseNonce(raw) {
    const v = String(raw ?? "").trim();
    if (!/^\d{1,20}$/.test(v)) throw new Error("Enter the nonce as a whole number.");
    return BigInt(v);
  }
  function parseArg(type, raw) {
    const v = raw.trim();
    if (type === "address") {
      const a = validAddress(v);
      if (!a) throw new Error("Enter a 0x address with 40 hex digits.");
      return a;
    }
    if (type === "bytes32") {
      if (IDENTITY_RE.test(v)) return "0x" + v.slice(PREFIX.length);
      if (/^0x[0-9a-fA-F]{64}$/.test(v)) return v.toLowerCase();
      throw new Error("Enter an identity address (qeyward:v1:ml-dsa-44:…) or a 0x bytes32 value.");
    }
    return v;
  }

  function initPlayground(panel) {
    const form = $("form", panel);
    const select = $('select[name="op"]', form);
    const label = $("label[data-arg]", form);
    const input = $('input[name="arg"]', form);
    const nonceLabel = $("label[data-nonce]", form);
    const nonceInput = $('input[name="nonce"]', form);
    const path = $(".docs-api-path code", form);
    const submit = $('button[type="submit"]', form);
    const reset = $('[data-act="reset"]', form);
    const copy = $('[data-act="copy"]', form);
    if (!form || !select || !input || !path) return;
    const defaults = { address: FIXTURE.wallet, bytes32: FIXTURE.identity };
    const initial = (op) => (op === "totalHeld" ? OKB : OPS[op].arg ? defaults[OPS[op].arg] : "");
    let op = select.value in OPS ? select.value : "identityOf";
    let busy = false;
    let errorEl = null;
    let responseEl = null;

    function request() {
      const V = core();
      const t = OPS[op];
      const to = V?.deployments?.contracts?.[t.c]?.address || null;
      const args = [...(t.head || []), ...(t.arg ? [parseArg(t.arg, input.value)] : []), ...(t.nonce ? [parseNonce(nonceInput?.value)] : []), ...(t.tail || [])];
      const types = t.sig.slice(t.sig.indexOf("(") + 1, -1).split(",").filter(Boolean);
      const data = V ? V.calldata(t.sig, types, args) : "";
      const body = { jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to: to || `<${NAMES[t.c]} address>`, data }, "latest"] };
      return { t, to, args, data, body };
    }
    function show(err, result) {
      errorEl?.remove();
      errorEl = null;
      responseEl?.remove();
      responseEl = null;
      if (err) {
        errorEl = fragment('<p role="alert" class="docs-error"></p>');
        errorEl.textContent = err;
        form.appendChild(errorEl);
      }
      if (result) {
        responseEl = fragment(
          `<div class="docs-response"><div class="docs-panel-head"><span role="status">${esc(result.status)}</span><button type="button" aria-live="polite">Copy response</button></div>${codeBlock(result.text)}</div>`,
        );
        copyButton($("button", responseEl), result.text, "Copy response");
        panel.appendChild(responseEl);
      }
    }
    function preview() {
      const t = OPS[op];
      label.hidden = !t.arg;
      if (label.firstChild?.nodeType === 3) label.firstChild.textContent = t.label || "";
      input.required = !!t.arg;
      if (nonceLabel) nonceLabel.hidden = !t.nonce;
      let shown = t.sig;
      try {
        const { args } = request();
        shown = `${t.sig.slice(0, t.sig.indexOf("("))}(${args.join(", ")})`;
      } catch {}
      path.textContent = `${NAMES[t.c]}.${shown}`;
      submit.disabled = busy;
      submit.textContent = busy ? "Sending…" : "Send request";
    }
    function choose(next) {
      op = next;
      input.value = initial(op);
      if (nonceInput) nonceInput.value = "0";
      show();
      preview();
    }
    select.addEventListener("change", () => choose(select.value));
    input.addEventListener("input", preview);
    nonceInput?.addEventListener("input", preview);
    reset?.addEventListener("click", () => choose(op));
    if (copy)
      copyButton(
        copy,
        () => {
          try {
            return `curl -s ${EVM.rpc} -H 'Content-Type: application/json' --data '${JSON.stringify(request().body)}'`;
          } catch (err) {
            return err.message;
          }
        },
        "Copy request",
      );
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (busy) return;
      const V = core();
      if (!V) return show(NO_CORE);
      let req;
      try {
        req = request();
      } catch (err) {
        return show(err.message);
      }
      const request_ = toJson(req.body);
      if (!req.to) return show(`This build lists no ${NAMES[req.t.c]} address yet, so there is nothing to call. The request would be:`, { status: "Not sent", text: request_ });
      busy = true;
      form.setAttribute("aria-busy", "true");
      preview();
      show();
      const started = performance.now();
      try {
        const raw = await window.Site.rpc("eth_call", req.body.params);
        const ms = Math.round(performance.now() - started);
        if (!raw || raw === "0x") {
          show(`No contract code answered at ${req.to}. It may not be deployed yet: see the deploy page.`, { status: `Empty result · ${ms} ms`, text: `// Request\n${request_}\n\n// Result\n"${raw}"` });
        } else {
          const values = V.decode(req.t.returns, raw);
          const decoded = Object.fromEntries(
            req.t.names.map((n, i) => {
              let v = values[i];
              if (v instanceof Uint8Array) v = v.length ? "0x" + V.toHex(v) : "0x";
              if (req.t.fields) v = v.map((row) => Object.fromEntries(req.t.fields.map((f, j) => [f, row[j]])));
              return [n, v];
            }),
          );
          if (op === "identityOf") decoded.registered = !/^0x0{64}$/.test(decoded.identity);
          if (op === "proofOf") decoded.found = BigInt(decoded.publishedAt) !== 0n;
          show("", { status: `eth_call · ${ms} ms`, text: `// Request\n${request_}\n\n// Decoded result\n${toJson(decoded)}` });
        }
      } catch (err) {
        show(err instanceof Error ? err.message : "The request failed.");
      } finally {
        busy = false;
        form.setAttribute("aria-busy", "false");
        preview();
      }
    });
    choose(op);
  }

  /* ================================================================== */
  /* Digest calculator                                                  */
  /* ================================================================== */

  function initDigest(panel) {
    const form = $("form", panel);
    const select = $('select[name="kind"]', form);
    const grid = $("[data-fields]", form);
    const out = $("[data-output]", form);
    const V = core();
    if (!form || !select || !grid || !out) return;
    if (!V) {
      out.insertAdjacentHTML("beforeend", `<p class="docs-error">${esc(NO_CORE)}</p>`);
      return;
    }
    const fieldsOf = (kind) =>
      V.digests.types[kind]
        .slice(V.digests.types[kind].indexOf("(") + 1, -1)
        .split(",")
        .map((f) => f.split(" "));
    const values = {};
    function parse(type, name, raw) {
      const v = raw.trim();
      if (type === "address") {
        const a = validAddress(v);
        if (!a) throw new Error(`${name}: enter a 0x address.`);
        return a;
      }
      if (type === "bytes32") return parseArg("bytes32", v);
      if (!/^(\d+|0x[0-9a-fA-F]+)$/.test(v)) throw new Error(`${name}: enter a whole number.`);
      const n = BigInt(v);
      const bits = Number(type.slice(4) || 256);
      if (n >= 1n << BigInt(bits)) throw new Error(`${name}: too large for ${type}.`);
      return n;
    }
    function compute() {
      const kind = select.value;
      const fields = fieldsOf(kind);
      try {
        const parsed = Object.fromEntries(fields.map(([type, name]) => [name, parse(type, name, values[kind][name])]));
        const types = ["bytes32", ...fields.map(([t]) => t)];
        const typehash = "0x" + V.toHex(V.keccak(V.digests.types[kind]));
        const words = V.encode(types, [typehash, ...fields.map(([, n]) => parsed[n])]);
        const digest = "0x" + V.toHex(V.digests[kind](parsed));
        const rows = [[/*tr*/ "type hash", typehash], ...fields.map(([, n], i) => [n, "0x" + V.toHex(words.subarray(32 * (i + 1), 32 * (i + 2)))])];
        morph(
          out,
          `<p class="docs-muted">${esc(V.digests.types[kind])}</p>` +
            `<div class="docs-table-wrap" tabindex="0"><table><thead><tr><th scope="col">Word</th><th scope="col">32 bytes</th></tr></thead><tbody>${rows
              .map(([n, w]) => `<tr><th scope="row">${esc(n)}</th><td><code>${esc(w)}</code></td></tr>`)
              .join("")}</tbody></table></div>` +
            `<p><strong>Digest</strong> <!-- -->keccak256 of the ${rows.length} words</p>${codeBlock(digest)}`,
        );
      } catch (err) {
        morph(out, `<p role="alert" class="docs-error">${esc(err.message)}</p>`);
      }
    }
    function renderFields() {
      const kind = select.value;
      values[kind] ??= { ...VECTORS[kind], identity: FIXTURE.identity, chainId: String(VECTORS[kind].chainId) };
      grid.innerHTML = fieldsOf(kind)
        .map(
          ([type, name]) =>
            `<label>${esc(name)} <small>${esc(type)}</small><input data-name="${esc(name)}" spellcheck="false" autocomplete="off" value="${esc(values[kind][name])}" /></label>`,
        )
        .join("");
      compute();
    }
    grid.addEventListener("input", (e) => {
      const name = e.target.dataset?.name;
      if (!name) return;
      values[select.value][name] = e.target.value;
      compute();
    });
    select.addEventListener("change", renderFields);
    form.addEventListener("submit", (e) => e.preventDefault());
    renderFields();
  }

  /* ================================================================== */
  /* Public proof inspector                                             */
  /* ================================================================== */

  function initProofInspector(panel) {
    const body = $(".docs-widget-body", panel);
    const muted = $(".docs-panel-head .docs-muted", panel);
    const openButton = $('[data-act="open"]', body);
    const resetButton = $('[data-act="reset"]', body);
    const copy = $('[data-act="copy"]', body);
    const fileInput = $('input[type="file"]', body);
    const tabs = $$(".docs-field-tabs button", body);
    const help = $(".docs-field-tabs + p", body);
    const pre = $(".docs-field-tabs + p + pre code", body);
    const tree = $(":scope > details.docs-json-node", body);
    const verifyButton = $(":scope > button.docs-primary", body);
    if (!body || !tree || !verifyButton || !pre || !help || !FIXTURE) return;

    let proof = FIXTURE;
    let isFixture = true;
    let field = tabs.find((b) => b.getAttribute("aria-pressed") === "true")?.textContent.trim() || "Identity";
    let error = "";
    let rows = null;
    let verifying = false;
    let errorEl = null;
    let resultEl = null;

    function fieldValue(name) {
      const V = core();
      switch (name) {
        case /*tr*/ "Identity":
          return proof.identity;
        case /*tr*/ "Public key":
          return proof.publicKey;
        case /*tr*/ "Challenge":
          return [
            `chainId    ${proof.chainId}`,
            `registry   ${proof.registry}`,
            `wallet     ${proof.wallet}`,
            `identity   0x${proof.identity.slice(PREFIX.length)}`,
            `nonce      ${proof.nonce}`,
            `issuedAt   ${proof.issuedAt}  (${new Date(proof.issuedAt * 1000).toISOString()})`,
            `expiresAt  ${proof.expiresAt}  (${new Date(proof.expiresAt * 1000).toISOString()})`,
          ].join("\n");
        case /*tr*/ "Digest":
          return V ? proofDigest(V, proof) : NO_CORE;
        case /*tr*/ "Signature":
          return proof.signature;
        default:
          return proof.transaction || "Not included in this file.";
      }
    }
    function render() {
      if (muted) muted.textContent = isFixture ? "Unpublished test fixture" : "Opened proof file";
      for (const b of [openButton, resetButton]) if (b) b.disabled = verifying;
      tabs.forEach((b) => b.setAttribute("aria-pressed", String(b.textContent.trim() === field)));
      help.textContent = tabs.find((b) => b.textContent.trim() === field)?.dataset.help || "";
      const html = highlight(fieldValue(field));
      if (pre.innerHTML !== html) pre.innerHTML = html;
      patchJsonTree(tree, proof, "Proof file");
      if (error) {
        if (!errorEl) {
          errorEl = fragment('<p role="alert" class="docs-error"></p>');
          body.insertBefore(errorEl, verifyButton);
        }
        errorEl.textContent = error;
      } else if (errorEl) {
        errorEl.remove();
        errorEl = null;
      }
      verifyButton.disabled = verifying;
      verifyButton.textContent = verifying ? "Verifying…" : "Verify proof";
      resultEl?.remove();
      resultEl = null;
      if (rows) {
        const failed = rows.some((r) => r[1] === "fail");
        resultEl = fragment(
          `<div role="status" class="docs-checks"><p><strong>${failed ? "Invalid" : rows.slice(0, 2).every((r) => r[1] === "pass") ? "Signature valid" : "Not checked"}</strong>${
            isFixture ? "<!-- --> · test fixture, not a real proof" : ""
          }</p><div class="docs-table-wrap" tabindex="0"><table><thead><tr><th scope="col">Check</th><th scope="col">Result</th></tr></thead><tbody>${rows
            .map(([name, state, text]) => `<tr><th scope="row">${esc(name)}</th><td><span class="docs-state docs-state-${state}">${state === "pass" ? "Pass" : state === "fail" ? "Fail" : "Not checked"}</span> <!-- -->${esc(text)}</td></tr>`)
            .join("")}</tbody></table></div></div>`,
        );
        verifyButton.after(resultEl);
      }
    }
    function load(text, fixture = false) {
      error = "";
      rows = null;
      proof = parseProof(text);
      isFixture = fixture;
      render();
    }

    // Checks 1 and 2 run locally; 3 and 4 read the registry when the file names this build's registry.
    async function verify() {
      const V = core();
      if (!V) throw new Error(NO_CORE);
      const out = [];
      const pk = V.fromHex(proof.publicKey);
      const keyOk = V.identityAddress(pk) === proof.identity;
      out.push(["1. Key matches identity", keyOk ? "pass" : "fail", keyOk ? "SHA-256 of the prefix and the public key equals the identity." : "The public key does not hash to the identity."]);
      const digest = proofDigest(V, proof);
      const sigOk = keyOk && V.pq.verify(V.fromHex(proof.signature), V.fromHex(digest), pk);
      out.push([
        "2. ML-DSA-44 signature",
        keyOk ? (sigOk ? "pass" : "fail") : "skip",
        keyOk ? (sigOk ? `Valid over the Proof digest ${digest.slice(0, 10)}…${digest.slice(-6)}.` : "The signature does not match the file's fields.") : "Skipped because check 1 failed.",
      ]);
      const reg = registryAddress(V);
      const skip = (why) => out.push(["3. On-chain record", "skip", why], ["4. Current identity", "skip", why]);
      if (!sigOk) skip("Skipped because the signature is not valid.");
      else if (proof.chainId !== Number(EVM.chainId)) skip(`The file is for chain ${proof.chainId}, not ${EVM.name} (${EVM.chainId}).`);
      else if (!reg) skip("This build lists no registry address, so there is nothing to compare with.");
      else if (proof.registry !== reg) skip(`The file names registry ${proof.registry}. This build uses ${reg}.`);
      else {
        try {
          if (!(await V.isDeployed(reg))) skip("The registry has no code on-chain yet.");
          else {
            const [id, record] = await Promise.all([V.registry.identityOf(proof.wallet), V.registry.proofOf(proof.wallet, BigInt(proof.nonce))]);
            const same = !!record && String(record.digest).toLowerCase() === digest;
            out.push([
              "3. On-chain record",
              same ? "pass" : "fail",
              same
                ? `proofOf(wallet, ${proof.nonce}) holds this digest, published ${window.Site.when(record.publishedAt * 1000)}.`
                : record
                  ? `The proof stored with nonce ${proof.nonce} has a different digest.`
                  : `No proof with nonce ${proof.nonce} is stored for the wallet.`,
            ]);
            out.push([
              "4. Current identity",
              id.address === proof.identity ? "pass" : "skip",
              id.address === proof.identity ? "The wallet still uses this identity." : id.registered ? "The wallet now uses another identity. The proof remains a historical record." : "The wallet has no identity now. The proof remains a historical record.",
            ]);
          }
        } catch (err) {
          skip(`The RPC did not answer: ${err instanceof Error ? err.message : /*tr*/ "unknown error"}.`);
        }
      }
      return out;
    }

    tabs.forEach((b) =>
      b.addEventListener("click", () => {
        field = b.textContent.trim();
        render();
      }),
    );
    openButton?.addEventListener("click", () => fileInput?.click());
    fileInput?.addEventListener("change", async () => {
      const file = fileInput.files?.[0];
      fileInput.value = "";
      if (!file) return;
      try {
        if (file.size > MAX_PROOF) throw new Error("The file is larger than 16 KiB. A proof file is about 7.7 KB.");
        load(await file.text());
      } catch (err) {
        error = err instanceof Error ? err.message : "The file could not be read.";
        rows = null;
        render();
      }
    });
    resetButton?.addEventListener("click", () => load(JSON.stringify(FIXTURE), true));
    if (copy) copyButton(copy, () => JSON.stringify(proof, null, 2), "Copy JSON");
    verifyButton.addEventListener("click", async () => {
      verifying = true;
      error = "";
      rows = null;
      render();
      try {
        rows = await verify();
      } catch (err) {
        error = err instanceof Error ? err.message : "Verification failed.";
      } finally {
        verifying = false;
        render();
      }
    });
    render();
  }

  /* ================================================================== */
  /* Boot                                                               */
  /* ================================================================== */

  function boot() {
    const safely = (fn, ...args) => {
      try {
        fn(...args);
      } catch (err) {
        console.warn("Docs widget failed to start:", err);
      }
    };
    safely(initNavigation);
    safely(initContents);
    $$(".docs-architecture").forEach((p) => safely(initArchitecture, p));
    $$(".docs-sequence").forEach((p) => safely(initSequence, p));
    $$('.docs-field-tabs[aria-label="Select protocol field"]').forEach((g) => safely(initAnatomy, g));
    $$(".docs-code").forEach((p) => safely(initCode, p));
    const threat = $("#docs-threat");
    if (threat) safely(initThreats, threat);
    $$(".docs-classification").forEach((o) => safely(initClassification, o));
    $$(".docs-deployments").forEach((p) => safely(initDeployments, p));
    $$(".docs-playground").forEach((p) => safely(initPlayground, p));
    $$(".docs-digest").forEach((p) => safely(initDigest, p));
    $$(".docs-inspector").forEach((p) => safely(initProofInspector, p));
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
