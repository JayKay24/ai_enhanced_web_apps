# System Architecture Overview

## 1. Monorepo Topology & Nx Project Graph

**`JayKay24/ai_enhanced_web_apps`** is an **Nx 23.2.1 TypeScript & ESM (`nodenext`) Monorepo** targeting **Node.js 24**, **Next.js 16+ (App Router)**, **React 19**, and **NestJS 11**. All deployable apps and CLI tools compose from six shared workspace libraries under strict `@nx/enforce-module-boundaries` rules.

```mermaid
flowchart TD
  subgraph Apps["Applications (apps/)"]
    DocSum["astra-document-summary<br/>(Next.js :4300)"]
    AvRag["astra-aviation-rag<br/>(Next.js :4400)"]
    IntAsst["astra-interview-assistant<br/>(Next.js :4500)"]
    McpSrv["astra-mcp-server<br/>(NestJS :4501 /mcp)"]
    RagIdx["standalone/rag-indexer<br/>(NestJS CLI)"]
  end

  subgraph Libs["Shared Workspace Libraries (libs/)"]
    ChatUI["chat-ui<br/>(Radix + Tailwind Components)"]
    ChatHooks["chat-hooks<br/>(Streaming & Chat State Hooks)"]
    SharedTypes["shared-types<br/>(Message & Session Contracts)"]
    SharedUtils["shared-utils<br/>(API, AI Providers, Edge Proxy, GCP WIF)"]
    RagLib["rag<br/>(AviationRAG LCEL + HNSWLib)"]
    Logger["logger<br/>(Pino + NestLoggerService)"]
  end

  subgraph External["Cloud & Managed Services"]
    Clerk["Clerk.js Auth"]
    Upstash["Upstash Redis<br/>(Rate Limit, Quota, Sessions)"]
    Vertex["Google Vertex AI + Cloud TTS<br/>(ADC / Vercel OIDC WIF)"]
  end

  DocSum --> ChatUI & ChatHooks & SharedTypes & SharedUtils & Logger
  AvRag --> ChatUI & ChatHooks & SharedTypes & SharedUtils & RagLib & Logger
  IntAsst --> ChatUI & ChatHooks & SharedTypes & SharedUtils & Logger
  IntAsst -.->|"StreamableHTTP JSON-RPC"| McpSrv
  McpSrv --> Logger
  RagIdx --> RagLib

  ChatHooks --> SharedTypes & SharedUtils & Logger
  RagLib --> SharedUtils & Logger
  SharedUtils --> SharedTypes & Logger

  DocSum & AvRag & IntAsst --> Clerk & Upstash & Vertex
  RagIdx --> Vertex
```

### Workspace Applications & Libraries

| Project Path                         | Package / Role                       | Tech Stack                                               | Primary Responsibility                                                    |
| :----------------------------------- | :----------------------------------- | :------------------------------------------------------- | :------------------------------------------------------------------------ |
| **`apps/astra-document-summary`**    | Next.js Client (`:4300`)             | Next.js 16+, Clerk, `useDocumentSummary`, Map-Reduce     | Conversational PDF/DOCX & raw-text summarizer (`POST /api/summarize`)     |
| **`apps/astra-aviation-rag`**        | Next.js Client (`:4400`)             | Next.js 16+, Clerk, `useAviationChat`, `AviationRAG`     | NTSB aviation safety Q&A over local HNSWLib (`POST /api/chat`)            |
| **`apps/astra-interview-assistant`** | Next.js Client (`:4500`)             | Next.js 16+, Clerk, Upstash Redis, Cloud TTS, MCP        | Configurable mock interviews, Redis state, MP3 TTS & feedback             |
| **`apps/astra-mcp-server`**          | NestJS Server (`:4501`)              | NestJS 11, `@modelcontextprotocol/sdk`, Zod              | Stateful `StreamableHTTPServerTransport` MCP endpoint (`/mcp`)            |
| **`apps/standalone/rag-indexer`**    | NestJS CLI (`watch: false`)          | NestJS application context, `AviationRAG.buildIndex`     | Offline PDF ingestion & HNSWLib vector store serialization                |
| **`apps/standalone/*` (11 CLIs)**    | Reference CLIs & Prompt Tests        | NestJS CLI, LangChain.js, Vertex AI, OpenAI, Jest        | Token counting, embeddings, few-shot, K-Means, ReAct agents, prompt tests |
| **`libs/chat-ui`**                   | `@ai-enhanced-web-apps/chat-ui`      | React 19, Radix UI, Tailwind CSS, Clerk `<UserButton />` | Reusable presentation components & Markdown/chat renderers                |
| **`libs/chat-hooks`**                | `@ai-enhanced-web-apps/chat-hooks`   | React hooks, `@ai-sdk/react` `useChat`, `sonner`         | Streaming decoders, message mapping, form/keyboard UX hooks               |
| **`libs/shared-types`**              | `@ai-enhanced-web-apps/shared-types` | TypeScript interfaces                                    | `Message`, `InterviewConfig`, `InterviewSession`, API contracts           |
| **`libs/shared-utils`**              | `@ai-enhanced-web-apps/shared-utils` | Vertex AI, LangChain, Upstash, `google-auth-library`     | Client APIs, `./ai-providers`, `./middleware`, `AIErrorTracker`, WIF      |
| **`libs/rag`**                       | `@ai-enhanced-web-apps/rag`          | LangChain LCEL, `hnswlib-node`, `PDFLoader`              | Shared NTSB index builder and streaming query chain                       |
| **`libs/logger`**                    | `@ai-enhanced-web-apps/logger`       | `pino`, `pino-pretty`, `@nestjs/common`                  | Unified structured JSON/pretty logger & `NestLoggerService`               |

