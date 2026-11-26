# Engineering Design Decisions & Edge Case Resolutions

## 1. Overview

Building a unified AI web applications monorepo across Next.js 16+, NestJS 11, TypeScript ESM (`nodenext`), Vercel AI SDK, LangChain.js, native C++ bindings (`hnswlib-node`), Clerk.js, and Upstash Edge middleware exposes subtle runtime and bundler boundaries. This document records the concrete engineering decisions made to resolve those edge cases cleanly.

---

## 2. Decision Log: Full-Stack AI & Tooling Edge Cases

### Decision 1: Sub-Path Exports for Server & Edge Dependency Isolation

- **The Ambiguity**: `@ai-enhanced-web-apps/shared-utils` contains browser-safe utilities (`cn`, `api`, `ai-model-config`, `stripMarkdown`), Node/server-only AI factories (`ai-providers.ts`, `summarizer.ts`, `gcp-auth.ts`), and Edge middleware (`middleware/rate-limit.ts`, `middleware/quota.ts`). Should all utilities be re-exported from a single barrel `src/index.ts`?
- **Engineering Impact**: Re-exporting server or Edge modules from the primary barrel causes Next.js client bundles to pull Node/server SDKs (`@langchain/community`, `pdf-parse`, `google-auth-library`) into browser chunks and causes Jest `jsdom` tests (such as `libs/chat-ui` and `libs/chat-hooks`) to crash with `ReferenceError: Request is not defined` due to `next/server` imports.
- **Implemented Resolution** (`libs/shared-utils/package.json`, `src/index.ts`):
  - Separated non-sensitive metadata (`ai-model-config.ts`) and browser fetchers (`api.ts`) in the main `.` export.
  - Exposed server AI factories exclusively via `@ai-enhanced-web-apps/shared-utils/ai-providers` and Edge proxy modules exclusively via `@ai-enhanced-web-apps/shared-utils/middleware`.

---

### Decision 2: Keyless GCP Workload Identity Federation via Vercel OIDC

