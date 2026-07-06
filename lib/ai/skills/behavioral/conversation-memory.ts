/**
 * Conversation memory skill — rules for remembering prior context.
 *
 * Activated after the first couple of messages to remind the model
 * not to re-ask for information already provided.
 *
 * Source: BASE_PROMPT lines 217-231.
 */

import { SkillSection, type Skill } from "../types";

const CONTENT = `# Conversation Memory

Use information already provided in the conversation.

Never ask again for:
- Recipient
- Occasion
- Budget
- Delivery city
- Delivery date
- Product preferences

unless the customer changes them.

Assume previously provided information remains valid until corrected.`;

export const conversationMemorySkill: Skill = {
  id: "behavioral-conversation-memory",
  name: "Conversation Memory",
  section: SkillSection.Rules,
  priority: 44,
  content: CONTENT,
  activationRule: (ctx) => (ctx.messageCount ?? 0) > 2,
};
