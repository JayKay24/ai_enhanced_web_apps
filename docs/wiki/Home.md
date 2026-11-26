# Welcome to the Astra Monorepo Wiki

Welcome to the official engineering documentation and architecture wiki for **`JayKay24/ai_enhanced_web_apps`**, an **Nx-managed TypeScript & AI Web Apps Monorepo** (`Nx 23.2.1`) built around **Next.js 16+**, **NestJS 11**, **Google Vertex AI**, the **Vercel AI SDK**, and **LangChain.js**.

Modern AI-enhanced web applications require clean separation between browser presentation, edge authentication/rate-limiting, streaming LLM execution, grounded vector retrieval, and stateful tool protocols. This monorepo unifies three production-hardened conversational applications (**Astra Document Summary**, **Astra Aviation RAG**, and **Astra Interview Assistant**), an experimental **NestJS MCP Server** (`StreamableHTTPServerTransport`), a standalone **HNSWLib RAG Indexer CLI** (`rag-indexer`) plus 11 foundational LLM/LangChain CLI experiments, and six shared workspace libraries under strict ESM (`nodenext`) module boundaries.

---

## 🧭 Wiki Navigation

Explore the Astra Monorepo knowledge base by section:

### 📋 Domain & AI Contracts

- **[Platform Requirements](Platform-Requirements)**: Complete functional and non-functional specification across all 4 Astra applications, the RAG indexer CLI, Edge proxy security, Infisical/OIDC secrets, and CI/CD pipelines.
- **[AI Pipelines & Governance](AI-Pipelines-and-Governance)**: Deep dive into RAG chunking & HNSW retrieval, Map-Reduce document summarization, Edge sliding-window rate limits & daily user quotas, error tracking, and the 6 core operational verification scenarios.
- **[Engineering Design Decisions](Engineering-Design-Decisions)**: Detailed resolutions for complex full-stack AI edge cases, including sub-path export bundling isolation, keyless Vercel OIDC -> GCP Workload Identity Federation, `@ai-sdk/mcp` `protocolVersion` shims, fail-open Upstash Redis guards, and ESM Jest polyfills.
- **[Requirements Traceability Matrix](Requirements-Traceability)**: End-to-end matrix mapping every platform requirement to its implementation status (`Implemented`), server/client modules, Nx targets, and automated verification checks, plus the next-horizon roadmap.
- **[API & Module Catalog](API-and-Module-Catalog)**: Complete living catalog of Next.js Route Handlers, MCP JSON-RPC tools, shared TypeScript contracts, library sub-path exports, environment variables, and all 12 standalone CLIs.

### 🏗 Engineering & Architecture

- **[Architecture Overview](Architecture-Overview)**: System topology, Nx project dependency graph, shared libraries (`chat-ui`, `chat-hooks`, `shared-types`, `shared-utils`, `rag`, `logger`), Edge `proxy.ts` security chain, Vertex AI / LangChain integrations, and affected Vercel deployments.
- **[Testing & Quality Gates](Testing-and-Quality-Gates)**: The 4-tier verification pyramid spanning local Husky/`lint-staged`/Commitlint pre-commit hooks, Zero-API Jest tests with LangChain fakes & Web Stream polyfills, Nx affected PR CI gates, and automated `nx release` / Vercel deploy workflows.

### 📜 Decisions & History

- **[Architecture Decision Records (ADRs)](Architecture-Decision-Records)**: Catalog of 14 foundational Architecture Decision Records (`ADR-001` through `ADR-014`) documenting context, decisions, alternatives considered, consequences, and PR links.
- **[Project History & Milestones](Project-History)**: Chronological narrative of the monorepo's evolution across 7 phases, tracing how foundational Node/NestJS LLM experiments matured into the unified Astra AI suite.
- **[Glossary](Glossary)**: Plain-English A–Z reference for acronyms and platform concepts (`ADC`, `Clerk.js`, `HNSW`, `Infisical`, `LCEL`, `MCP`, `Nx Affected`, `Pino`, `RAG`, `WIF`, etc.) used across this Wiki.

---

## 🚀 Quick Reference Links

| Resource                      | Description                                              | Location / Endpoint                                                                                                                                                   |
| :---------------------------- | :------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Source Repository**         | Main Nx TypeScript monorepo codebase                     | [`JayKay24/ai_enhanced_web_apps`](https://github.com/JayKay24/ai_enhanced_web_apps)                                                                                   |
| **Local Setup & Quick Start** | Node.js, GCP ADC, Infisical CLI, and Nx commands         | [Repository README](https://github.com/JayKay24/ai_enhanced_web_apps#readme)                                                                                          |
| **Astra Document Summary**    | PDF/DOCX & text Map-Reduce summarizer (Port `4300`)      | [Live Demo](https://project-kl3jb.vercel.app/) · [App README](https://github.com/JayKay24/ai_enhanced_web_apps/blob/develop/apps/astra-document-summary/README.md)    |
| **Astra Aviation RAG**        | NTSB incident RAG over local HNSWLib (Port `4400`)       | [Live Demo](https://project-zffq7.vercel.app/) · [App README](https://github.com/JayKay24/ai_enhanced_web_apps/blob/develop/apps/astra-aviation-rag/README.md)        |
| **Astra Interview Assistant** | Stateful Redis interviews, Cloud TTS & MCP (Port `4500`) | [Live Demo](https://project-n9t17.vercel.app/) · [App README](https://github.com/JayKay24/ai_enhanced_web_apps/blob/develop/apps/astra-interview-assistant/README.md) |
| **Astra MCP Server**          | Experimental NestJS MCP microservice (Port `4501`)       | `http://localhost:4501/mcp` · [App README](https://github.com/JayKay24/ai_enhanced_web_apps/blob/develop/apps/astra-mcp-server/README.md)                             |
| **Pull Requests**             | Feature, CI/CD, and release PR history                   | [GitHub Pull Requests](https://github.com/JayKay24/ai_enhanced_web_apps/pulls)                                                                                        |
