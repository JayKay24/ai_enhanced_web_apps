# Astra Monorepo Platform Requirements Specification

## 1. Executive Summary & Vision

The **Astra Monorepo (`JayKay24/ai_enhanced_web_apps`)** is an **Nx-managed TypeScript monorepo** demonstrating production-ready patterns for building, securing, testing, and deploying generative AI web applications powered by **Google Vertex AI**, the **Vercel AI SDK**, and **LangChain.js**.

The platform bridges reusable frontend chat UX with enterprise-hardened backend AI pipelines by pairing:

- **Three Next.js 16+ Conversational Applications**: **Astra Document Summary** (`:4300`), **Astra Aviation RAG** (`:4400`), and **Astra Interview Assistant** (`:4500`) sharing a unified UI/hooks layer (`libs/chat-ui`, `libs/chat-hooks`).
- **An Experimental MCP Microservice & CLI Tooling**: **Astra MCP Server** (`:4501`, NestJS 11 `StreamableHTTPServerTransport`), **RAG Indexer CLI** (`apps/standalone/rag-indexer`), and 11 foundational standalone NestJS LLM/LangChain CLIs.
- **Edge Security & Multi-Layer Auth**: **Clerk.js** route/API protection, Next.js 16+ `proxy.ts` Edge middleware (`apiProxyChain`), and **Upstash Redis** IP rate limiting (`5 req / 10s`) and daily user message quotas (`10 queries / day`).
- **Zero-Key Cloud Auth & Automation**: **Infisical** CLI/CI secrets injection, **Vercel OIDC -> GCP Workload Identity Federation**, unified **Pino** logging (`libs/logger`), Zero-API **Jest** testing, Husky pre-commit checks, and `nx affected` GitHub Actions pipelines for CI, Vercel production deployment, and automated `nx release` changelogs.

---

## 2. Platform Stakeholders & Functional Scopes

```mermaid
flowchart TD
  subgraph Personas["Platform Personas"]
    User["End User (Authenticated Web Client)"]
    Dev["Full-Stack AI Engineer (Apps & Libs Owner)"]
    Ops["Platform / CI Owner (Secrets, Quality & Releases)"]
  end

  subgraph Capabilities["Operational Scopes"]
    WebApps["Document Summary, Aviation RAG & Interview Assistant"]
    Shared["Shared UI, Hooks, Types, Utils, RAG & Pino Logger"]
    Edge["Clerk.js Auth, Edge proxy.ts & Upstash Redis Quotas"]
    Automation["Husky/lint-staged, Nx Affected CI, Infisical & Vercel"]
  end

  User --> WebApps
  Dev --> WebApps
  Dev --> Shared
  Ops --> Edge
  Ops --> Automation
```

### 2.1 End User

