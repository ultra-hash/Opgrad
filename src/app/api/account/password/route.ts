import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth";
import { hashPassword, verifyPassword } from "@/lib/password";

const passwordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(100),
});

/**
 * Change the signed-in user's password. The current password must be
 * supplied; legacy plaintext values are re-hashed on the way out.
 */
export async function PUT(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorizedResponse();

    const body = await req.json();
    const parsed = passwordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
    }

    const stored = await prisma.user.findUnique({
      where: { id: user.id },
      select: { password: true },
    });
    if (!stored) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const verification = await verifyPassword(
      parsed.data.currentPassword,
      stored.password
    );
    if (!verification.valid) {
      return NextResponse.json(
        { error: "Current password is incorrect" },
        { status: 403 }
      );
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { password: await hashPassword(parsed.data.newPassword) },
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Failed to change password" },
      { status: 500 }
    );
  }
}