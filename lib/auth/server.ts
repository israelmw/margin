import { cache } from "react";
import { cookies } from "next/headers";
import { getSessionByToken, SESSION_COOKIE, type AppSession } from "./core";

export const getCurrentSession = cache(async (): Promise<AppSession | null> => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  return getSessionByToken(token);
});

export async function requireSession(): Promise<AppSession> {
  const session = await getCurrentSession();
  if (!session) {
    throw new Error("UNAUTHENTICATED");
  }
  return session;
}
