import { NextResponse } from "next/server";

/** Verifica senha de admin (somente servidor, nunca exposta ao browser). */
export async function POST(request: Request) {
  const adminPassword = process.env.ADMIN_ACCESS_PASSWORD;

  if (!adminPassword) {
    return NextResponse.json({ isAdmin: false }, { status: 200 });
  }

  try {
    const { password } = await request.json();
    const isAdmin = password === adminPassword;
    return NextResponse.json({ isAdmin }, { status: 200 });
  } catch {
    return NextResponse.json({ isAdmin: false }, { status: 200 });
  }
}
