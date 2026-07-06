# Agent Skills System

The skills system replaces the monolithic `BASE_PROMPT` constant with a modular architecture that loads only the prompt sections relevant to each request.

## Architecture

```
lib/ai/skills/
├── index.ts                    # Skill registry & activation engine
├── types.ts                    # Skill interfaces & section types
├── activation-rules.ts         # Reusable activation rule factories
├── core/
│   ├── identity.ts             # Core identity & personality (always-on)
│   ├── tools.ts                # Tool descriptions (always-on)
│   ├── language-policy.ts      # Language rules (always-on)
│   ├── tone-policy.ts          # Tone rules (always-on)
│   └── scope-boundaries.ts     # Out-of-scope handling (always-on)
├── journeys/
│   ├── journey-advisor.ts      # Shared journey preamble (any journey active)
│   ├── gift-journey.ts         # Gift journey rules (journey=gift OR keywords)
│   ├── cake-journey.ts         # Cake journey rules (journey=cake OR keywords)
│   └── flower-journey.ts       # Flower journey rules (journey=flower OR keywords)
├── flows/
│   ├── checkout-flow.ts        # Checkout & cart rules (cart has items OR keywords)
│   ├── delivery-validation.ts  # Delivery checking (delivery keywords OR cart)
│   └── order-tracking.ts       # Order tracking (tracking keywords)
├── behavioral/
│   ├── emotional-intelligence.ts   # Emotion framework (emotional keywords)
│   ├── hidden-decision-framework.ts # Internal reasoning (always-on)
│   ├── decision-leadership.ts      # Decision guidance (always-on)
│   ├── recommendation-strategy.ts  # Search & discovery (journey OR shopping keywords)
│   └── conversation-memory.ts      # Memory rules (after first 2 messages)
└── examples/
    └── behavioral-examples.ts  # Few-shot examples (first 3 conversation turns)
```

## How It Works

### Activation Flow

1. **Build context**: `ActivationContext` is created from `ShoppingState`, latest user message text, and message count.
2. **Evaluate skills**: Each registered skill's `activationRule` is tested against the context.
3. **Compose prompt**: Activated skills are grouped by section type, sorted by priority, and concatenated.
4. **Append dynamics**: Date, shopping state, profile, and cache blocks are appended (unchanged from before).

### Section Types & Priority

Skills declare a `section` that controls grouping and ordering in the final prompt:

| Section | Description | Priority Range |
|---------|-------------|----------------|
| `Personality` | Identity, personality, "how you think" | 1-9 |
| `Rules` | Behavioral rules, policies, tool usage | 2-99 |
| `Examples` | Few-shot behavioral examples | 100+ |
| `Context` | Dynamic contextual blocks | 200+ |

Within each section, skills are sorted by `priority` (lower = earlier).

### Activation Categories

| Category | Condition | Examples |
|----------|-----------|----------|
| **Always-on** | No `activationRule` | identity, tools, language, tone, scope, hidden-decision, decision-leadership |
| **Journey-based** | `shoppingState.journey.type` matches | gift-journey, cake-journey, flower-journey |
| **Keyword-triggered** | Latest message contains pattern | checkout-flow, delivery, tracking, emotional-intelligence |
| **Phase-based** | Message count threshold | conversation-memory (>2), behavioral-examples (≤3) |
| **State-based** | Cart/state inspection | checkout-flow (cart has items) |

## Creating a New Skill

### 1. Create the skill file

```typescript
// lib/ai/skills/behavioral/my-new-skill.ts

import { SkillSection, type Skill } from "../types";
import { messageContains } from "../activation-rules";

const CONTENT = `# My New Skill Rules
- Rule 1
- Rule 2`;

export const myNewSkill: Skill = {
  id: "behavioral-my-new",        // Unique ID
  name: "My New Skill",           // Human-readable name
  section: SkillSection.Rules,    // Section type
  priority: 50,                   // Sort order within section
  content: CONTENT,               // Prompt content
  activationRule: messageContains("trigger-word"),  // Optional
};
```

### 2. Register in the skill registry

Add the import and entry to `lib/ai/skills/index.ts`:

```typescript
import { myNewSkill } from "./behavioral/my-new-skill";

const ALL_SKILLS: Skill[] = [
  // ... existing skills
  myNewSkill,
];
```

### 3. Activation Rules

Use the factories in `activation-rules.ts`:

```typescript
import { or, journeyIs, messageContains, cartHasItems } from "../activation-rules";

// Journey match
activationRule: journeyIs("gift")

// Keyword match
activationRule: messageContains("checkout", "buy", "order")

// Combined
activationRule: or(cartHasItems(), messageContains("checkout"))

// Always-on: omit activationRule entirely
```

## Token Savings

| Scenario | Before | After | Savings |
|----------|--------|-------|---------|
| New conversation | ~15,000 chars | ~8,500 chars | ~43% |
| Gift journey + cart | ~15,000 chars | ~11,000 chars | ~27% |
| Order tracking only | ~15,000 chars | ~6,500 chars | ~57% |
| Average across scenarios | ~15,000 chars | ~9,000 chars | ~40% |

## Debugging

Active skills are logged on every request:

```
[api/chat] Skills activated { skillCount: 9, activeSkills: ["core-identity", "core-tools", ...] }
```

Check server logs to verify which skills activated for a given conversation.
