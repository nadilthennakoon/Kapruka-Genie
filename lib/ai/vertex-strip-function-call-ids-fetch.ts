import type { FetchFunction } from "@ai-sdk/provider-utils";

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null;
}

/**
 * Vertex AI v1 rejects `id` on replayed function_call / function_response parts.
 * The AI SDK maps toolCallId → id in the HTTP body. Strip only those outbound ids
 * so ModelMessage[] validation still sees toolCallId.
 */
function stripFunctionCallIdsFromVertexBody(body: JsonRecord): void {
  const contents = body.contents;
  if (!Array.isArray(contents)) {
    return;
  }

  for (const content of contents) {
    if (!isRecord(content)) {
      continue;
    }

    const parts = content.parts;
    if (!Array.isArray(parts)) {
      continue;
    }

    for (const part of parts) {
      if (!isRecord(part)) {
        continue;
      }

      for (const key of ["functionCall", "functionResponse"] as const) {
        const callPart = part[key];
        if (isRecord(callPart) && "id" in callPart) {
          delete callPart.id;
        }
      }
    }
  }
}

export function createVertexStripFunctionCallIdsFetch(
  baseFetch: FetchFunction = fetch
): FetchFunction {
  return async (input, init) => {
    if (init?.body != null && typeof init.body === "string") {
      try {
        const body = JSON.parse(init.body) as JsonRecord;
        stripFunctionCallIdsFromVertexBody(body);
        return baseFetch(input, {
          ...init,
          body: JSON.stringify(body),
        });
      } catch {
        // Non-JSON body — pass through unchanged.
      }
    }

    return baseFetch(input, init);
  };
}
