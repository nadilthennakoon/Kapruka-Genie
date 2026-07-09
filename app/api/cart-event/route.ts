import { generateText } from "ai";
import { getTitleModel } from "@/lib/ai/model";
import { logger, newErrorId } from "@/lib/logger";

const SCOPE = "api/cart-event";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(req: Request) {
  const errorId = newErrorId();
  try {
    const { action, product, language } = await req.json();

    const prompt = `
A user just modified their Kapruka shopping cart.
Action: ${action}
Product: ${product?.name ?? "Unknown"}
Language: ${language ?? "english"}

Write a very short (1-2 sentences max) friendly acknowledgment of this action as a shopping concierge.
For example:
- add: "Added [Product] to your cart. Let me know if you are ready to checkout!"
- increase/decrease: "Updated the quantity of [Product] in your cart."
- remove: "Removed [Product] from your cart."
- clear: "Your cart has been cleared."

Write the response exactly in the specified language (${language}). Be concise and warm. Do not use markdown bolding for the product name.
`;

    const { text } = await generateText({
      model: getTitleModel(),
      prompt,
    });

    return Response.json({ message: text.trim() });
  } catch (error) {
    logger.error(SCOPE, "Failed to generate cart event message", { errorId, error });
    return Response.json(
      { error: "Failed to generate message", errorId },
      { status: 500 }
    );
  }
}
