import type { UIMessage } from "ai";

const DEFAULT_TITLE = "New chat";
const MAX_TITLE_LENGTH = 50;

export function titleFromMessages(messages: UIMessage[]): string {
  const firstUser = messages.find((message) => message.role === "user");
  if (!firstUser) {
    return DEFAULT_TITLE;
  }

  const textPart = firstUser.parts.find((part) => part.type === "text");
  const text =
    textPart && textPart.type === "text" ? textPart.text.trim() : "";

  if (!text) {
    return DEFAULT_TITLE;
  }

  if (text.length <= MAX_TITLE_LENGTH) {
    return text;
  }

  return `${text.slice(0, MAX_TITLE_LENGTH - 3)}...`;
}