- **The Ambiguity**: Production Next.js deployments on Vercel need authenticated access to Google Vertex AI without storing long-lived `GOOGLE_APPLICATION_CREDENTIALS` JSON key files in Git or Vercel secrets, while local developers rely on `gcloud auth application-default login`.
- **Engineering Impact**: Static service account keys increase credential-leak blast radius and require manual key rotation; hardcoding OIDC calls locally breaks developer workflows where `VERCEL_OIDC_TOKEN` does not exist.
- **Implemented Resolution** (`libs/shared-utils/src/lib/gcp-auth.ts`):
  - Implemented `getGCPAuthOptions()`, which constructs a `google-auth-library` `ExternalAccountClient` (supplying `getVercelOidcToken()` from `@vercel/oidc` to exchange for GCP STS + IAM impersonation tokens) **only** when all 5 `GCP_*` WIF variables and `VERCEL_OIDC_TOKEN` / `NODE_ENV === 'production'` are present.
  - Returns `undefined` locally so `@ai-sdk/google-vertex` and `@langchain/google-vertexai` fall back seamlessly to local [ADC](Glossary#adc).

---

### Decision 3: `@ai-sdk/mcp` vs. `@modelcontextprotocol/sdk` `protocolVersion` & NestJS Body Parsing

- **The Ambiguity**: Integrating `@ai-sdk/mcp`'s `createMCPClient` with `@modelcontextprotocol/sdk`'s `StreamableHTTPClientTransport` and hosting `StreamableHTTPServerTransport` inside NestJS Express routes surfaced two integration mismatches:
  1. `@ai-sdk/mcp` attempts to assign `transport.protocolVersion = ...` directly as a property, whereas `StreamableHTTPClientTransport` exposes a `setProtocolVersion(version)` setter method (and stores `_protocolVersion`).
  2. NestJS Express middleware parses `req.body` before controller execution, which breaks `StreamableHTTPServerTransport.handleRequest(req, res)` if it tries to re-read the consumed request stream.
- **Implemented Resolution** (`apps/astra-interview-assistant/src/app/api/chat/route.ts`, `apps/astra-mcp-server/src/app/mcp-core/mcp-core.service.ts`):
  - Defined an explicit `protocolVersion` property getter/setter shim via `Object.defineProperty(mcpTransport, 'protocolVersion', ...)` delegating to `setProtocolVersion(version)` on the client side.
  - Passed `req.body` as the third argument to `this.transport.handleRequest(req, res, req.body)` on the NestJS server side, and configured `sessionIdGenerator: () => randomUUID()` for stateful session tracking.

---

### Decision 4: Replacing Deprecated RSC Server Actions with Route Handlers & Custom Hooks

- **The Ambiguity**: Early iterations used Vercel AI SDK RSC Server Actions (`actions.tsx`) and `<AI>` context wrappers. Should new and refactored apps keep RSC Server Actions or standardize on HTTP Route Handlers + client hooks?
- **Engineering Impact**: RSC Server Actions tightly coupled Next.js UI serialization to server state, complicated error handling/rate-limiting in Edge proxies, and caused brittle stream loops when state-updater closures captured mutable loop variables.
- **Implemented Resolution** (`apps/*/src/app/api/*`, `libs/chat-hooks/src/lib/*`):
  - Standardized all apps on explicit Route Handlers (`/api/summarize`, `/api/chat`, `/api/interview`, `/api/tts`) and encapsulated stream decoding/Vercel AI SDK `useChat` integration inside `@ai-enhanced-web-apps/chat-hooks` (`useDocumentSummary`, `useAviationChat`, `useInterviewChat`).
  - Kept Next.js `page.tsx` files view-only, extracted fetch calls to `libs/shared-utils/src/lib/api.ts`, and declared state-updater helpers outside `while (!done)` stream reader loops (e.g., `updateAssistantMessage` in `use-document-summary.ts`).

---

### Decision 5: Next.js 16+ `proxy.ts` Composition & Clerk Cross-Domain Isolation

- **The Ambiguity**: Next.js 16+ renamed `middleware.ts` to `proxy.ts` (exporting `proxy`). Additionally, `userQuotaProxy` needs the authenticated Clerk `userId`, and the three deployed Vercel apps live on separate `.vercel.app` origins without a paid Clerk Pro satellite domain configuration.
- **Implemented Resolution** (`apps/*/src/proxy.ts`, `README.md`):
  - Placed `src/proxy.ts` in each Next.js app wrapping `clerkMiddleware`: it protects UI routes (`auth.protect()`), resolves `userId` on `/api/(.*)` routes, sets the internal `x-user-id` header, and delegates to `apiProxyChain`.
  - Documented single-app sign-in isolation in `README.md` so users log out before switching between the three separate Vercel deployment origins.

---

### Decision 6: ESM / `nodenext` Spec Extensions & Jest Web Stream Polyfills

- **The Ambiguity**: The monorepo compiles under `"moduleResolution": "nodenext"` (ESM), while Jest runs in Node environments (`libs/rag`) that lack browser Web Stream globals (`ReadableStream`, `TransformStream`, `TextEncoder`, `TextDecoder`) depending on Jest global isolation.
- **Engineering Impact**: Omitting `.js` extensions on relative imports in test files fails `tsc`/ESM resolution, and importing `@langchain/core` or AI SDK streaming modules in Jest throws `ReferenceError: ReadableStream is not defined` without polyfills.
- **Implemented Resolution** (`libs/rag/jest.setup.ts`, `libs/rag/src/lib/rag.spec.ts`):
  - Polyfilled `TextEncoder`, `TextDecoder`, `ReadableStream`, and `TransformStream` from `'util'` and `'stream/web'` onto `global` in `jest.setup.ts`.
  - Enforced `.js` extensions on relative imports inside ESM test specs (`import { AviationRAG } from './rag.js'`) and aligned `tsconfig.spec.json` with `tsconfig.lib.json`.

---

### Decision 7: Standalone CLI Process Exit & Zero-API Test Isolation

- **The Ambiguity**: NestJS standalone CLIs under `apps/standalone/` (such as `rag-indexer`) run one-shot execution tasks via `npx nx execute <app>`, whereas default `@nx/js:node` configs watch for file changes and leave event loops open; meanwhile tests importing `AviationRAG` must never touch disk indexes or live Vertex AI endpoints.
- **Implemented Resolution** (`apps/standalone/*/src/main.ts`, `libs/rag/src/lib/rag.spec.ts`, `package.json`):
  - Structured standalone CLIs to use `NestFactory.createApplicationContext(...)` with `NestLoggerService`, explicitly call `await app.close()` + `process.exit(0)` / `process.exit(1)`, and configure `"watch": false` in `execute` targets.
  - Enforced Zero-API unit tests using `FakeEmbeddings`, `FakeListChatModel`, and `jest.mock(...)` over `fs`, `HNSWLib`, and `PDFLoader`.

---

### Decision 8: `nx release` Workspace Lockfiles, `RELEASE_PAT` & CI Installs

- **The Ambiguity**: Automating releases via `nx release` on `main` encountered three CI issues: `nx release` attempted npm registry publishing on private workspace packages, tried updating `package-lock.json` during version bumps, and `GITHUB_TOKEN` pushes did not satisfy protected-branch/tag rules. Furthermore, `npm ci` failed on React 19 peer dependency conflicts.
- **Implemented Resolution** (`.github/workflows/release.yml`, `.github/workflows/ci.yml`, `.npmrc`, `package.json`):
  - Added `--skip-publish` to `nx release` commands (PR #36), disabled lockfile updates during release (PR #32), authenticated `release.yml` with `${{ secrets.RELEASE_PAT || secrets.GITHUB_TOKEN }}` (PR #34), switched workspace dependencies to `*` (PR #38), and configured `legacy-peer-deps` in `.npmrc` and `npm ci --legacy-peer-deps` in workflows.
