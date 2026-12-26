"use client";

import { useState } from "react";
import { StationPrintInfo, ThermalReceiptData } from "./thermal-export";

export interface RequestReceiptParams {
  pumpId?: number;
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
  recordPartyCredit?: boolean;
  payload?: Record<string, any> | null;
  date?: string;
}

export function useThermalReceipt() {
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [receiptData, setReceiptData] = useState<ThermalReceiptData | null>(null);
  const [stationInfo, setStationInfo] = useState<StationPrintInfo>({
    stationName: "Nexeta Petrol",
    paperSize: "58mm",
  });

  const openThermalReceipt = async (params: RequestReceiptParams) => {
    try {
      setReceiptLoading(true);
      const res = await fetch("/api/receipts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to generate receipt");
      }

      if (data.station) {
        setStationInfo(data.station);
      }

      setReceiptData({
        ...data.receipt,
        isReprint: Boolean(data.isReprint),
      });
      setReceiptOpen(true);
      return data;
    } finally {
      setReceiptLoading(false);
    }
  };

  const openExistingReceipt = (
    receipt: ThermalReceiptData,
    station: StationPrintInfo,
    isReprint = true
  ) => {
    setStationInfo(station);
    setReceiptData({ ...receipt, isReprint });
    setReceiptOpen(true);
  };

  return {
    receiptOpen,
    setReceiptOpen,
    receiptLoading,
    receiptData,
    stationInfo,
    openThermalReceipt,
    openExistingReceipt,
  };
}
