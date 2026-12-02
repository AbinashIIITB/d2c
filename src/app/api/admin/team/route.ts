import { NextResponse } from "next/server";
import { getAdminUser } from "@/lib/auth";
import { inviteMember, listTeamMembers, TeamError, updateMember } from "@/lib/team-store";

async function manageTeam(req?: Request) {
  const user = await getAdminUser();
  if (!user) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  if (user.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Only owners can manage the team." }, { status: 403 });
  }

  try {
    if (!req) return NextResponse.json({ members: await listTeamMembers() });
    const input = await req.json().catch(() => null);
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      throw new TeamError("Invalid request.", 400);
    }

    if (req.method === "POST") return NextResponse.json({ token: await inviteMember(input) }, { status: 201 });
    if (typeof input.id !== "string" || !/^[0-9a-f-]{36}$/i.test(input.id)) {
      throw new TeamError("Choose a team member.", 400);
    }
    if (input.id === user.id) throw new TeamError("Ask another owner to change your own access.", 400);
    if (!input.resetInvite && typeof input.active !== "boolean") throw new TeamError("Choose an account status.", 400);
    return NextResponse.json({ token: await updateMember(input.id, input) });
  } catch (error) {
    if (error instanceof TeamError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Could not manage team access." }, { status: 500 });
  }
}

export function GET() { return manageTeam(); }
export function POST(req: Request) { return manageTeam(req); }
export function PATCH(req: Request) { return manageTeam(req); }
