import type { UIMessage } from "ai";

/** Extract plain text from a UI message (text parts or legacy content). */
export function getMessageText(message: UIMessage): string {
  if (Array.isArray(message.parts)) {
    const fromParts = message.parts
      .filter((part) => part.type === "text")
      .map((part) => (part.type === "text" ? part.text : ""))
      .join(" ")
      .trim();
    if (fromParts) {
      return fromParts;
    }
  }

  const legacyContent = (message as { content?: unknown }).content;
  if (typeof legacyContent === "string") {
    return legacyContent.trim();
  }

  return "";
}
