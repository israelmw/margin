import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/server";

export async function GET() {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ authenticated: false }, { status: 401 });
  return NextResponse.json({
    authenticated: true,
    user: { id: session.userId, name: session.name, email: session.email, role: session.role },
    organization: { id: session.orgId, name: session.orgName, isDemo: session.isDemo },
    expiresAt: session.expiresAt,
  });
}