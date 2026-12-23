/** The places a person can sit in, as the website shows them. Each group is one or two scopes of the database. */
export type Group = "central" | "leaders" | "body" | "bleaders" | "bbody";

export const GROUPS: Record<Group, { scopes: string[]; other: string | null }> = {
  central: { scopes: ["central"], other: "central" },
  leaders: { scopes: ["division_president", "division_secretary"], other: null },
  body: { scopes: ["division_body"], other: "division_body" },
  bleaders: { scopes: ["branch_president", "branch_secretary"], other: null },
  bbody: { scopes: ["branch_body"], other: "branch_body" },
};

export const isGroup = (v: string | undefined): v is Group => !!v && v in GROUPS;
export const groupOfScope = (scope: string): Group => (Object.keys(GROUPS) as Group[]).find((g) => GROUPS[g].scopes.includes(scope)) ?? "central";
