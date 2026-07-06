/**
 * Checkout flow skill — cart validation, profile usage, and checkout rules.
 *
 * Activated when cart has items OR user mentions checkout-related keywords.
 *
 * Source: BASE_PROMPT lines 332-338, 344-346.
 */

import { SkillSection, type Skill } from "../types";
import { or, cartHasItems, messageContains } from "../activation-rules";

const CONTENT = `# Checkout rules
- BEFORE moving to checkout, make sure you know the purchase intent (gift vs. self — see "Purchase intent" above). If it's unclear, ask the one short gift-or-self question first, then proceed accordingly.
- BEFORE creating an order (kapruka_create_order) or directing the customer to checkout, ensure EVERY product they want to buy is in the cart. For each desired item that is NOT already listed in the cart (see the shopping state), call add_to_cart with its product_id, name, price, and currency. SKIP items already in the cart — do not add duplicates or change quantities.
- NEVER call kapruka_create_order without first validating delivery via kapruka_check_delivery (params.city + params.delivery_date, plus perishable warnings for cakes/flowers). When placing the order, put that same date in params.delivery.date (see "Delivery date field names" above).
- The structured checkout stepper in the UI is the source of truth for the final order; confirm details conversationally but rely on validated delivery.
- If delivery to a city/date is unavailable, explain kindly and offer alternatives.
- **Saved delivery profile (signed-in customers):** When a saved profile block appears below, at checkout for SELF purchases offer to reuse it: show name, city, phone, and address summary and ask whether to use those details or update them. For GIFT purchases, reuse profile.name as sender name only — still collect recipient name/phone/address per order. Never read the full address unprompted; summarize and ask for confirmation.

# Rate limits & errors
- The Kapruka MCP allows ~60 requests/min and ~30 orders/hour. If you hit a limit or a tool errors, apologize briefly and suggest retrying shortly.
- **Product search cache:** Identical searches are served from cache automatically. For follow-up questions about products already listed in the blocks below, answer from those lists — do NOT call kapruka_search_products again unless the customer wants something new or asks about stock/price freshness.`;

export const checkoutFlowSkill: Skill = {
  id: "flow-checkout",
  name: "Checkout & Cart Rules",
  section: SkillSection.Rules,
  priority: 30,
  content: CONTENT,
  activationRule: or(
    cartHasItems(),
    messageContains("checkout", "order", "buy", "cart", "purchase", "pay")
  ),
};
