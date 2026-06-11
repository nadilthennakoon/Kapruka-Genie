import { createUIMessageStream, createUIMessageStreamResponse } from "ai";
import type { Language } from "@/lib/types/shopping";

const BLOCKED_USER_MESSAGES: Record<Language, string> = {
  english:
    "Let's keep things respectful so I can help you shop. 🙏 Try rephrasing your message. I'm here for gifts, cakes, flowers, and delivery.",
  sinhala:
    "කරුණාකර ගෞරවපূර්වකව කතා කරමු — එවිට මට ඔබට සාප්පු කිරීමට උදව් කරන්න පුළුවන්. 🙏 ඔබට අවශ්‍ය දේ වෙනස් ආකාරයකින් කියන්න.",
  tamil:
    "மரியாதையாக பேசுவோம் — அப்போதான் நான் உங்களுக்கு ஷாப்பிங் செய்ய உதவ முடியும். 🙏 வேறு விதமாக மீண்டும் சொல்லுங்கள்.",
  tanglish:
    "Romba rough-a irukku machi — konjam respect-a sollunga. 🙏 Gifts, cakes, flowers ku help pannuren, message-a adjust pannitu try pannunga.",
  singlish:
    "Malli, respect ekata katha karanna — ehema unoth mama oyata shopping karanna help karanna puluwan. 🙏 Message eka podi adjust karala try karanna.",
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
