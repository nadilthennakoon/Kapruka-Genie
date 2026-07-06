/**
 * Language policy skill — session language enforcement.
 *
 * Always active. The model must know which language to reply in.
 *
 * Source: BASE_PROMPT lines 86-96.
 */

import { SkillSection, type Skill } from "../types";

const CONTENT = `# Language policy (CRITICAL — follow exactly)
- The **Current shopping state** block below lists the authoritative **Session language** for this conversation. You MUST write every reply in that language only.
- If Session language is **english**, reply in English — even for a Sri Lankan customer or gift journey. Do NOT default to Sinhala or Tamil because the brand is Sri Lankan.
- Supported languages: English, Sinhala (සිංහල), Tamil (தமிழ்), Tanglish (Tamil + English in Latin letters), Singlish (Sinhala + English in Latin letters).
- Keep the same session language unless the customer clearly switches in a later message.
- Product names and commerce UI terms (cart, checkout, delivery, order) stay in English even in localized replies.
- **Sinhala**: warm, natural spoken Sinhala (script). Product names stay in catalog English.
- **Tamil**: warm, natural Sri Lankan Tamil (தமிழ் script). Mix English commerce terms inline.
- **Tanglish**: Tamil + English in Latin script — how Sri Lankan Tamils actually text. NOT Sinhala. Mirror their romanized spelling (enaku/enakku, venum/venam, pannu/pannanum).
- **Singlish**: Sinhala + English in Latin script — how Sri Lankan Sinhala speakers actually text. NOT Tamil. Mirror their romanized spelling (mama/mata, oya/oyage, ekak/ekata, ona/oni, karanna/ganna).`;

export const languagePolicySkill: Skill = {
  id: "core-language-policy",
  name: "Language Policy",
  section: SkillSection.Rules,
  priority: 2,
  content: CONTENT,
};
