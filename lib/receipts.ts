import { tursoClient } from "./turso";
import { db } from "./db";
import { pumps, pumpSettings } from "./schema";
import { eq } from "drizzle-orm";

let tablesEnsured = false;

export async function ensureReceiptTables() {
  if (tablesEnsured) return;

  await tursoClient.execute(`
    CREATE TABLE IF NOT EXISTS receipt_counters (
      pump_id INTEGER PRIMARY KEY,
      last_seq INTEGER NOT NULL DEFAULT 0
    );
  `);

  await tursoClient.execute(`
    CREATE TABLE IF NOT EXISTS receipts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pump_id INTEGER NOT NULL DEFAULT 1,
      receipt_no TEXT NOT NULL,
      seq_num INTEGER NOT NULL,
      receipt_type TEXT NOT NULL,
      source_type TEXT,
      source_id INTEGER,
      fuel_type TEXT,
      liters REAL NOT NULL DEFAULT 0,
      rate REAL NOT NULL DEFAULT 0,
      total_amount REAL NOT NULL DEFAULT 0,
      payment_type TEXT NOT NULL DEFAULT 'cash',
      party_id INTEGER,
      party_name TEXT,
      previous_balance REAL,
      new_balance REAL,
      payload_json TEXT,
      date TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  try {
    await tursoClient.execute(
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_receipts_pump_no ON receipts(pump_id, receipt_no);`
    );
  } catch {}
  try {
    await tursoClient.execute(
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_receipts_pump_seq ON receipts(pump_id, seq_num);`
    );
  } catch {}
  try {
    await tursoClient.execute(
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_receipts_source ON receipts(pump_id, source_type, source_id) WHERE source_type IS NOT NULL AND source_id IS NOT NULL;`
    );
  } catch {}

  tablesEnsured = true;
}

export function formatReceiptNumber(seq: number): string {
  return `RCP-${String(seq).padStart(5, "0")}`;
}

export async function getNextReceiptSeq(pumpId: number): Promise<{ seq: number; receiptNo: string }> {
  await ensureReceiptTables();

  const res = await tursoClient.execute({
    sql: `
      INSERT INTO receipt_counters (pump_id, last_seq)
      VALUES (?, 1)
      ON CONFLICT(pump_id) DO UPDATE SET last_seq = last_seq + 1
      RETURNING last_seq;
    `,
    args: [pumpId],
  });

  const seq = Number(res.rows[0]?.last_seq || 1);
  return { seq, receiptNo: formatReceiptNumber(seq) };
}

export interface CreateOrGetReceiptInput {
  pumpId: number;
  receiptType: "fuel_sale" | "party_payment" | "shift_closing";
  sourceType?: string | null;
  sourceId?: number | null;
  fuelType?: string | null;
  liters?: number;
  rate?: number;
  totalAmount: number;
  paymentType: "cash" | "credit" | "payment" | "summary";
  partyId?: number | null;
  partyName?: string | null;
  previousBalance?: number | null;
  newBalance?: number | null;
  payload?: Record<string, any> | null;
  date: string;
}

export async function getOrCreateReceipt(input: CreateOrGetReceiptInput) {
  await ensureReceiptTables();

  // 1. If sourceType + sourceId provided, return existing receipt to guarantee no duplicate numbers
  if (input.sourceType && input.sourceId != null) {
    const existing = await tursoClient.execute({
      sql: `SELECT * FROM receipts WHERE pump_id = ? AND source_type = ? AND source_id = ? LIMIT 1;`,
      args: [input.pumpId, input.sourceType, input.sourceId],
    });
    if (existing.rows.length > 0) {
      return { receipt: existing.rows[0], isReprint: true };
    }
  }

  // 2. Atomically allocate next sequential receipt number
  const { seq, receiptNo } = await getNextReceiptSeq(input.pumpId);
  const createdAt = new Date().toISOString();
  const payloadJson = input.payload ? JSON.stringify(input.payload) : null;

  try {
    const inserted = await tursoClient.execute({
      sql: `
        INSERT INTO receipts (
          pump_id, receipt_no, seq_num, receipt_type, source_type, source_id,
          fuel_type, liters, rate, total_amount, payment_type,
          party_id, party_name, previous_balance, new_balance,
          payload_json, date, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        RETURNING *;
      `,
      args: [
        input.pumpId,
        receiptNo,
        seq,
        input.receiptType,
        input.sourceType ?? null,
        input.sourceId ?? null,
        input.fuelType ?? null,
        Number(input.liters || 0),
        Number(input.rate || 0),
        Number(input.totalAmount || 0),
        input.paymentType,
        input.partyId ?? null,
        input.partyName ?? null,
        input.previousBalance ?? null,
        input.newBalance ?? null,
        payloadJson,
        input.date,
        createdAt,
      ],
    });

    return { receipt: inserted.rows[0], isReprint: false };
  } catch (err: any) {
    // Handle race condition on unique (pump_id, source_type, source_id)
    if (input.sourceType && input.sourceId != null) {
      const existing = await tursoClient.execute({
        sql: `SELECT * FROM receipts WHERE pump_id = ? AND source_type = ? AND source_id = ? LIMIT 1;`,
        args: [input.pumpId, input.sourceType, input.sourceId],
      });
      if (existing.rows.length > 0) {
        return { receipt: existing.rows[0], isReprint: true };
      }
    }
    throw err;
  }
}

export async function getStationPrintConfig(pumpId: number) {
  const [pumpRows, settingsRows] = await Promise.all([
    db.select().from(pumps).where(eq(pumps.id, pumpId)).limit(1),
    db.select().from(pumpSettings),
  ]);

  const pump = pumpRows[0];
  let paperSize: "58mm" | "80mm" = "58mm";
  const prefix = `${pumpId}:`;

  for (const r of settingsRows) {
    if (r.key === `${prefix}thermal_paper_size` || (!r.key.includes(":") && r.key === "thermal_paper_size")) {
      if (r.value === "80mm") paperSize = "80mm";
      else paperSize = "58mm";
    }
  }

  return {
    stationName: pump?.pump_name || "Nexeta Petrol",
    stationPhone: pump?.phone || "",
    stationAddress: pump?.address || pump?.city || "",
    paperSize,
  };
}
