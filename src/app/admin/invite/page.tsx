"use client";

import { useState } from "react";

export default function TeamInvitePage() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function accept(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: window.location.hash.slice(1), password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      window.location.replace(data.role === "LEADS" ? "/admin/leads" : "/admin");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not accept the invite.");
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-d2c-navy p-4">
      <form onSubmit={accept} className="w-full max-w-sm space-y-4 rounded-3xl bg-white p-8 shadow-xl">
        <h1 className="font-sora text-2xl font-bold text-d2c-navy">Join Direct2Campus</h1>
        <label className="block text-sm font-semibold" htmlFor="invite-password">Create a password</label>
        <input id="invite-password" type="password" autoComplete="new-password" required minLength={12}
          maxLength={200} value={password} onChange={(event) => setPassword(event.target.value)}
          className="w-full rounded-xl border border-gray-300 px-4 py-3" />
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <button disabled={busy} className="w-full rounded-xl bg-d2c-royal px-4 py-3 font-semibold text-white disabled:opacity-50">
          {busy ? "Accepting…" : "Accept invite"}
        </button>
      </form>
    </div>
  );
}
