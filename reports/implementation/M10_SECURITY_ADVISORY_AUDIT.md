# CreditLens — Milestone 10 Security Advisory Audit (Isolated Git Worktree)

**Date:** 2026-12-20  
**Primary Checkout Status:** **UNTOUCHED** (`next@16.4.4`, `eslint-config-next@16.4.4`)  
**Isolated Test Worktree:** `C:\Users\ACER\AppData\Local\Temp\creditlens_next_sec_wt` (detached HEAD `31da2fc` + mirrored `frontend/` excluding `node_modules`/`.next`)  
**Merge/Commit/Push Status:** **NOT merged, NOT committed, NOT pushed** (awaiting explicit user approval).

---

## 1. Primary Checkout `npm audit` Findings (Total: 9 — 8 moderate, 1 critical)

### A. Runtime Framework — `next@16.4.4` (7 Moderate Advisories, Patched in `16.5.3`)
| Advisory ID | Title | Affected Range | CreditLens Exposure |
| :--- | :--- | :---: | :--- |
| `GHSA-mfr8-8qww-v76h` | Info disclosure across root params (`'use cache'` via `unstable_cache()`) | `>=16.3.0 <=16.4.4` | Low (no `'use cache'` / `unstable_cache`) |
| `GHSA-vc7v-qv4w-wrv8` | Cache leak across root param values in nested `'use cache'` | `>=16.2.0 <=16.4.4` | Low (no `'use cache'`) |
| `GHSA-7qx7-33qx-rqx2` | SVG rejection bypass in image optimization | `>=16.0.0 <=16.4.4` | Low (no user-uploaded image optimization) |
| `GHSA-f3mh-rxg3-f5g2` | HttpOnly cookie exposure on Edge runtime routes | `>=16.0.0 <=16.4.4` | Low (no Edge runtime routes or auth cookies) |
| `GHSA-pc58-hwjq-p385` | Cross-client response injection in self-hosted response forwarding | `>=16.0.0 <=16.4.4` | Low (static prerendered frontend calling browser-side FastAPI directly) |
| `GHSA-rhh4-g77r-r9qj` | Cross-user cache disclosure/poisoning in `'use cache'` binary args | `>=16.0.0 <=16.4.4` | Low (no `'use cache'`) |
| `GHSA-vvgp-ww4w-46vf` | Cache poisoning of shared fallback shells in **Cache Components** | `>=16.4.0 <=16.4.4` | **Moderate / Applicable** (`Cache Components enabled` in `next build`!) |

### B. Dev/Build Toolchain Only (Not Shipped to Browser Bundle)
- **`cross-spawn` (`7.0.0 - 7.1.0`, CRITICAL — 3 advisories):** Windows command/argument injection (`GHSA-ghv9-86vm-4v8m`, `GHSA-m6qr-m48x-3xhh`, `GHSA-w3gc-668g-rf8f`) via ESLint tooling.
- **`minimatch` (`7.0.0 - 11.0.7`, moderate)** and **`@typescript-eslint/*` / `typescript-eslint` (`<=8.72.2`, moderate):** ESLint toolchain only.

---

## 2. Isolated Worktree Candidate Upgrade Test (`next@16.5.3` + `eslint-config-next@16.5.3`)
- `npm install next@16.5.3 eslint-config-next@16.5.3 --no-audit --no-fund`: **exit `0`** (623 packages, clean peer resolution).
- `npm audit --json` after upgrade: **`next` removed completely from vulnerability list** (`0` Next.js advisories; remaining `8` are strictly dev-only ESLint toolchain: `cross-spawn`, `minimatch`, `@typescript-eslint/*`).
- `tsc --noEmit`: **exit `0`** (`0` errors).
- `npm run lint`: **exit `0`** (`0` errors, `0` warnings).
- `npm run build`: **exit `0`** (`17/17` static pages prerendered in `1,214 ms`; **zero** `SecurityFatalError` warning!).
- **Lockfile / `package.json` delta:** Primary stays `"next": "16.4.4"`, `"eslint-config-next": "16.4.4"`; Worktree has `"next": "^16.5.3"`, `"eslint-config-next": "^16.5.3"`.

---

## 3. Secret Scan
- Scanned `.py`, `.ts`, `.tsx`, `.js`, `.json`, `.yaml`, `.yml`, `.md`, `.txt`, `.env`, `.example`, `.toml` (excluding `venv`, `node_modules`, `.next`, `.git`, raw data/artifacts) for AWS keys, OpenAI/Stripe-like keys, GitHub PATs, Hugging Face tokens, and private key headers: **`Secret hits: []` (0 leaks)**.

---

## 4. Recommended Action (Awaiting Explicit User Approval)
1. **Approve upgrading primary checkout** to exact pinned `next@16.5.3` and `eslint-config-next@16.5.3` (verified green in the isolated worktree with zero breaking changes), then re-run `tsc`, `eslint`, `next build`, and browser smoke test.
2. Address the dev-only `cross-spawn` CRITICAL advisory (Windows dev machine exposure) via `npm audit fix` or `overrides` in a follow-up check.
3. Clean up temp worktree `C:\Users\ACER\AppData\Local\Temp\creditlens_next_sec_wt` after reviewing.
