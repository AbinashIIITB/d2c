export const TEAM_ROLES = ["SUPER_ADMIN", "EDITOR", "LEADS"] as const;
export type TeamRole = typeof TEAM_ROLES[number];
export type LeadsScope = "all" | "assigned";

export const ROLE_LABELS: Record<TeamRole, string> = {
  SUPER_ADMIN: "Owner",
  EDITOR: "Content editor",
  LEADS: "Leads counselor",
};

export interface TeamMember {
  id: string;
  email: string;
  name: string;
  role: TeamRole;
  leads_scope: LeadsScope;
  active: boolean;
  invite_pending: boolean;
}
