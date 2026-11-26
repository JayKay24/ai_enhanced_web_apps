# API, Module & Environment Catalog

This document serves as the living technical catalog for all HTTP routes, [MCP](Glossary#mcp) tool schemas, shared workspace libraries, environment variables, and standalone CLI applications in **`JayKay24/ai_enhanced_web_apps`**.

---

## 1. HTTP & MCP Endpoint Catalog

| Application                   | Port   | Method & Path         | Auth & Edge Middleware                | Request / Input Contract                                                         | Response Format                                                                        |
| :---------------------------- | :----- | :-------------------- | :------------------------------------ | :------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------- |
| **Astra Document Summary**    | `4300` | `POST /api/summarize` | `proxy.ts` + `auth()` (`401` if anon) | `multipart/form-data` (`file` <= `500 KB`, PDF/DOCX) or JSON `{ text }`          | Chunked `text/plain; charset=utf-8` summary stream (or JSON `{ error, requestId }`)    |
| **Astra Aviation RAG**        | `4400` | `POST /api/chat`      | `proxy.ts` + `auth()` (`401` if anon) | JSON `{ messages }` (Vercel AI SDK `UIMessage[]` / `parts`)                      | `createUIMessageStreamResponse` (`text-start`/`text-delta`/`text-end`)                 |
| **Astra Interview Assistant** | `4500` | `POST /api/chat`      | `proxy.ts` + `auth()` (`401` if anon) | JSON `{ messages, sessionId }`                                                   | `result.toUIMessageStreamResponse()` (Vertex Gemini + optional MCP tools)              |
| **Astra Interview Assistant** | `4500` | `POST /api/interview` | `proxy.ts` + `auth()` (`401` if anon) | `{ action: 'create' \| 'complete' \| 'feedback', interviewConfig?, sessionId? }` | JSON (`CreateInterviewSessionResponse`, `{ success }`, or `InterviewFeedbackResponse`) |
| **Astra Interview Assistant** | `4500` | `GET /api/interview`  | `proxy.ts` + `auth()` (`401` if anon) | Optional query param `?sessionId=<id>`                                           | JSON (`FetchInterviewSessionResponse` or `FetchAllInterviewSessionsResponse`)          |
| **Astra Interview Assistant** | `4500` | `POST /api/tts`       | `proxy.ts` (`apiProxyChain`)          | JSON `{ text }` (Markdown stripped server-side)                                  | Binary `audio/mpeg` (MP3 via `en-US-Neural2-F`)                                        |
| **Astra Interview Assistant** | `4500` | `GET /api/hello`      | `proxy.ts` (`apiProxyChain`)          | None                                                                             | Plain text `'Hello, from API!'`                                                        |
| **Astra MCP Server**          | `4501` | `GET` / `POST /mcp`   | NestJS CORS enabled                   | MCP JSON-RPC payload (`StreamableHTTPServerTransport`)                           | Stateful MCP Streamable HTTP response (`randomUUID()` session ID)                      |

---

## 2. MCP Tool Schemas (`apps/astra-mcp-server`)

| Tool Name                                 | NestJS Module           | Status        | Zod Input Schema                                                                        | Behavior                                                                                  |
| :---------------------------------------- | :---------------------- | :------------ | :-------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------- |
| **`get-interview-questions`**             | `InterviewModule`       | `Active`      | `{ difficulty: z.enum(['easy', 'medium', 'hard']), count?: z.number().min(1).max(10) }` | Filters 10 curated frontend questions by difficulty and returns up to `count` JSON items. |
| **`summarize-document-placeholder`**      | `DocumentSummaryModule` | `Placeholder` | `{ text: z.string() }`                                                                  | Returns character count placeholder summary for future MCP offloading.                    |
| **`search-aviation-reports-placeholder`** | `AviationRagModule`     | `Placeholder` | `{ query: z.string() }`                                                                 | Returns placeholder search confirmation for future MCP offloading.                        |

---

## 3. Shared Libraries & Sub-Path Exports (`libs/`)

### 3.1 `@ai-enhanced-web-apps/shared-types` (`libs/shared-types`)

Core TypeScript contracts exported from `src/index.ts`:

- Chat & UI Contracts: `MessageRole`, `Message`, `ChatResponse`, `UIStateItem`, `TextPart`.
- Interview Contracts: `InterviewConfig`, `InterviewSession`, `CreateInterviewSessionResponse`, `FetchInterviewSessionResponse`, `FetchAllInterviewSessionsResponse`, `InterviewFeedbackResponse`.

### 3.2 `@ai-enhanced-web-apps/shared-utils` (`libs/shared-utils`)

Uses explicit `package.json` `exports` sub-paths to isolate client, server, and Edge code:

| Import Path                                       | Target File                   | Key Exports                                                                                                                                                                                                                                                                                                                                                              | Runtime Scope           |
| :------------------------------------------------ | :---------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------- |
| `@ai-enhanced-web-apps/shared-utils`              | `src/index.ts`                | `cn`, `api.ts` (`fetchSummaryResponse`, `createInterviewSession`, `completeInterviewSession`, `fetchInterviewFeedback`, `fetchInterviewSession`, `fetchTTSAudio`), `ai-model-config.ts` (`SUPPORTED_PROVIDERS_CONFIG`, `MAX_FILE_SIZE_BYTES`, `FILE_SIZE_ERROR_MESSAGE`), `ai-prompts.ts`, `interview-prompts.ts`, `AIErrorTracker`, `stripMarkdown`, `generateUniqueId` | Universal / Client-safe |
| `@ai-enhanced-web-apps/shared-utils/ai-providers` | `src/lib/ai-providers.ts`     | `getModelInstance`, `getLangChainModelInstance`, `getGCPAuthOptions`, `summarizeDocs`, `summarizeText`, `processFile`, `summarizeDocsStream`, `summarizeTextStream`, `processFileStream`                                                                                                                                                                                 | Server-only (Node.js)   |
| `@ai-enhanced-web-apps/shared-utils/middleware`   | `src/lib/middleware/index.ts` | `apiProxyChain`, `composeProxy`, `rateLimitProxy`, `userQuotaProxy`, `securityHeadersProxy`, `corsProxy`                                                                                                                                                                                                                                                                 | Next.js Edge Proxy      |

### 3.3 `@ai-enhanced-web-apps/rag` (`libs/rag`)

- **`AviationRAG`** (`src/lib/rag.ts`):
  - `buildIndex(docsDir, saveDir)`: Loads NTSB `.pdf` files via `PDFLoader`, splits (`chunkSize: 1000`, `chunkOverlap: 100`), embeds via `text-embedding-004` (or `FakeEmbeddings` when `NODE_ENV === 'test'`), and persists an `HNSWLib` vector store.
  - `query(indexPath, userQuery)` / `queryStream(indexPath, userQuery)`: Loads `HNSWLib`, retrieves `k = 4` chunks, formats `[Report Source: ...]`, and runs an [LCEL](Glossary#lcel) chain with `gemini-2.5-flash` (`temperature: 0`, `maxOutputTokens: 2048`).

### 3.4 `@ai-enhanced-web-apps/logger` (`libs/logger`)

- `logger` (`src/lib/logger.ts`): Shared Pino instance configured via `LOG_LEVEL` (default `'info'`), using `pino-pretty` when `NODE_ENV !== 'production'`.
- `NestLoggerService` (`src/lib/nest-logger.service.ts`): NestJS `LoggerService` adapter forwarding `log`, `error`, `warn`, `debug`, and `verbose` to Pino.

### 3.5 `@ai-enhanced-web-apps/chat-hooks` (`libs/chat-hooks`)

- `useDocumentSummary`: Optimistic message state + streaming body `TextDecoder` loop for `/api/summarize`.
- `useAviationChat`: Wraps `@ai-sdk/react` `useChat` + `DefaultChatTransport({ api: '/api/chat' })`, normalizing V6 `parts` into `Message` items.
- `useInterviewChat`: Wraps `useChat` with `{ sessionId }`, initial interview trigger, `fetchTTSAudio` audio playback state, and toast error handling.
- UX Utility Hooks: `useChatFormSubmit`, `useEnterSubmit`, `useFocusOnSlashPress`, `useIsAtBottom`.

### 3.6 `@ai-enhanced-web-apps/chat-ui` (`libs/chat-ui`)

- Presentation & Layout: `Navbar` (Clerk `<Show when="signed-in">` + `<UserButton />`), `Footer`, `AutoScroll`, `WelcomeHeader`, `ChatList`, `ChatMessage`, `ChatBubbleLoading`, `FileUploader`, `ModelSelector`, `SessionCompletedBanner`, `Weather`, plus Radix/Tailwind primitives (`Button`, `Card`, `Input`, `Textarea`).

---

## 4. Environment Variables & Secrets Catalog

| Category                 | Variables                                                                                                                                                 | Used By                                                                           |
| :----------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------- |
| **GCP & Vertex AI**      | `GCP_PROJECT_ID`, `VERTEX_AI_PROJECT_ID`, `VERTEX_AI_LOCATION` (default `us-central1`)                                                                    | `ai-providers.ts`, `rag.ts`, `gcp-auth.ts`, `tts-service.ts`                      |
| **GCP WIF (Vercel)**     | `GCP_PROJECT_NUMBER`, `GCP_SERVICE_ACCOUNT_EMAIL`, `GCP_WORKLOAD_IDENTITY_POOL_ID`, `GCP_WORKLOAD_IDENTITY_POOL_PROVIDER_ID`, `VERCEL_OIDC_TOKEN`         | `libs/shared-utils/src/lib/gcp-auth.ts`                                           |
| **Clerk.js Auth**        | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` (and Clerk redirect URLs)                                                                         | All 3 Next.js apps (`layout.tsx`, `proxy.ts`, routes)                             |
| **Upstash Redis**        | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`                                                                                                      | `rate-limit.ts`, `quota.ts`, `interview-service.ts`, `api/chat/route.ts`          |
| **RAG & MCP Config**     | `RAG_INDEX_PATH`, `INTERVIEW_MCP_SERVER_URL` (default `http://127.0.0.1:4501/mcp`), `LOG_LEVEL`, `OPENAI_API_KEY`                                         | `astra-aviation-rag`, `astra-interview-assistant`, `logger.ts`, `ai-providers.ts` |
| **GitHub Actions CI/CD** | `INFISICAL_CLIENT_ID`, `RELEASE_PAT`, `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID_{AVIATION_RAG,DOCUMENT_SUMMARY,INTERVIEW_ASSISTANT,MCP_SERVER}` | `.github/workflows/{ci,deploy,release,wiki-sync}.yml`                             |

---

## 5. Standalone CLI Inventory (`apps/standalone/`)

### 5.1 Production Pipeline CLI

- **`apps/standalone/rag-indexer`**: NestJS CLI (`npx nx build rag-indexer` -> `infisical run -- npx nx execute rag-indexer`) that co-locates NTSB PDFs from `KG-RAG-datasets-main` and builds the serialized HNSWLib index in `apps/astra-aviation-rag/src/assets/hnswlib-index`.

### 5.2 Foundational AI & LangChain Reference CLIs

| Standalone App                  | Pattern Demonstrated                                                                        |
| :------------------------------ | :------------------------------------------------------------------------------------------ |
| **`counting-tokens-openai`**    | NestJS CLI demonstrating accurate text token counting for OpenAI models (`@dqbd/tiktoken`). |
| **`counting-tokens-vertexai`**  | NestJS CLI for token counting, embeddings, and chat via Vertex AI.                          |
| **`embeddings-vertexai`**       | Generating dense text embeddings with Google Vertex AI and the Vercel AI SDK.               |
| **`few-shot-learning`**         | In-context few-shot prompting patterns using Vercel AI SDK and Google Vertex AI.            |
| **`interactive-it-kb`**         | Interactive CLI matching IT support queries via embeddings and cosine similarity.           |
| **`kmeans-summarization`**      | Local PDF summarization using K-Means semantic clustering (`ml-kmeans`).                    |
| **`langchain-simple-chain`**    | Basic [LCEL](Glossary#lcel) pipelines using LangChain `RunnableLambda` and Vertex AI.       |
| **`langchain-message-history`** | Conversational memory and message history persistence with LangChain.js.                    |
| **`document-retrieval-flow`**   | Complete standalone RAG pipeline using LangChain.js and Vertex AI.                          |
| **`langchain-agent`**           | Autonomous ReAct agent loop using LangChain / LangGraph and Google Vertex AI.               |
| **`unit-prompt-tests`**         | Jest-based prompt unit test runner validating prompt formatting and output behavior.        |
