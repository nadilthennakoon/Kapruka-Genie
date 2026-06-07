import { generateText, type UIMessage } from "ai";
import { getGenieModel } from "@/lib/ai/model";
import { logger } from "@/lib/logger";
import { DEFAULT_TITLE, titleFromMessages } from "@/lib/conversation/title";

const SCOPE = "conversation-generate-title";
const MAX_TITLE_LENGTH = 50;
const MAX_PROMPT_CHARS = 500;

function getMessageText(message: UIMessage): string {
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

function buildTitlePrompt(messages: UIMessage[]): string {
  const lines: string[] = [];

  for (const message of messages) {
    if (message.role !== "user" && message.role !== "assistant") {
      continue;
    }

    const text = getMessageText(message).slice(0, MAX_PROMPT_CHARS);
    if (text) {
      lines.push(`${message.role}: ${text}`);
    }

    if (lines.length >= 4) {
      break;
    }
  }

  return lines.join("\n");
}

function normalizeTitle(raw: string): string {
  const title = raw
    .trim()
    .replace(/^title:\s*/i, "")
    .replace(/^["'`]+|["'`]+$/g, "")
    .replace(/[.!?]+$/g, "")
    .replace(/\s+/g, " ");

  if (!title) {
    return DEFAULT_TITLE;
  }

  if (title.length <= MAX_TITLE_LENGTH) {
    return title;
  }

  return `${title.slice(0, MAX_TITLE_LENGTH - 3)}...`;
}

export async function generateConversationTitle(
  messages: UIMessage[]
): Promise<string> {
  if (messages.length === 0) {
    return DEFAULT_TITLE;
  }

  const prompt = buildTitlePrompt(messages);
  if (!prompt) {
    logger.warn(SCOPE, "No text in messages for title prompt; using fallback", {
      messageCount: messages.length,
    });
    return titleFromMessages(messages);
  }

  try {
    const { text, finishReason } = await generateText({
      model: getGenieModel(),
      maxOutputTokens: 20,
      temperature: 0.2,
      providerOptions: {
        google: {
          thinkingConfig: {
            thinkingBudget: 0,
          },
        },
      },
      system:
        "You write short sidebar titles for a Sri Lankan shopping assistant. " +
        "Reply with ONLY a 3-6 word summary. Do not copy the user's message verbatim. " +
        "No quotes, labels, or trailing punctuation.",
      prompt,
    });

    const normalized = normalizeTitle(text);
    if (normalized !== DEFAULT_TITLE) {
      logger.info(SCOPE, "Generated conversation title", {
        finishReason,
        title: normalized,
      });
      return normalized;
    }

    logger.warn(SCOPE, "Model returned empty title; using fallback", {
      finishReason,
      rawText: text,
    });
  } catch (error) {
    logger.error(SCOPE, "Failed to generate title", { error });
  }

  return titleFromMessages(messages);
}
