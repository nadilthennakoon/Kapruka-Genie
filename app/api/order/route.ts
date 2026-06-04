import { callKaprukaTool } from "@/lib/kapruka/mcp-actions";
import { isToolError, parseOrderResult } from "@/lib/kapruka/parsers";

/**
 * Direct order API — thin wrapper around the `kapruka_create_order` MCP tool.
 *
 * The checkout stepper (`components/kapruka/checkout-stepper.tsx`) posts the
 * validated cart + delivery + recipient details here instead of re-streaming a
 * chat turn. The conversational `/api/chat` route remains the primary path for
 * AI-guided checkout; this endpoint is the structured source of truth.
 *
 * Runs on Node.js because the MCP client / Vertex provider deps are not
 * Edge-compatible.
 */
export const runtime = "nodejs";
export const maxDuration = 60;

interface OrderRequestBody {
  items: { productId: string; quantity: number }[];
  deliveryCity: string;
  deliveryDate: string;
  recipientName: string;
  recipientPhone: string;
  recipientAddress: string;
  senderName?: string;
  giftMessage?: string;
}

export async function POST(req: Request) {
  let body: OrderRequestBody;
  try {
    body = (await req.json()) as OrderRequestBody;
  } catch {
    return Response.json(
      { ok: false, error: "Invalid request body." },
      { status: 400 }
    );
  }

  const {
    items,
    deliveryCity,
    deliveryDate,
    recipientName,
    recipientPhone,
    recipientAddress,
  } = body;

  if (
    !Array.isArray(items) ||
    items.length === 0 ||
    !deliveryCity ||
    !deliveryDate ||
    !recipientName ||
    !recipientPhone ||
    !recipientAddress
  ) {
    return Response.json(
      { ok: false, error: "Missing required order fields." },
      { status: 400 }
    );
  }

  try {
    const output = await callKaprukaTool("kapruka_create_order", {
      items: items.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
      })),
      deliveryCity,
      deliveryDate,
      recipientName,
      recipientPhone,
      recipientAddress,
      senderName: body.senderName,
      giftMessage: body.giftMessage,
    });

    if (isToolError(output)) {
      return Response.json(
        { ok: false, error: "The order could not be placed. Please try again." },
        { status: 502 }
      );
    }

    const order = parseOrderResult(output);
    if (!order || (!order.orderNumber && !order.paymentUrl)) {
      return Response.json(
        { ok: false, error: "We couldn't confirm your order. Please try again." },
        { status: 502 }
      );
    }

    return Response.json({ ok: true, order });
  } catch {
    return Response.json(
      {
        ok: false,
        error:
          "Sorry, we hit a snag placing your order. Please try again in a moment.",
      },
      { status: 500 }
    );
  }
}
