import { DailyRate } from "@/lib/types";

export interface PurchaseRateSource {
  fuel_type: string;
  rate: number;
}

export interface FuelLitresBreakdown {
  petrolLitres: number;
  dieselLitres: number;
  hioctaneLitres: number;
}

/**
 * Normalizes fuel type string into Petrol | Diesel | HiOctane
 */
export function normalizeFuelCategory(fuelType?: string | null): "Petrol" | "Diesel" | "HiOctane" {
  const f = (fuelType || "").toLowerCase();
  if (f.includes("diesel")) return "Diesel";
  if (f.includes("ho") || f.includes("oct") || f.includes("hobc")) return "HiOctane";
  return "Petrol";
}

/**
 * Calculates fuel profit strictly from source records:
 * selling rate (from central dailyRates) minus latest recorded purchase rate (from fuelPurchases).
 * If no purchase record exists for a fuel type, margin is 0 (no hardcoded fallback).
 */
export function calculateFuelProfitFromSource(
  breakdown: FuelLitresBreakdown,
  rate: DailyRate | null | undefined,
  purchases: PurchaseRateSource[]
): number {
  const latestPetrolPurchase = purchases.find((p) => normalizeFuelCategory(p.fuel_type) === "Petrol");
  const latestDieselPurchase = purchases.find((p) => normalizeFuelCategory(p.fuel_type) === "Diesel");
  const latestHiOctanePurchase = purchases.find((p) => normalizeFuelCategory(p.fuel_type) === "HiOctane");

  const petrolMargin =
    rate && latestPetrolPurchase && rate.petrol_rate > latestPetrolPurchase.rate
      ? rate.petrol_rate - latestPetrolPurchase.rate
      : 0;

  const dieselMargin =
    rate && latestDieselPurchase && rate.diesel_rate > latestDieselPurchase.rate
      ? rate.diesel_rate - latestDieselPurchase.rate
      : 0;

  const hioctaneRate = rate?.hioctane_rate || rate?.super_rate || 0;
  const hioctaneMargin =
    latestHiOctanePurchase && hioctaneRate > latestHiOctanePurchase.rate
      ? hioctaneRate - latestHiOctanePurchase.rate
      : 0;

  return Math.round(
    breakdown.petrolLitres * petrolMargin +
      breakdown.dieselLitres * dieselMargin +
      breakdown.hioctaneLitres * hioctaneMargin
  );
}
