import { auth } from "@clerk/nextjs/server";
import { callKaprukaTool } from "@/lib/kapruka/mcp-actions";
import { isToolError, parseOrderResult } from "@/lib/kapruka/parsers";
import { trySaveProfileFromOrder } from "@/lib/profile/save-from-order";
import { logger, newErrorId } from "@/lib/logger";

const SCOPE = "api/order";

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
  } catch (error) {
    logger.warn(SCOPE, "create_order received an invalid request body", {
      error,
    });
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
    logger.warn(SCOPE, "create_order rejected: missing required fields", {
      itemCount: Array.isArray(items) ? items.length : 0,
      hasDeliveryCity: Boolean(deliveryCity),
      hasDeliveryDate: Boolean(deliveryDate),
      hasRecipientName: Boolean(recipientName),
      hasRecipientPhone: Boolean(recipientPhone),
      hasRecipientAddress: Boolean(recipientAddress),
    });
    return Response.json(
      { ok: false, error: "Missing required order fields." },
      { status: 400 }
    );
  }

  try {
    const output = await callKaprukaTool("kapruka_create_order", {
      params: {
        cart: items.map((item) => ({
          product_id: item.productId,
          quantity: item.quantity,
        })),
        recipient: {
          name: recipientName,
          phone: recipientPhone,
        },
        delivery: {
          address: recipientAddress,
          city: deliveryCity,
          date: deliveryDate,
        },
        sender: body.senderName
          ? { name: body.senderName }
          : { name: recipientName, anonymous: true },
        gift_message: body.giftMessage || undefined,
        currency: "LKR",
        response_format: "json",
      },
    });

    if (isToolError(output)) {
      logger.warn(SCOPE, "create_order returned a tool error", {
        tool: "kapruka_create_order",
        itemCount: items.length,
        deliveryCity,
      });
      return Response.json(
        { ok: false, error: "The order could not be placed. Please try again." },
        { status: 502 }
      );
    }

    const order = parseOrderResult(output, "kapruka_create_order");
    if (!order || (!order.orderNumber && !order.paymentUrl)) {
      logger.warn(SCOPE, "create_order result could not be confirmed", {
        tool: "kapruka_create_order",
        itemCount: items.length,
        deliveryCity,
      });
      return Response.json(
        { ok: false, error: "We couldn't confirm your order. Please try again." },
        { status: 502 }
      );
    }

    const { userId } = await auth();
    if (userId) {
      await trySaveProfileFromOrder(
        userId,
        {
          name: recipientName,
          phone: recipientPhone,
          address: recipientAddress,
          city: deliveryCity,
        },
        { senderName: body.senderName }
      );
    }

    logger.info(SCOPE, "Order placed", {
      itemCount: items.length,
      deliveryCity,
      hasOrderNumber: Boolean(order.orderNumber),
      hasPaymentUrl: Boolean(order.paymentUrl),
    });
    return Response.json({ ok: true, order });
  } catch (error) {
    const errorId = newErrorId();
    logger.error(SCOPE, "create_order failed", {
      errorId,
      tool: "kapruka_create_order",
      itemCount: items.length,
      deliveryCity,
      error,
    });
    return Response.json(
      {
        ok: false,
        error:
          "Sorry, we hit a snag placing your order. Please try again in a moment.",
        errorId,
      },
      { status: 500 }
    );
  }
}
