import { callKaprukaTool } from "@/lib/kapruka/mcp-actions";
import {
  isToolError,
  parseDeliveryCities,
  parseDeliveryQuote,
} from "@/lib/kapruka/parsers";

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
      query: query || undefined,
    });
    if (isToolError(output)) {
      return Response.json({ ok: false, cities: [] }, { status: 502 });
    }
    const cities = parseDeliveryCities(output).slice(0, 25);
    return Response.json({ ok: true, cities });
  } catch {
    return Response.json({ ok: false, cities: [] }, { status: 500 });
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
  } catch {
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
      city: body.city,
      date: body.date || undefined,
      productId: body.productId || undefined,
    });

    if (isToolError(output)) {
      return Response.json({
        ok: false,
        error: `We can't deliver to ${body.city} on that date. Try another city or date.`,
      });
    }

    const quote = parseDeliveryQuote(output);
    if (!quote) {
      return Response.json({
        ok: false,
        error: `Delivery to ${body.city} couldn't be confirmed. Try another city or date.`,
      });
    }

    return Response.json({ ok: true, quote });
  } catch {
    return Response.json(
      {
        ok: false,
        error: "Sorry, we couldn't check delivery right now. Please try again.",
      },
      { status: 500 }
    );
  }
}
