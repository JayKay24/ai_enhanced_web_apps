# Glossary

A plain-English reference for the acronyms, AI engineering patterns, and platform concepts used across this repository's Wiki.

**Quick Jump:** [A](#a) · [C](#c) · [E](#e) · [H](#h) · [I](#i) · [L](#l) · [M](#m) · [N](#n) · [O](#o) · [P](#p) · [R](#r) · [S](#s) · [T](#t) · [U](#u) · [V](#v) · [W](#w)

---

## A

### ADC

- **Stands for:** Application Default Credentials
- **Meaning:** Google Cloud's local credential resolution mechanism, populated via `gcloud auth application-default login`, allowing server applications and CLIs to authenticate to Vertex AI and Cloud TTS without static JSON service-account key files.
- **In this repo:** Used as the automatic local fallback in `getGCPAuthOptions()` (`libs/shared-utils/src/lib/gcp-auth.ts`) when Vercel OIDC environment variables are absent. See [Engineering Design Decisions](Engineering-Design-Decisions).

### ADR

- **Stands for:** Architecture Decision Record
- **Meaning:** A short, numbered record capturing a consequential technical decision, its context, considered alternatives, and trade-offs.
- **In this repo:** Maintained in [Architecture Decision Records](Architecture-Decision-Records) (`ADR-001` through `ADR-014`).

---

## C

### CI/CD

- **Stands for:** Continuous Integration / Continuous Delivery
- **Meaning:** Automated pipelines triggered on pull requests and branch pushes to verify linting, type safety, tests, builds, semantic versioning, and production deployments.
- **In this repo:** Configured in `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`, `.github/workflows/release.yml`, and `.github/workflows/wiki-sync.yml`. See [Testing and Quality Gates](Testing-and-Quality-Gates).

### Clerk.js

- **Category:** Authentication & Identity Provider (`@clerk/nextjs`)
- **Meaning:** A managed authentication platform providing sign-in/sign-up UI flows, session verification middleware (`clerkMiddleware`), and server-side route auth helpers (`auth()`).
- **In this repo:** Wraps all three Next.js apps via `<ClerkProvider afterSignOutUrl="/sign-in">`, protects UI routes in `src/proxy.ts`, injects `x-user-id` for quota tracking, and gates API handlers with `401 Unauthorized`. See [Architecture Overview](Architecture-Overview).

### CORS

- **Stands for:** Cross-Origin Resource Sharing
- **Meaning:** HTTP response headers controlling which external origins and methods may invoke an API endpoint from a browser, including pre-flight `OPTIONS` handling.
- **In this repo:** Handled by `corsProxy` inside `libs/shared-utils/src/lib/middleware/security.ts` as the first link in `apiProxyChain`.

---

## E

### Edge Proxy

- **Category:** Next.js 16+ Request Interception (`proxy.ts`)
- **Meaning:** Next.js 16+ replaces `middleware.ts` with a project-root `proxy.ts` module exporting `proxy` to intercept requests prior to route execution.
- **In this repo:** Each Next.js app composes `clerkMiddleware` with `apiProxyChain` (`@ai-enhanced-web-apps/shared-utils/middleware`) for CORS, IP rate limiting, daily user quotas, and security headers. See [AI Pipelines and Governance](AI-Pipelines-and-Governance).

### ESM / NodeNext

- **Category:** TypeScript & Node.js Module Resolution
- **Meaning:** Standard ECMAScript Modules (`import`/`export`) paired with TypeScript's `"moduleResolution": "nodenext"`, requiring explicit `.js` extensions on relative imports in compiled ESM contexts and clean `exports` maps in `package.json`.
- **In this repo:** Enforced workspace-wide across `libs/` and `apps/`, including test specs (for example, `libs/rag/src/lib/rag.spec.ts` importing `'./rag.js'`). See [Engineering Design Decisions](Engineering-Design-Decisions).

---

## H

### HNSW / HNSWLib

- **Stands for:** Hierarchical Navigable Small World (`hnswlib-node`)
- **Meaning:** A graph-based approximate nearest-neighbor (ANN) vector index providing fast sub-linear similarity search over dense text embeddings on local disk/memory without an external vector database server.
- **In this repo:** Used by `AviationRAG` (`libs/rag/src/lib/rag.ts`) and built offline by `apps/standalone/rag-indexer` into `apps/astra-aviation-rag/src/assets/hnswlib-index`. See [Architecture Overview](Architecture-Overview).

---

## I

### Infisical

- **Category:** Secrets Management Platform & CLI
- **Meaning:** A centralized secrets vault whose CLI (`infisical run -- ...`) and GitHub Actions OIDC integration (`Infisical/secrets-action`) inject environment variables dynamically into local commands and CI/CD jobs without committing `.env` secrets.
- **In this repo:** Required for local `dev`/`start`/`execute` runs and used in `ci.yml` (`dev` env) and `deploy.yml` (`prod` env). See [Platform Requirements](Platform-Requirements).

---

## L

### LCEL

- **Stands for:** LangChain Expression Language
- **Meaning:** LangChain's declarative pipe composition model (`RunnableSequence`, `ChatPromptTemplate`, `StringOutputParser`) supporting synchronous invocation (`.invoke()`) and token streaming (`.stream()`).
- **In this repo:** Powers `AviationRAG` (`libs/rag/src/lib/rag.ts`) and `summarizer.ts` (`libs/shared-utils/src/lib/summarizer.ts`). See [AI Pipelines and Governance](AI-Pipelines-and-Governance).

---

## M

### Map-Reduce Summarization

- **Category:** LLM Document Processing Pattern
- **Meaning:** Splitting long documents into bounded chunks, summarizing each chunk independently in parallel (**Map**), and synthesizing those intermediate summaries into one final cohesive output (**Reduce**), with a single-chunk fast path (**Stuff**) when splitting produces one chunk.
- **In this repo:** Implemented in `libs/shared-utils/src/lib/summarizer.ts` (`chunkSize: 10000`, `chunkOverlap: 200`) for `astra-document-summary`. See [AI Pipelines and Governance](AI-Pipelines-and-Governance).

### MCP

- **Stands for:** Model Context Protocol (`@modelcontextprotocol/sdk` & `@ai-sdk/mcp`)
- **Meaning:** An open JSON-RPC protocol enabling LLM applications to discover and invoke external tools and resources hosted by dedicated MCP servers.
- **In this repo:** Implemented in `apps/astra-mcp-server` (port `4501`, `/mcp` endpoint) and consumed by `astra-interview-assistant` (`POST /api/chat`) when conducting Frontend Engineer technical interviews. See [API and Module Catalog](API-and-Module-Catalog).

---

## N

### Nx Affected

- **Category:** Monorepo Task Scheduling (`nx affected`)
- **Meaning:** Nx inspects the workspace dependency graph and git diff (`--base` / `--head`) to execute `lint`, `typecheck`, `test`, `build`, or deployments only for projects impacted by a change.
- **In this repo:** Drives `.github/workflows/ci.yml` and `tools/scripts/deploy-affected.mjs` in `.github/workflows/deploy.yml`. See [Testing and Quality Gates](Testing-and-Quality-Gates).

---

## O

### OIDC

- **Stands for:** OpenID Connect
- **Meaning:** An identity federation token protocol allowing workloads (such as Vercel serverless functions or GitHub Actions runners) to exchange short-lived signed JWTs for cloud IAM credentials without long-lived static API keys.
- **In this repo:** Used by Vercel (`VERCEL_OIDC_TOKEN`) to impersonate a GCP Service Account for Vertex AI, and by GitHub Actions to authenticate to Infisical (`INFISICAL_CLIENT_ID`). See [WIF](#wif).

---

## P

### Pino

- **Category:** Structured JSON Logger (`pino`, `pino-pretty`)
- **Meaning:** A high-performance Node.js structured logger emitting colorized human-readable logs in development and raw newline-delimited JSON in production.
- **In this repo:** Encapsulated in `libs/logger` (`logger` singleton and `NestLoggerService` adapter) and used across Next.js routes, hooks, RAG services, and NestJS apps. See [Architecture Overview](Architecture-Overview).

---

## R

### RAG

- **Stands for:** Retrieval-Augmented Generation
- **Meaning:** Grounding LLM responses by retrieving semantically relevant document chunks from a vector index and injecting them into the model prompt context.
- **In this repo:** Implemented in `@ai-enhanced-web-apps/rag` (`AviationRAG`) over NTSB incident PDFs for `astra-aviation-rag`. See [AI Pipelines and Governance](AI-Pipelines-and-Governance).

### RSC

- **Stands for:** React Server Components
- **Meaning:** Next.js App Router components rendered on the server. Legacy AI SDK RSC wrappers (`actions.tsx` / `<AI>`) coupled UI serialization to server actions and are now deprecated in this repository in favor of Route Handlers and client hooks.
- **In this repo:** Replaced by Route Handlers (`/api/chat`, `/api/summarize`) and `@ai-enhanced-web-apps/chat-hooks`. See [Engineering Design Decisions](Engineering-Design-Decisions).

---

## S

### Sliding Window Rate Limit

- **Category:** API Abuse Prevention (`@upstash/ratelimit`)
- **Meaning:** A rate-limiting algorithm that tracks request timestamps across a rolling time window per client IP, preventing burst traffic spikes at window boundaries.
- **In this repo:** Enforced in `rateLimitProxy` (`libs/shared-utils/src/lib/middleware/rate-limit.ts`) at `5` requests per `10 s` per IP. See [AI Pipelines and Governance](AI-Pipelines-and-Governance).

### Streamable HTTP Transport

- **Category:** MCP Network Transport (`StreamableHTTPServerTransport` / `StreamableHTTPClientTransport`)
- **Meaning:** The modern HTTP transport defined by the Model Context Protocol supporting stateful session IDs and bidirectional JSON-RPC streaming over a single `/mcp` route (`GET` + `POST`).
- **In this repo:** Hosted at `/mcp` in `apps/astra-mcp-server/src/app/mcp-core/mcp-core.service.ts` and connected from `apps/astra-interview-assistant/src/app/api/chat/route.ts`. See [Engineering Design Decisions](Engineering-Design-Decisions).

---

## T

### TTS

- **Stands for:** Text-to-Speech (`@google-cloud/text-to-speech`)
- **Meaning:** Synthesizing spoken audio (MP3) from plain text.
- **In this repo:** Implemented in `apps/astra-interview-assistant/src/services/tts-service.ts` (`en-US-Neural2-F`, `audioEncoding: 'MP3'`) after stripping Markdown via `stripMarkdown()`. See [API and Module Catalog](API-and-Module-Catalog).

---

## U

### Upstash Redis

- **Category:** Serverless HTTP REST Redis (`@upstash/redis`)
- **Meaning:** A serverless Redis service accessed over HTTPS REST rather than persistent TCP sockets, making it compatible with Next.js Edge runtimes and Vercel serverless functions.
- **In this repo:** Powers Edge IP rate limiting (`rate-limit.ts`), daily user message quotas (`quota.ts`), and interview session/feedback persistence (`interview-service.ts`). See [Platform Requirements](Platform-Requirements).

---

## V

### Vercel AI SDK

- **Category:** Unified AI Application SDK (`ai`, `@ai-sdk/react`, `@ai-sdk/google-vertex`, `@ai-sdk/openai`, `@ai-sdk/mcp`)
- **Meaning:** A TypeScript toolkit providing provider-agnostic LLM calls (`streamText`, `generateText`), UI message stream protocols (`toUIMessageStreamResponse`, `createUIMessageStream`), MCP tool integration, and React chat hooks (`useChat`).
- **In this repo:** Drives model abstraction (`ai-providers.ts`), streaming responses, and client hooks (`useAviationChat`, `useInterviewChat`). See [Architecture Overview](Architecture-Overview).

### Vertex AI

- **Category:** Google Cloud Managed AI Platform (`@ai-sdk/google-vertex`, `@langchain/google-vertexai`)
- **Meaning:** Google Cloud's enterprise generative AI platform hosting Gemini models (`gemini-2.5-flash`, `gemini-1.5-pro`) and text embeddings (`text-embedding-004`).
- **In this repo:** The mandatory primary AI provider for all conversational apps, RAG indexing, and summarization pipelines. See [Platform Requirements](Platform-Requirements).

---

## W

### WIF

- **Stands for:** Workload Identity Federation (`ExternalAccountClient`)
- **Meaning:** Keyless GCP IAM federation allowing external OIDC identities (Vercel deployments) to impersonate a GCP Service Account via Google STS without storing JSON key files.
- **In this repo:** Programmatically assembled in `libs/shared-utils/src/lib/gcp-auth.ts` (`getGCPAuthOptions()`). See [Engineering Design Decisions](Engineering-Design-Decisions).
