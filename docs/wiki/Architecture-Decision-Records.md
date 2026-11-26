# Architecture Decision Records (ADRs)

This catalog documents the foundational Architecture Decision Records (ADRs) for **`JayKay24/ai_enhanced_web_apps`**, detailing context, alternatives considered, decisions, consequences, and pull request references.

---

## 📑 ADR Index

| ADR         | Title                                                                                                                                                                  |   Status   | Phase / Context   | Primary Reference                                                                                                                                                                                                                                                                                                                     |
| :---------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------: | :---------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **ADR-001** | [Nx Monorepo & ESM (`nodenext`) Module Resolution](#adr-001-nx-monorepo--esm-nodenext-module-resolution)                                                               | `Accepted` | Genesis / Tooling | PR [#15](https://github.com/JayKay24/ai_enhanced_web_apps/pull/15), [#38](https://github.com/JayKay24/ai_enhanced_web_apps/pull/38)                                                                                                                                                                                                   |
| **ADR-002** | [Google Vertex AI as Primary Provider & Multi-Provider Factory](#adr-002-google-vertex-ai-as-primary-provider--multi-provider-factory)                                 | `Accepted` | AI Core           | `ai-providers.ts`, `ai-model-config.ts`                                                                                                                                                                                                                                                                                               |
| **ADR-003** | [Sub-Path Exports for Server & Edge Bundling Isolation](#adr-003-sub-path-exports-for-server--edge-bundling-isolation)                                                 | `Accepted` | Architecture      | `libs/shared-utils/package.json`                                                                                                                                                                                                                                                                                                      |
| **ADR-004** | [Migrating from RSC Server Actions to Route Handlers & Custom Hooks](#adr-004-migrating-from-rsc-server-actions-to-route-handlers--custom-hooks)                       | `Accepted` | Frontend / API    | `libs/chat-hooks`, `api.ts`                                                                                                                                                                                                                                                                                                           |
| **ADR-005** | [Local HNSWLib Vector Indexing & Standalone NestJS CLI](#adr-005-local-hnswlib-vector-indexing--standalone-nestjs-cli)                                                 | `Accepted` | RAG               | `libs/rag`, `apps/standalone/rag-indexer`                                                                                                                                                                                                                                                                                             |
| **ADR-006** | [LangChain Map-Reduce Summarization & 500 KB Upload Guardrail](#adr-006-langchain-map-reduce-summarization--500-kb-upload-guardrail)                                   | `Accepted` | Summarization     | `summarizer.ts`, `astra-document-summary`                                                                                                                                                                                                                                                                                             |
| **ADR-007** | [Next.js 16+ `proxy.ts` Edge Chain with Clerk Auth & Upstash Quotas](#adr-007-nextjs-16-proxyts-edge-chain-with-clerk-auth--upstash-quotas)                            | `Accepted` | Security / Edge   | `src/proxy.ts`, `libs/shared-utils/src/lib/middleware/`                                                                                                                                                                                                                                                                               |
| **ADR-008** | [Keyless GCP Workload Identity Federation (Vercel OIDC) & Infisical](#adr-008-keyless-gcp-workload-identity-federation-vercel-oidc--infisical)                         | `Accepted` | Auth / Secrets    | `gcp-auth.ts`, `.github/workflows/`                                                                                                                                                                                                                                                                                                   |
| **ADR-009** | [Unified Pino Structured Logging Across Next.js & NestJS](#adr-009-unified-pino-structured-logging-across-nextjs--nestjs)                                              | `Accepted` | Observability     | `libs/logger`                                                                                                                                                                                                                                                                                                                         |
| **ADR-010** | [Experimental NestJS MCP Microservice with Streamable HTTP Transport](#adr-010-experimental-nestjs-mcp-microservice-with-streamable-http-transport)                    | `Accepted` | MCP / Tools       | `apps/astra-mcp-server`, `astra-interview-assistant`                                                                                                                                                                                                                                                                                  |
| **ADR-011** | [Zero-API Jest Testing with LangChain Fakes & Web Stream Polyfills](#adr-011-zero-api-jest-testing-with-langchain-fakes--web-stream-polyfills)                         | `Accepted` | Testing           | `libs/rag/jest.setup.ts`, `rag.spec.ts`                                                                                                                                                                                                                                                                                               |
| **ADR-012** | [Pre-Commit Quality Enforcement with Husky, `lint-staged`, Prettier & Commitlint](#adr-012-pre-commit-quality-enforcement-with-husky-lint-staged-prettier--commitlint) | `Accepted` | Tooling           | PR [#24](https://github.com/JayKay24/ai_enhanced_web_apps/pull/24)                                                                                                                                                                                                                                                                    |
| **ADR-013** | [Nx Affected CI, Production-Only Vercel Deploys & Automated `nx release`](#adr-013-nx-affected-ci-production-only-vercel-deploys--automated-nx-release)                | `Accepted` | CI/CD & Release   | PR [#17](https://github.com/JayKay24/ai_enhanced_web_apps/pull/17), [#28](https://github.com/JayKay24/ai_enhanced_web_apps/pull/28), [#29](https://github.com/JayKay24/ai_enhanced_web_apps/pull/29), [#32](https://github.com/JayKay24/ai_enhanced_web_apps/pull/32)–[#36](https://github.com/JayKay24/ai_enhanced_web_apps/pull/36) |
| **ADR-014** | [Docs-as-Code GitHub Wiki with Automated Validation & CI Mirroring](#adr-014-docs-as-code-github-wiki-with-automated-validation--ci-mirroring)                         | `Accepted` | Documentation     | `docs/wiki/`, `docs/validate-wiki.mjs`, `.github/workflows/wiki-sync.yml`                                                                                                                                                                                                                                                             |

---

## ADR-001: Nx Monorepo & ESM (`nodenext`) Module Resolution

### Status

`Accepted` (PR [#15](https://github.com/JayKay24/ai_enhanced_web_apps/pull/15), [#38](https://github.com/JayKay24/ai_enhanced_web_apps/pull/38))

### Context

Hosting three Next.js applications, an HTTP NestJS microservice, 12 standalone CLIs, and six shared libraries in separate repositories creates dependency drift and duplicated UI/AI boilerplate.

### Decision

Adopt **Nx (`23.2.1`)** with npm workspaces (`"*"` workspace dependency specifiers), TypeScript ESM (`"moduleResolution": "nodenext"`), and `@nx/enforce-module-boundaries` ESLint enforcement.

### Alternatives Considered

- _Independent polyrepo per app_: Duplicated chat UI, auth middleware, and Vertex AI provider wrappers across every app.

### Consequences

- **Positive**: Affected-only CI/deployments (`nx affected`), unified dependency graph, and strict module boundary checks.
- **Negative**: Requires `.js` extensions on relative imports in ESM test specs and careful sub-path exports.

---

## ADR-002: Google Vertex AI as Primary Provider & Multi-Provider Factory

### Status

`Accepted`

### Context

Early prototypes mixed standalone `@google/genai` calls with ad-hoc OpenAI SDK instantiation, duplicating authentication and model selection logic.

### Decision

Standardize all AI features on **Google Vertex AI** (`@ai-sdk/google-vertex` and `@langchain/google-vertexai`) routed through `getModelInstance` / `getLangChainModelInstance` (`ai-providers.ts`) and validated against `SUPPORTED_PROVIDERS_CONFIG` (`ai-model-config.ts`).

### Consequences

- **Positive**: Enterprise IAM/ADC/WIF authentication, single allowlist preventing arbitrary model injection, and seamless multi-provider extensibility.

---

## ADR-003: Sub-Path Exports for Server & Edge Bundling Isolation

### Status

`Accepted`

### Context

Importing `shared-utils` from client React components or JSDOM Jest tests pulled in server-only dependencies (`google-auth-library`, `pdf-parse`) and Edge imports (`next/server`), triggering `ReferenceError: Request is not defined` in Jest.

### Decision

Keep the root `@ai-enhanced-web-apps/shared-utils` export browser-safe and isolate server/Edge entry points behind `@ai-enhanced-web-apps/shared-utils/ai-providers` and `@ai-enhanced-web-apps/shared-utils/middleware`.

---

## ADR-004: Migrating from RSC Server Actions to Route Handlers & Custom Hooks

### Status

`Accepted`

### Context

Legacy Vercel AI SDK RSC wrappers (`actions.tsx` / `<AI>`) coupled UI state serialization to server actions and complicated Edge rate-limiting and error propagation.

### Decision

Deprecate RSC `<AI>` Server Actions across conversational apps in favor of standard Next.js Route Handlers (`/api/chat`, `/api/summarize`), centralized fetch helpers (`libs/shared-utils/src/lib/api.ts`), and custom state/stream hooks in `@ai-enhanced-web-apps/chat-hooks`.

---

## ADR-005: Local HNSWLib Vector Indexing & Standalone NestJS CLI

### Status

`Accepted`

### Context

Querying NTSB aviation incident PDFs in real time should not require provisioning and paying for a dedicated external vector database cluster during demos and development.

### Decision

Build and serialize local **HNSWLib** (`hnswlib-node`) vector stores offline via the standalone NestJS CLI (`apps/standalone/rag-indexer`, `"watch": false`) and serve low-latency top-4 retrieval via `AviationRAG` (`libs/rag`).

### Consequences

- **Positive**: Zero external vector DB infrastructure cost and sub-millisecond local ANN search.
- **Negative**: Updating the corpus requires re-running `rag-indexer` and bundling updated index assets.

---

## ADR-006: LangChain Map-Reduce Summarization & 500 KB Upload Guardrail

### Status

`Accepted`

### Context

Large PDF and DOCX uploads can exceed context windows, incur high latency, or exhaust serverless memory/request timeouts.

### Decision

Enforce a `500 KB` (`MAX_FILE_SIZE_BYTES`) client/server file limit and implement a Map-Reduce LangChain pipeline (`summarizer.ts`, `chunkSize: 10000`, `chunkOverlap: 200`) with a single-chunk streaming fast path and parallel `Promise.all` Map phase.

---

## ADR-007: Next.js 16+ `proxy.ts` Edge Chain with Clerk Auth & Upstash Quotas

### Status

`Accepted`

### Context

Next.js 16+ replaces `middleware.ts` with `proxy.ts`, and public Vercel deployments require user authentication plus protection against burst abuse and excessive LLM API spend.

### Decision

Integrate **Clerk.js** (`clerkMiddleware` + route `auth()` checks) with a composed `apiProxyChain` backed by **Upstash Redis** (`5 req / 10s` sliding window per IP + `10 queries / day` per `userId`, failing open if Redis credentials are absent locally).

---

## ADR-008: Keyless GCP Workload Identity Federation (Vercel OIDC) & Infisical

### Status

`Accepted`

### Context

Shipping static GCP service-account JSON keys to Vercel or GitHub Actions creates credential management and rotation risks.

### Decision

Use **Infisical** (`infisical run --` locally and `Infisical/secrets-action` OIDC in GitHub Actions) for app secrets, and exchange `VERCEL_OIDC_TOKEN` via `ExternalAccountClient` (`gcp-auth.ts`) for keyless Vertex AI access in production with local [ADC](Glossary#adc) fallback.

---

## ADR-009: Unified Pino Structured Logging Across Next.js & NestJS

### Status

`Accepted`

### Context

Mixed `console.log` and NestJS default console loggers produced inconsistent, unparseable log lines across Next.js routes and NestJS services.

### Decision

Create `@ai-enhanced-web-apps/logger` exporting a shared **Pino** instance (`pino-pretty` in dev, JSON in prod) and `NestLoggerService` for NestJS applications.

---

## ADR-010: Experimental NestJS MCP Microservice with Streamable HTTP Transport

### Status

`Accepted`

### Context

The Interview Assistant needed dynamic, structured access to curated domain questions without hardcoding tool logic inside Next.js API routes.

### Decision

Stand up `apps/astra-mcp-server` (`:4501/mcp`) using `@modelcontextprotocol/sdk`'s stateful `StreamableHTTPServerTransport`, and connect `astra-interview-assistant` via `@ai-sdk/mcp` (`createMCPClient`) with graceful fallback when offline.

---

## ADR-011: Zero-API Jest Testing with LangChain Fakes & Web Stream Polyfills

### Status

`Accepted`

### Context

Automated tests in CI must execute quickly and deterministically without live GCP credentials, Upstash connections, or LLM token costs.

### Decision

Enforce a Zero-API testing rule using `FakeEmbeddings`, `FakeListChatModel`, Jest module mocks, and Web Stream globals (`libs/rag/jest.setup.ts`).

---

## ADR-012: Pre-Commit Quality Enforcement with Husky, `lint-staged`, Prettier & Commitlint

### Status

`Accepted` (PR [#24](https://github.com/JayKay24/ai_enhanced_web_apps/pull/24))

### Context

Unformatted files, type errors, and inconsistent commit messages broke CI and degraded automated changelog generation.

### Decision

Enforce `tsc --noEmit` and `lint-staged` (`eslint --fix`, `prettier --write`, `validate-wiki.mjs`) in `.husky/pre-commit` alongside Conventional Commits validation in `.husky/commit-msg`.

---

## ADR-013: Nx Affected CI, Production-Only Vercel Deploys & Automated `nx release`

### Status

`Accepted` (PRs [#17](https://github.com/JayKay24/ai_enhanced_web_apps/pull/17), [#19](https://github.com/JayKay24/ai_enhanced_web_apps/pull/19), [#28](https://github.com/JayKay24/ai_enhanced_web_apps/pull/28), [#29](https://github.com/JayKay24/ai_enhanced_web_apps/pull/29), [#32](https://github.com/JayKay24/ai_enhanced_web_apps/pull/32)–[#36](https://github.com/JayKay24/ai_enhanced_web_apps/pull/36))

### Context

Rebuilding and redeploying all apps on every commit wastes CI minutes, while manual versioning and Vercel preview clutter slow releases.

### Decision

Run `nx affected -t lint,typecheck,test,build` on PRs (`ci.yml`), restrict Vercel deployments to affected apps on `main` production (`deploy.yml` + `deploy-affected.mjs`), and automate unified semantic versioning + `CHANGELOG.md` + GitHub Releases via `nx release --skip-publish` (`release.yml` using `RELEASE_PAT`).

---

## ADR-014: Docs-as-Code GitHub Wiki with Automated Validation & CI Mirroring

### Status

`Accepted`

### Context

Architectural knowledge across `README.md`, app readmes, `CHANGELOG.md`, and `AGENTS.md` benefits from a structured, browsable knowledge base without risking stale pages or broken links on GitHub Wiki.

### Decision

Maintain all canonical Wiki pages under `docs/wiki/`, validate fences, GFM anchors, internal links, and `_Sidebar.md` coverage via `docs/validate-wiki.mjs` (`npm run wiki:validate`), and automatically mirror changes to `ai_enhanced_web_apps.wiki.git` via `.github/workflows/wiki-sync.yml`.
