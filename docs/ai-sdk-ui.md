# AI SDK UI

Reference docs: https://sdk.vercel.ai/docs/ai-sdk-ui

The Kapruka Genie front-end uses **AI SDK UI** (`useChat` from `@ai-sdk/react`)
composed with the pre-installed **AI Elements** components.

## TODO — Architecture notes

- [ ] `components/kapruka/genie-chat.tsx` owns the `useChat` hook and passes the
      client `shoppingState` + `sessionId` to `/api/chat` on every send (via the
      `sendMessage` `body` option).
- [ ] Messages are rendered through `components/kapruka/message-renderer.tsx`,
      which maps `message.parts` to UI. Text parts render as markdown; tool parts
      currently render a loading shimmer / placeholder.
- [ ] Generative UI (Phase 5) will extend `message-renderer.tsx` to map
      `tool-kapruka_*` parts to rich components (ProductCarousel, ProductCard,
      DeliveryQuoteCard, OrderSuccess, OrderTimeline). Raw tool JSON is never shown.
- [ ] Quick reply chips (Phase 6) use AI Elements `Suggestion` and call
      `sendMessage` while updating journey state.

## Key links

- useChat: https://sdk.vercel.ai/docs/ai-sdk-ui/chatbot
- Generative UI: https://ai-sdk.dev/docs/ai-sdk-ui/generative-user-interfaces
- Message parts / streaming: https://sdk.vercel.ai/docs/ai-sdk-ui/chatbot-message-persistence
- AI Elements: https://ai-sdk.dev/elements/overview
