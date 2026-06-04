# AI SDK Core

Reference docs: https://sdk.vercel.ai/docs/ai-sdk-core

This project uses the **Vercel AI SDK Core** primitives for the Kapruka Genie
chat backend (`app/api/chat/route.ts`).

## TODO — Architecture notes

- [ ] `streamText` is the entry point for the conversational shopping concierge.
      It is wired with the Vertex Gemini model (`lib/ai/model.ts`), the Kapruka
      system prompt (`lib/ai/system-prompt.ts`), and the MCP tool set
      (`lib/ai/mcp-client.ts`, loaded via schema discovery so the server's
      advertised input schemas — including the `params` wrapper — are used
      verbatim).
- [ ] Multi-step tool chains (search → get_product → check_delivery) are enabled
      via `stopWhen: stepCountIs(8)`.
- [ ] `convertToModelMessages` converts the `UIMessage[]` from the client into
      model messages before streaming.
- [ ] The MCP client is closed in the `onFinish` callback to release the HTTP
      transport connection.
- [ ] Tool results are parsed into typed domain objects in `lib/kapruka/parsers.ts`
      — raw MCP output is **never** forwarded to the UI.

## Key links

- streamText: https://sdk.vercel.ai/docs/ai-sdk-core/generating-text
- Tool calling: https://sdk.vercel.ai/docs/ai-sdk-core/tools-and-tool-calling
- MCP tools: https://ai-sdk.dev/docs/ai-sdk-core/mcp-tools
- Agents / multi-step: https://sdk.vercel.ai/docs/ai-sdk-core/agents
