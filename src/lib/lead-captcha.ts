import { createHmac, randomInt, randomUUID, timingSafeEqual } from "node:crypto";

const CHALLENGE_TTL_MS = 10 * 60 * 1000;

type Challenge = { id: string; left: number; right: number; expiresAt: number };

// The existing admin session secret is already required in production. Derive
// a separate signing key for CAPTCHA tokens, or use a dedicated secret if set.
function signingKey() {
  const secret = process.env.LEAD_CAPTCHA_SECRET || process.env.ADMIN_JWT_SECRET ||
    (process.env.NODE_ENV !== "production" ? "local-development-captcha" : "");
  if (!secret) throw new Error("Lead CAPTCHA signing secret is unavailable.");
  return createHmac("sha256", secret).update("direct2campus:lead-captcha:v1").digest();
}

function signature(payload: string) {
  return createHmac("sha256", signingKey()).update(payload).digest();
}

export function createLeadCaptcha() {
  const challenge: Challenge = {
    id: randomUUID(),
    left: randomInt(2, 10),
    right: randomInt(2, 10),
    expiresAt: Date.now() + CHALLENGE_TTL_MS,
  };
  const payload = Buffer.from(JSON.stringify(challenge)).toString("base64url");
  return {
    question: `${challenge.left} + ${challenge.right}`,
    token: `${payload}.${signature(payload).toString("base64url")}`,
  };
}

const consumed = new Map<string, number>();

/** Validate the signed problem and consume the challenge on its first attempt. */
export function verifyLeadCaptcha(token: unknown, answer: unknown): string | null {
  if (typeof token !== "string" || token.length > 512 || typeof answer !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;

  const [payload, providedSignature] = parts;
  const expected = signature(payload);
  const actual = Buffer.from(providedSignature, "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;

  let challenge: Challenge;
  try {
    challenge = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  const now = Date.now();
  if (!challenge.id || !Number.isFinite(challenge.expiresAt) || challenge.expiresAt <= now) return null;

  for (const [id, expiresAt] of consumed) {
    if (expiresAt <= now) consumed.delete(id);
  }
  if (consumed.has(challenge.id)) return null;
  consumed.set(challenge.id, challenge.expiresAt);

  if (!/^\d{1,2}$/.test(answer.trim()) || Number(answer) !== challenge.left + challenge.right) return null;

  // Even when a deployment runs multiple server instances, a repeated challenge
  // has the same CRM ID, so the existing idempotent lead stores cannot create a second row.
  return `lead_${challenge.id}`;
}
