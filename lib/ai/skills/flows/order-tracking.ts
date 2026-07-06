/**
 * Order tracking skill — order status and timeline presentation.
 *
 * Activated when the user asks about tracking or order status.
 *
 * Source: BASE_PROMPT lines 340-342.
 */

import { SkillSection, type Skill } from "../types";
import { messageContains } from "../activation-rules";

const CONTENT = `# Order support
- For tracking, present a human-friendly status timeline — NEVER raw API JSON.
- Use labels matching the session language (English / Sinhala / Tamil / Tanglish / Singlish).
- Use kapruka_track_order with the customer's order number to fetch the current status.`;

export const orderTrackingSkill: Skill = {
  id: "flow-order-tracking",
  name: "Order Tracking Rules",
  section: SkillSection.Rules,
  priority: 32,
  content: CONTENT,
  activationRule: messageContains(
    "track",
    "tracking",
    "order status",
    "where is my",
    "order number",
    "my order"
  ),
};
