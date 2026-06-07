import type { UIMessage } from "ai";
import type { Language } from "@/lib/types/shopping";
import { detectLanguage } from "@/lib/i18n/detect-language";
import { getMessageText } from "@/lib/i18n/get-message-text";

function userMessageTexts(messages: UIMessage[]): string[] {
  return messages
    .filter((message) => message.role === "user")
    .map(getMessageText)
    .filter((text) => text.length > 0);
}

/**
 * Resolve the session reply language from the conversation.
 *
 * The first user message locks the language. If the customer later switches
 * (e.g. Sinhala → English), the latest user message takes precedence.
 */
export function resolveSessionLanguage(
  messages: UIMessage[],
  storedLanguage?: Language
): Language {
  const userTexts = userMessageTexts(messages);

  if (userTexts.length === 0) {
    return storedLanguage ?? "english";
  }

  const first = detectLanguage(userTexts[0]!);
  if (userTexts.length === 1) {
    return first;
  }

  const latest = detectLanguage(userTexts[userTexts.length - 1]!);
  if (latest !== first) {
    return latest;
  }

  return first;
}

/** Resolve language as if `userText` were just sent (before it appears in `messages`). */
export function resolveSessionLanguageWithUserText(
  messages: UIMessage[],
  userText: string,
  storedLanguage?: Language
): Language {
  const pending: UIMessage = {
    id: "__pending__",
    role: "user",
    parts: [{ type: "text", text: userText }],
  };
  return resolveSessionLanguage([...messages, pending], storedLanguage);
}
