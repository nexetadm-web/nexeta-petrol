import { db } from "@/lib/db";
import { fuelRates, dailyRates, dailyReadings, nozzles, tanks } from "@/lib/schema";
import { eq, and, or, desc } from "drizzle-orm";
import { getTodayDatePK, toStandardYMD } from "@/lib/formatters";

export interface CentralFuelRates {
  petrol_rate: number;
  diesel_rate: number;
  super_rate: number;
  hioctane_rate: number;
  updated_at: string | null;
  has_rates: boolean;
}

export function getRateForFuelType(
  fuelType: string | null | undefined,
  rates: Pick<CentralFuelRates, "petrol_rate" | "diesel_rate" | "super_rate" | "hioctane_rate">
): number {
  const ft = (fuelType || "").toLowerCase();
  if (ft.includes("diesel") || ft.includes("hsd")) {
    return rates.diesel_rate;
  }
  if (ft.includes("hobc") || ft.includes("hioctane") || ft.includes("hi-octane")) {
    return rates.hioctane_rate;
  }
  if (ft.includes("super")) {
    return rates.super_rate || rates.petrol_rate;
  }
  return rates.petrol_rate;
}

function getAlternateDateFormat(d: string): string {
  const dmRegex = /^(\d{2})-(\d{2})-(\d{4})$/;
  const matchDm = d.match(dmRegex);
  if (matchDm) {
    return `${matchDm[3]}-${matchDm[2]}-${matchDm[1]}`;
  }
  const ymRegex = /^(\d{4})-(\d{2})-(\d{2})$/;
  const matchYm = d.match(ymRegex);
  if (matchYm) {
    return `${matchYm[3]}-${matchYm[2]}-${matchYm[1]}`;
  }
  return d;
}

/**
 * Single Source of Truth: resolves live fuel rates from `fuel_rates` table,
 * falling back to latest `daily_rates` only if `fuel_rates` has not been seeded yet.
 */
export async function getCentralFuelRates(pumpId: number): Promise<CentralFuelRates> {
  const [liveFuelRates, latestDailyRows] = await Promise.all([
    db.select().from(fuelRates).where(eq(fuelRates.pump_id, pumpId)),
    db
      .select()
      .from(dailyRates)
      .where(eq(dailyRates.pump_id, pumpId))
      .orderBy(desc(dailyRates.id))
      .limit(1),
  ]);

  const latestDaily = latestDailyRows[0] || null;

  if (liveFuelRates.length > 0) {
    const findRate = (names: string[]) =>
      liveFuelRates.find((f) => names.includes((f.product || "").toLowerCase()));

    const petrolRow = findRate(["petrol"]);
    const dieselRow = findRate(["diesel", "hsd"]);
    const superRow = findRate(["super"]);
    const hobcRow = findRate(["hobc", "hioctane", "hi-octane"]);

    const petrolRate = petrolRow?.current_rate ?? latestDaily?.petrol_rate ?? 260.0;
    const dieselRate = dieselRow?.current_rate ?? latestDaily?.diesel_rate ?? 268.0;
    const superRate = superRow?.current_rate ?? petrolRate;
    const hobcRate = hobcRow?.current_rate ?? latestDaily?.hioctane_rate ?? 295.0;

    const latestUpdatedAt =
      liveFuelRates
        .map((r) => r.updated_at)
        .filter(Boolean)
        .sort()
        .pop() || null;

    return {
      petrol_rate: petrolRate,
      diesel_rate: dieselRate,
      super_rate: superRate,
      hioctane_rate: hobcRate,
      updated_at: latestUpdatedAt,
      has_rates: true,
    };
  }

  if (latestDaily) {
    return {
      petrol_rate: latestDaily.petrol_rate,
      diesel_rate: latestDaily.diesel_rate,
      super_rate: latestDaily.petrol_rate,
      hioctane_rate: latestDaily.hioctane_rate,
      updated_at: null,
      has_rates: true,
    };
  }

  return {
    petrol_rate: 260.0,
    diesel_rate: 268.0,
    super_rate: 265.0,
    hioctane_rate: 295.0,
    updated_at: null,
    has_rates: false,
  };
}

