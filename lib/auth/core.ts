import { randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { db } from "../db";
import { appSessions, organizations, users } from "../db/schema";

export const SESSION_COOKIE = "margin_session";

export interface AppSession {
  sessionId: string;
  token: string;
  userId: string;
  orgId: string;
  role: string;
  email: string;
  name: string;
  orgName: string;
  isDemo: boolean;
  expiresAt: Date;
}

export function createSessionToken(): string {
  return randomBytes(32).toString("hex");
}

export async function getSessionByToken(token: string | undefined | null): Promise<AppSession | null> {
  if (!token) return null;
  const [row] = await db
    .select({
      sessionId: appSessions.id,
      token: appSessions.token,
      userId: appSessions.userId,
      orgId: appSessions.orgId,
      role: appSessions.role,
      expiresAt: appSessions.expiresAt,
      email: users.email,
      name: users.name,
      orgName: organizations.name,
      isDemo: organizations.isDemo,
    })
    .from(appSessions)
    .innerJoin(users, eq(appSessions.userId, users.id))
    .innerJoin(organizations, eq(appSessions.orgId, organizations.id))
    .where(and(eq(appSessions.token, token), gt(appSessions.expiresAt, new Date())))
    .limit(1);
  return row ?? null;
}

export function parseCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  const cookies = header.split(";");
  for (const cookie of cookies) {
    const [key, ...rest] = cookie.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

export async function getSessionFromRequest(request: Request): Promise<AppSession | null> {
  const token = parseCookie(request.headers.get("cookie"), SESSION_COOKIE);
  return getSessionByToken(token);
}

export function sessionCookieHeader(token: string, expiresAt: Date): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax${secure}; Expires=${expiresAt.toUTCString()}`;
}

export function clearSessionCookieHeader(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function canApprove(role: string): boolean {
  return role === "owner" || role === "admin" || role === "finance";
}

export function canWrite(role: string): boolean {
  return role === "owner" || role === "admin" || role === "finance" || role === "operator";
}