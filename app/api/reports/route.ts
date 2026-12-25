import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  dailyReadings,
  nozzles,
  tanks,
  productSales,
  products,
  creditSales,
  creditCustomers,
  expenses,
  fuelPurchases,
} from "@/lib/schema";
import { eq, desc } from "drizzle-orm";
import { getTodayDatePK, formatDate, toStandardYMD } from "@/lib/formatters";
import { getCurrentPumpId } from "@/lib/auth";
import { getRatesForDate } from "@/lib/rates";
import { calculateFuelProfitFromSource, normalizeFuelCategory } from "@/lib/calculations/pump-metrics";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const pumpId = await getCurrentPumpId(request);
    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get("date");
    const pkDate = dateParam ? formatDate(dateParam) : getTodayDatePK();
    const ymdDate = toStandardYMD(pkDate);
    const month = searchParams.get("month"); // e.g. "2026-12"

    const purchases = await db
      .select()
      .from(fuelPurchases)
      .where(eq(fuelPurchases.pump_id, pumpId))
      .orderBy(desc(fuelPurchases.id));

    // If month is requested, compile monthly report for this pump
    if (month) {
      const [allReadings, allProducts, allExpenses, allCredits] = await Promise.all([
        db
          .select({
            date: dailyReadings.date,
            litresSold: dailyReadings.litres_sold,
            amount: dailyReadings.amount,
            fuelType: tanks.fuel_type,
          })
          .from(dailyReadings)
          .leftJoin(nozzles, eq(dailyReadings.nozzle_id, nozzles.id))
          .leftJoin(tanks, eq(nozzles.tank_id, tanks.id))
          .where(eq(dailyReadings.pump_id, pumpId)),
        db
          .select({
            date: productSales.date,
            total: productSales.total,
            profit: productSales.profit,
          })
          .from(productSales)
          .where(eq(productSales.pump_id, pumpId)),
        db
          .select({
            date: expenses.date,
            amount: expenses.amount,
          })
          .from(expenses)
          .where(eq(expenses.pump_id, pumpId)),
        db
          .select({
            date: creditSales.date,
            total: creditSales.total,
            isPayment: creditSales.is_payment,
          })
          .from(creditSales)
          .where(eq(creditSales.pump_id, pumpId)),
      ]);

      const mReadings = allReadings.filter((r) => toStandardYMD(r.date).startsWith(month));
      const mProducts = allProducts.filter((p) => toStandardYMD(p.date).startsWith(month));
      const mExpenses = allExpenses.filter((e) => toStandardYMD(e.date).startsWith(month));
      const mCredits = allCredits.filter((c) => toStandardYMD(c.date).startsWith(month));

      const dailyMap = new Map<string, any>();

      const getOrCreateDay = (rawDate: string) => {
        const normDate = formatDate(rawDate);
        if (!dailyMap.has(normDate)) {
          dailyMap.set(normDate, {
            date: normDate,
            fuelLitres: 0,
            petrolLitres: 0,
            dieselLitres: 0,
            hioctaneLitres: 0,
            fuelAmount: 0,
            productAmount: 0,
            productProfit: 0,
            expenseAmount: 0,
            creditGiven: 0,
            cashReceived: 0,
          });
        }
        return dailyMap.get(normDate);
      };

      for (const r of mReadings) {
        const curr = getOrCreateDay(r.date);
        const ltr = r.litresSold || 0;
        curr.fuelLitres += ltr;
        curr.fuelAmount += r.amount || 0;
        const cat = normalizeFuelCategory(r.fuelType);
        if (cat === "Diesel") curr.dieselLitres += ltr;
        else if (cat === "HiOctane") curr.hioctaneLitres += ltr;
        else curr.petrolLitres += ltr;
      }

      for (const p of mProducts) {
        const curr = getOrCreateDay(p.date);
        curr.productAmount += p.total || 0;
        curr.productProfit += p.profit || 0;
      }

      for (const e of mExpenses) {
        const curr = getOrCreateDay(e.date);
        curr.expenseAmount += e.amount || 0;
      }

      for (const c of mCredits) {
        const curr = getOrCreateDay(c.date);
        if (c.isPayment === 1) {
          curr.cashReceived += c.total || 0;
        } else {
          curr.creditGiven += c.total || 0;
        }
      }

      const dailyBreakdown = await Promise.all(
        Array.from(dailyMap.values()).map(async (row) => {
          const dayRate = await getRatesForDate(pumpId, row.date);
          const fuelProfit = calculateFuelProfitFromSource(
            {
              petrolLitres: row.petrolLitres,
              dieselLitres: row.dieselLitres,
              hioctaneLitres: row.hioctaneLitres,
            },
            dayRate,
            purchases
          );
          const totalSales = row.fuelAmount + row.productAmount;
          const netProfit = fuelProfit + row.productProfit - row.expenseAmount;
          return {
            ...row,
            fuelProfit,
            totalSales,
            netProfit,
          };
        })
      );

      dailyBreakdown.sort((a, b) => toStandardYMD(b.date).localeCompare(toStandardYMD(a.date)));

      const monthlyTotals = dailyBreakdown.reduce(
        (acc, row) => ({
          fuelLitres: acc.fuelLitres + row.fuelLitres,
          fuelAmount: acc.fuelAmount + row.fuelAmount,
          productAmount: acc.productAmount + row.productAmount,
          totalSales: acc.totalSales + row.totalSales,
          expenseAmount: acc.expenseAmount + row.expenseAmount,
          productProfit: acc.productProfit + row.productProfit,
          fuelProfit: acc.fuelProfit + row.fuelProfit,
          netProfit: acc.netProfit + row.netProfit,
          creditGiven: acc.creditGiven + row.creditGiven,
          cashReceived: acc.cashReceived + row.cashReceived,
        }),
        {
          fuelLitres: 0,
          fuelAmount: 0,
          productAmount: 0,
          totalSales: 0,
          expenseAmount: 0,
          productProfit: 0,
          fuelProfit: 0,
          netProfit: 0,
          creditGiven: 0,
          cashReceived: 0,
        }
      );

      return NextResponse.json({
        success: true,
        type: "monthly",
        month,
        monthlyTotals,
        dailyBreakdown,
      });
    }

    // Single Date Detailed Pump Report (matches both DD-MM-YYYY and YYYY-MM-DD)
    const rate = await getRatesForDate(pumpId, pkDate);

    const [allReadings, allPSales, allExpenses, allCredit, allTanks] = await Promise.all([
      db
        .select({
          id: dailyReadings.id,
          date: dailyReadings.date,
          nozzleId: dailyReadings.nozzle_id,
          nozzleName: nozzles.name,
          tankId: nozzles.tank_id,
          tankName: tanks.name,
          fuelType: tanks.fuel_type,
          startTime: dailyReadings.start_time,
          endTime: dailyReadings.end_time,
          startReading: dailyReadings.start_reading,
          endReading: dailyReadings.end_reading,
          morningReading: dailyReadings.morning_reading,
          eveningReading: dailyReadings.evening_reading,
          litresSold: dailyReadings.litres_sold,
          rate: dailyReadings.rate,
          amount: dailyReadings.amount,
        })
        .from(dailyReadings)
        .leftJoin(nozzles, eq(dailyReadings.nozzle_id, nozzles.id))
        .leftJoin(tanks, eq(nozzles.tank_id, tanks.id))
        .where(eq(dailyReadings.pump_id, pumpId)),
      db
        .select({
          id: productSales.id,
          date: productSales.date,
          productName: products.name,
          category: products.category,
          qty: productSales.qty,
          total: productSales.total,
          profit: productSales.profit,
        })
        .from(productSales)
        .leftJoin(products, eq(productSales.product_id, products.id))
        .where(eq(productSales.pump_id, pumpId)),
      db.select().from(expenses).where(eq(expenses.pump_id, pumpId)),
      db
        .select({
          id: creditSales.id,
          date: creditSales.date,
          customerName: creditCustomers.name,
          vehicleNo: creditCustomers.vehicle_no,
          type: creditSales.type,
          details: creditSales.details,
          total: creditSales.total,
          isPayment: creditSales.is_payment,
        })
        .from(creditSales)
        .leftJoin(creditCustomers, eq(creditSales.customer_id, creditCustomers.id))
        .where(eq(creditSales.pump_id, pumpId)),
      db.select().from(tanks).where(eq(tanks.pump_id, pumpId)),
    ]);

    const matchesDate = (d?: string | null) => d === pkDate || d === ymdDate;

    const readings = allReadings.filter((r) => matchesDate(r.date));
    const pSales = allPSales.filter((p) => matchesDate(p.date));
    const dayExpenses = allExpenses.filter((e) => matchesDate(e.date));
    const dayCredit = allCredit.filter((c) => matchesDate(c.date));

    let petrolLitres = 0;
    let dieselLitres = 0;
    let hioctaneLitres = 0;
    let totalFuelAmount = 0;

    for (const r of readings) {
      const ltr = r.litresSold || 0;
      const cat = normalizeFuelCategory(r.fuelType);
      if (cat === "Diesel") dieselLitres += ltr;
      else if (cat === "HiOctane") hioctaneLitres += ltr;
      else petrolLitres += ltr;
      totalFuelAmount += r.amount || 0;
    }
    const totalFuelLitres = petrolLitres + dieselLitres + hioctaneLitres;

    const totalProductSales = pSales.reduce((acc, p) => acc + (p.total || 0), 0);
    const totalProductProfit = pSales.reduce((acc, p) => acc + (p.profit || 0), 0);
    const totalExpenses = dayExpenses.reduce((acc, e) => acc + (e.amount || 0), 0);

    const creditGiven = dayCredit.filter((c) => c.isPayment === 0).reduce((acc, c) => acc + (c.total || 0), 0);
    const cashWasooli = dayCredit.filter((c) => c.isPayment === 1).reduce((acc, c) => acc + (c.total || 0), 0);

    const fuelProfit = calculateFuelProfitFromSource(
      { petrolLitres, dieselLitres, hioctaneLitres },
      rate,
      purchases
    );
    const grandTotalSales = totalFuelAmount + totalProductSales;
    const netProfit = fuelProfit + totalProductProfit - totalExpenses;

    return NextResponse.json({
      success: true,
      type: "daily",
      date: pkDate,
      rate,
      summary: {
        petrolLitres,
        dieselLitres,
        hioctaneLitres,
        totalFuelLitres,
        totalFuelAmount,
        totalProductSales,
        totalProductProfit,
        grandTotalSales,
        totalExpenses,
        fuelProfit,
        netProfit,
        creditGiven,
        cashWasooli,
      },
      readings,
      productSales: pSales,
      expenses: dayExpenses,
      creditTransactions: dayCredit,
      tanks: allTanks,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
