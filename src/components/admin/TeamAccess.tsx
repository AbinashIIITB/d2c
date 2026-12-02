"use client";

import { useEffect, useState } from "react";
import { Copy, UserPlus } from "lucide-react";
import { btnGhost, btnPrimary, inputCls } from "@/components/admin/cms/ui";
import { ROLE_LABELS, TEAM_ROLES, type LeadsScope, type TeamMember, type TeamRole } from "@/lib/team-types";

async function requestTeam(method = "GET", body?: object) {
  const response = await fetch("/api/admin/team", {
    method, cache: "no-store",
    ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Could not load team access.");
  return data as { members: TeamMember[]; token?: string };
}

function RoleFields({ role, scope, onRole, onScope }: {
  role: TeamRole;
  scope: LeadsScope;
  onRole: (role: TeamRole) => void;
  onScope: (scope: LeadsScope) => void;
}) {
  return (
    <>
      <label className="block space-y-1 text-xs font-semibold">
        <span>Role</span>
        <select className={inputCls} value={role} onChange={(event) => onRole(event.target.value as TeamRole)}>
          {TEAM_ROLES.map(value => <option key={value} value={value}>{ROLE_LABELS[value]}</option>)}
        </select>
      </label>
      {role === "LEADS" && (
        <label className="block space-y-1 text-xs font-semibold">
          <span>Leads access</span>
          <select className={inputCls} value={scope} onChange={(event) => onScope(event.target.value as LeadsScope)}>
            <option value="assigned">Assigned leads</option>
            <option value="all">All leads</option>
          </select>
        </label>
      )}
    </>
  );
}

function MemberRow({ member, busy, onSave }: {
  member: TeamMember;
  busy: boolean;
  onSave: (patch: object) => void;
}) {
  const [role, setRole] = useState(member.role);
  const [scope, setScope] = useState(member.leads_scope);
  const [active, setActive] = useState(member.active);

  return (
    <fieldset disabled={busy} className="flex flex-wrap items-end gap-3 rounded-xl border border-gray-200 p-3">
      <div className="min-w-48 flex-1">
        <p className="font-semibold text-d2c-navy">{member.name}</p>
        <p className="text-xs text-gray-600">{member.email} · {member.invite_pending ? "Invite pending" : "Account created"}</p>
      </div>
      <RoleFields role={role} scope={scope} onRole={setRole} onScope={setScope} />
      <label className="flex items-center gap-2 px-2 py-2 text-xs font-semibold">
        <input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} />
        Active
      </label>
      <button type="button" className={btnPrimary} onClick={() => onSave({ role, leadsScope: scope, active })}
        disabled={role === member.role && scope === member.leads_scope && active === member.active}>
        Save access
      </button>
      <button type="button" className={btnGhost} onClick={() => {
        if (member.invite_pending || window.confirm(`Reset access for ${member.name}? Current sessions will end.`)) onSave({ resetInvite: true });
      }}>
        {member.invite_pending ? "New invite link" : "Reset password"}
      </button>
    </fieldset>
  );
}

export function TeamAccess({ currentId }: { currentId: string | null }) {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [role, setRole] = useState<TeamRole>("LEADS");
  const [scope, setScope] = useState<LeadsScope>("assigned");
  const [invite, setInvite] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    requestTeam().then(data => setMembers(data.members)).catch(error => setError(error.message)).finally(() => setBusy(false));
  }, []);

  async function save(method: "POST" | "PATCH", body: object) {
    setBusy(true);
    setError("");
    setNotice("");
    setInvite("");
    try {
      const { token } = await requestTeam(method, body);
      if (token) {
        const url = new URL("/admin/invite", window.location.origin);
        url.hash = token;
        setInvite(url.href);
      }
      setNotice(token ? "Invite link created. It expires in seven days." : "Team access updated.");
      setMembers((await requestTeam()).members);
      return true;
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not update team access.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-6xl space-y-6">
      <header>
        <h1 className="font-sora text-2xl font-bold text-d2c-navy">Team access</h1>
        <p className="mt-2 text-sm text-gray-600">
          Owners manage the site, leads and team. Content editors manage the site. Counselors work with all leads or only those assigned to them.
        </p>
      </header>
      <form className="rounded-2xl border border-gray-200 bg-white p-5" onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const fields = new FormData(form);
        if (await save("POST", { name: fields.get("name"), email: fields.get("email"), role, leadsScope: scope })) form.reset();
      }}>
        <h2 className="mb-4 font-semibold text-d2c-navy">Invite a team member</h2>
        <fieldset disabled={busy} className="flex flex-wrap items-end gap-3">
          <label className="block space-y-1 text-xs font-semibold">
            <span>Name</span><input className={inputCls} name="name" required maxLength={80} />
          </label>
          <label className="block space-y-1 text-xs font-semibold">
            <span>Email</span><input className={inputCls} name="email" type="email" required maxLength={254} />
          </label>
          <RoleFields role={role} scope={scope} onRole={setRole} onScope={setScope} />
          <button className={btnPrimary}><UserPlus className="size-4" /> Create invite</button>
        </fieldset>
      </form>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="text-sm text-d2c-navy">{notice}</p>}
      {invite && (
        <div className="flex flex-wrap gap-2 rounded-xl border border-gray-200 bg-white p-4">
          <input aria-label="Invite link" className={`${inputCls} min-w-0 flex-1`} readOnly value={invite} onFocus={(event) => event.target.select()} />
          <button type="button" className={btnGhost} onClick={async () => {
            try {
              await navigator.clipboard.writeText(invite);
              setNotice("Invite link copied.");
            } catch {
              setError("Select the invite link and copy it manually.");
            }
          }}><Copy className="size-4" /> Copy link</button>
        </div>
      )}
      <section className="space-y-3 rounded-2xl border border-gray-200 bg-white p-5">
        <h2 className="font-semibold text-d2c-navy">Team members</h2>
        {members.length === 0 && <p className="text-sm text-gray-500">{busy ? "Loading…" : "No team accounts yet."}</p>}
        {members.map(member => member.id === currentId
          ? <p key={member.id} className="rounded-xl border border-gray-200 p-3 text-sm">{member.name} · Owner · Your account</p>
          : <MemberRow key={JSON.stringify(member)} member={member} busy={busy} onSave={(patch) => {
              void save("PATCH", { ...patch, id: member.id });
            }} />)}
      </section>
    </div>
  );
}
