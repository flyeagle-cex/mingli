import { NextResponse } from 'next/server';
import { currentUser } from '@/server/auth';

export const runtime = 'nodejs';

export async function GET(): Promise<NextResponse> {
  const user = await currentUser();
  return NextResponse.json({ user: user ? { id: user.id, email: user.email, role: user.role } : null });
}
