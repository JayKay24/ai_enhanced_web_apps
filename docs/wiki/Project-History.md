# Project History & Engineering Milestones

This document chronicles the major engineering phases, architectural evolutions, and pull requests across **`JayKay24/ai_enhanced_web_apps`**, from initial chat prototypes through production-hardened Vertex AI applications and automated Nx CI/CD pipelines.

---

## 📅 Timeline Overview

```mermaid
timeline
  title Astra Monorepo Evolution
  Phase 1 : Monorepo Genesis & Core Chat Foundation : shared-types, chat-ui, chat-hooks & shared-utils
  Phase 2 : Multi-Provider AI SDK & Standalone CLIs : Multimodal Upload, Map-Reduce Summarizer & 11 Reference CLIs
  Phase 3 : Astra Aviation RAG & Pino Logging : HNSWLib Indexer CLI, libs/rag & Unified Logger
  Phase 4 : Production Hardening & Edge Security : Jest Zero-API Tests, Clerk.js, Upstash Quotas, Infisical & GCP WIF
  Phase 5 : Astra Interview Assistant & MCP Server : Redis Sessions, Cloud TTS & NestJS StreamableHTTP MCP
  Phase 6 : Tooling Modernization & Automated CI/CD : Nx v23, Node 24, Husky, Vercel Affected Deploy & nx release (PRs #15–#38)
  Phase 7 : Docs-as-Code GitHub Wiki : docs/wiki/, Node Validator & wiki-sync.yml
```

---

## 🏛 Phase 1: Monorepo Genesis & Core Chat Foundation

- **Nx Workspace & Shared Libraries**: Established the monorepo structure separating presentation (`libs/chat-ui`), client chat hooks (`libs/chat-hooks`), shared contracts (`libs/shared-types`), and utilities (`libs/shared-utils`).
- **Next.js Client & Astra Rebrand**: Migrated early Vite/Express chat prototypes to Next.js App Router, moved chat routes under `(chat)` route groups, and branded the suite as **Astra AI**.

---

## ⚙️ Phase 2: Multi-Provider AI SDK, Multimodal Chat & Standalone CLIs

- **Provider Abstraction & Map-Reduce Summarization**: Integrated Vercel AI SDK (`ai`, `@ai-sdk/react`, `@ai-sdk/google-vertex`, `@ai-sdk/openai`) with `ai-providers.ts` and `summarizer.ts` (`astra-document-summary`), adding PDF/DOCX uploads (`FileUploader`), `500 KB` file size limits, and structured `AIErrorTracker` error reporting.
- **11 Foundational Standalone NestJS CLIs (`apps/standalone/`)**: Built focused one-shot CLIs covering OpenAI/Vertex AI token counting (`counting-tokens-openai`, `counting-tokens-vertexai`), Vertex AI embeddings (`embeddings-vertexai`), `few-shot-learning`, cosine-similarity search (`interactive-it-kb`), K-Means PDF summarization (`kmeans-summarization`), LangChain LCEL/memory/RAG/ReAct agents (`langchain-simple-chain`, `langchain-message-history`, `document-retrieval-flow`, `langchain-agent`), and Jest prompt testing (`unit-prompt-tests`).

---

## 🔍 Phase 3: Astra Aviation RAG, HNSWLib & Unified Pino Logging

- **Aviation RAG & Offline Indexer**: Launched `libs/rag` (`AviationRAG`), `apps/standalone/rag-indexer` (ingesting Docugami NTSB incident PDFs into local HNSWLib stores), and `apps/astra-aviation-rag` (`:4400`), later migrating from legacy RSC Server Actions to `createUIMessageStreamResponse` + `useAviationChat`.
- **Unified Logging (`libs/logger`)**: Replaced scattered console calls with `@ai-enhanced-web-apps/logger` (`pino` + `NestLoggerService`), standardizing pretty dev logs and JSON production logs.

---

## 🛡️ Phase 4: Production Hardening, Auth, Edge Quotas & Keyless GCP

