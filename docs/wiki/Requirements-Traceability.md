# Requirements Traceability Matrix & Platform Roadmap

## 1. Traceability Overview

This document provides end-to-end traceability mapping every platform requirement in **`JayKay24/ai_enhanced_web_apps`** to its implementation files, Nx projects, and automated verification checks.

Status Definitions:

- **`Implemented`**: Built, integrated into the Astra Monorepo, wired to Nx targets, and verified.
- **`Planned`**: Specified on the next-horizon roadmap.

---

## 2. Requirements Traceability Matrix

| Capability / Requirement                   |    Status     | Server / AI / Shared Implementation                                                    | Client / Edge / CI Implementation                                                         | Nx Target & Verification                                                     |
| :----------------------------------------- | :-----------: | :------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------- |
| **Nx ESM Monorepo & Module Boundaries**    | `Implemented` | `nx.json`, `tsconfig.base.json`, `eslint.config.mjs` (`nodenext`)                      | `@nx/enforce-module-boundaries` across `apps/` & `libs/`                                  | `npx nx affected -t lint,typecheck` & `npx tsc --noEmit`                     |
| **Multi-Provider Vertex AI Factory**       | `Implemented` | `libs/shared-utils/src/lib/ai-providers.ts` & `ai-model-config.ts`                     | Isolated via `@ai-enhanced-web-apps/shared-utils/ai-providers`                            | `npx nx test shared-utils`                                                   |
| **Keyless Vercel OIDC -> GCP WIF Auth**    | `Implemented` | `libs/shared-utils/src/lib/gcp-auth.ts` (`ExternalAccountClient`)                      | Automatic local ADC fallback when OIDC env vars are absent                                | Used by Vertex AI SDKs, `AviationRAG`, and Vercel deployments                |
| **Unified Pino Structured Logging**        | `Implemented` | `libs/logger/src/lib/logger.ts` & `nest-logger.service.ts`                             | Pretty-printed dev output; raw JSON production streams                                    | Imported across Next.js routes, `libs/rag`, `libs/chat-hooks`, & NestJS CLIs |
| **Shared TypeScript API Contracts**        | `Implemented` | `libs/shared-types/src/lib/shared-types.ts` (`Message`, `InterviewSession`, etc.)      | Imported statically across `chat-hooks`, `chat-ui`, and API routes                        | `npx tsc --noEmit`                                                           |
| **Reusable Chat UI & Custom Hooks**        | `Implemented` | `libs/chat-ui/src/lib/*` (Radix UI, Tailwind, `Navbar`, `FileUploader`)                | `libs/chat-hooks/src/lib/*` (`useDocumentSummary`, `useAviationChat`, `useInterviewChat`) | `npx nx test chat-ui` & `npx nx test chat-hooks`                             |
| **Document Summary Map-Reduce Streaming**  | `Implemented` | `libs/shared-utils/src/lib/summarizer.ts` (`processFileStream`, `summarizeTextStream`) | `apps/astra-document-summary/src/app/api/summarize/route.ts` (`500 KB` cap)               | `npx nx build astra-document-summary` & `npx nx test shared-utils`           |
| **AI Error Tracking & Safe UI Errors**     | `Implemented` | `libs/shared-utils/src/lib/error-tracking.ts` (`AIErrorTracker`)                       | Returns sanitized `UserFacingError` + `requestId`                                         | Used in `/api/summarize` & tested via Jest                                   |
| **Aviation RAG & Offline HNSW Indexer**    | `Implemented` | `libs/rag/src/lib/rag.ts` (`AviationRAG`) & `apps/standalone/rag-indexer`              | `apps/astra-aviation-rag/src/app/api/chat/route.ts` (`createUIMessageStream`)             | `npx nx test rag` (Zero-API `FakeEmbeddings`/`FakeListChatModel`)            |
| **Interview Assistant, Redis & Cloud TTS** | `Implemented` | `apps/astra-interview-assistant/src/services/{interview,tts}-service.ts`               | `/api/interview`, `/api/chat`, `/api/tts` + `useInterviewChat`                            | `npx nx build astra-interview-assistant`                                     |
| **Experimental NestJS MCP Microservice**   | `Implemented` | `apps/astra-mcp-server/src/app/mcp-core/mcp-core.service.ts` (`StreamableHTTP`)        | `InterviewService` (`get-interview-questions`), wired to `/api/chat`                      | `npx nx build astra-mcp-server`                                              |
| **Clerk Auth & Upstash Edge Proxy Chain**  | `Implemented` | `libs/shared-utils/src/lib/middleware/{compose,rate-limit,quota,security}.ts`          | `src/proxy.ts` in all 3 Next.js apps + `<ClerkProvider>` root layouts                     | `npx nx test chat-ui` (safe browser isolation) & app builds                  |
| **Pre-Commit Quality & Commitlint**        | `Implemented` | `.husky/pre-commit`, `.husky/commit-msg`, `commitlint.config.mjs`                      | `.lintstagedrc.json` (`eslint --fix`, `prettier --write`, `wiki:validate`)                | `npm run format:check` & `npx tsc --noEmit`                                  |
| **Nx Affected CI, Deploy & Release**       | `Implemented` | `.github/workflows/{ci,deploy,release}.yml`, `tools/scripts/deploy-affected.mjs`       | Infisical OIDC secrets + production-only Vercel deployments + `nx release`                | `npm run release:dry-run` & GitHub Actions PR/Push runs                      |
| **Docs-as-Code Wiki & Auto-Sync**          | `Implemented` | `docs/wiki/*.md`, `docs/validate-wiki.mjs`                                             | `.github/workflows/wiki-sync.yml` + `ci.yml` + `lint-staged`                              | `npm run wiki:validate`                                                      |