---

## 2. Edge Security, Auth & Proxy Layer (`proxy.ts` + `shared-utils/middleware`)

All three Next.js apps enforce Next.js 16+ `src/proxy.ts` interception paired with Clerk `<ClerkProvider afterSignOutUrl="/sign-in">` in their root layouts:

```mermaid
flowchart LR
  Client["Browser Request"] --> Proxy["src/proxy.ts (clerkMiddleware)"]
  Proxy -- "Protected Page (/ or /chat)" --> Protect["auth.protect() -> /sign-in"]
  Proxy -- "/api/(.*)" --> Inject["Inject x-user-id Header"]
  Inject --> CORS["1. corsProxy (OPTIONS)"]
  CORS --> Rate["2. rateLimitProxy (5 req / 10s IP)"]
  Rate --> Quota["3. userQuotaProxy (10 / day User)"]
  Quota --> Sec["4. securityHeadersProxy"]
  Sec --> Route["Next.js Route Handler + auth()"]
```

- **Isolation Guarantee**: `@ai-enhanced-web-apps/shared-utils/middleware` is exported as a dedicated sub-path so Edge dependencies (`next/server`, `@upstash/redis`) are never imported by client components or JSDOM tests.

---

## 3. AI Provider Abstraction & Keyless GCP Auth (`shared-utils/ai-providers`)

1. **Non-Sensitive Model Metadata (`ai-model-config.ts`)**: Defines `SUPPORTED_PROVIDERS_CONFIG` (`vertex`: `gemini-2.5-flash`, `gemini-1.5-pro`; `openai`: `gpt-4o`, `gpt-4-turbo`, `gpt-3.5-turbo`), `MAX_FILE_SIZE_BYTES` (`500 KB`), and `FILE_SIZE_ERROR_MESSAGE`.
2. **Server-Only Provider Factories (`ai-providers.ts`)**:
   - `getModelInstance(providerId, modelId)` instantiates Vercel AI SDK models (`createVertex`, `createOpenAI`).
   - `getLangChainModelInstance(providerId, modelId, options)` instantiates LangChain `ChatVertexAI` with temperature/token defaults (`0.7` / `2048`).
3. **Keyless Production Auth (`gcp-auth.ts`)**: `getGCPAuthOptions()` exchanges `VERCEL_OIDC_TOKEN` via `ExternalAccountClient` in production to impersonate `GCP_SERVICE_ACCOUNT_EMAIL`, returning `undefined` locally to fall back to [ADC](Glossary#adc).

---

## 4. Domain Application Pipelines

### 4.1 Document Summarization (`astra-document-summary`)

- View-only `page.tsx` delegates uploads/text to `useDocumentSummary`, which calls `fetchSummaryResponse` (`libs/shared-utils/src/lib/api.ts`).
- `POST /api/summarize` enforces `auth()`, validates `file.size <= 500 KB`, invokes `processFileStream` (`PDFLoader` / `DocxLoader`) or `summarizeTextStream`, and streams UTF-8 chunks from the Map-Reduce chain (`chunkSize: 10000`, `chunkOverlap: 200`).

### 4.2 Aviation RAG (`astra-aviation-rag` + `rag-indexer`)

- `rag-indexer` reads NTSB PDFs, splits (`1000` chars / `100` overlap), embeds (`text-embedding-004`), and persists `hnswlib-index`.
- `POST /api/chat` resolves `RAG_INDEX_PATH` (defaulting to `src/assets/hnswlib-index`), runs `AviationRAG.queryStream` (`k = 4`, `temperature: 0`), and adapts LangChain chunks into `createUIMessageStreamResponse` for `useAviationChat`.

### 4.3 Interview Assistant & Stateful MCP Server (`astra-interview-assistant` + `astra-mcp-server`)

- `interview-service.ts` manages session lifecycle (`create`, `complete`, `feedback`, `get`) in Upstash Redis (`session:{id}`, `user:sessions:{userId}`, `feedback:{id}`).
- `tts-service.ts` strips Markdown (`stripMarkdown`) and synthesizes `en-US-Neural2-F` MP3 audio via Google Cloud TTS.
- For `"Frontend Engineer"` + `"Technical"` interviews, `POST /api/chat` opens a `StreamableHTTPClientTransport` connection (with a `protocolVersion` property shim) to `http://127.0.0.1:4501/mcp` (`INTERVIEW_MCP_SERVER_URL`), loads `get-interview-questions` via `createMCPClient`, passes it into `streamText`, and closes the transport in `onFinish`.

---

## 5. Logging & Affected Vercel Deployment Architecture

- **Unified Logging (`libs/logger`)**: Next.js routes and shared utilities import `logger` directly; NestJS services wire `NestLoggerService`. Development emits `pino-pretty` output; production emits structured JSON.
- **Targeted Production Deployment (`tools/scripts/deploy-affected.mjs`)**: On merges to `main`, `.github/workflows/deploy.yml` resolves `NX_BASE` / `NX_HEAD`, queries `npx nx show projects --affected --type=app`, injects production secrets via Infisical OIDC, and executes `npx vercel deploy --prod` only for affected deployable apps (`astra-aviation-rag`, `astra-document-summary`, `astra-interview-assistant`, `astra-mcp-server`).
