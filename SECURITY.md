# Security policy

## Reporting a vulnerability

Please report security issues **privately**. Do not open a public issue, pull request or discussion about them.

Use GitHub's private reporting: open the repository's [Security tab](https://github.com/qeyward/qeyward/security) and choose **Report a vulnerability**, or go straight to [the advisory form](https://github.com/qeyward/qeyward/security/advisories/new). Only the maintainers can see the report.

A useful report says:

- what is affected (a contract, a function, a page of the site or a file);
- what an attacker can do, and what they need first;
- how to reproduce it, ideally as a test in the style of `contracts/test/adversarial.test.mjs`;
- the commit you looked at.

We will acknowledge the report, keep you informed while we work on it, and credit you in the fix unless you ask us not to. Please give us reasonable time to fix the issue before you disclose it publicly.

## Scope

In scope:

- The six contracts in `contracts/src/`: `MLDSA44Verifier` (with the `Qeyward` library), `QeywardRegistry`, `QeywardVault`, `QeywardRecovery`, `QeywardInbox`, and `QeywardAgents` with `AgentToken`, and the `LogIndex` they share.
- The browser library `src/lib/core.js`, which builds every digest and transaction the site signs or sends.
- The website: key handling (key generation, encryption, backup files, key files and paper keys), the signer frame (`src/lib/signer.js`, built into `signer.html`), Sign in with Qeyward (`src/lib/login.js`), and the page scripts in `public/js/`.
- The agent kit in `tools/agent-kit/`, which signs with agent key files outside the browser.
- The specification, `contracts/PROTOCOL.md`, where it disagrees with the code.

Out of scope:

- The limits listed in [PROTOCOL.md, "Limits and trust assumptions"](contracts/PROTOCOL.md#limits-and-trust-assumptions) and in section 9 of the [internal review](audit/internal-review.md), unless you find a way around them that is not described there.
- Third-party services: GitHub Pages, Privy, wallets, X Layer and its RPC endpoints.
- Denial of service against the website, spam, and social engineering.
- Findings from automated scanners without a working attack.

### Keys are kept apart from the page and its sign-in code

The Privy sign-in bundle (with its WalletConnect, Reown and other wallet packages) is built from npm into `dist/js/privy/`. It loads when someone clicks Connect, and on the pages that restore an earlier Privy session. It never shares a page with an unlocked key: every passphrase is typed, and every ML-DSA-44 key unlocked and used, in `signer.html`, a frame sandboxed without `allow-same-origin` under its own Content-Security-Policy (`default-src 'none'`, so no network). Pages, and any code loaded into them, ask the frame by `postMessage` and get back only public keys, encrypted files and signatures. The frame builds each digest from the request's fields, shows them, and signs only after a click on Sign inside it; that button stays off until the frame has been in full view for 700 ms, and, in Chromium-based browsers, while the page covers or fades the frame. Keys are wiped when locked, after 15 minutes without use, and when the page is left. The packages are pinned in `package-lock.json` and every bundle file is listed with its SHA-256 in `integrity.json`. A report that shows a page, or code in it, getting a key, a passphrase or a signature the person did not approve in the frame is in scope. A browser extension with access to every site can read what is typed into the frame; that is outside what a web page can prevent.

### Known dependency advisories

`npm audit` lists 11 entries (8 high, 3 moderate). They come from two advisories, both reached only through `@privy-io/react-auth`: `zod` before 4.6.6 ([GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5)), which Reown's wallet packages use and which ships in the sign-in bundle, and `semver` ([GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6)), which does not ship. The other entries are the packages that depend on them. The fix is an upstream update; Dependabot proposes it when it is published.

## Status

The contracts are **not deployed yet**, on X Layer (chain ID 196) or on X Layer Testnet (1952). Each one's address is fixed by its code through CREATE2, the same on both networks (the agent launchpad is for mainnet only); the project owner deploys them from the site's `/deploy` page, and [contracts/DEPLOYMENTS.md](contracts/DEPLOYMENTS.md) will record each deployment and its source verification.

The contracts, the browser tools, the website code and the build have had **internal reviews** in December 2026; the next step is an external audit. The reports and the fixes are in [`audit/`](audit/README.md): the verifier, registry and vault ([report](audit/internal-review.md)), the post-quantum browser tools ([report](audit/tools-review.md)), a full review of the contracts, the site, the build and the documentation ([report](audit/full-review.md)), the recovery vault ([report](audit/recovery-review.md)), the inbox ([report](audit/inbox-review.md)) and the agent launchpad ([report](audit/agents-review.md)). There is no bug bounty programme at this time.

## Supported versions

Only the latest commit on `main` is supported. The contracts cannot be upgraded once deployed: there is no owner or admin key. A fix to a deployed contract would mean a new contract at a new address, and this file and [contracts/DEPLOYMENTS.md](contracts/DEPLOYMENTS.md) would then say which addresses are current. Until the first deployment, a fix changes the code before any address is used.
