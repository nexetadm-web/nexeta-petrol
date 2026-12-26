"use client";

import React, { useEffect, useRef, useState } from "react";
import { Printer, Share2, FileDown, X, CheckCircle2 } from "lucide-react";
import {
  ThermalPaperSize,
  ThermalReceiptData,
  StationPrintInfo,
  THERMAL_FOOTER,
  parseReceiptPayload,
  formatReceiptDateTime,
  shareOrDownloadReceipt,
} from "@/lib/thermal-export";

interface ThermalReceiptModalProps {
  open: boolean;
  onClose: () => void;
  receipt: ThermalReceiptData | null;
  station: StationPrintInfo;
}

function fmtRs(val: number | null | undefined) {
  return `Rs. ${Math.round(Number(val || 0)).toLocaleString("en-US")}`;
}

export default function ThermalReceiptModal({
  open,
  onClose,
  receipt,
  station,
}: ThermalReceiptModalProps) {
  const receiptRef = useRef<HTMLDivElement>(null);
  const [previewSize, setPreviewSize] = useState<ThermalPaperSize>(station.paperSize || "58mm");
  const [sharingMode, setSharingMode] = useState<"png" | "pdf" | null>(null);
  const [statusMsg, setStatusMsg] = useState<string>("");

  useEffect(() => {
    setPreviewSize(station.paperSize || "58mm");
  }, [station.paperSize, open]);

  if (!open || !receipt) return null;

  const payload = parseReceiptPayload(receipt);
  const dateTimeLabel = formatReceiptDateTime(receipt.date, receipt.created_at);

  const handlePrint = () => {
    if (!receiptRef.current) return;

    // 1. Ensure #thermal-receipt-print-root exists directly under <body>
    let printRoot = document.getElementById("thermal-receipt-print-root");
    if (!printRoot) {
      printRoot = document.createElement("div");
      printRoot.id = "thermal-receipt-print-root";
      document.body.appendChild(printRoot);
    }

    // 2. Clone receipt node into print root
    printRoot.innerHTML = "";
    const clone = receiptRef.current.cloneNode(true) as HTMLElement;
    printRoot.appendChild(clone);

    // 3. Inject exact @page width rule for 58mm or 80mm with 0 margin
    let pageStyle = document.getElementById("thermal-page-size-style") as HTMLStyleElement | null;
    if (!pageStyle) {
      pageStyle = document.createElement("style");
      pageStyle.id = "thermal-page-size-style";
      document.head.appendChild(pageStyle);
    }
    const pageWidth = previewSize === "80mm" ? "80mm" : "58mm";
    pageStyle.textContent = `@media print { @page { size: ${pageWidth} auto; margin: 0mm; } }`;

    document.body.classList.add("printing-thermal-receipt");

    const cleanup = () => {
      document.body.classList.remove("printing-thermal-receipt");
      if (printRoot) printRoot.innerHTML = "";
      window.removeEventListener("afterprint", cleanup);
    };

    window.addEventListener("afterprint", cleanup);

    // Slight delay ensures style & clone are painted before print dialog opens
    setTimeout(() => {
      window.print();
      // Fallback cleanup for mobile browsers that don't fire afterprint reliably
      setTimeout(cleanup, 1500);
    }, 60);
  };

  const handleShare = async (mode: "png" | "pdf") => {
    try {
      setSharingMode(mode);
      setStatusMsg("");
      const res = await shareOrDownloadReceipt(mode, receipt, station, previewSize);
      if (res.shared) {
        setStatusMsg(mode === "png" ? "تصویر شیئر ہو گئی (RawBT / Share)" : "PDF شیئر ہو گئی");
      } else if (res.downloaded) {
        setStatusMsg(mode === "png" ? "رسید PNG ڈاؤن لوڈ ہو گئی" : "رسید PDF ڈاؤن لوڈ ہو گئی");
      }
      setTimeout(() => setStatusMsg(""), 3500);
    } catch (err: any) {
      setStatusMsg(err?.message || "Export failed");
    } finally {
      setSharingMode(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden my-auto">
        {/* Modal Header */}
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
          <div>
            <h3 className="font-black text-base text-slate-900 flex items-center gap-2">
              <Printer className="w-4 h-4 text-indigo-600" />
              <span>تھرمل رسید پرنٹ (Thermal Receipt)</span>
              {receipt.isReprint && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-800 border border-amber-300">
                  REPRINT
                </span>
              )}
            </h3>
            <p className="text-[11px] text-slate-500 font-mono font-bold mt-0.5">
              {receipt.receipt_no} • {previewSize} Paper
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Quick 58mm / 80mm preview toggle */}
            <div className="flex rounded-lg border border-slate-300 bg-white p-0.5 text-[11px] font-mono font-bold">
              <button
                type="button"
                onClick={() => setPreviewSize("58mm")}
                className={`px-2 py-1 rounded-md transition-colors ${
                  previewSize === "58mm" ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                58mm
              </button>
              <button
                type="button"
                onClick={() => setPreviewSize("80mm")}
                className={`px-2 py-1 rounded-md transition-colors ${
                  previewSize === "80mm" ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                80mm
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-500"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Live Thermal Paper Preview Area */}
        <div className="p-4 sm:p-6 bg-slate-200/70 flex justify-center overflow-x-auto max-h-[60vh] overflow-y-auto">
          <div
            ref={receiptRef}
            className={`thermal-receipt ${
              previewSize === "80mm" ? "thermal-receipt-80" : "thermal-receipt-58"
            } shadow-md border border-slate-300 shrink-0`}
          >
            {/* Station Header */}
            <div className="text-center">
              <div className="font-black text-[1.25em] leading-tight uppercase tracking-tight">
                {station.stationName || "Nexeta Petrol"}
              </div>
              {station.stationAddress && (
                <div className="text-[0.85em] mt-0.5">{station.stationAddress}</div>
              )}
              {station.stationPhone && (
                <div className="text-[0.85em] thermal-mono">Tel: {station.stationPhone}</div>
              )}
            </div>

            <div className="thermal-divider" />

            {/* Receipt Type */}
            <div className="text-center font-bold text-[0.95em]">
              {receipt.receipt_type === "fuel_sale" && "FUEL SALE / فیول سیل رسید"}
              {receipt.receipt_type === "party_payment" && "CREDIT PAYMENT / ادھار وصولی"}
              {receipt.receipt_type === "shift_closing" && "SHIFT CLOSING / شفٹ کلوزنگ"}
            </div>
            {receipt.isReprint && (
              <div className="text-center text-[0.85em] font-bold">
                *** REPRINT / نقل رسید ***
              </div>
            )}

            <div className="thermal-divider" />

            {/* Meta: Receipt # & Date/Time */}
            <div className="space-y-0.5">
              <div className="flex justify-between gap-2">
                <span>Receipt # / رسید:</span>
                <span className="thermal-mono font-bold">{receipt.receipt_no}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span>Date / تاریخ:</span>
                <span className="thermal-mono">{dateTimeLabel}</span>
              </div>
            </div>

            <div className="thermal-divider" />

            {/* Body by Receipt Type */}
            {receipt.receipt_type === "fuel_sale" && (
              <div className="space-y-1">
                {payload.nozzle_name && (
                  <div className="flex justify-between gap-2">
                    <span>Nozzle / نوزل:</span>
                    <span className="font-bold">{payload.nozzle_name}</span>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <span>Fuel / ایندھن:</span>
                  <span className="font-bold">{receipt.fuel_type || "Petrol"}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Liters / لیٹرز:</span>
                  <span className="thermal-mono font-bold">
                    {Number(receipt.liters || 0).toFixed(2)} L
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Rate / ریٹ:</span>
                  <span className="thermal-mono">
                    Rs. {Number(receipt.rate || 0).toFixed(2)}/L
                  </span>
                </div>

                <div className="thermal-divider-solid" />

                <div className="flex justify-between gap-2 font-black text-[1.1em]">
                  <span>TOTAL / کل رقم:</span>
                  <span className="thermal-mono">{fmtRs(receipt.total_amount)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Payment / ادائیگی:</span>
                  <span className="font-bold">
                    {receipt.payment_type === "credit" ? "CREDIT / ادھار" : "CASH / نقد"}
                  </span>
                </div>

                {receipt.payment_type === "credit" && receipt.party_name && (
                  <>
                    <div className="thermal-divider" />
                    <div className="flex justify-between gap-2">
                      <span>Party / پارٹی:</span>
                      <span className="font-bold text-right">{receipt.party_name}</span>
                    </div>
                    {receipt.previous_balance !== undefined && receipt.previous_balance !== null && (
                      <div className="flex justify-between gap-2">
                        <span>Prev Bal / سابقہ:</span>
                        <span className="thermal-mono">{fmtRs(receipt.previous_balance)}</span>
                      </div>
                    )}
                    {receipt.new_balance !== undefined && receipt.new_balance !== null && (
                      <div className="flex justify-between gap-2 font-bold">
                        <span>New Bal / نیا بقایا:</span>
                        <span className="thermal-mono">{fmtRs(receipt.new_balance)}</span>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {receipt.receipt_type === "party_payment" && (
              <div className="space-y-1">
                <div className="flex justify-between gap-2">
                  <span>Type / نوعیت:</span>
                  <span className="font-bold">Credit Payment / وصولی</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Party / پارٹی:</span>
                  <span className="font-bold text-right">{receipt.party_name || "Customer"}</span>
                </div>
                {payload.description && (
                  <div className="flex justify-between gap-2">
                    <span>Note / تفصیل:</span>
                    <span className="text-right">{payload.description}</span>
                  </div>
                )}

                <div className="thermal-divider-solid" />

                {receipt.previous_balance !== undefined && receipt.previous_balance !== null && (
                  <div className="flex justify-between gap-2">
                    <span>Prev Bal / سابقہ:</span>
                    <span className="thermal-mono">{fmtRs(receipt.previous_balance)}</span>
                  </div>
                )}
                <div className="flex justify-between gap-2 font-black text-[1.1em]">
                  <span>Paid / وصول رقم:</span>
                  <span className="thermal-mono">{fmtRs(receipt.total_amount)}</span>
                </div>
                {receipt.new_balance !== undefined && receipt.new_balance !== null && (
                  <div className="flex justify-between gap-2 font-bold">
                    <span>New Bal / نیا بقایا:</span>
                    <span className="thermal-mono">{fmtRs(receipt.new_balance)}</span>
                  </div>
                )}
              </div>
            )}

            {receipt.receipt_type === "shift_closing" && (
              <div className="space-y-1">
                <div className="flex justify-between gap-2">
                  <span>Shift / شفٹ:</span>
                  <span className="font-bold">{payload.shift_name || "Shift"}</span>
                </div>
                {payload.staff_name && (
                  <div className="flex justify-between gap-2">
                    <span>Staff / انچارج:</span>
                    <span className="font-bold">{payload.staff_name}</span>
                  </div>
                )}
                {(payload.start_time || payload.end_time) && (
                  <div className="flex justify-between gap-2">
                    <span>Time / وقت:</span>
                    <span className="thermal-mono">
                      {payload.start_time || ""} - {payload.end_time || ""}
                    </span>
                  </div>
                )}

                <div className="thermal-divider" />

                {Number(receipt.liters || 0) > 0 && (
                  <div className="flex justify-between gap-2">
                    <span>Liters / لیٹرز:</span>
                    <span className="thermal-mono font-bold">
                      {Number(receipt.liters || 0).toFixed(2)} L
                    </span>
                  </div>
                )}
                <div className="flex justify-between gap-2 font-bold">
                  <span>Fuel Sale / فیول سیل:</span>
                  <span className="thermal-mono">{fmtRs(receipt.total_amount)}</span>
                </div>
                {payload.opening_cash !== undefined && (
                  <div className="flex justify-between gap-2">
                    <span>Opening / اوپننگ:</span>
                    <span className="thermal-mono">{fmtRs(payload.opening_cash)}</span>
                  </div>
                )}
                {payload.credit !== undefined && (
                  <div className="flex justify-between gap-2">
                    <span>Credit / ادھار:</span>
                    <span className="thermal-mono">{fmtRs(payload.credit)}</span>
                  </div>
                )}
                {payload.expense !== undefined && (
                  <div className="flex justify-between gap-2">
                    <span>Expense / خرچہ:</span>
                    <span className="thermal-mono">{fmtRs(payload.expense)}</span>
                  </div>
                )}

                <div className="thermal-divider-solid" />

                {payload.expected_cash !== undefined && (
                  <div className="flex justify-between gap-2">
                    <span>Expected / متوقع:</span>
                    <span className="thermal-mono font-bold">{fmtRs(payload.expected_cash)}</span>
                  </div>
                )}
                {payload.actual_cash !== undefined && (
                  <div className="flex justify-between gap-2 font-black text-[1.05em]">
                    <span>Submitted / وصول:</span>
                    <span className="thermal-mono">{fmtRs(payload.actual_cash)}</span>
                  </div>
                )}
                {payload.difference !== undefined && (
                  <div className="flex justify-between gap-2 font-bold">
                    <span>Diff / فرق:</span>
                    <span className="thermal-mono">
                      {Number(payload.difference) === 0
                        ? "Matched (0)"
                        : Number(payload.difference) < 0
                        ? `Short ${fmtRs(Math.abs(Number(payload.difference)))}`
                        : `Surplus +${fmtRs(Number(payload.difference))}`}
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="thermal-divider" />

            {/* Footer */}
            <div className="text-center space-y-0.5 pt-0.5">
              <div className="font-bold text-[0.9em]">Thank You! / شکریہ</div>
              <div className="thermal-mono font-bold text-[0.82em] leading-tight">
                {THERMAL_FOOTER}
              </div>
            </div>
          </div>
        </div>

        {/* Status Message */}
        {statusMsg && (
          <div className="mx-5 mt-3 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        {/* Action Footer */}
        <div className="p-4 sm:p-5 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={sharingMode !== null}
              onClick={() => handleShare("png")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition-all disabled:opacity-50"
              title="Share PNG image to RawBT or Bluetooth printer on Android"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{sharingMode === "png" ? "تيار ہو رہا ہے..." : "Share Image (RawBT)"}</span>
            </button>

            <button
              type="button"
              disabled={sharingMode !== null}
              onClick={() => handleShare("pdf")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs border border-slate-300 transition-all disabled:opacity-50"
              title="Share or download 58mm/80mm thermal PDF"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>{sharingMode === "pdf" ? "تیار ہو رہا ہے..." : `PDF (${previewSize})`}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-black text-xs shadow-md transition-all active:scale-95"
          >
            <Printer className="w-4 h-4" />
            <span>پرنٹ کریں (Print {previewSize})</span>
          </button>
        </div>
      </div>
    </div>
  );
}
