/**
 * Skill system type definitions.
 *
 * Every skill declares its section type, priority within that section,
 * content (static or dynamic), and an optional activation rule.
 */

import type { ShoppingState } from "@/lib/types/shopping";

// ---------------------------------------------------------------------------
// Section types — determines grouping & ordering in the composed prompt
// ---------------------------------------------------------------------------

export enum SkillSection {
  /** Identity, personality, "how you think" */
  Personality = "personality",
  /** Behavioral rules, tool usage, policies */
  Rules = "rules",
  /** Behavioral examples (few-shot) */
  Examples = "examples",
  /** Dynamic contextual blocks (date, state, cache) */
  Context = "context",
}

// ---------------------------------------------------------------------------
// Activation context — everything a skill can inspect to decide activation
// ---------------------------------------------------------------------------

export interface ActivationContext {
  shoppingState?: Partial<ShoppingState>;
  /** Plain text of the most recent user message. */
  latestUserMessage?: string;
  /** Total number of messages in the conversation (all roles). */
  messageCount?: number;
}

// ---------------------------------------------------------------------------
// Activation rule — pure predicate over context
// ---------------------------------------------------------------------------

export type ActivationRule = (ctx: ActivationContext) => boolean;

// ---------------------------------------------------------------------------
// Skill — the atomic unit of prompt composition
// ---------------------------------------------------------------------------

export interface Skill {
  /** Unique identifier, e.g. "core-identity" or "journey-gift". */
  id: string;
  /** Human-readable name for logging / docs. */
  name: string;
  /** Which section this skill belongs to. */
  section: SkillSection;
  /** Sort order within its section (lower = earlier). */
  priority: number;
  /**
   * Prompt content — either a static string or a function that receives the
   * activation context and returns a string (for dynamic content).
   */
  content: string | ((ctx: ActivationContext) => string);
  /**
   * Optional activation rule. If omitted the skill is treated as always-on.
   * Core skills typically omit this.
   */
  activationRule?: ActivationRule;
  /**
   * Optional nested skills that are activated together with this parent when
   * the parent's rule matches. Sub-skills inherit the parent's activation
   * unless they declare their own rule.
   */
  subSkills?: Skill[];
}