- **Zero-API Jest Suite**: Configured Jest testing across `libs/rag`, `libs/shared-utils`, `libs/chat-hooks`, `libs/chat-ui`, and `unit-prompt-tests` with `FakeEmbeddings`, `FakeListChatModel`, and Web Stream polyfills (`libs/rag/jest.setup.ts`).
- **Clerk.js & Upstash Edge Proxy**: Integrated `@clerk/nextjs` (`<ClerkProvider>`, `/sign-in`, `/sign-up`, route `auth()`) and built `apiProxyChain` (`libs/shared-utils/src/lib/middleware/`) enforcing CORS, IP rate limiting (`5 req / 10s`), daily user quotas (`10 / day`), and security headers via Next.js 16+ `proxy.ts`.
- **Secrets & Keyless Cloud Auth**: Adopted Infisical CLI (`infisical run --`) and implemented programmatic Vercel OIDC -> GCP Workload Identity Federation (`libs/shared-utils/src/lib/gcp-auth.ts`).

---

## 🎙️ Phase 5: Astra Interview Assistant & NestJS MCP Server

- **Astra Interview Assistant (`:4500`)**: Launched configurable mock interviews (`createSession`, `completeSession`, `generateFeedback` backed by Upstash Redis), Zod + `react-hook-form` session setup, `SessionCompletedBanner`, and Google Cloud Neural2 MP3 TTS (`tts-service.ts`).
- **Astra MCP Server (`:4501`)**: Built `apps/astra-mcp-server` with `@modelcontextprotocol/sdk` (`StreamableHTTPServerTransport`, `randomUUID()` sessions, CORS) exposing `get-interview-questions` (`InterviewModule`) plus scaffolded `DocumentSummaryModule` and `AviationRagModule`, and wired `createMCPClient` into `astra-interview-assistant`.

---

## 🚀 Phase 6: Tooling Modernization, CI/CD & Automated Releases (PRs #15–#38)

- **Workspace & Runtime Upgrades**: Upgraded Nx to `v23.2.1` (PR [#15](https://github.com/JayKay24/ai_enhanced_web_apps/pull/15)), CI runners to Node.js 24 (PR [#19](https://github.com/JayKay24/ai_enhanced_web_apps/pull/19)), and workspace dependencies to `"*"` with `legacy-peer-deps` alignment (PR [#38](https://github.com/JayKay24/ai_enhanced_web_apps/pull/38)).
- **Developer Quality & Agent Tooling**: Added Husky + `lint-staged` + Commitlint + `tsc --noEmit` pre-commit hooks (PR [#24](https://github.com/JayKay24/ai_enhanced_web_apps/pull/24)), standalone TypeScript fixes (PR [#25](https://github.com/JayKay24/ai_enhanced_web_apps/pull/25), [#27](https://github.com/JayKay24/ai_enhanced_web_apps/pull/27)), MCP agent tooling guidance (PR [#26](https://github.com/JayKay24/ai_enhanced_web_apps/pull/26)), and Mermaid architecture diagrams across app READMEs (PR [#30](https://github.com/JayKay24/ai_enhanced_web_apps/pull/30)).
- **CI/CD & `nx release`**: Built `nx affected` CI and Vercel affected deployment pipelines (PR [#17](https://github.com/JayKay24/ai_enhanced_web_apps/pull/17)), disabled preview deployments in favor of `main` production-only deploys (PR [#28](https://github.com/JayKay24/ai_enhanced_web_apps/pull/28)), and automated semantic versioning, `CHANGELOG.md` (`v0.0.2`), and GitHub Releases via `nx release` (PR [#29](https://github.com/JayKay24/ai_enhanced_web_apps/pull/29), [#32](https://github.com/JayKay24/ai_enhanced_web_apps/pull/32), [#34](https://github.com/JayKay24/ai_enhanced_web_apps/pull/34), [#36](https://github.com/JayKay24/ai_enhanced_web_apps/pull/36)).

---

## 📚 Phase 7: Docs-as-Code GitHub Wiki

- **Canonical Wiki Source (`docs/wiki/`)**: Established 13 version-controlled Wiki pages (with 1-to-1 structural parity to `JayKay24/data-engineering`), zero-dependency Node.js validation (`docs/validate-wiki.mjs` / `npm run wiki:validate`), `lint-staged` pre-commit checks, and automated GitHub Wiki mirroring (`.github/workflows/wiki-sync.yml`).
