"use client";

import { useEffect, useId, useRef, useState } from "react";
import { RefreshCw, ShieldCheck } from "lucide-react";
import { LEAD_CAPTCHA_REFRESH_EVENT } from "@/lib/submit-lead";

type Challenge = { question: string; token: string };

export function LeadCaptcha() {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [challengeNumber, setChallengeNumber] = useState(0);

  function refresh(message = "") {
    setChallenge(null);
    setAnswer("");
    setError(message);
    setChallengeNumber((current) => current + 1);
  }

  useEffect(() => {
    const form = root.current?.closest("form");
    function handleRefresh(event: Event) {
      refresh((event as CustomEvent<string>).detail || "");
    }
    form?.addEventListener(LEAD_CAPTCHA_REFRESH_EVENT, handleRefresh);
    return () => form?.removeEventListener(LEAD_CAPTCHA_REFRESH_EVENT, handleRefresh);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    async function loadChallenge() {
      try {
        const response = await fetch("/api/leads/captcha", { cache: "no-store", signal: controller.signal });
        const nextChallenge = await response.json();
        if (!response.ok || typeof nextChallenge.question !== "string" || typeof nextChallenge.token !== "string") {
          throw new Error("Unable to load the security question.");
        }
        setChallenge(nextChallenge);
      } catch {
        if (!controller.signal.aborted) setError("Unable to load the security question. Please refresh it.");
      }
    }
    void loadChallenge();
    return () => controller.abort();
  }, [challengeNumber]);

  return (
    <div ref={root} className="space-y-2 text-left">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="flex items-center gap-1.5 text-sm font-semibold">
          <ShieldCheck className="size-4" aria-hidden="true" /> Security check (required)
        </label>
        <button type="button" onClick={() => refresh()} className="inline-flex items-center gap-1 text-xs font-medium underline underline-offset-2" aria-label="Refresh security question">
          <RefreshCw className="size-3.5" aria-hidden="true" /> Refresh
        </button>
      </div>
      <input type="hidden" name="captchaToken" value={challenge?.token || ""} />
      <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white px-3 py-2 text-d2c-navy">
        <span id={`${id}-question`} className="flex-1 text-sm font-bold tabular-nums">
          {challenge ? `${challenge.question} = ?` : "Loading question…"}
        </span>
        <input id={id} name="captchaAnswer" type="text" inputMode="numeric" autoComplete="off" pattern="[0-9]{1,2}" maxLength={2}
          required disabled={!challenge} value={answer} onChange={(event) => { setAnswer(event.target.value); setError(""); }}
          aria-describedby={`${id}-question`} placeholder="Answer" className="w-24 rounded-lg border border-gray-200 px-3 py-2 text-center text-sm font-semibold outline-none focus:border-d2c-royal focus:ring-2 focus:ring-d2c-royal/20" />
      </div>
      {error && <p role="alert" className="rounded bg-rose-50 px-2 py-1 text-xs font-medium text-rose-800">{error}</p>}
      <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
        <label htmlFor={`${id}-fax`}>Fax</label>
        <input id={`${id}-fax`} name="contactFax" autoComplete="off" tabIndex={-1} />
      </div>
    </div>
  );
}
