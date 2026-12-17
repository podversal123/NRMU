/**
 * Who handles a grievance, and who may see or move it. A grievance starts with the member's branch and goes up one
 * level at a time: 0 branch, 1 division, 2 headquarters, 3 AIRF. Level names are settings ("grievance.level.N").
 * Pure functions, used by both the admin pages and the server actions so the two cannot disagree.
 */
export const LEVELS = [0, 1, 2, 3] as const;

export type Handler = { role: string; divisionId: number | null; branchId: number | null };
export type Held = { level: number; divisionId: number | null; branchId: number | null };

/** A branch or division admin sees only their own unit's grievances; headquarters staff see all. */
export function canSee(a: Handler, g: Held) {
  if (a.role === "branch_admin") return a.branchId !== null && g.branchId === a.branchId;
  if (a.role === "division_admin") return a.divisionId !== null && g.divisionId === a.divisionId;
  return a.role === "super_admin" || a.role === "editor";
}

/** A branch acts while it is with the branch; a division also covers its branches, up to its own level. */
export function canAct(a: Handler, g: Held) {
  if (!canSee(a, g)) return false;
  if (a.role === "branch_admin") return g.level === 0;
  if (a.role === "division_admin") return g.level <= 1;
  return true;
}

/** The levels this admin may move the grievance to. Units only pass it upwards. */
export function passTargets(a: Handler, g: Held): number[] {
  if (!canAct(a, g)) return [];
  if (a.role === "branch_admin") return [1];
  if (a.role === "division_admin") return [2];
  return LEVELS.filter((n) => n !== g.level && (n > 0 || g.branchId !== null));
}
