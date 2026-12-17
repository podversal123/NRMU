/** The four kinds of admin, as they are named on screen, with what each one looks after. */
export const ROLE_INFO = [
  { role: "super_admin", label: "Super admin", scope: "The whole website and all admins" },
  { role: "editor", label: "Admin", scope: "Orders, pages, office bearers, grievances" },
  { role: "division_admin", label: "Division admin", scope: "One division's people and grievances" },
  { role: "branch_admin", label: "Branch admin", scope: "One branch's grievances" },
] as const;

export const roleLabel = (role: string) => ROLE_INFO.find((r) => r.role === role)?.label ?? role;
