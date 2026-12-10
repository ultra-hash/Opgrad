import { NextResponse } from "next/server";
import prisma from "@/lib/db";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; userId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorizedResponse();

    const { id, userId } = await params;

    try {
      await prisma.groupMember.delete({
        where: { groupId_userId: { groupId: id, userId } },
      });
    } catch (err) {
      const isNotFound =
        typeof err === "object" &&
        err !== null &&
        "code" in err &&
        (err as { code?: string }).code === "P2025";
      if (isNotFound) {
        return NextResponse.json(
          { error: "User is not a member of this group" },
          { status: 404 }
        );
      }
      throw err;
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to remove member" }, { status: 500 });
  }
}