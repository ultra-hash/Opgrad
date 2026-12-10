import crypto from "crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import prisma from "@/lib/db";
import { hashToken } from "@/lib/password";

const COOKIE_NAME = "opgrad_session";
const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export const SESSION_COOKIE = COOKIE_NAME;

/** Minimal user shape safe to pass to client components. */
export type SessionUser = {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  role: string;
};

/**
 * Create a database-backed session for a user and set the httpOnly cookie.
 * Only the SHA-256 hash of the token is stored in the database.
 */
export async function createSession(userId: string): Promise<void> {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

  await prisma.session.create({
    data: { token: hashToken(token), userId, expiresAt },
  });

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

/**
 * Resolve the current user from the session cookie.
 * Returns null when there is no valid, unexpired session.
 * Memoized per request via React cache.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { token: hashToken(token) },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          avatarUrl: true,
          role: true,
        },
      },
    },
  });

  if (!session || session.expiresAt < new Date()) return null;
  return session.user;
});

/** Delete the current session from the database and clear the cookie. */
export async function destroySession(): Promise<void> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { token: hashToken(token) } });
  }
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

/** Standard 401 response for API routes that require authentication. */
export function unauthorizedResponse(): NextResponse {
  return NextResponse.json(
    { error: "Authentication required" },
    { status: 401 }
  );
}