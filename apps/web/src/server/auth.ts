/**
 * Stage 7-C Auth(§10-11;ADR-017)
 * - 口令:node:crypto scrypt + 随机 salt + timingSafeEqual(不发明协议);
 * - 会话:随机 256bit token,只存 SHA-256 hash;httpOnly + SameSite=Lax cookie;
 * - 匿名体验保留(不登录可用全部核心排盘)。
 */
import { randomBytes, scryptSync, timingSafeEqual, createHash, randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import { getServerEnv } from './env.js';
import { userStore, sessionStore, type User, type Session } from './stores.js';

export const SESSION_COOKIE = 'fp_session';
export const ANON_COOKIE = 'fp_anon';

export interface AuthUser { id: string; email: string; role: 'user' | 'admin'; }

function hashPassword(password: string, salt: string): string {
  return scryptSync(password, salt, 64).toString('hex');
}

export async function registerUser(email: string, password: string): Promise<{ user: User | null; error?: string }> {
  const normalized = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) return { error: '邮箱格式不正确。', user: null };
  if (password.length < 8 || password.length > 128) return { error: '密码长度应为 8-128 位。', user: null };
  if ((await userStore.list()).some((u) => u.email === normalized)) return { error: '该邮箱已注册。', user: null };
  const salt = randomBytes(16).toString('hex');
  const user: User = {
    id: 'user-' + randomUUID(),
    email: normalized,
    passwordHash: hashPassword(password, salt),
    salt,
    role: getServerEnv().adminEmails.includes(normalized) ? 'admin' : 'user',
    createdAt: new Date().toISOString(),
  };
  await userStore.create(user);
  return { user };
}

export async function loginUser(email: string, password: string): Promise<{ user: User | null; error?: string }> {
  const normalized = email.trim().toLowerCase();
  const user = (await userStore.list()).find((u) => u.email === normalized);
  if (!user) return { user: null, error: '邮箱或密码不正确。' };
  const candidate = hashPassword(password, user.salt);
  if (!timingSafeEqual(Buffer.from(candidate, 'hex'), Buffer.from(user.passwordHash, 'hex'))) {
    return { user: null, error: '邮箱或密码不正确。' };
  }
  return { user };
}

export async function createSession(userId: string): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  const session: Session = {
    id: 'session-' + randomUUID(),
    tokenHash: hashToken(token),
    userId,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString(),
  };
  await sessionStore.create(session);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 30 * 24 * 3600,
  });
  return token;
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    const h = hashToken(token);
    const s = (await sessionStore.list()).find((x) => x.tokenHash === h);
    if (s) await sessionStore.delete(s.id);
    jar.delete(SESSION_COOKIE);
  }
}

function hashToken(token: string): string {
  return createHash('sha256').update(getServerEnv().authSecret + ':' + token).digest('hex');
}

export async function currentUser(): Promise<AuthUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const h = hashToken(token);
  const session = (await sessionStore.list()).find((x) => x.tokenHash === h && new Date(x.expiresAt).getTime() > Date.now());
  if (!session) return null;
  const user = await userStore.get(session.userId);
  if (!user) return null;
  return { id: user.id, email: user.email, role: user.role };
}

export async function requireAdmin(): Promise<AuthUser | null> {
  const u = await currentUser();
  return u && u.role === 'admin' ? u : null;
}

export async function anonId(): Promise<string> {
  const jar = await cookies();
  const existing = jar.get(ANON_COOKIE)?.value;
  if (existing) return existing;
  const id = 'anon-' + randomUUID();
  jar.set(ANON_COOKIE, id, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 365 * 24 * 3600 });
  return id;
}
