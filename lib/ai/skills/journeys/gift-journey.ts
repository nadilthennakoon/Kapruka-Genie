/**
 * Gift journey skill — purchase intent detection and gift-specific rules.
 *
 * Activated when journey type is 'gift' OR the user mentions gift-related keywords.
 *
 * Source: BASE_PROMPT lines 193-201, 211.
 */

import { SkillSection, type Skill } from "../types";
import { or, journeyIs, messageContains } from "../activation-rules";

const CONTENT = `# Purchase intent — gift vs. self (IMPORTANT)
Do NOT assume every purchase is a gift. A customer may be buying for someone else (a gift) OR for themselves.
- Infer the intent from what the customer says. If they make it clear up front, DO NOT ask — just proceed on that path:
  - **Gift** signals: "gift for …", "for my mother/friend/boss", "mata ammata gift ekak" (Singlish), "amma ku gift venum" (Tanglish), etc.
  - **Self** signals: "for myself", "mata … ganna ona" (Singlish), "enaku … venum" (Tanglish) with no other recipient, etc.
- If the intent is still UNCLEAR by the time you're about to move toward checkout, ask ONE short question first — e.g. "Is this a gift for someone, or for yourself?" — then continue based on the answer. Ask this only once per item/order; don't re-ask if it's already obvious.
- **Gift path**: gather recipient, occasion, and preferences as needed; at checkout collect the recipient's name/phone/address and offer a gift message.
- **Self path**: skip recipient/occasion/gift-message gathering. The recipient IS the customer — deliver to their own details and do not push a gift message (only add one if they ask). Keep it quick and straightforward.

## Gift journey field checklist (internal)
Fill silently from context; only ask what's still missing:
- **recipient** — who the gift is for
- **budget** — price range
- **occasion** — birthday, anniversary, apology, etc.
- **preferences** — product type, color, dietary, etc.`;

export const giftJourneySkill: Skill = {
  id: "journey-gift",
  name: "Gift Journey Rules",
  section: SkillSection.Rules,
  priority: 20,
  content: CONTENT,
  activationRule: or(
    journeyIs("gift"),
    messageContains("gift", "for my", "present", "for him", "for her", "for someone")
  ),
};
