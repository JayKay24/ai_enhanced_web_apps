# AI Pipelines, Edge Contracts & Governance

## 1. Overview of AI & Request Governance

The Astra Monorepo enforces authentication, traffic throttling, input validation, AI grounding, and failure isolation across five layers:

1. **Edge Request Interception (`proxy.ts`)**: [Clerk.js](Glossary#clerkjs) session enforcement + `apiProxyChain` ([CORS](Glossary#cors), IP sliding-window rate limiting, daily user quotas, and security headers).
2. **Route-Level Auth & Input Contracts**: Explicit `auth()` verification (`401 Unauthorized`), `500 KB` file size ceilings, MIME allowlists (`application/pdf`, `.docx`), and non-empty query validation.
3. **LLM & RAG Pipeline Controls**: Bounded chunking/overlap, deterministic [RAG](Glossary#rag) prompting (`temperature: 0`, top-$k = 4$), [Map-Reduce](Glossary#map-reduce-summarization) parallelization, and centralized model/provider allowlists (`SUPPORTED_PROVIDERS_CONFIG`).
4. **Protocol & Tool Isolation ([MCP](Glossary#mcp))**: Conditional connection to `astra-mcp-server` (`StreamableHTTPClientTransport`) scoped strictly to `Frontend Engineer` + `Technical` interview sessions, with graceful fallback if the MCP server is offline.
5. **Structured Observability & Error Sanitization**: Centralized [Pino](Glossary#pino) logging (`@ai-enhanced-web-apps/logger`) and `AIErrorTracker` classification so raw stack traces or sensitive inputs never leak to end users.

---

## 2. End-to-End Request & Governance Flow

```mermaid
flowchart TD
  Req["Incoming HTTP Request"] --> Proxy{"proxy.ts (Clerk + apiProxyChain)"}
  Proxy -- "Unauthenticated Page" --> SignIn["Redirect to /sign-in"]
  Proxy -- "IP > 5 req / 10s" --> Block429A["429 Too Many Requests (RateLimit)"]
  Proxy -- "User > 10 req / day" --> Block429B["429 Too Many Requests (Daily Quota)"]
  Proxy -- "Passed + Security Headers" --> AuthCheck{"Route Handler auth()"}

  AuthCheck -- "No userId" --> Block401["401 Unauthorized"]
  AuthCheck -- "Authenticated" --> InputVal{"Input / File Contract Valid?"}

  InputVal -- "File > 500 KB or Bad MIME" --> Block400["400 Bad Request"]
  InputVal -- "Valid" --> Pipeline{"App AI Pipeline"}

  Pipeline -- "Document Summary" --> MapRed["PDFLoader / DocxLoader -> Map-Reduce Stream"]
  Pipeline -- "Aviation RAG" --> HNSW["HNSWLib Top-4 Retrieval -> LCEL Stream"]
  Pipeline -- "Interview Assistant" --> RedisMCP["Redis Session + Optional MCP Tools -> streamText"]

  MapRed & HNSW & RedisMCP -- "Success" --> StreamOut["Chunked Text / UIMessage Stream"]
  MapRed & HNSW & RedisMCP -- "Exception" --> ErrTrack["Pino Log + AIErrorTracker (Sanitized 500)"]
```

---

## 3. AI Pipeline & Edge Throttling Specifications

### 3.1 RAG Chunking & Vector Retrieval (`libs/rag/src/lib/rag.ts`)

During offline index construction (`rag-indexer` -> `AviationRAG.buildIndex`), NTSB PDF reports are split using `RecursiveCharacterTextSplitter`:

$$\text{chunkSize} = 1000\text{ chars}, \quad \text{chunkOverlap} = 100\text{ chars}$$

Each chunk retains `metadata.sourceFile` and is embedded using Vertex AI `text-embedding-004` into a local [HNSWLib](Glossary#hnsw--hnswlib) index. At query time (`buildQueryChain`), the retriever selects the top $k = 4$ nearest chunks, formats each with `[Report Source: <sourceFile>]`, and invokes `gemini-2.5-flash` with:

$$\text{temperature} = 0, \quad \text{maxOutputTokens} = 2048$$

Setting $\text{temperature} = 0$ ensures deterministic, fact-grounded safety answers anchored strictly to retrieved NTSB excerpts.

### 3.2 Map-Reduce Document Summarization (`libs/shared-utils/src/lib/summarizer.ts`)

Uploaded PDF/DOCX blobs or raw text inputs undergo whitespace normalization (`replace(/\n/g, ' ').replace(/\s+/g, ' ').trim()`) and splitting:

$$\text{chunkSize} = 10000\text{ chars}, \quad \text{chunkOverlap} = 200\text{ chars}$$

Execution adapts dynamically by split count $N$:

- **$N = 1$ (Stuffing Fast Path)**: Streams `MAP_PROMPT` directly (`mapChain.stream(...)`) in a single LLM round-trip.
- **$N > 1$ (Parallel Map + Streaming Reduce)**: Maps all $N$ chunks concurrently via `Promise.all(splitDocs.map(...))`, joins intermediate summaries with `\n\n`, and streams the final `REDUCE_PROMPT` (`reduceChain.stream(...)`) as UTF-8 text chunks.

### 3.3 Edge Sliding-Window Rate Limit & Daily User Quota

For every `/api/*` request passing through `apiProxyChain` (`libs/shared-utils/src/lib/middleware/`):

1. **IP Sliding Window (`rate-limit.ts`)**: `Ratelimit.slidingWindow(5, '10 s')` keyed on `request.ip`, `x-forwarded-for`, or `'127.0.0.1'`. Exceeding $5$ requests in $10\text{s}$ returns HTTP `429` with `X-RateLimit-Limit`, `X-RateLimit-Remaining`, and `X-RateLimit-Reset` headers.
2. **Daily User Quota (`quota.ts`)**: Increments Redis key `user_quota:<userId>:<YYYY-MM-DD>` (`ttl = 86400s` on first increment). Exceeding `DAILY_QUOTA_LIMIT = 10` returns HTTP `429` (`Message quota exceeded. You can only send 10 queries per day.`).

---

## 4. Governance & Guardrails Rules Matrix

| Governance Rule / Gate         | Layer                             | Threshold / Constraint                                        | System Action                                          | Fallback / Resilience Behavior                          |
| :----------------------------- | :-------------------------------- | :------------------------------------------------------------ | :----------------------------------------------------- | :------------------------------------------------------ |
| **Clerk Page & API Auth**      | `proxy.ts` & Route Handlers       | Valid Clerk session (`userId` present)                        | Redirects UI to `/sign-in`; `401` on APIs              | Never bypasses route `auth()` checks                    |
| **CORS Pre-flight**            | `corsProxy`                       | `OPTIONS` requests on `/api/*`                                | Immediate response with `Access-Control-*`             | Passes non-`OPTIONS` requests down `apiProxyChain`      |
| **IP Sliding-Window Limit**    | `rateLimitProxy`                  | `5` requests per `10 s` per IP                                | **Hard Block** (`429` + rate headers)                  | Fails open (`continue: true`) if Redis env missing/down |
| **Daily User Quota**           | `userQuotaProxy`                  | `10` API queries per UTC day per `x-user-id`                  | **Hard Block** (`429` JSON error)                      | Fails open if `x-user-id` or Redis is unavailable       |
| **Security Headers**           | `securityHeadersProxy`            | `DENY`, `nosniff`, `strict-origin-when-cross-origin`          | Appended to outgoing `NextResponse`                    | Applied uniformly across all proxied API routes         |
| **Model & Provider Allowlist** | `ai-model-config.ts`              | `SUPPORTED_PROVIDERS_CONFIG` (`vertex`, `openai`)             | Throws `Unsupported provider/model` error              | Prevents arbitrary client-supplied model injection      |
| **File Upload Ceiling & MIME** | `api/summarize` & `summarizer.ts` | `MAX_FILE_SIZE_BYTES = 500 KB`; PDF & DOCX only               | **Hard Block** (`400 Bad Request`)                     | Validated on both client UI and server route            |
| **Error Classification**       | `AIErrorTracker`                  | `CONTENT_FILTER`, `TOKEN_LIMIT`, `RATE_LIMIT`, `STREAM_ERROR` | Logs full error via Pino; truncates input to 100 chars | Returns safe message + `requestId` to UI                |

---

## 5. Six Core Operational Verification Scenarios

### 1. Oversized or Unsupported Document Upload

- **Context**: A user uploads a `1.2 MB` PDF or an unsupported `.txt`/`.exe` file to **Astra Document Summary**.
- **Resolution**: Client validation and `POST /api/summarize` reject files exceeding `500 * 1024` bytes (`400`, `FILE_SIZE_ERROR_MESSAGE`), and `processFileStream` throws `'Unsupported file type. Only PDF and DOCX documents are supported.'` before any LLM call is billed.

### 2. Unauthenticated / Anonymous API Access

- **Context**: An unauthenticated client calls `POST /api/chat`, `POST /api/summarize`, or `POST /api/interview` directly, bypassing the browser UI.
- **Resolution**: Every protected API handler explicitly awaits `auth()` from `@clerk/nextjs/server` and immediately returns `401 Unauthorized`.

### 3. Burst Traffic or Daily Quota Breach

- **Context**: A logged-in user or automated script sends 6 rapid requests in 3 seconds, or exceeds 10 API calls in one UTC day.
- **Resolution**: `rateLimitProxy` (`5 req / 10s`) or `userQuotaProxy` (`10 / day`) short-circuits inside `proxy.ts` with HTTP `429` before reaching expensive Vertex AI handlers, and client hooks (`useAviationChat`, `useDocumentSummary`, `useInterviewChat`) surface the error via `sonner` toast notifications.

### 4. Missing Upstash Credentials or Redis Outage in Local Dev

- **Context**: A developer runs `astra-document-summary` or `astra-aviation-rag` locally without configuring `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`.
- **Resolution**: Both `rateLimitProxy` and `userQuotaProxy` detect missing credentials (or caught Redis network exceptions), emit a structured Pino warning/error, and fail open (`{ continue: true }`) so local development remains unblocked.

### 5. Production Vercel OIDC -> GCP WIF vs. Local ADC Fallback

- **Context**: The same `getGCPAuthOptions()` helper runs both on a developer's macOS laptop and inside a production Vercel serverless function.
- **Resolution**: In production with `VERCEL_OIDC_TOKEN` and the 5 `GCP_*` WIF variables set, `gcp-auth.ts` constructs an `ExternalAccountClient` impersonating `GCP_SERVICE_ACCOUNT_EMAIL`; locally, it returns `undefined`, allowing Google SDKs to fall back transparently to `gcloud auth application-default login` ([ADC](Glossary#adc)).

### 6. MCP Server Unavailable During a Frontend Technical Interview

- **Context**: A user starts a `"Frontend Engineer"` + `"Technical"` session in **Astra Interview Assistant** while `astra-mcp-server` (`:4501/mcp`) is offline or unreachable.
- **Resolution**: `apps/astra-interview-assistant/src/app/api/chat/route.ts` wraps `createMCPClient` and `mcpClient.tools()` in a `try/catch`, logs the failure via Pino, and proceeds with `tools: undefined` so the Gemini interviewer continues running seamlessly without crashing the session.
