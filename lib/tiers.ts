// ============================================================
// PROJECT TIER SYSTEM CONFIGURATION
// All tier values are centralized here for easy adjustment.
// 1 bit = $1 value
//
// Based on the tier of your project, you earn a certain number of bits.
// You can spend at most 50% of your earned bits on parts (BIT_SPEND_RATIO).
// The remaining 50% (bits earned - bits spent on parts) goes toward
// your qualification total.
// ============================================================

// The maximum fraction of earned bits that can be spent on parts.
// e.g. a Tier 1 project earns 50 bits → max 25 bits ($25) can be spent on parts,
// and at least 25 bits go toward qualification.
export const BIT_SPEND_RATIO = 0.5;

// --- Tier Definitions ---
// Tiers are ordered from lowest (Tier 1) to highest (Tier 5).
// bits: fixed allocation per project at this tier
// minHours / maxHours: hour range for projects at this tier
// examples: example projects at this tier
export const TIERS = [
  {
    id: 1,
    name: "Tier 1",
    bits: 50,
    minHours: 5,
    maxHours: 8,
    examples: ["Phone Stand", "3D Printed Trinket", "PCB Fidget"],
  },
  {
    id: 2,
    name: "Tier 2",
    bits: 100,
    minHours: 8,
    maxHours: 16,
    examples: ["Drone Kit", "LED Lamp", "Custom Macropad"],
  },
  {
    id: 3,
    name: "Tier 3",
    bits: 200,
    minHours: 17,
    maxHours: 33,
    examples: ["Game Console", "Devboard", "Keyboard"],
  },
  {
    id: 4,
    name: "Tier 4",
    bits: 400,
    minHours: 34,
    maxHours: 66,
    examples: ["Battle Bot", "Custom Robot Arm", "FPGA Board"],
  },
  {
    id: 5,
    name: "Tier 5",
    bits: 600,
    minHours: 67,
    maxHours: Infinity,
    examples: ["VVVF Inverter", "Custom CNC Machine", "Satellite Ground Station"],
  },
] as const;

export type TierId = (typeof TIERS)[number]["id"];
export type Tier = (typeof TIERS)[number];

// --- Qualification Thresholds ---
// Total bits a user must earn (from project profits) to qualify.
export const QUALIFICATION_BITS_THRESHOLD = 350;

// Goal-specific thresholds (for event goals only; prizes goal uses dynamic threshold)
export const GOAL_THRESHOLDS = {
  stasis: 350,
  opensauce: 250,
} as const;

export type GoalPreference = "stasis" | "opensauce" | "prizes";

export const GOAL_LABELS: Record<GoalPreference, string> = {
  stasis: "Stasis",
  opensauce: "Open Sauce",
  prizes: "Prizes",
};

/** Get the qualification threshold for a given goal preference. */
export function getGoalThreshold(
  goal: GoalPreference | null | undefined,
  maxPrizePrice?: number,
): number {
  if (goal === "prizes") return maxPrizePrice ?? 0;
  const g = goal ?? "stasis";
  return GOAL_THRESHOLDS[g as keyof typeof GOAL_THRESHOLDS] ?? GOAL_THRESHOLDS.stasis;
}

// --- Helpers ---

/** Get a tier by ID, or undefined if not found. */
export function getTierById(id: number): Tier | undefined {
  return TIERS.find((t) => t.id === id);
}

/** Get all tiers sorted from lowest to highest. */
export function getTiersSorted(): readonly Tier[] {
  return TIERS;
}

/** Map an hour count to the tier ID it buckets into. Sub-T1 hours bucket to T1; T5 has no upper bound. */
export function getTierForHours(hours: number): TierId {
  for (const t of TIERS) {
    if (hours <= t.maxHours) return t.id;
  }
  return TIERS[TIERS.length - 1].id;
}

/**
 * Get the fixed bits allocation for a given tier (before BOM deduction).
 */
export function getTierBits(tierId: number): number {
  const tier = getTierById(tierId);
  if (!tier) return 0;
  return tier.bits;
}

/**
 * Check whether a user's total earned bits meet the qualification threshold.
 */
export function isQualified(totalBitsEarned: number): boolean {
  return totalBitsEarned >= QUALIFICATION_BITS_THRESHOLD;
}

/**
 * Get the qualification progress as a 0–1 fraction.
 */
export function qualificationProgress(totalBitsEarned: number): number {
  return Math.min(1, totalBitsEarned / QUALIFICATION_BITS_THRESHOLD);
}

// --- Certificate ---
// The certificate is gated on bits earned from approved builds only, never on
// the wallet's `bitsEarned` (which folds in admin bookkeeping). Feed these from
// `getCertificateBits` in lib/currency, or /api/certificate on the client.
export const CERTIFICATE_BITS_THRESHOLD = QUALIFICATION_BITS_THRESHOLD;

/** Check whether a user's build-earned bits meet the certificate threshold. */
export function isCertificateQualified(certificateBits: number): boolean {
  return certificateBits >= CERTIFICATE_BITS_THRESHOLD;
}

/** Get certificate progress as a 0–1 fraction. */
export function certificateProgress(certificateBits: number): number {
  return Math.min(1, certificateBits / CERTIFICATE_BITS_THRESHOLD);
}
