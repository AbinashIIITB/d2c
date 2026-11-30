import { SignJWT, jwtVerify } from 'jose';
import { cache } from 'react';
import { authenticateMember, getTeamMember } from './team-store';
import type { LeadsScope, TeamRole } from './team-types';

const isProduction = process.env.NODE_ENV === 'production';

function sessionKey(): Uint8Array {
  const secret = process.env.ADMIN_JWT_SECRET || (isProduction ? '' : 'super_secret_d2c_admin_key_2027');
  if (!secret) throw new Error('ADMIN_JWT_SECRET must be configured');
  return new TextEncoder().encode(secret);
}

export const adminCookieOptions = {
  httpOnly: true, secure: isProduction, sameSite: 'lax' as const, path: '/', maxAge: 24 * 60 * 60,
};

export async function createSession(role: TeamRole, member?: { id: string; sessionVersion: string }) {
  const token = await new SignJWT({ role, sub: member?.id, version: member?.sessionVersion })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('24h')
    .sign(sessionKey());
  
  return token;
}

export async function resolveAdminSession(token?: string) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, sessionKey(), { algorithms: ['HS256'] });
    if (typeof payload.sub === 'string') {
      const member = await getTeamMember(payload.sub);
      if (!member?.active || member.invite_pending || member.sessionVersion !== payload.version) return null;
      return { id: member.id, role: member.role, name: member.name, leadsScope: member.leads_scope };
    }
    if (payload.role !== 'SUPER_ADMIN' && payload.role !== 'EDITOR') return null;
    if (isProduction && !(payload.role === 'SUPER_ADMIN' ? ADMIN_CREDENTIALS.admin.password : ADMIN_CREDENTIALS.editor.password)) return null;
    return { id: null, role: payload.role as TeamRole, name: payload.role === 'SUPER_ADMIN' ? 'Owner' : 'Editor', leadsScope: 'all' as LeadsScope };
  } catch {
    return null;
  }
}

export const getAdminUser = cache(async () => {
  try {
    const { cookies } = await import('next/headers');
    const cookieStore = await cookies();
    const token = cookieStore.get('admin_token')?.value;
    if (!token) return null;
    return await resolveAdminSession(token);
  } catch {
    return null;
  }
});

export async function checkAdminAuth() {
  const session = await getAdminUser();
  return session?.role === 'LEADS' ? null : session;
}

export const ADMIN_CREDENTIALS = {
  admin: {
    username: 'admin',
    password: process.env.ADMIN_PASSWORD || (isProduction ? undefined : 'securepassword123'),
    role: 'SUPER_ADMIN'
  },
  editor: {
    username: 'editor',
    password: process.env.EDITOR_PASSWORD || (isProduction ? undefined : 'editorpassword123'),
    role: 'EDITOR'
  }
} as const;

export async function loginAdmin(username: string, password: string) {
  const account = Object.values(ADMIN_CREDENTIALS).find((account) => account.username === username);
  if (account?.password && password === account.password) return { role: account.role, member: undefined };
  if (!username.includes('@')) return null;
  const member = await authenticateMember(username, password);
  return member ? { role: member.role, member } : null;
}
