import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { tursoClient } from "@/lib/turso";
import { superAdmins } from "@/lib/schema";
import { verifyPassword, signToken, SUPER_ADMIN_COOKIE_NAME, isSuperAdminEmail } from "@/lib/auth";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes

async function ensureRateLimitTable() {
  await tursoClient.execute(`
    CREATE TABLE IF NOT EXISTS super_admin_login_attempts (
      attempt_key TEXT PRIMARY KEY,
      attempts INTEGER NOT NULL DEFAULT 0,
      locked_until TEXT,
      updated_at TEXT NOT NULL
    );
  `);
}

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json({ success: false, error: "ای میل اور پاس ورڈ درج کریں" }, { status: 400 });
    }

    const cleanEmail = email.trim().toLowerCase();
    const clientIp = getClientIp(request);
    const attemptKey = `${clientIp}:${cleanEmail}`;

    // Check rate limiting / lockout
    try {
      await ensureRateLimitTable();
      const res = await tursoClient.execute({
        sql: "SELECT attempts, locked_until FROM super_admin_login_attempts WHERE attempt_key = ?",
        args: [attemptKey],
      });

      if (res.rows.length > 0) {
        const row = res.rows[0];
        const lockedUntil = row.locked_until ? new Date(String(row.locked_until)).getTime() : 0;
        if (lockedUntil > Date.now()) {
          const minsLeft = Math.ceil((lockedUntil - Date.now()) / 60000);
          return NextResponse.json(
            {
              success: false,
              error: `بہت زیادہ غلط کوششیں۔ براہ کرم ${minsLeft} منٹ بعد دوبارہ کوشش کریں۔ (Too many failed attempts. Locked for ${minsLeft} min.)`,
            },
            { status: 429 }
          );
        }
      }
    } catch (rlErr) {
      console.warn("Rate limit check warning:", rlErr);
    }

    const adminRows = await db.select().from(superAdmins).where(eq(superAdmins.email, cleanEmail));

    const recordFailure = async () => {
      try {
        const res = await tursoClient.execute({
          sql: "SELECT attempts, locked_until FROM super_admin_login_attempts WHERE attempt_key = ?",
          args: [attemptKey],
        });
        let attempts = 1;
        if (res.rows.length > 0) {
          const prevLocked = res.rows[0].locked_until ? new Date(String(res.rows[0].locked_until)).getTime() : 0;
          attempts = prevLocked && prevLocked <= Date.now() ? 1 : Number(res.rows[0].attempts || 0) + 1;
        }
        const lockedUntil = attempts >= MAX_ATTEMPTS ? new Date(Date.now() + LOCKOUT_MS).toISOString() : null;
        await tursoClient.execute({
          sql: `INSERT INTO super_admin_login_attempts (attempt_key, attempts, locked_until, updated_at)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(attempt_key) DO UPDATE SET
                  attempts = excluded.attempts,
                  locked_until = excluded.locked_until,
                  updated_at = excluded.updated_at`,
          args: [attemptKey, attempts, lockedUntil, new Date().toISOString()],
        });
      } catch (e) {
        console.warn("Failed to record login attempt:", e);
      }
    };

    if (adminRows.length === 0) {
      await recordFailure();
      return NextResponse.json({ success: false, error: "غلط ای میل یا پاس ورڈ ہے۔" }, { status: 401 });
    }

    const admin = adminRows[0];
    // Reject known compromised default passwords even if an old hash exists in DB
    const isCompromisedDefault = password === "admin123456" || password === "superadmin123";
    let match = !isCompromisedDefault && (await verifyPassword(password, admin.password_hash));

    // Optional environment-configured master password for configured super admin emails (never hardcoded)
    const envMaster = process.env.SUPER_ADMIN_MASTER_PASSWORD;
    if (!match && envMaster && envMaster.length >= 12 && isSuperAdminEmail(cleanEmail) && password === envMaster) {
      match = true;
    }

    if (!match) {
      await recordFailure();
      return NextResponse.json({ success: false, error: "غلط ای میل یا پاس ورڈ ہے۔" }, { status: 401 });
    }

    // Clear failed attempts on successful login
    try {
      await tursoClient.execute({
        sql: "DELETE FROM super_admin_login_attempts WHERE attempt_key = ?",
        args: [attemptKey],
      });
    } catch (e) {}

    const payload = {
      id: admin.id,
      email: admin.email,
      name: admin.name,
      isSuperAdmin: true,
    };

    const token = await signToken(payload);
    const response = NextResponse.json({
      success: true,
      message: "سپر ایڈمن لاگ ان کامیاب",
      admin: payload,
    });

    response.cookies.set(SUPER_ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 days
      sameSite: "lax",
    });

    return response;
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Login error" }, { status: 500 });
  }
}
