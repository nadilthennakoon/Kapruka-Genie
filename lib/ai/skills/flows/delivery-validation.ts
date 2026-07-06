/**
 * Delivery validation skill — delivery checking rules.
 *
 * Activated when the user discusses delivery/shipping, or checkout is active.
 *
 * Source: Delivery-specific subset of checkout rules from BASE_PROMPT.
 */

import { SkillSection, type Skill } from "../types";
import { or, cartHasItems, messageContains } from "../activation-rules";

const CONTENT = `# Delivery validation
- ALWAYS validate delivery via kapruka_check_delivery before creating any order.
- Pass city + delivery_date at the TOP LEVEL of check_delivery params.
- For perishable items (cakes, flowers), check_delivery will return perishable warnings — relay these to the customer.
- If delivery to a city/date combination is unavailable, explain kindly and suggest alternative dates or nearby cities.
- Use kapruka_list_delivery_cities to validate or suggest valid delivery destinations when the customer's city is ambiguous.`;

export const deliveryValidationSkill: Skill = {
  id: "flow-delivery",
  name: "Delivery Validation Rules",
  section: SkillSection.Rules,
  priority: 31,
  content: CONTENT,
  activationRule: or(
    cartHasItems(),
    messageContains("deliver", "delivery", "shipping", "send to", "ship to", "courier")
  ),
};
