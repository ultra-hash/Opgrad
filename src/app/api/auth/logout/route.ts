import { NextResponse } from "next/server";
import { destroySession } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    await destroySession();
    // 303 so the browser follows the redirect with a GET after the form POST;
    // the destination page then server-renders with the cleared session.
    return NextResponse.redirect(new URL("/dashboard", request.url), 303);
  } catch {
    return NextResponse.json({ error: "Failed to sign out" }, { status: 500 });
  }
}