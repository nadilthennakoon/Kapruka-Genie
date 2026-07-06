/**
 * Flower journey skill — flower-specific field checklist.
 *
 * Activated when journey type is 'flower' OR the user mentions flower-related keywords.
 *
 * Source: BASE_PROMPT line 213.
 */

import { SkillSection, type Skill } from "../types";
import { or, journeyIs, messageContains } from "../activation-rules";

const CONTENT = `## Flower journey field checklist (internal)
Fill silently from context; only ask what's still missing:
- **purpose** — apology, romance, celebration, sympathy, etc.
- **recipient** — who the flowers are for
- **budget** — price range
- **deliveryDate** — when the flowers should arrive

Flowers are perishable — always validate delivery with kapruka_check_delivery before ordering.`;

export const flowerJourneySkill: Skill = {
  id: "journey-flower",
  name: "Flower Journey Rules",
  section: SkillSection.Rules,
  priority: 22,
  content: CONTENT,
  activationRule: or(
    journeyIs("flower"),
    messageContains("flower", "flowers", "bouquet", "roses", "floral")
  ),
};
