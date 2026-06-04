import { callKaprukaTool } from "@/lib/kapruka/mcp-actions";
import {
  isToolError,
  parseDeliveryCities,
  parseDeliveryQuote,
} from "@/lib/kapruka/parsers";
import { logger, newErrorId } from "@/lib/logger";

const SCOPE = "api/delivery";

/**
 * Delivery API — thin wrappers around the Kapruka MCP delivery tools, used by
 * the checkout stepper's delivery step (`components/kapruka/delivery-form.tsx`):
 *
 *  - GET  /api/delivery?city=<query>   → `kapruka_list_delivery_cities` (autocomplete)
 *  - POST /api/delivery { city, date } → `kapruka_check_delivery` (validation)
 *
 * The stepper BLOCKS progressing to the recipient step until POST returns a
 * valid delivery quote, so we never create an order with undeliverable details.
 *
 * Runs on Node.js (MCP client deps are not Edge-compatible).
 */
export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get("city") ?? searchParams.get("query") ?? "";

  try {
    const output = await callKaprukaTool("kapruka_list_delivery_cities", {
      params: {
        query: query || undefined,
        limit: 25,
        response_format: "json",
      },
    });
    if (isToolError(output)) {
      logger.warn(SCOPE, "list_delivery_cities returned a tool error", {
        tool: "kapruka_list_delivery_cities",
        queryLength: query.length,
      });
      return Response.json({ ok: false, cities: [] }, { status: 502 });
    }
    const cities = parseDeliveryCities(
      output,
      "kapruka_list_delivery_cities"
    ).slice(0, 25);
    return Response.json({ ok: true, cities });
  } catch (error) {
    const errorId = newErrorId();
    logger.error(SCOPE, "list_delivery_cities failed", {
      errorId,
      tool: "kapruka_list_delivery_cities",
      queryLength: query.length,
      error,
    });
    return Response.json({ ok: false, cities: [], errorId }, { status: 500 });
  }
}

interface DeliveryCheckBody {
  city: string;
  date?: string;
  productId?: string;
}

export async function POST(req: Request) {
  let body: DeliveryCheckBody;
  try {
    body = (await req.json()) as DeliveryCheckBody;
  } catch (error) {
    logger.warn(SCOPE, "check_delivery received an invalid request body", {
      error,
    });
    return Response.json(
      { ok: false, error: "Invalid request body." },
      { status: 400 }
    );
  }

  if (!body.city) {
    return Response.json(
      { ok: false, error: "A delivery city is required." },
      { status: 400 }
    );
  }

  try {
    const output = await callKaprukaTool("kapruka_check_delivery", {
      params: {
        city: body.city,
        delivery_date: body.date || undefined,
        product_id: body.productId || undefined,
        response_format: "json",
      },
    });

    if (isToolError(output)) {
      logger.warn(SCOPE, "check_delivery returned a tool error", {
        tool: "kapruka_check_delivery",
        city: body.city,
        hasDate: Boolean(body.date),
      });
      return Response.json({
        ok: false,
        error: `We can't deliver to ${body.city} on that date. Try another city or date.`,
      });
    }

    const quote = parseDeliveryQuote(output, "kapruka_check_delivery");
    if (!quote) {
      logger.warn(SCOPE, "check_delivery could not be parsed into a quote", {
        tool: "kapruka_check_delivery",
        city: body.city,
        hasDate: Boolean(body.date),
      });
      return Response.json({
        ok: false,
        error: `Delivery to ${body.city} couldn't be confirmed. Try another city or date.`,
      });
    }

    return Response.json({ ok: true, quote });
  } catch (error) {
    const errorId = newErrorId();
    logger.error(SCOPE, "check_delivery failed", {
      errorId,
      tool: "kapruka_check_delivery",
      city: body.city,
      hasDate: Boolean(body.date),
      error,
    });
    return Response.json(
      {
        ok: false,
        error: "Sorry, we couldn't check delivery right now. Please try again.",
        errorId,
      },
      { status: 500 }
    );
  }
}
