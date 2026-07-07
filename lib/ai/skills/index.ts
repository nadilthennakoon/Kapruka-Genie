/**
 * Skill registry and activation engine.
 *
 * This is the central module that:
 *  1. Registers all skills from core/, journeys/, flows/, behavioral/, examples/
 *  2. Evaluates activation rules against the current context
 *  3. Composes activated skills into a single prompt string
 */

import type { ActivationContext, Skill } from "./types";
import { SkillSection } from "./types";

// -- Core skills (always active) -------------------------------------------
import { coreIdentitySkill } from "./core/identity";
import { coreToolsSkill } from "./core/tools";
import { languagePolicySkill } from "./core/language-policy";
import { tonePolicySkill } from "./core/tone-policy";
import { scopeBoundariesSkill } from "./core/scope-boundaries";

// -- Journey skills (conditional on ShoppingState) -------------------------
import { journeyAdvisorSkill } from "./journeys/journey-advisor";
import { giftJourneySkill } from "./journeys/gift-journey";
import { cakeJourneySkill } from "./journeys/cake-journey";
import { flowerJourneySkill } from "./journeys/flower-journey";

// -- Flow skills (context-triggered) ---------------------------------------
import { checkoutFlowSkill } from "./flows/checkout-flow";
import { deliveryValidationSkill } from "./flows/delivery-validation";
import { orderTrackingSkill } from "./flows/order-tracking";

// -- Behavioral skills (conditionally enhanced) ----------------------------
import { emotionalIntelligenceSkill } from "./behavioral/emotional-intelligence";
import { hiddenDecisionFrameworkSkill } from "./behavioral/hidden-decision-framework";
import { decisionLeadershipSkill } from "./behavioral/decision-leadership";
import { recommendationStrategySkill } from "./behavioral/recommendation-strategy";
import { conversationMemorySkill } from "./behavioral/conversation-memory";

// -- Examples skill (conditional on conversation phase) --------------------
import { behavioralExamplesSkill } from "./examples/behavioral-examples";

// ---------------------------------------------------------------------------
// Skill registry — all skills in the system
// ---------------------------------------------------------------------------

const ALL_SKILLS: Skill[] = [
  // Core (always active — no activationRule)
  coreIdentitySkill,
  coreToolsSkill,
  languagePolicySkill,
  tonePolicySkill,
  scopeBoundariesSkill,

  // Behavioral (always active — no activationRule)
  hiddenDecisionFrameworkSkill,
  decisionLeadershipSkill,

  // Behavioral (conditional)
  emotionalIntelligenceSkill,
  recommendationStrategySkill,
  conversationMemorySkill,

  // Journeys (conditional)
  journeyAdvisorSkill,
  giftJourneySkill,
  cakeJourneySkill,
  flowerJourneySkill,

  // Flows (conditional)
  checkoutFlowSkill,
  deliveryValidationSkill,
  orderTrackingSkill,

  // Examples (conditional on conversation phase)
  behavioralExamplesSkill,
];

// ---------------------------------------------------------------------------
// Section ordering for prompt composition
// ---------------------------------------------------------------------------

const SECTION_ORDER: SkillSection[] = [
  SkillSection.Personality,
  SkillSection.Rules,
  SkillSection.Examples,
  SkillSection.Context,
];

// ---------------------------------------------------------------------------
// Activation engine
// ---------------------------------------------------------------------------

/**
 * Evaluate all registered skills against the given context and return those
 * whose activation rules match (or that have no rule = always-on).
 */
export function activateSkills(ctx: ActivationContext): Skill[] {
  const active: Skill[] = [];

  for (const skill of ALL_SKILLS) {
    const shouldActivate =
      skill.activationRule == null || skill.activationRule(ctx);

    if (shouldActivate) {
      active.push(skill);

      // Also activate any sub-skills whose own rules match
      if (skill.subSkills) {
        for (const sub of skill.subSkills) {
          const subActive =
            sub.activationRule == null || sub.activationRule(ctx);
          if (subActive) {
            active.push(sub);
          }
        }
      }
    }
  }

  return active;
}

// ---------------------------------------------------------------------------
// Selective skill picker (subagent architecture)
// ---------------------------------------------------------------------------

/**
 * Select skills from the registry by explicit ID list.
 *
 * Used by `buildAgentSystemPrompt()` so each subagent can declare exactly
 * which skills it needs. Skills whose activation rule fails against the
 * current context are still included — the subagent has declared it wants
 * them regardless. Sub-skills of matched parents are included if their
 * own activation rule passes (or is absent).
 */
export function selectSkillsById(
  ids: string[],
  ctx: ActivationContext
): Skill[] {
  const idSet = new Set(ids);
  const selected: Skill[] = [];

  for (const skill of ALL_SKILLS) {
    if (idSet.has(skill.id)) {
      selected.push(skill);

      // Include sub-skills that pass their own activation rule
      if (skill.subSkills) {
        for (const sub of skill.subSkills) {
          if (idSet.has(sub.id)) {
            selected.push(sub);
          } else {
            const subActive =
              sub.activationRule == null || sub.activationRule(ctx);
            if (subActive) {
              selected.push(sub);
            }
          }
        }
      }
    }
  }

  return selected;
}

/**
 * Lightweight version — returns just the IDs for logging.
 */
export function getActiveSkillIds(ctx: ActivationContext): string[] {
  return activateSkills(ctx).map((s) => s.id);
}

// ---------------------------------------------------------------------------
// Prompt composer
// ---------------------------------------------------------------------------

/**
 * Compose activated skills into a single prompt string.
 *
 * Skills are grouped by section type (Personality → Rules → Examples → Context),
 * sorted by priority within each section, and concatenated with double newlines.
 */
export function composeSkillPrompt(
  skills: Skill[],
  ctx: ActivationContext
): string {
  // Group by section
  const groups = new Map<SkillSection, Skill[]>();
  for (const section of SECTION_ORDER) {
    groups.set(section, []);
  }
  for (const skill of skills) {
    const group = groups.get(skill.section);
    if (group) {
      group.push(skill);
    }
  }

  // Build prompt: section by section, sorted by priority
  const blocks: string[] = [];
  for (const section of SECTION_ORDER) {
    const group = groups.get(section) ?? [];
    if (group.length === 0) continue;

    // Sort by priority (lower = earlier)
    group.sort((a, b) => a.priority - b.priority);

    for (const skill of group) {
      const content =
        typeof skill.content === "function"
          ? skill.content(ctx)
          : skill.content;

      if (content.trim()) {
        blocks.push(content);
      }
    }
  }

  return blocks.join("\n\n");
}

// ---------------------------------------------------------------------------
// Validation (called once at module load to catch config errors early)
// ---------------------------------------------------------------------------

function validateSkills(): void {
  const ids = new Set<string>();
  for (const skill of ALL_SKILLS) {
    if (ids.has(skill.id)) {
      console.warn(
        `[skills] Duplicate skill ID detected: "${skill.id}". ` +
          "Only the first registration will be used."
      );
    }
    ids.add(skill.id);

    if (skill.subSkills) {
      for (const sub of skill.subSkills) {
        if (ids.has(sub.id)) {
          console.warn(
            `[skills] Duplicate sub-skill ID detected: "${sub.id}" ` +
              `(parent: "${skill.id}").`
          );
        }
        ids.add(sub.id);
      }
    }
  }
}

// Run validation on module load
validateSkills();
