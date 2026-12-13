import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { supabaseAdmin, isSupabaseConfigured } from "./supabase";
import { TEAM_ROLES, type TeamMember } from "./team-types";

const deriveKey = promisify(scrypt);
const table = () => supabaseAdmin.from("d2c_team_members");
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export class TeamError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

function checkDatabase(error?: { code?: string } | null) {
  if (!isSupabaseConfigured || error?.code === "PGRST205" || error?.code === "42P01") {
    throw new TeamError("Apply the D2C team access migration in Supabase to manage team accounts.", 503);
  }
  if (error?.code === "23505") throw new TeamError("That email already belongs to a team member.", 409);
  if (error) throw new TeamError("Team storage is unavailable. Try again shortly.", 503);
}

interface TeamRow extends Omit<TeamMember, "invite_pending"> {
  session_version: string;
  password_hash: string | null;
}

function publicMember(row: TeamRow): TeamMember {
  return {
    id: row.id, email: row.email, name: row.name, role: row.role,
    leads_scope: row.leads_scope, active: row.active, invite_pending: !row.password_hash,
  };
}

const columns = "id,email,name,role,leads_scope,active,session_version,password_hash";

export async function getTeamMember(id: string) {
  checkDatabase();
  const { data, error } = await table().select(columns).eq("id", id).maybeSingle();
  checkDatabase(error);
  return data ? { ...publicMember(data as TeamRow), sessionVersion: data.session_version as string } : null;
}

export async function authenticateMember(email: string, password: string) {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await table().select(columns).eq("email", email.toLowerCase()).maybeSingle();
  checkDatabase(error);
  const row = data as TeamRow | null;
  const stored = row?.password_hash;
  const [salt, digest] = stored?.split(".") ?? ["0".repeat(32), "0".repeat(128)];
  const derived = await deriveKey(password, salt, 64) as Buffer;
  const expected = Buffer.from(digest, "hex");
  const valid = expected.length === derived.length && timingSafeEqual(expected, derived);
  return row?.active && stored && valid ? { ...publicMember(row), sessionVersion: row.session_version } : null;
}

export async function listTeamMembers() {
  checkDatabase();
  const { data, error } = await table().select(columns).order("name");
  checkDatabase(error);
  return (data as TeamRow[]).map(publicMember);
}

export async function listAssignedLeads(memberId?: string) {
  checkDatabase();
  const assignments = new Map<string, string>();
  let after = "";
  for (;;) {
    let query = supabaseAdmin.from("d2c_lead_assignments").select("lead_id,member_id").order("lead_id").limit(500);
    if (memberId) query = query.eq("member_id", memberId);
    if (after) query = query.gt("lead_id", after);
    const { data, error } = await query;
    checkDatabase(error);
    if (!data?.length) return assignments;
    for (const row of data) assignments.set(row.lead_id, row.member_id);
    after = data[data.length - 1].lead_id;
  }
}

export async function isLeadAssignedTo(leadId: string, memberId: string) {
  checkDatabase();
  const { data, error } = await supabaseAdmin.from("d2c_lead_assignments")
    .select("lead_id").eq("lead_id", leadId).eq("member_id", memberId).maybeSingle();
  checkDatabase(error);
  return Boolean(data);
}

export async function setLeadAssignee(leadId: string, memberId: string | null) {
  checkDatabase();
  const assignments = supabaseAdmin.from("d2c_lead_assignments");
  const { error } = await (memberId
    ? assignments.upsert({ lead_id: leadId, member_id: memberId }, { onConflict: "lead_id" })
    : assignments.delete().eq("lead_id", leadId));
  checkDatabase(error);
}

function memberPermissions(input: Record<string, unknown>) {
  const role = TEAM_ROLES.find((value) => value === input.role);
  if (!role) throw new TeamError("Choose a role.", 400);
  const leads_scope = input.leadsScope === "all" ? "all" : "assigned";
  return { role, leads_scope };
}

function inviteFields() {
  const token = randomBytes(32).toString("base64url");
  return {
    token,
    invite_hash: hashToken(token),
    invite_expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  };
}

export async function inviteMember(input: Record<string, unknown>) {
  checkDatabase();
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  if (!name || name.length > 80 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new TeamError("Enter a name and a valid email.", 400);
  }
  const { token, ...invite } = inviteFields();
  const { error } = await table().insert({ name, email, ...memberPermissions(input), ...invite });
  checkDatabase(error);
  return token;
}

export async function updateMember(id: string, input: Record<string, unknown>) {
  checkDatabase();
  const { token, ...invite } = inviteFields();
  const patch = input.resetInvite === true
    ? { ...invite, password_hash: null }
    : { ...memberPermissions(input), active: input.active === true };
  const { data, error } = await table().update({ ...patch, session_version: randomUUID() }).eq("id", id).select("id").maybeSingle();
  checkDatabase(error);
  if (!data) throw new TeamError("Team member could not be found.", 404);
  return input.resetInvite === true ? token : null;
}

export async function acceptInvite(token: unknown, password: unknown) {
  checkDatabase();
  if (typeof token !== "string" || !/^[\w-]{43}$/.test(token)) {
    throw new TeamError("This invite is invalid or expired.", 404);
  }
  if (typeof password !== "string" || password.length < 12 || password.length > 200) {
    throw new TeamError("Use a password between 12 and 200 characters.", 400);
  }

  const salt = randomBytes(16).toString("hex");
  const digest = await deriveKey(password, salt, 64) as Buffer;
  const { data, error } = await table().update({
    password_hash: `${salt}.${digest.toString("hex")}`,
    invite_hash: null,
    invite_expires_at: null,
    session_version: randomUUID(),
  })
    .eq("invite_hash", hashToken(token))
    .eq("active", true)
    .gt("invite_expires_at", new Date().toISOString())
    .select(columns)
    .maybeSingle();
  checkDatabase(error);
  if (!data) throw new TeamError("This invite is invalid, expired, or already used.", 404);
  return { ...publicMember(data as TeamRow), sessionVersion: data.session_version as string };
}
