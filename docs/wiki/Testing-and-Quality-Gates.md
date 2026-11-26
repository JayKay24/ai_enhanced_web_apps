# Testing Strategy & Quality Gates

## 1. Overview & Quality Philosophy

The Astra Monorepo enforces a **4-Tier Quality & Verification Pyramid** spanning local pre-commit type/lint/formatting/wiki hooks, offline Zero-API Jest unit & component suites, `nx affected` Pull Request CI gates, and automated release/deployment/wiki pipelines.

```mermaid
flowchart TD
  subgraph Tier1["1. Local Pre-Commit & Formatting Gates"]
    Husky["Husky pre-commit: tsc --noEmit + lint-staged"]
    Commit["Commitlint: Conventional Commits"]
    WikiLocal["npm run wiki:validate + Prettier"]
  end

  subgraph Tier2["2. Zero-API Unit & Component Tests (Jest)"]
    RagTests["libs/rag: FakeEmbeddings + FakeListChatModel + Web Stream Polyfills"]
    LibTests["libs/chat-ui, libs/chat-hooks, libs/shared-utils, unit-prompt-tests"]
  end

  subgraph Tier3["3. PR CI Affected Gates (.github/workflows/ci.yml)"]
    NxAffected["nx affected -t lint,typecheck,test,build"]
    Boundaries["@nx/enforce-module-boundaries + Infisical OIDC Dev Secrets"]
  end

  subgraph Tier4["4. Release, Deploy & Wiki Sync (main / develop)"]
    Release["release.yml: nx release (CHANGELOG + GitHub Release)"]
    Deploy["deploy.yml: deploy-affected.mjs production (Vercel)"]
    WikiSync["wiki-sync.yml: docs/wiki -> .wiki.git"]
  end

  Tier1 --> Tier2 --> Tier3 --> Tier4
```

---

## 2. The 4-Tier Verification Pyramid

### 2.1 Tier 1: Local Pre-Commit, Type Safety & Wiki Gates

Configured via `.husky/pre-commit`, `.husky/commit-msg`, `.lintstagedrc.json`, and `commitlint.config.mjs`:

1. **Whole-Monorepo Type Check**: `npx tsc --noEmit` runs prior to every commit.
2. **Staged File Auto-Fix & Format**:
   - `*.{ts,tsx,js,jsx,mjs,cjs}` -> `eslint --fix` & `prettier --write`
   - `*.{json,md,yml,yaml,html,css,scss}` -> `prettier --write`
   - `docs/{wiki/*.md,validate-wiki.mjs}` -> `node docs/validate-wiki.mjs`
3. **Commit Message Validation**: Enforces [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `ci:`, `refactor:`, `chore:`, etc.).

```bash
npm run format:check
npm run wiki:validate
npx tsc --noEmit
```

---

### 2.2 Tier 2: Zero-API Jest Unit & Component Tests

All unit and integration specs obey the **Zero-API Testing Guarantee**: tests must never call live Vertex AI / OpenAI endpoints or connect to external Redis/network services.

- **LangChain Test Doubles (`libs/rag/src/lib/rag.spec.ts`)**: Uses `FakeEmbeddings` and `FakeListChatModel` from `@langchain/core/utils/testing`, paired with `jest.mock(...)` over `fs`, `HNSWLib`, and `PDFLoader`.
- **Web Stream Polyfills (`libs/rag/jest.setup.ts`)**: Assigns `TextEncoder`, `TextDecoder` (`util`) and `ReadableStream`, `TransformStream` (`stream/web`) onto `global` for Node Jest environments.
- **ESM Relative `.js` Imports**: Under `"moduleResolution": "nodenext"`, relative imports in test specs use `.js` extensions (e.g., `import { AviationRAG } from './rag.js'`).

#### Test Spec Inventory

| Project                                 | Spec File(s)                                                        | Scope Verified                                                   |
| :-------------------------------------- | :------------------------------------------------------------------ | :--------------------------------------------------------------- |
| **`libs/rag`**                          | `src/lib/rag.spec.ts`                                               | `AviationRAG` index build error guards, chunking, query & stream |
| **`libs/shared-utils`**                 | `src/lib/shared-utils.spec.ts`, `src/lib/generateUniqueId.spec.ts`  | Utility helpers & unique ID generation                           |
| **`libs/chat-hooks`**                   | `src/lib/use-enter-submit.spec.tsx`                                 | Keyboard Enter submission hook behavior                          |
| **`libs/chat-ui`**                      | `src/lib/chat/WelcomeHeader.spec.tsx`, `src/lib/ui/button.spec.tsx` | React 19 UI rendering & component behavior                       |
| **`apps/standalone/unit-prompt-tests`** | `src/unit-prompt.spec.ts`                                           | LLM prompt formatting & expected structure verification          |

```bash
# Run all Jest tests across the monorepo
npx nx run-many -t test

# Run tests for a single library
npx nx test rag
```

---

### 2.3 Tier 3: Nx Affected PR CI Gates (`.github/workflows/ci.yml`)

Triggered on all pull requests targeting `main` and `develop`:

- Installs dependencies with Node 24 (`npm ci --legacy-peer-deps`).
- Fetches `dev` environment secrets via `Infisical/secrets-action@v1.0.7` (OIDC).
- Computes base/head SHAs via `nrwl/nx-set-shas@v4`.
- Validates the wiki (`npm run wiki:validate`) and runs:

```bash
npx nx affected -t lint,typecheck,test,build --base=${NX_BASE} --head=${NX_HEAD} --parallel=3
```

ESLint enforces `@nx/enforce-module-boundaries` (`eslint.config.mjs`) to prevent circular or illegal cross-layer imports.

---

### 2.4 Tier 4: Release, Production Deployment & Wiki Sync

1. **Automated Semantic Releases (`.github/workflows/release.yml`)**: On pushes to `main`, runs `npx nx release --yes --skip-publish` (using `RELEASE_PAT || GITHUB_TOKEN`), computing unified version bumps from conventional commits, updating `CHANGELOG.md`, tagging `v{version}`, and publishing a GitHub Release (`npm run release:dry-run` previews locally).
2. **Affected Production Deployments (`.github/workflows/deploy.yml`)**: On pushes to `main`, injects `prod` Infisical secrets and executes `node tools/scripts/deploy-affected.mjs production` to deploy only affected apps to Vercel (preview deployments disabled).
3. **Automated Wiki Sync (`.github/workflows/wiki-sync.yml`)**: Validates `docs/wiki/` on PRs and mirrors updates via `rsync --delete` to `ai_enhanced_web_apps.wiki.git` on pushes to `main` and `develop`.

---

## 3. Developer Local Self-Review & PR Workflow

```mermaid
flowchart LR
  Code["1. Implement Changes<br/>(Feature Branch)"] --> Format["2. format:write & wiki:validate"]
  Format --> Tests["3. tsc --noEmit & nx affected"]
  Tests --> Commit["4. git commit (Husky + Commitlint)"]
  Commit --> PR["5. Open PR -> develop (ci.yml runs)"]
  PR --> Release["6. Merge develop -> main (release.yml + deploy.yml)"]
```