/**
 * Resolves rates for a specific date: for today (or when no date-specific dailyRates row exists),
 * returns the live Central Rates from `fuel_rates`. For past dates with a saved `daily_rates` row,
 * uses that historical row enriched with `super_rate`.
 */
export async function getRatesForDate(pumpId: number, dateStr?: string) {
  const todayPK = getTodayDatePK();
  const todayYMD = toStandardYMD(todayPK);
  const targetDate = dateStr || todayPK;
  const targetYMD = toStandardYMD(targetDate);
  const isToday = targetDate === todayPK || targetYMD === todayYMD;

  const central = await getCentralFuelRates(pumpId);

  if (isToday) {
    return {
      id: 0,
      pump_id: pumpId,
      date: targetDate,
      petrol_rate: central.petrol_rate,
      diesel_rate: central.diesel_rate,
      super_rate: central.super_rate,
      hioctane_rate: central.hioctane_rate,
      updated_at: central.updated_at || new Date().toISOString(),
    };
  }

  const altDate = getAlternateDateFormat(targetDate);
  const historical = await db
    .select()
    .from(dailyRates)
    .where(
      and(
        eq(dailyRates.pump_id, pumpId),
        or(eq(dailyRates.date, targetDate), eq(dailyRates.date, altDate))
      )
    )
    .limit(1);

  if (historical.length > 0) {
    return {
      ...historical[0],
      super_rate: central.super_rate,
    };
  }

  return {
    id: 0,
    pump_id: pumpId,
    date: targetDate,
    petrol_rate: central.petrol_rate,
    diesel_rate: central.diesel_rate,
    super_rate: central.super_rate,
    hioctane_rate: central.hioctane_rate,
    updated_at: central.updated_at || new Date().toISOString(),
  };
}

/**
 * Syncs `daily_rates` and `daily_readings` for today from the authoritative `fuel_rates` table.
 */
export async function syncDailyRatesAndReadings(pumpId: number, dateStr?: string) {
  const central = await getCentralFuelRates(pumpId);
  const targetDate = dateStr || getTodayDatePK();
  const altDate = getAlternateDateFormat(targetDate);

  const existingDaily = await db
    .select()
    .from(dailyRates)
    .where(
      and(
        eq(dailyRates.pump_id, pumpId),
        or(eq(dailyRates.date, targetDate), eq(dailyRates.date, altDate))
      )
    )
    .limit(1);

  if (existingDaily.length > 0) {
    await db
      .update(dailyRates)
      .set({
        petrol_rate: central.petrol_rate,
        diesel_rate: central.diesel_rate,
        hioctane_rate: central.hioctane_rate,
      })
      .where(eq(dailyRates.id, existingDaily[0].id));
  } else {
    await db.insert(dailyRates).values({
      pump_id: pumpId,
      date: targetDate,
      petrol_rate: central.petrol_rate,
      diesel_rate: central.diesel_rate,
      hioctane_rate: central.hioctane_rate,
    });
  }

  // Update today's daily_readings so readings/reports immediately reflect new rates
  const readingsForDate = await db
    .select({
      readingId: dailyReadings.id,
      litresSold: dailyReadings.litres_sold,
      fuelType: tanks.fuel_type,
    })
    .from(dailyReadings)
    .leftJoin(nozzles, eq(dailyReadings.nozzle_id, nozzles.id))
    .leftJoin(tanks, eq(nozzles.tank_id, tanks.id))
    .where(
      and(
        eq(dailyReadings.pump_id, pumpId),
        or(eq(dailyReadings.date, targetDate), eq(dailyReadings.date, altDate))
      )
    );

  for (const r of readingsForDate) {
    const applicableRate = getRateForFuelType(r.fuelType, central);
    const newAmount = (r.litresSold || 0) * applicableRate;
    await db
      .update(dailyReadings)
      .set({
        rate: applicableRate,
        amount: newAmount,
      })
      .where(eq(dailyReadings.id, r.readingId));
  }

  return central;
}