- **Authenticated Access**: Sign in once per application via [Clerk.js](Glossary#clerkjs) (`/sign-in`, `/sign-up`) before accessing chat routes or API endpoints.
- **Real-Time Streaming Feedback**: Receive incremental token streams across summarization, aviation safety Q&A, and interactive technical interviews with toast error feedback (`sonner`).
- **Multimodal & Voice Interactions**: Upload PDF/DOCX documents up to `500 KB` in Document Summary, or listen to interview prompts synthesized via Google Cloud Neural2 [TTS](Glossary#tts).

### 2.2 Full-Stack AI Engineer

- **Strict Architectural Boundaries**: Keep Next.js page components view-only, encapsulate streaming state in `@ai-enhanced-web-apps/chat-hooks`, centralize API calls in `libs/shared-utils/src/lib/api.ts`, and isolate server/Edge dependencies via sub-path exports (`./ai-providers`, `./middleware`).
- **Vertex AI First**: Build AI features using Google [Vertex AI](Glossary#vertex-ai) integrations (`@ai-sdk/google-vertex` and `@langchain/google-vertexai`), falling back cleanly to local [ADC](Glossary#adc) or production [WIF](Glossary#wif).
- **Zero-API Local Testing**: Verify RAG chains, React UI components, hooks, and utilities offline using Jest mocks, `FakeEmbeddings`, and `FakeListChatModel`.

### 2.3 Platform / CI Owner

- **Secretless Cloud Auth**: Manage secrets centrally in [Infisical](Glossary#infisical) (`infisical run --` locally; OIDC `Infisical/secrets-action` in CI/CD) and authenticate production Vercel deployments to GCP via [OIDC](Glossary#oidc).
- **Affected-Only CI/CD**: Validate PRs via `nx affected -t lint,typecheck,test,build`, deploy only affected production apps to Vercel on merges to `main`, and automate semantic versioning + `CHANGELOG.md` generation via `nx release`.

---

## 3. Core Applications Requirements (`apps/`)

### 3.1 Astra Document Summary (`apps/astra-document-summary`, Port `4300`)

- **Input Modes**: Accepts either `multipart/form-data` file uploads (`application/pdf` via `PDFLoader` / `pdf-parse`, or `.docx` via `DocxLoader` / `mammoth`) or JSON `{ text }` payloads via `POST /api/summarize`.
- **Upload Guardrail**: Enforces `MAX_FILE_SIZE_BYTES = 500 * 1024` (`500 KB`) both client-side and server-side (`FILE_SIZE_ERROR_MESSAGE`), returning `400 Bad Request` on oversized or missing inputs.
- **Map-Reduce Streaming (`libs/shared-utils/src/lib/summarizer.ts`)**: Normalizes whitespace, splits content (`chunkSize: 10000`, `chunkOverlap: 200`), streams single-chunk inputs directly via `mapChain.stream(...)`, or maps parallel chunk summaries (`Promise.all`) before streaming the final reduce phase as `text/plain; charset=utf-8` chunked output.
- **Safe Error Tracking**: Captures exceptions through `AIErrorTracker.trackError` and returns sanitized `UserFacingError` messages with a traceable `requestId`.

### 3.2 Astra Aviation RAG (`apps/astra-aviation-rag`, Port `4400`) & `rag-indexer`

- **Offline Index Construction (`apps/standalone/rag-indexer`)**: NestJS CLI (`watch: false`) that co-locates NTSB PDF reports from `KG-RAG-datasets-main` when present, parses PDFs, splits into `1000`-character chunks (`100` overlap), embeds via Vertex AI `text-embedding-004`, and serializes an [HNSWLib](Glossary#hnsw--hnswlib) index (`args.json`, `docstore.json`, `hnswlib.index`) to `apps/astra-aviation-rag/src/assets/hnswlib-index`.
- **Grounded Query Streaming (`POST /api/chat`)**: Loads the HNSWLib index (supporting `RAG_INDEX_PATH` override), retrieves the top `k = 4` chunks via `AviationRAG.queryStream`, formats source citations (`[Report Source: ...]`), and streams tokens from `gemini-2.5-flash` (`temperature: 0`, `maxOutputTokens: 2048`) via Vercel AI SDK `createUIMessageStreamResponse`.
- **Strict Grounding**: Instructs the model to answer exclusively from retrieved NTSB context or reply `"I cannot find information about this incident in the database."`

### 3.3 Astra Interview Assistant (`apps/astra-interview-assistant`, Port `4500`)

- **Session Configuration & Persistence (`POST`/`GET /api/interview`)**: Validates job type, difficulty, question type, and question count; stores session hashes (`session:{sessionId}`) and user session sets (`user:sessions:{userId}`) in [Upstash Redis](Glossary#upstash-redis).
- **Interactive Interview Streaming (`POST /api/chat`)**: Converts UI messages via `convertToModelMessages`, persists user and assistant turns to Redis, streams `gemini-2.5-flash` responses via `toUIMessageStreamResponse()`, and dynamically connects to **Astra MCP Server** when `jobType === 'frontend engineer'` and `questionType === 'technical'`.
- **Feedback Generation & Audio Playback (`POST /api/tts`)**: Completes sessions (`completeSession`), generates structured evaluation feedback (`generateFeedback`), and synthesizes MP3 speech (`en-US-Neural2-F`) via `@google-cloud/text-to-speech` after stripping Markdown (`stripMarkdown`).

### 3.4 Astra MCP Server (`apps/astra-mcp-server`, Port `4501`)

- **Stateful MCP Transport**: NestJS HTTP microservice hosting `/mcp` (`GET` and `POST`) backed by `@modelcontextprotocol/sdk` `McpServer` and `StreamableHTTPServerTransport` with `randomUUID()` session IDs and CORS enabled.
- **Modular Tool Registration**: Organizes tools by NestJS feature module:
  - `InterviewModule`: Registers `get-interview-questions` (`difficulty`: `easy | medium | hard`, `count`: `1..10`) returning curated frontend interview questions.
  - `DocumentSummaryModule` & `AviationRagModule`: Scaffolded domain modules registering placeholder MCP tools (`summarize-document-placeholder`, `search-aviation-reports-placeholder`).

---

## 4. Edge Security, Auth & Quota Requirements (`proxy.ts`, `libs/shared-utils/middleware`)

- **Clerk Route & API Protection**: Every Next.js app wraps its root layout in `<ClerkProvider afterSignOutUrl="/sign-in">` and protects `/` (plus `/chat(.*)` in Interview Assistant) in `src/proxy.ts`. API routes independently verify `auth()` and return `401 Unauthorized` for anonymous callers.
- **Composed `apiProxyChain`**: For `/api/(.*)` paths, `proxy.ts` injects `x-user-id` and executes:
  1. `corsProxy`: Responds to `OPTIONS` pre-flight requests.
  2. `rateLimitProxy`: Sliding window of `5` requests per `10 s` per client IP (`429` with `X-RateLimit-*` headers).
  3. `userQuotaProxy`: Daily quota of `10` queries per authenticated `userId` (`user_quota:{userId}:{YYYY-MM-DD}`, 24h TTL, `429` on breach).
  4. `securityHeadersProxy`: Sets `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy`.

---

## 5. Secrets, Logging & CI/CD Requirements

- **Logging (`@ai-enhanced-web-apps/logger`)**: All Next.js and TypeScript modules import `logger` directly; NestJS apps pass `new NestLoggerService()` to `NestFactory.createApplicationContext` or `NestFactory.create`.
- **Quality & Formatting**: Enforces `@nx/enforce-module-boundaries`, whole-monorepo `tsc --noEmit`, ESLint, Prettier, Commitlint (`@commitlint/config-conventional`), and `npm run wiki:validate`.
- **CI/CD & Release**: `.github/workflows/ci.yml` gates PRs to `main` and `develop`; `.github/workflows/deploy.yml` runs production-only Vercel deployments for affected apps on `main`; `.github/workflows/release.yml` executes `nx release` on `main`; `.github/workflows/wiki-sync.yml` mirrors `docs/wiki/` to GitHub Wiki on `main` and `develop`.
