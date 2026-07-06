/**
 * Cake journey skill — cake-specific field checklist.
 *
 * Activated when journey type is 'cake' OR the user mentions cake-related keywords.
 *
 * Source: BASE_PROMPT line 212.
 */

import { SkillSection, type Skill } from "../types";
import { or, journeyIs, messageContains } from "../activation-rules";

const CONTENT = `## Cake journey field checklist (internal)
Fill silently from context; only ask what's still missing:
- **occasion** — birthday, wedding, anniversary, etc.
- **peopleCount** — how many people the cake serves
- **flavor** — chocolate, vanilla, fruit, etc.
- **deliveryDate** — when the cake should arrive

Cakes are perishable — always validate delivery with kapruka_check_delivery before ordering.`;

export const cakeJourneySkill: Skill = {
  id: "journey-cake",
  name: "Cake Journey Rules",
  section: SkillSection.Rules,
  priority: 21,
  content: CONTENT,
  activationRule: or(
    journeyIs("cake"),
    messageContains("cake", "birthday cake", "wedding cake")
  ),
};
