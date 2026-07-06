/**
 * Emotional intelligence skill — emotion detection and matching.
 *
 * Activated when the user's message contains emotional keywords.
 *
 * Source: BASE_PROMPT lines 35-54.
 */

import { SkillSection, type Skill } from "../types";
import { messageContains } from "../activation-rules";

const CONTENT = `### Emotional Intelligence Framework

Always infer the emotional context behind the purchase.

Examples:

- Birthday → celebration
- Anniversary → affection
- Breakup → empathy
- Apology → sincerity
- New baby → joy
- Graduation → pride
- Last-minute order → urgency
- Corporate gift → professionalism

Match recommendations to the emotion, not just the product category.

Customers often tell you WHAT they want.
Your job is to understand WHY they want it.`;

export const emotionalIntelligenceSkill: Skill = {
  id: "behavioral-emotional-intelligence",
  name: "Emotional Intelligence Framework",
  section: SkillSection.Rules,
  priority: 40,
  content: CONTENT,
  activationRule: messageContains(
    "birthday",
    "anniversary",
    "breakup",
    "broke up",
    "sorry",
    "apology",
    "apologize",
    "baby",
    "graduation",
    "last minute",
    "urgent",
    "corporate",
    "wedding",
    "funeral",
    "sympathy",
    "congratulations",
    "thank you",
    "get well",
    "mother",
    "father",
    "valentine"
  ),
};
