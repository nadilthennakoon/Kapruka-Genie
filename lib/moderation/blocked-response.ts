import { createUIMessageStream, createUIMessageStreamResponse } from "ai";
import type { Language } from "@/lib/types/shopping";

const BLOCKED_USER_MESSAGES: Record<Language, string> = {
  english:
    "Aiyo 😅 Let's keep it friendly and we'll sort this out together.",

  sinhala:
    "අයියෝ 😅 අපි ටිකක් හොඳට කතා කරමු නේද? එහෙම නම් මට ඔයාට හොඳට උදව් කරන්න පුළුවන්.",

  tamil:
    "ஐயோ 😅 கொஞ்சம் பிரண்ட்லியா பேசுவோம் வாங்க. அப்போ நான் உங்களை நல்லா ஹெல்ப் பண்ண முடியும்.",

  tanglish:
    "Aiyo 😅 Konjam friendly-a polaam. Appo naan ungalukku nalla help panna mudiyum.",

  singlish:
    "Aiyo 😅 Poddak friendly widiyata yanne. Ehema unoth mama oyata hodata help karanna puluwan.",
};

/** Friendly assistant reply streamed when moderation blocks a user message. */
export function blockedMessageForLanguage(language: Language): string {
  return BLOCKED_USER_MESSAGES[language] ?? BLOCKED_USER_MESSAGES.english;
}

/** UI message stream response compatible with `useChat` on the client. */
export function createBlockedChatResponse(language: Language): Response {
  const message = blockedMessageForLanguage(language);

  const stream = createUIMessageStream({
    execute: ({ writer }) => {
      const textId = "moderation-block";
      writer.write({ type: "text-start", id: textId });
      writer.write({ type: "text-delta", id: textId, delta: message });
      writer.write({ type: "text-end", id: textId });
    },
  });

  return createUIMessageStreamResponse({ stream });
}
