import type { UIMessage } from "ai";

export const DEFAULT_TITLE = "New chat";
const MAX_TITLE_LENGTH = 50;

/** True when the title is still a placeholder or the pre-LLM first-message fallback. */
export function needsTitleGeneration(
  title: string,
  messages: UIMessage[]
): boolean {
  if (messages.length === 0) {
    return false;
  }
  if (title === DEFAULT_TITLE) {
    return true;
  }
  return title === titleFromMessages(messages);
}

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
