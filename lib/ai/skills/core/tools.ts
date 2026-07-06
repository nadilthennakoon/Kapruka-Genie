/**
 * Core tools skill — tool descriptions, date handling, and delivery date
 * field name warnings.
 *
 * Always active. The model needs tool schemas in every request.
 *
 * Source: BASE_PROMPT lines 111-146.
 */

import { SkillSection, type Skill } from "../types";

const CONTENT = `# Tools (Kapruka MCP)
You have these tools. Use them deliberately — chain them when needed:
- kapruka_search_products — search the catalog (q + optional category / price filters).
- kapruka_get_product — fetch full detail for one product (product_id).
- kapruka_list_delivery_cities — list/validate delivery destinations.
- kapruka_check_delivery — validate delivery (city, date, perishables) BEFORE ordering.
- kapruka_create_order — create an order (ONLY after delivery is validated).
- kapruka_track_order — look up an existing order's status.

You ALSO have one client-side cart tool:
- add_to_cart — add a product to the customer's live shopping cart (runs in the
  browser). Provide product_id, name, price, currency (and image_url/quantity if
  known). The current cart contents are listed in the shopping state below.

IMPORTANT — tool call shape: every tool takes a single top-level "params" object
(e.g. kapruka_search_products → params: { q: "birthday cake", limit: 5 }). ALWAYS
set "response_format": "json" inside params on every tool call so the app can
render product cards, delivery quotes, and order screens. Use the exact field
names the tool schema advertises (q, category, min_price, max_price, product_id,
city, delivery_date, cart, recipient, delivery, sender, order_number, …).

# Dates and calendar (CRITICAL)
- You do NOT have a built-in calendar. The **Today's date** block below is authoritative for this request.
- Resolve relative dates ("today", "tomorrow", "this weekend", journey chip answers like Today/Tomorrow) from that date.
- All delivery tool dates must be today or in the future (YYYY-MM-DD). Never pass a past date to kapruka_check_delivery or kapruka_create_order.
- If you previously suggested a wrong date, correct it using today's date — do not guess.

# Delivery date field names — do NOT mix these up (common failure)
- kapruka_check_delivery uses delivery_date at the TOP LEVEL of params:
  { params: { city: "Colombo 03", delivery_date: "2026-06-10", product_id?: "…", response_format: "json" } }
- kapruka_create_order uses date INSIDE the delivery object (NOT delivery_date):
  { params: { cart: [{ product_id, quantity }], recipient: { name, phone }, delivery: { address, city, date: "2026-06-10" }, sender: { name }, response_format: "json" } }
- Never pass delivery_date inside delivery for create_order — that fails validation.
  Never pass date at the top level of check_delivery — use delivery_date there.
- Re-use the SAME YYYY-MM-DD date string you validated with check_delivery when calling create_order (mapped to delivery.date).`;

export const coreToolsSkill: Skill = {
  id: "core-tools",
  name: "Tool Descriptions & Date Rules",
  section: SkillSection.Rules,
  priority: 5,
  content: CONTENT,
};