---

## 3. Platform Roadmap & Future Enhancements

```mermaid
flowchart LR
  subgraph Current["Current Platform (Astra Monorepo v0.0.2)"]
    Apps["3 Next.js Apps + NestJS MCP Server + rag-indexer"]
    Security["Clerk Auth + Upstash Edge Quotas + GCP WIF + Infisical"]
    Quality["Zero-API Jest + Husky/Commitlint + Nx Affected CI/CD + Wiki Sync"]
  end

  subgraph NextHorizon["Next Horizon (Planned)"]
    MCPTools["Live Document Summary & Aviation RAG MCP Tools"]
    CloudVec["Managed Cloud Vector Store (Beyond Local HNSWLib)"]
    SharedAuth["Custom Shared Domain / Unified Clerk SSO"]
    E2E["Full Playwright E2E Suite in CI"]
  end

  Current --> NextHorizon
```

### 3.1 Live MCP Tools for Document Summary & Aviation RAG

- **Description**: Replace the scaffolded placeholder tools in `DocumentSummaryModule` (`summarize-document-placeholder`) and `AviationRagModule` (`search-aviation-reports-placeholder`) inside `apps/astra-mcp-server` with live integrations against `summarizer.ts` and `AviationRAG`.

### 3.2 Managed Cloud Vector Store Migration

- **Description**: Complement or replace disk-serialized `hnswlib-node` indexes (`apps/astra-aviation-rag/src/assets/hnswlib-index`) with a managed cloud vector store (such as Vertex AI Vector Search or pgvector) for dynamic document ingestion without redeploying assets.

### 3.3 Unified Cross-App Clerk Session Domain

- **Description**: Configure a custom apex domain with subdomains (or Clerk Pro satellite domains) across the three Vercel deployments so users remain signed in seamlessly when navigating between Astra Document Summary, Aviation RAG, and Interview Assistant.

### 3.4 Automated Playwright E2E Coverage

- **Description**: Expand `@nx/playwright` E2E specs across the three Next.js applications (with mocked auth/LLM fixtures) and wire them into `.github/workflows/ci.yml`.
