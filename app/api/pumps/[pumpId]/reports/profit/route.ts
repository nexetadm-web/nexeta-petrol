import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { 
  pumps, 
  dailyReadings, 
  fuelPurchases, 
  expenses, 
  productSales, 
  cashLoans, 
  cashLoanTransactions, 
  shifts, 
  nozzles, 
  tanks, 
  fuelRates 
} from "@/lib/schema";
import { eq, desc } from "drizzle-orm";
import { getTodayDatePK, formatDate, toStandardYMD } from "@/lib/formatters";
import { getRatesForDate } from "@/lib/rates";
import { calculateFuelProfitFromSource, normalizeFuelCategory } from "@/lib/calculations/pump-metrics";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: { pumpId: string } }
) {
  try {
    const pumpId = Number(params.pumpId);
    if (isNaN(pumpId)) {
      return NextResponse.json({ success: false, error: "Invalid pump ID" }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get("date");
    const date = dateParam ? formatDate(dateParam) : getTodayDatePK();
    const ymdDate = toStandardYMD(date);
    const matchesDate = (d?: string | null) => d === date || d === ymdDate;

    // 1. Pump Info
    const pumpRows = await db.select().from(pumps).where(eq(pumps.id, pumpId)).limit(1);
    const pumpInfo = pumpRows[0] || { pump_name: "Nexeta Petrol", city: "Lahore" };

    const rate = await getRatesForDate(pumpId, date);

    // 2. Daily Fuel Readings on this date
    const allReadings = await db
      .select({
        id: dailyReadings.id,
        date: dailyReadings.date,
        litresSold: dailyReadings.litres_sold,
        rate: dailyReadings.rate,
        amount: dailyReadings.amount,
        fuelType: tanks.fuel_type,
      })
      .from(dailyReadings)
      .leftJoin(nozzles, eq(dailyReadings.nozzle_id, nozzles.id))
      .leftJoin(tanks, eq(nozzles.tank_id, tanks.id))
      .where(eq(dailyReadings.pump_id, pumpId));

    const readings = allReadings.filter((r) => matchesDate(r.date));

    let totalFuelLitres = 0;
    let totalSaleIncome = 0;
    let petrolLitres = 0;
    let dieselLitres = 0;
    let hioctaneLitres = 0;
    const fuelBreakdown: Record<string, { litres: number; amount: number }> = {
      Petrol: { litres: 0, amount: 0 },
      Diesel: { litres: 0, amount: 0 },
      HOBC: { litres: 0, amount: 0 },
    };

    readings.forEach((r) => {
      const l = r.litresSold || 0;
      const amt = r.amount || 0;
      totalFuelLitres += l;
      totalSaleIncome += amt;
      const cat = normalizeFuelCategory(r.fuelType);
      if (cat === "Diesel") dieselLitres += l;
      else if (cat === "HiOctane") hioctaneLitres += l;
      else petrolLitres += l;

      const fType = r.fuelType || "Petrol";
      if (!fuelBreakdown[fType]) fuelBreakdown[fType] = { litres: 0, amount: 0 };
      fuelBreakdown[fType].litres += l;
      fuelBreakdown[fType].amount += amt;
    });

    // 3. Shifts on this date (Morning vs Evening vs Night)
    const allShifts = await db
      .select()
      .from(shifts)
      .where(eq(shifts.pump_id, pumpId))
      .orderBy(shifts.id);
    const dayShifts = allShifts.filter((s) => matchesDate(s.date));

    // 4. Fuel Purchases (all for margin calculation, and today's for tanker purchase cost)
    const allPurchases = await db
      .select()
      .from(fuelPurchases)
      .where(eq(fuelPurchases.pump_id, pumpId))
      .orderBy(desc(fuelPurchases.id));

    const purchases = allPurchases.filter((p) => matchesDate(p.date));
    const actualPurchaseCost = purchases.reduce((sum, p) => sum + (p.total_cost || 0), 0);

    const dealerFuelMargin = calculateFuelProfitFromSource(
      { petrolLitres, dieselLitres, hioctaneLitres },
      rate,
      allPurchases
    );
    const avgMarginPerLitre = totalFuelLitres > 0 ? dealerFuelMargin / totalFuelLitres : 0;

    const shiftBreakdown = dayShifts.map((s) => {
      const sLitres = s.total_sale_liters || 0;
      const sIncome = s.total_income || 0;
      const sProfit = Math.round(sLitres * avgMarginPerLitre * 100) / 100;
      return {
        shiftId: s.id,
        shiftName: s.shift_name,
        staffName: s.staff_name,
        startTime: s.start_time,
        endTime: s.end_time || "Active",
        litres: sLitres,
        income: sIncome,
        estimatedProfit: sProfit,
        openingCash: s.opening_cash,
        closingCash: s.closing_cash,
      };
    });

    const estimatedCOGS = Math.max(0, Math.round((totalSaleIncome - dealerFuelMargin) * 100) / 100);
    const purchaseCostApplied = actualPurchaseCost > 0 ? actualPurchaseCost : estimatedCOGS;

    // 5. Total Expenses on that date
    const allExpenses = await db.select().from(expenses).where(eq(expenses.pump_id, pumpId));
    const expenseRows = allExpenses.filter((e) => matchesDate(e.date));
    const totalExpenses = expenseRows.reduce((sum, e) => sum + (e.amount || 0), 0);

    // 6. Product Sales (Mobil Oil, etc.)
    const allPSales = await db.select().from(productSales).where(eq(productSales.pump_id, pumpId));
    const pSales = allPSales.filter((p) => matchesDate(p.date));
    const productSalesTotal = pSales.reduce((sum, p) => sum + (p.total || 0), 0);
    const productProfitTotal = pSales.reduce((sum, p) => sum + (p.profit || 0), 0);

    // 7. Cash Loans Repayments paid on that date
    const allLoanTx = await db.select().from(cashLoanTransactions).where(eq(cashLoanTransactions.pump_id, pumpId));
    const loanTxRows = allLoanTx.filter((t) => matchesDate(t.date));

    const loansPaidOut = loanTxRows
      .filter((t) => t.type === "pay")
      .reduce((sum, t) => sum + (t.amount || 0), 0);

    // 8. FINAL NET PROFIT & CASH IN HAND CALCULATION:
    // Net Profit = (Fuel Dealer Margin + Product Profit) - Total Expenses - (Loans Interest/Paid if applicable)
    const grossFuelProfit = Math.round((totalSaleIncome - estimatedCOGS) * 100) / 100;
    const grossTotalRevenue = totalSaleIncome + productSalesTotal;
    const netProfit = Math.round((grossFuelProfit + productProfitTotal - totalExpenses) * 100) / 100;

    // Cash In Hand = Gross Sale - Expenses - Loans Paid Out - (Actual Purchases Paid if any)
    const estimatedCashInHand = Math.round(
      (grossTotalRevenue - totalExpenses - loansPaidOut - actualPurchaseCost) * 100
    ) / 100;

    return NextResponse.json({
      success: true,
      pump: pumpInfo,
      date,
      summary: {
        grossSale: grossTotalRevenue,
        fuelSaleIncome: totalSaleIncome,
        totalFuelLitres,
        productSalesTotal,
        productProfitTotal,
        purchaseCost: purchaseCostApplied,
        actualTankerPurchases: actualPurchaseCost,
        totalExpenses,
        loansPaidOut,
        netProfit,
        isProfitable: netProfit >= 0,
        estimatedCashInHand,
      },
      fuelBreakdown,
      shiftBreakdown,
      expenses: expenseRows,
      purchases,
    });
  } catch (error: any) {
    console.error("GET daily profit report error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
