import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth";

const updateSchema = z
  .object({
    name: z.string().min(1, "Name is required").max(100).optional(),
    email: z.email("Invalid email address").optional(),
  })
  .refine((data) => data.name !== undefined || data.email !== undefined, {
    message: "Nothing to update",
  });

/**
 * Update the signed-in user's own profile (name and email).
 */
export async function PUT(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorizedResponse();

    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
    }

    const data: { name?: string; email?: string } = {};
    if (parsed.data.name !== undefined) {
      data.name = parsed.data.name;
    }
    if (parsed.data.email !== undefined) {
      const email = parsed.data.email.toLowerCase();
      if (email !== user.email) {
        const existing = await prisma.user.findUnique({
          where: { email },
          select: { id: true },
        });
        if (existing) {
          return NextResponse.json(
            { error: "An account with this email already exists" },
            { status: 409 }
          );
        }
        data.email = email;
      }
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data,
      select: { id: true, name: true, email: true, role: true, avatarUrl: true },
    });
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json(
      { error: "Failed to update profile" },
      { status: 500 }
    );
  }
}