import { NextResponse } from "next/server";
import { getCurrentPumpId } from "@/lib/auth";
import { tursoClient } from "@/lib/turso";
import {
  ensureReceiptTables,
  getOrCreateReceipt,
  getStationPrintConfig,
} from "@/lib/receipts";
import { getTodayDatePK } from "@/lib/formatters";
import { db } from "@/lib/db";
import { parties, partyTransactions } from "@/lib/schema";
import { and, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const authPumpId = await getCurrentPumpId(request);
    const { searchParams } = new URL(request.url);
    const pumpId = Number(searchParams.get("pumpId")) || authPumpId;
    const typeFilter = searchParams.get("type");
    const limit = Math.min(Number(searchParams.get("limit")) || 50, 200);

    await ensureReceiptTables();

    const [stationConfig, rowsRes] = await Promise.all([
      getStationPrintConfig(pumpId),
      typeFilter
        ? tursoClient.execute({
            sql: `SELECT * FROM receipts WHERE pump_id = ? AND receipt_type = ? ORDER BY seq_num DESC LIMIT ?;`,
            args: [pumpId, typeFilter, limit],
          })
        : tursoClient.execute({
            sql: `SELECT * FROM receipts WHERE pump_id = ? ORDER BY seq_num DESC LIMIT ?;`,
            args: [pumpId, limit],
          }),
    ]);

    return NextResponse.json({
      success: true,
      station: stationConfig,
      receipts: rowsRes.rows,
    });
  } catch (error: any) {
    console.error("GET /api/receipts error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const authPumpId = await getCurrentPumpId(request);
    const body = await request.json();
    const pumpId = Number(body.pumpId) || authPumpId;

    const receiptType = body.receiptType as "fuel_sale" | "party_payment" | "shift_closing";
    if (!["fuel_sale", "party_payment", "shift_closing"].includes(receiptType)) {
      return NextResponse.json({ success: false, error: "Invalid receiptType" }, { status: 400 });
    }

    const dateStr = (body.date || getTodayDatePK()).trim();

    // Optional: if creating a brand-new credit fuel sale directly from Fuel Sale Entry modal
    let partyId: number | null = body.partyId ? Number(body.partyId) : null;
    let partyName: string | null = body.partyName || null;
    let previousBalance: number | null =
      body.previousBalance !== undefined && body.previousBalance !== null
        ? Number(body.previousBalance)
        : null;
    let newBalance: number | null =
      body.newBalance !== undefined && body.newBalance !== null ? Number(body.newBalance) : null;
    let sourceType: string | null = body.sourceType || null;
    let sourceId: number | null =
      body.sourceId !== undefined && body.sourceId !== null ? Number(body.sourceId) : null;

    if (body.recordPartyCredit && partyId && body.paymentType === "credit") {
      const [party] = await db
        .select()
        .from(parties)
        .where(and(eq(parties.id, partyId), eq(parties.pump_id, pumpId)));

      if (!party) {
        return NextResponse.json({ success: false, error: "پارٹی نہیں ملی" }, { status: 404 });
      }

      const amount = Number(body.totalAmount) || 0;
      const liters = Number(body.liters) || 0;
      const rate = Number(body.rate) || 0;
      const fuelType = body.fuelType || "Petrol";

      previousBalance = party.balance;
      newBalance = Math.round((party.balance + amount) * 100) / 100;
      partyName = party.name;

      const [tx] = await db
        .insert(partyTransactions)
        .values({
          pump_id: pumpId,
          party_id: partyId,
          type: "credit",
          liters,
          rate,
          amount,
          date: dateStr,
          description: `ادھار ${fuelType} ${liters}L @ Rs. ${rate}`,
          created_at: new Date().toISOString(),
        })
        .returning();

      await db.update(parties).set({ balance: newBalance }).where(eq(parties.id, partyId));

      sourceType = "party_tx";
      sourceId = tx.id;
    }

    const [{ receipt, isReprint }, stationConfig] = await Promise.all([
      getOrCreateReceipt({
        pumpId,
        receiptType,
        sourceType,
        sourceId,
        fuelType: body.fuelType ?? null,
        liters: Number(body.liters || 0),
        rate: Number(body.rate || 0),
        totalAmount: Number(body.totalAmount || 0),
        paymentType: body.paymentType || "cash",
        partyId,
        partyName,
        previousBalance,
        newBalance,
        payload: body.payload ?? null,
        date: dateStr,
      }),
      getStationPrintConfig(pumpId),
    ]);

    return NextResponse.json({
      success: true,
      isReprint,
      receipt,
      station: stationConfig,
    });
  } catch (error: any) {
    console.error("POST /api/receipts error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
