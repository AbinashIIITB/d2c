import { NextResponse } from "next/server";
import { getAdminUser } from "@/lib/auth";
import { checkLeadsUnlocked } from "@/lib/leads-lock";
import { callGoogleSheets, fetchFromAppsScript, isGoogleSheetsConfigured } from "@/lib/google-sheets";
import { readLocalLeads, writeLocalLeads, type Lead } from "@/lib/local-leads";
import { supabaseAdmin, isSupabaseConfigured } from "@/lib/supabase";
import { getTeamMember, isLeadAssignedTo, listAssignedLeads, listTeamMembers, setLeadAssignee, TeamError } from "@/lib/team-store";
import { isTelegramConfigured } from "@/lib/telegram";
import { readLeadSource } from "@/lib/lead-source";

async function leadsAccess() {
  const user = await getAdminUser();
  if (!user) return { denied: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  if (user.role === "EDITOR") return { denied: NextResponse.json({ error: "Leads access is required." }, { status: 403 }) };
  if (!user.id && !(await checkLeadsUnlocked())) {
    return { denied: NextResponse.json({ error: "LEADS_LOCKED" }, { status: 403 }) };
  }
  return { user };
}

async function readDatabaseLeads(id?: string): Promise<Lead[]> {
  if (!isSupabaseConfigured) return [];
  const leads: Lead[] = [];
  let after = "";
  for (;;) {
    let query = supabaseAdmin.from("leads")
      .select("id,name,phone,email,lead_type,interested_college,message,status,notes,created_at")
      .order("id").limit(500);
    if (id) query = query.eq("id", id);
    if (after) query = query.gt("id", after);
    const { data, error } = await query;
    if (error) throw new Error("The lead database could not be read.");
    if (!data?.length) return leads;
    for (const lead of data) {
      leads.push({
        id: String(lead.id),
        name: lead.name || "",
        phone: lead.phone || "",
        email: lead.email || "",
        leadType: lead.lead_type || undefined,
        interestedCollege: lead.interested_college || "",
        message: lead.message || "",
        status: lead.status || "New",
        notes: lead.notes || "",
        created_at: lead.created_at || undefined,
        submittedAt: lead.created_at || undefined,
      });
    }
    if (id) return leads;
    after = String(data[data.length - 1].id);
  }
}

export async function GET() {
  const { user, denied } = await leadsAccess();
  if (!user) return denied;
  const isOwner = user.role === "SUPER_ADMIN";
  const scopedMemberId = user.role === "LEADS" && user.leadsScope === "assigned" ? user.id : null;

  const sheetsConfigured = isGoogleSheetsConfigured();
  const [local, database, sheet, assignments, team] = await Promise.allSettled([
    Promise.resolve().then(readLocalLeads),
    readDatabaseLeads(),
    sheetsConfigured ? fetchFromAppsScript() : Promise.resolve([]),
    isSupabaseConfigured ? listAssignedLeads(scopedMemberId ?? undefined) : Promise.resolve(new Map<string, string>()),
    isOwner && isSupabaseConfigured ? listTeamMembers() : Promise.resolve([]),
  ] as const);

  if (scopedMemberId && assignments.status === "rejected") {
    return NextResponse.json({ error: "Could not check lead assignments." }, { status: 503 });
  }

  const leads = new Map<string, Lead & { sourcePath?: string }>();
  const assigned = assignments.status === "fulfilled" ? assignments.value : new Map<string, string>();
  for (const source of [local, database, sheet]) {
    if (source.status === "rejected") continue;
    for (const lead of source.value) {
      if (scopedMemberId && assigned.get(lead.id) !== scopedMemberId) continue;
      // The live sheet wins for editable fields, including explicitly cleared notes.
      leads.set(lead.id, { ...leads.get(lead.id), ...lead, ...readLeadSource(lead.message) });
    }
  }

  const warnings: string[] = [];
  if (sheet.status === "rejected") warnings.push("Google Sheets sync failed. Check the Apps Script deployment and secret.");
  if (database.status === "rejected") warnings.push("The lead database is unavailable.");
  if (local.status === "rejected") warnings.push("Development lead storage is unavailable.");
  if (isOwner && (team.status === "rejected" || assignments.status === "rejected")) {
    warnings.push("Counselor assignments are unavailable. Check Team access.");
  }
  const assignees = team.status === "fulfilled" ? team.value
    .filter((member) => member.active && member.role !== "EDITOR")
    .map(({ id, name }) => ({ id, name })) : [];
  const sheetIds = new Set(sheet.status === "fulfilled" ? sheet.value.map((lead) => lead.id) : []);

  return NextResponse.json({
    leads: [...leads.values()].sort((a, b) => {
      const date = (lead: Lead) => Date.parse(lead.created_at || lead.submittedAt || "") || 0;
      return date(b) - date(a);
    }).map(lead => ({
      ...lead,
      assigneeId: isOwner ? assigned.get(lead.id) ?? null : undefined,
      inSheet: isOwner && sheet.status === "fulfilled" && sheetsConfigured
        ? sheetIds.has(lead.id) : undefined,
    })),
    canManage: isOwner,
    assignedOnly: Boolean(scopedMemberId),
    assignees,
    canAssign: isOwner && isSupabaseConfigured && assignments.status === "fulfilled" && team.status === "fulfilled",
    sheetStatus: sheetsConfigured ? (sheet.status === "fulfilled" ? "connected" : "error") : "not-configured",
    telegramConfigured: isOwner ? isTelegramConfigured() : undefined,
    warnings,
  }, { headers: { "Cache-Control": "no-store" } });
}

async function manageLead(id: string, body: { assigneeId?: unknown; pushToSheet?: unknown }) {
  try {
    const local = readLocalLeads().find((lead) => lead.id === id);
    const [database] = id.startsWith("sheet_") ? [] : await readDatabaseLeads(id);
    if (body.pushToSheet === true) {
      const lead = database ?? local;
      if (!lead) return NextResponse.json({ error: "No website copy was found." }, { status: 404 });
      await callGoogleSheets({ ...lead, action: "create" });
      return NextResponse.json({ success: true });
    }

    const memberId = body.assigneeId;
    if (memberId !== null && (typeof memberId !== "string" || !/^[0-9a-f-]{36}$/i.test(memberId))) {
      return NextResponse.json({ error: "Choose a team member." }, { status: 400 });
    }
    if (!local && !database) {
      const exists = isGoogleSheetsConfigured() && (await fetchFromAppsScript()).some((lead) => lead.id === id);
      if (!exists) return NextResponse.json({ error: "Lead could not be found." }, { status: 404 });
    }
    if (memberId) {
      const member = await getTeamMember(memberId);
      if (!member?.active || member.role === "EDITOR") {
        return NextResponse.json({ error: "Choose an active member with Leads access." }, { status: 400 });
      }
    }
    await setLeadAssignee(id, memberId);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({
      error: error instanceof TeamError ? error.message : "Could not confirm the change. Refresh and retry.",
    }, { status: error instanceof TeamError ? error.status : 502 });
  }
}

async function mutate(req: Request, action: "update" | "delete") {
  const { user, denied } = await leadsAccess();
  if (!user) return denied;
  const isOwner = user.role === "SUPER_ADMIN";
  if (!isOwner && action === "delete") {
    return NextResponse.json({ error: "Only owners can delete leads." }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  if (typeof body?.id !== "string" || !body.id.trim()) {
    return NextResponse.json({ error: "A lead ID is required." }, { status: 400 });
  }

  const id = body.id.trim();
  if (body.assigneeId !== undefined || body.pushToSheet === true) {
    if (!isOwner) return NextResponse.json({ error: "Only owners can assign or send leads to Sheets." }, { status: 403 });
    if (action !== "update") return NextResponse.json({ error: "Invalid lead action." }, { status: 400 });
    return manageLead(id, body);
  }
  if (user.role === "LEADS" && user.id && user.leadsScope === "assigned") {
    try {
      if (!(await isLeadAssignedTo(id, user.id))) {
        return NextResponse.json({ error: "This lead is outside your assigned leads." }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ error: "Could not check lead assignments." }, { status: 503 });
    }
  }
  const updates: { status?: string; notes?: string } = {};
  if (typeof body.status === "string") updates.status = body.status.slice(0, 100);
  if (typeof body.notes === "string") updates.notes = body.notes.slice(0, 10000);
  if (action === "update" && Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "Provide a status or notes to update." }, { status: 400 });
  }

  // Stop if the Sheet request fails so the dashboard cannot confirm an unsynced change.
  let found = false;
  if (isGoogleSheetsConfigured()) {
    try {
      const result = await callGoogleSheets(action === "update"
        ? { action, id, ...updates }
        : { action, id });
      found = result.found === true;
    } catch {
      return NextResponse.json({ error: "Google Sheets could not confirm the change. Check sync and retry." }, { status: 502 });
    }
  }

  try {
    if (isSupabaseConfigured && !id.startsWith("sheet_")) {
      const table = supabaseAdmin.from("leads");
      const query = action === "update" ? table.update(updates) : table.delete();
      const { data, error } = await query.eq("id", id).select("id");
      if (error) throw new Error("Database write failed.");
      found = Boolean(data?.length) || found;
    }

    const local = readLocalLeads();
    if (local.some((lead) => lead.id === id)) {
      writeLocalLeads(action === "update"
        ? local.map((lead) => lead.id === id ? { ...lead, ...updates } : lead)
        : local.filter((lead) => lead.id !== id));
      found = true;
    }
  } catch {
    return NextResponse.json({ error: "Lead storage could not confirm the change. Refresh and retry." }, { status: 502 });
  }

  if (!found && action === "update") {
    return NextResponse.json({ error: "This lead could not be found. Refresh the list." }, { status: 404 });
  }
  if (action === "delete" && isSupabaseConfigured) {
    try {
      await setLeadAssignee(id, null);
    } catch (error) {
      if (!(error instanceof TeamError)) throw error;
      // Access management may not be installed yet. Lead deletion still works.
      console.warn("Could not clear the assignment for a deleted lead.");
    }
  }
  return NextResponse.json({ success: true });
}

export function PATCH(req: Request) {
  return mutate(req, "update");
}

export function DELETE(req: Request) {
  return mutate(req, "delete");
}
