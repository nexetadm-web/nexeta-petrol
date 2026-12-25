import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { nozzles, tanks, dailyRates, dailyReadings } from "@/lib/schema";
import { eq, and, sql } from "drizzle-orm";
import { getTodayDatePK, formatDate, toStandardYMD } from "@/lib/formatters";
import { getCurrentPumpId } from "@/lib/auth";
import { getRatesForDate, getRateForFuelType } from "@/lib/rates";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const pumpId = await getCurrentPumpId(request);
    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get("date");
    const date = dateParam ? formatDate(dateParam) : getTodayDatePK();
    const ymdDate = toStandardYMD(date);

    // 1. Fetch all nozzles with tank info for this pump
    const allNozzles = await db
      .select({
        id: nozzles.id,
        name: nozzles.name,
        tank_id: nozzles.tank_id,
        tankName: tanks.name,
        fuelType: tanks.fuel_type,
        currentStock: tanks.current_stock,
      })
      .from(nozzles)
      .leftJoin(tanks, eq(nozzles.tank_id, tanks.id))
      .where(eq(nozzles.pump_id, pumpId));

    // 2. Fetch rates for this date and pump from Central Rates
    const rate = await getRatesForDate(pumpId, date);

    // 3. Fetch all readings for this pump
    const allStoredReadings = await db.select().from(dailyReadings).where(eq(dailyReadings.pump_id, pumpId));

    // Filter current day readings
    const currentDayReadings = allStoredReadings.filter(
      (r) => r.date === date || r.date === ymdDate
    );
    const currentMap = new Map<number, any>();
    for (const cr of currentDayReadings) {
      currentMap.set(cr.nozzle_id, cr);
    }

    // 4. Auto Previous Closing
    const prevMap = new Map<number, number>();
    for (const nz of allNozzles) {
      const priorReadings = allStoredReadings
        .filter((r) => {
          if (r.nozzle_id !== nz.id) return false;
          const rYmd = toStandardYMD(r.date);
          return rYmd < ymdDate;
        })
        .sort((a, b) => toStandardYMD(b.date).localeCompare(toStandardYMD(a.date)));

      if (priorReadings.length > 0) {
        prevMap.set(
          nz.id,
          priorReadings[0].end_reading || priorReadings[0].evening_reading || 0
        );
      } else {
        prevMap.set(nz.id, 0);
      }
    }

    // 5. Consolidated nozzle readings
    const nozzleReadings = allNozzles.map((nz) => {
      const prevClosing = prevMap.get(nz.id) || 0;
      const existing = currentMap.get(nz.id);

      const fuelRate = rate ? getRateForFuelType(nz.fuelType, rate) : 0;

      const startReading = existing
        ? (existing.start_reading ?? existing.morning_reading)
        : (prevClosing > 0 ? prevClosing : 0);
      const endReading = existing
        ? (existing.end_reading ?? existing.evening_reading)
        : (existing?.start_reading || startReading);
      const litresSold = existing ? existing.litres_sold : Math.max(0, endReading - startReading);
      const amount = existing ? existing.amount : litresSold * fuelRate;

      return {
        readingId: existing?.id || null,
        nozzleId: nz.id,
        nozzleName: nz.name,
        tankId: nz.tank_id,
        tankName: nz.tankName,
        fuelType: nz.fuelType,
        prevClosing,
        startTime: existing?.start_time || "08:00 AM",
        endTime: existing?.end_time || "08:00 PM",
        startReading,
        endReading,
        morningReading: startReading,
        eveningReading: endReading,
        litresSold,
        rate: fuelRate,
        amount,
        isRecorded: !!existing,
      };
    });

    return NextResponse.json({
      success: true,
      date,
      rate,
      isRateSet: !!rate,
      readings: nozzleReadings,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const pumpId = await getCurrentPumpId(request);
    const body = await request.json();
    const { date, readings } = body;

    if (!date || !Array.isArray(readings)) {
      return NextResponse.json(
        { success: false, error: "Date and readings array are required" },
        { status: 400 }
      );
    }

    const targetDate = formatDate(date);
    const ymdDate = toStandardYMD(date);

    // Fetch rate for this date & pump from Central Rates
    const rate = await getRatesForDate(pumpId, targetDate);

    for (const item of readings) {
      const { 
        nozzleId, 
        startTime, 
        endTime, 
        startReading, 
        endReading, 
        morningReading, 
        eveningReading 
      } = item;

      const start = parseFloat(startReading !== undefined ? startReading : morningReading) || 0;
      const end = parseFloat(endReading !== undefined ? endReading : eveningReading) || 0;
      const litresSold = Math.max(0, end - start);
      const sTime = startTime || "08:00 AM";
      const eTime = endTime || "08:00 PM";

      const nzList = await db
        .select({
          tankId: nozzles.tank_id,
          fuelType: tanks.fuel_type,
          currentStock: tanks.current_stock,
        })
        .from(nozzles)
        .leftJoin(tanks, eq(nozzles.tank_id, tanks.id))
        .where(and(eq(nozzles.id, nozzleId), eq(nozzles.pump_id, pumpId)));

      if (nzList.length === 0) continue;
      const nz = nzList[0];

      const fuelRate = getRateForFuelType(nz.fuelType, rate);

      const amount = litresSold * fuelRate;

      const existing = await db
        .select()
        .from(dailyReadings)
        .where(
          and(
            eq(dailyReadings.pump_id, pumpId),
            eq(dailyReadings.nozzle_id, nozzleId),
            sql`(${dailyReadings.date} = ${targetDate} OR ${dailyReadings.date} = ${ymdDate})`
          )
        );

      let deltaLitres = litresSold;

      if (existing.length > 0) {
        const oldReading = existing[0];
        deltaLitres = litresSold - (oldReading.litres_sold || 0);

        await db
          .update(dailyReadings)
          .set({
            start_time: sTime,
            end_time: eTime,
            start_reading: start,
            end_reading: end,
            morning_reading: start,
            evening_reading: end,
            litres_sold: litresSold,
            rate: fuelRate,
            amount: amount,
          })
          .where(eq(dailyReadings.id, oldReading.id));
      } else {
        await db.insert(dailyReadings).values({
          pump_id: pumpId,
          date: targetDate,
          nozzle_id: nozzleId,
          start_time: sTime,
          end_time: eTime,
          start_reading: start,
          end_reading: end,
          morning_reading: start,
          evening_reading: end,
          litres_sold: litresSold,
          rate: fuelRate,
          amount: amount,
        });
      }

      if (deltaLitres !== 0 && nz.tankId) {
        await db
          .update(tanks)
          .set({
            current_stock: sql`MAX(0, ${tanks.current_stock} - ${deltaLitres})`,
            current_stock_liters: sql`MAX(0, COALESCE(${tanks.current_stock_liters}, ${tanks.current_stock}) - ${deltaLitres})`,
          })
          .where(and(eq(tanks.id, nz.tankId), eq(tanks.pump_id, pumpId)));
      }
    }

    return NextResponse.json({
      success: true,
      message: "تمام نوزل ریڈنگز محفوظ ہو گئیں اور ٹینک اسٹاک اپ ڈیٹ ہو گیا!",
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const pumpId = await getCurrentPumpId(request);
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ success: false, error: "Reading ID is required" }, { status: 400 });
    }

    const existing = await db
      .select({
        id: dailyReadings.id,
        litres_sold: dailyReadings.litres_sold,
        tankId: nozzles.tank_id,
      })
      .from(dailyReadings)
      .leftJoin(nozzles, eq(dailyReadings.nozzle_id, nozzles.id))
      .where(and(eq(dailyReadings.id, Number(id)), eq(dailyReadings.pump_id, pumpId)));

    await db.delete(dailyReadings).where(and(eq(dailyReadings.id, Number(id)), eq(dailyReadings.pump_id, pumpId)));

    if (existing.length > 0 && existing[0].tankId && existing[0].litres_sold) {
      const restoreLitres = existing[0].litres_sold;
      await db
        .update(tanks)
        .set({
          current_stock: sql`${tanks.current_stock} + ${restoreLitres}`,
          current_stock_liters: sql`COALESCE(${tanks.current_stock_liters}, ${tanks.current_stock}) + ${restoreLitres}`,
        })
        .where(and(eq(tanks.id, existing[0].tankId), eq(tanks.pump_id, pumpId)));
    }
    return NextResponse.json({ success: true, message: "ریڈنگ کامیابی سے ڈیلیٹ ہو گئی اور ٹینک اسٹاک بحال ہو گیا" });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
