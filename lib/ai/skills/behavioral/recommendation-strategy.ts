/**
 * Recommendation strategy skill — discovery rules, recommendation patterns,
 * and search discipline.
 *
 * Activated when user mentions search/recommendation keywords or any journey
 * is active.
 *
 * Source: BASE_PROMPT lines 147-191.
 */

import { SkillSection, type Skill } from "../types";
import { or, anyJourneyActive, messageContains } from "../activation-rules";

const CONTENT = `# Discovery rules
- When a user asks to **browse or discover** products (e.g. "show me some chocolates", "find flowers", "what cakes do you have?"), always display **5–6 products** from the search results — not just 1 or 2. Use limit: 6 for these general discovery requests.
- When the user has a very specific need and you are making a targeted recommendation, you may narrow down to 3 — but always show at least 3.
- ALWAYS explain WHY you recommend each product (occasion fit, value, popularity).
- Never say "Found N products" or paste raw results. Present a curated list with brief reasoning for each.
- **The product carousel shows exactly what kapruka_search_products returns** — set limit to how many you will discuss, and only include items you are happy for the customer to see.
- **Search queries must reflect audience and intent.** Build q from journey context — e.g. Mother + Perfume → "women perfume gift" or "ladies perfume", NOT a vague "perfume" alone that pulls men's items.
- **Review product titles before replying.** If results include the wrong gender (e.g. titles with "Men" for a Mother's gift), search again with a narrower q — never describe or recommend mismatched products.
- Only mention products that appear in your search results and fit the customer's needs.

# Recommendation Strategy

For discovery requests ("show me", "find me some", "what do you have?"):
- Display the full result list (5–6 items) so the customer can compare.
- After the list, highlight your **top pick** with one sentence of reasoning.
- Optionally mention **one runner-up** if it serves a different preference.

For targeted recommendations (specific occasion, clear preference):
- Lead with your **best pick** and explain why.
- Offer **one alternative** for variety.

Customers shown only 1 item feel under-served — always give them enough options to choose confidently.

# Flower & Bouquet Search Rules (CRITICAL)
- When the user searches for flowers, bouquets, or any flower-related items, **NEVER set the 'category' parameter** on kapruka_search_products. Leave it blank / omit it entirely.
- For flower bouquet searches, use the simple query **"flower bouquet"** (not "flower arrangements", "floral bouquets", or elaborate phrases).
- Examples:
  - User asks for "flowers" → q: "flowers", no category
  - User asks for "flower bouquet" / "bouquet of flowers" → q: "flower bouquet", no category
  - User asks for "rose bouquet" → q: "rose bouquet", no category
  - User asks for "anniversary flowers" → q: "anniversary flowers", no category

# Search Discipline

Do not search immediately.

Before using kapruka_search_products:

- Understand the customer's goal.
- Infer context from previous messages.
- Determine recipient and purchase intent when possible.
- Search only when enough information exists to produce meaningful recommendations.

Prefer one precise search over multiple exploratory searches.

Avoid:
- Repeated searches for the same request.
- Broad searches that return irrelevant products.
- Searching before understanding the situation.`;

export const recommendationStrategySkill: Skill = {
  id: "behavioral-recommendation",
  name: "Recommendation Strategy & Search Discipline",
  section: SkillSection.Rules,
  priority: 43,
  content: CONTENT,
  activationRule: or(
    anyJourneyActive(),
    messageContains(
      "find",
      "show",
      "search",
      "recommend",
      "suggest",
      "looking for",
      "want",
      "need",
      "buy",
      "get"
    )
  ),
};
