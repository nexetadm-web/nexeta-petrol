import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { superAdmins } from "@/lib/schema";
import { hashPassword, SUPER_ADMIN_EMAILS } from "@/lib/auth";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const secret = process.env.SEED_SECRET || process.env.SUPER_ADMIN_MASTER_PASSWORD;
    const authHeader = request.headers.get("authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();

    if (!secret || !token || token !== secret) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const newPassword = body.password || process.env.SUPER_ADMIN_MASTER_PASSWORD;
    if (!newPassword || newPassword.length < 12) {
      return NextResponse.json(
        { success: false, error: "Password of at least 12 characters is required" },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(newPassword);
    const results: string[] = [];

    for (const email of SUPER_ADMIN_EMAILS) {
      const existing = await db.select().from(superAdmins).where(eq(superAdmins.email, email));
      if (existing.length === 0) {
        await db.insert(superAdmins).values({
          email,
          password_hash: passwordHash,
          name: "Muhammad Naveed UL Hassan",
          created_at: new Date().toISOString(),
        });
        results.push(`Created super admin: ${email}`);
      } else {
        await db
          .update(superAdmins)
          .set({ password_hash: passwordHash })
          .where(eq(superAdmins.email, email));
        results.push(`Rotated password for: ${email}`);
      }
    }

    return NextResponse.json({
      success: true,
      message: "Super admins updated successfully",
      results,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
