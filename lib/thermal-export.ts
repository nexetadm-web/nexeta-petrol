import jsPDF from "jspdf";

export type ThermalPaperSize = "58mm" | "80mm";

export interface ThermalReceiptData {
  receipt_no: string;
  receipt_type: "fuel_sale" | "party_payment" | "shift_closing";
  fuel_type?: string | null;
  liters?: number;
  rate?: number;
  total_amount: number;
  payment_type: string; // "cash" | "credit" | "payment" | "summary"
  party_name?: string | null;
  previous_balance?: number | null;
  new_balance?: number | null;
  payload_json?: string | null;
  payload?: Record<string, any> | null;
  date: string;
  created_at?: string;
  isReprint?: boolean;
}

export interface StationPrintInfo {
  stationName: string;
  stationPhone?: string;
  stationAddress?: string;
  paperSize: ThermalPaperSize;
}

export const THERMAL_FOOTER = "Developed by Naveed Bhatti 03400072030";

export function parseReceiptPayload(receipt: ThermalReceiptData): Record<string, any> {
  if (receipt.payload && typeof receipt.payload === "object") return receipt.payload;
  if (receipt.payload_json) {
    try {
      return JSON.parse(receipt.payload_json);
    } catch {
      return {};
    }
  }
  return {};
}

export function formatReceiptDateTime(dateStr: string, createdAt?: string): string {
  if (createdAt) {
    try {
      const d = new Date(createdAt);
      if (!isNaN(d.getTime())) {
        const timePart = d.toLocaleTimeString("en-PK", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
          timeZone: "Asia/Karachi",
        });
        return `${dateStr} ${timePart}`;
      }
    } catch {}
  }
  return dateStr;
}

function fmtMoney(val: number | null | undefined): string {
  const num = Number(val || 0);
  return `Rs. ${Math.round(num).toLocaleString("en-US")}`;
}

function fmtLiters(val: number | null | undefined): string {
  const num = Number(val || 0);
  return `${num.toFixed(2)} L`;
}

export interface ReceiptLine {
  kind: "title" | "subtitle" | "divider" | "row" | "bold-row" | "center" | "footer";
  left?: string;
  right?: string;
  text?: string;
}

export function buildReceiptLines(
  receipt: ThermalReceiptData,
  station: StationPrintInfo
): ReceiptLine[] {
  const payload = parseReceiptPayload(receipt);
  const dt = formatReceiptDateTime(receipt.date, receipt.created_at);
  const lines: ReceiptLine[] = [];

  lines.push({ kind: "title", text: station.stationName || "Nexeta Petrol" });
  if (station.stationAddress) {
    lines.push({ kind: "subtitle", text: station.stationAddress });
  }
  if (station.stationPhone) {
    lines.push({ kind: "subtitle", text: `Tel: ${station.stationPhone}` });
  }

  lines.push({ kind: "divider" });

  if (receipt.receipt_type === "fuel_sale") {
    lines.push({ kind: "center", text: "FUEL SALE RECEIPT / فیول سیل رسید" });
  } else if (receipt.receipt_type === "party_payment") {
    lines.push({ kind: "center", text: "CREDIT PAYMENT / ادھار وصولی رسید" });
  } else {
    lines.push({ kind: "center", text: "SHIFT CLOSING / شفٹ کلوزنگ خلاصہ" });
  }

  if (receipt.isReprint) {
    lines.push({ kind: "subtitle", text: "*** REPRINT / نقل رسید ***" });
  }

  lines.push({ kind: "divider" });
  lines.push({ kind: "row", left: "Receipt # / رسید:", right: receipt.receipt_no });
  lines.push({ kind: "row", left: "Date / تاریخ:", right: dt });
  lines.push({ kind: "divider" });

  if (receipt.receipt_type === "fuel_sale") {
    if (payload.nozzle_name) {
      lines.push({ kind: "row", left: "Nozzle / نوزل:", right: String(payload.nozzle_name) });
    }
    lines.push({
      kind: "row",
      left: "Fuel / ایندھن:",
      right: receipt.fuel_type || "Petrol",
    });
    lines.push({
      kind: "row",
      left: "Liters / لیٹرز:",
      right: fmtLiters(receipt.liters),
    });
    lines.push({
      kind: "row",
      left: "Rate / ریٹ:",
      right: `Rs. ${Number(receipt.rate || 0).toFixed(2)}/L`,
    });
    lines.push({ kind: "divider" });
    lines.push({
      kind: "bold-row",
      left: "TOTAL / کل رقم:",
      right: fmtMoney(receipt.total_amount),
    });
    lines.push({
      kind: "row",
      left: "Payment / ادائیگی:",
      right: receipt.payment_type === "credit" ? "CREDIT / ادھار" : "CASH / نقد",
    });

    if (receipt.payment_type === "credit" && receipt.party_name) {
      lines.push({ kind: "divider" });
      lines.push({ kind: "row", left: "Party / پارٹی:", right: receipt.party_name });
      if (receipt.previous_balance !== undefined && receipt.previous_balance !== null) {
        lines.push({
          kind: "row",
          left: "Prev Bal / سابقہ:",
          right: fmtMoney(receipt.previous_balance),
        });
      }
      if (receipt.new_balance !== undefined && receipt.new_balance !== null) {
        lines.push({
          kind: "bold-row",
          left: "New Bal / نیا بقایا:",
          right: fmtMoney(receipt.new_balance),
        });
      }
    }
  } else if (receipt.receipt_type === "party_payment") {
    lines.push({
      kind: "row",
      left: "Payment / ادائیگی:",
      right: "CREDIT PAYMENT / وصولی",
    });
    lines.push({
      kind: "row",
      left: "Party / پارٹی:",
      right: receipt.party_name || "Customer",
    });
    if (payload.description) {
      lines.push({ kind: "row", left: "Note / تفصیل:", right: String(payload.description) });
    }
    lines.push({ kind: "divider" });
    if (receipt.previous_balance !== undefined && receipt.previous_balance !== null) {
      lines.push({
        kind: "row",
        left: "Prev Bal / سابقہ:",
        right: fmtMoney(receipt.previous_balance),
      });
    }
    lines.push({
      kind: "bold-row",
      left: "Paid / وصول رقم:",
      right: fmtMoney(receipt.total_amount),
    });
    if (receipt.new_balance !== undefined && receipt.new_balance !== null) {
      lines.push({
        kind: "bold-row",
        left: "New Bal / نیا بقایا:",
        right: fmtMoney(receipt.new_balance),
      });
    }
  } else {
    // shift_closing
    lines.push({
      kind: "row",
      left: "Shift / شفٹ:",
      right: String(payload.shift_name || "Shift"),
    });
    if (payload.staff_name) {
      lines.push({ kind: "row", left: "Staff / انچارج:", right: String(payload.staff_name) });
    }
    if (payload.start_time || payload.end_time) {
      lines.push({
        kind: "row",
        left: "Time / وقت:",
        right: `${payload.start_time || ""} - ${payload.end_time || ""}`.trim(),
      });
    }
    lines.push({ kind: "divider" });
    if (Number(receipt.liters || 0) > 0) {
      lines.push({ kind: "row", left: "Total Liters / لیٹرز:", right: fmtLiters(receipt.liters) });
    }
    lines.push({
      kind: "row",
      left: "Fuel Sale / فیول سیل:",
      right: fmtMoney(receipt.total_amount),
    });
    if (payload.opening_cash !== undefined) {
      lines.push({
        kind: "row",
        left: "Opening Cash:",
        right: fmtMoney(payload.opening_cash),
      });
    }
    if (payload.credit !== undefined) {
      lines.push({
        kind: "row",
        left: "Credit / ادھار:",
        right: fmtMoney(payload.credit),
      });
    }
    if (payload.expense !== undefined) {
      lines.push({
        kind: "row",
        left: "Expense / خرچہ:",
        right: fmtMoney(payload.expense),
      });
    }
    lines.push({ kind: "divider" });
    if (payload.expected_cash !== undefined) {
      lines.push({
        kind: "row",
        left: "Expected / متوقع:",
        right: fmtMoney(payload.expected_cash),
      });
    }
    if (payload.actual_cash !== undefined) {
      lines.push({
        kind: "bold-row",
        left: "Submitted / وصول:",
        right: fmtMoney(payload.actual_cash),
      });
    }
    if (payload.difference !== undefined) {
      const diff = Number(payload.difference || 0);
      const diffLabel =
        diff === 0 ? "Matched (0)" : diff < 0 ? `Short ${fmtMoney(Math.abs(diff))}` : `Surplus +${fmtMoney(diff)}`;
      lines.push({
        kind: "bold-row",
        left: "Diff / فرق:",
        right: diffLabel,
      });
    }
  }

  lines.push({ kind: "divider" });
  lines.push({ kind: "center", text: "Thank You! / شکریہ" });
  lines.push({ kind: "footer", text: THERMAL_FOOTER });

  return lines;
}

/**
 * Renders the thermal receipt to a crisp PNG Blob (384px for 58mm, 576px for 80mm)
 * suitable for RawBT / Android Bluetooth printer sharing.
 */
export async function renderReceiptPngBlob(
  receipt: ThermalReceiptData,
  station: StationPrintInfo,
  paperSize: ThermalPaperSize
): Promise<Blob> {
  const widthPx = paperSize === "80mm" ? 576 : 384;
  const padX = paperSize === "80mm" ? 20 : 14;
  const baseFont = paperSize === "80mm" ? 18 : 14;
  const lines = buildReceiptLines(receipt, station);

  // Measure height
  let totalHeight = 24;
  for (const l of lines) {
    if (l.kind === "title") totalHeight += baseFont + 12;
    else if (l.kind === "subtitle") totalHeight += baseFont + 4;
    else if (l.kind === "divider") totalHeight += 14;
    else if (l.kind === "bold-row") totalHeight += baseFont + 10;
    else if (l.kind === "footer") totalHeight += baseFont + 14;
    else totalHeight += baseFont + 8;
  }
  totalHeight += 20;

  const canvas = document.createElement("canvas");
  canvas.width = widthPx;
  canvas.height = totalHeight;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, widthPx, totalHeight);
  ctx.fillStyle = "#000000";
  ctx.textBaseline = "top";

  let y = 14;

  for (const l of lines) {
    if (l.kind === "title") {
      ctx.font = `bold ${baseFont + 5}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(l.text || "", widthPx / 2, y, widthPx - padX * 2);
      y += baseFont + 12;
    } else if (l.kind === "subtitle") {
      ctx.font = `${baseFont - 2}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(l.text || "", widthPx / 2, y, widthPx - padX * 2);
      y += baseFont + 4;
    } else if (l.kind === "center") {
      ctx.font = `bold ${baseFont}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(l.text || "", widthPx / 2, y, widthPx - padX * 2);
      y += baseFont + 8;
    } else if (l.kind === "divider") {
      ctx.save();
      ctx.strokeStyle = "#000000";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(padX, y + 6);
      ctx.lineTo(widthPx - padX, y + 6);
      ctx.stroke();
      ctx.restore();
      y += 14;
    } else if (l.kind === "row" || l.kind === "bold-row") {
      const isBold = l.kind === "bold-row";
      ctx.font = `${isBold ? "bold " : ""}${baseFont - 1}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = "left";
      ctx.fillText(l.left || "", padX, y, (widthPx - padX * 2) * 0.55);

      ctx.font = `${isBold ? "bold " : ""}${baseFont - 1}px "Courier New", Courier, monospace`;
      ctx.textAlign = "right";
      ctx.fillText(l.right || "", widthPx - padX, y, (widthPx - padX * 2) * 0.55);
      y += baseFont + (isBold ? 10 : 8);
    } else if (l.kind === "footer") {
      ctx.font = `bold ${baseFont - 3}px "Courier New", Courier, monospace`;
      ctx.textAlign = "center";
      ctx.fillText(l.text || "", widthPx / 2, y + 4, widthPx - padX * 2);
      y += baseFont + 14;
    }
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Failed to render receipt PNG"));
    }, "image/png");
  });
}

/**
 * Generates an exact 58mm or 80mm thermal PDF Blob using jsPDF.
 */
export async function renderReceiptPdfBlob(
  receipt: ThermalReceiptData,
  station: StationPrintInfo,
  paperSize: ThermalPaperSize
): Promise<Blob> {
  const pngBlob = await renderReceiptPngBlob(receipt, station, paperSize);
  const dataUrl = await new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.readAsDataURL(pngBlob);
  });

  // Load image dimensions to calculate exact mm height preserving aspect ratio
  const imgDims = await new Promise<{ w: number; h: number }>((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.width, h: img.height });
    img.src = dataUrl;
  });

  const widthMm = paperSize === "80mm" ? 80 : 58;
  const heightMm = Math.max(60, Math.ceil((imgDims.h / imgDims.w) * widthMm) + 2);

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: [widthMm, heightMm],
  });

  doc.addImage(dataUrl, "PNG", 0, 1, widthMm, (imgDims.h / imgDims.w) * widthMm);
  return doc.output("blob");
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function shareOrDownloadReceipt(
  mode: "png" | "pdf",
  receipt: ThermalReceiptData,
  station: StationPrintInfo,
  paperSize: ThermalPaperSize
): Promise<{ shared: boolean; downloaded: boolean }> {
  const safeNo = (receipt.receipt_no || "receipt").replace(/[^a-zA-Z0-9_-]/g, "");
  const blob =
    mode === "png"
      ? await renderReceiptPngBlob(receipt, station, paperSize)
      : await renderReceiptPdfBlob(receipt, station, paperSize);

  const ext = mode === "png" ? "png" : "pdf";
  const mime = mode === "png" ? "image/png" : "application/pdf";
  const filename = `${safeNo}-${paperSize}.${ext}`;
  const file = new File([blob], filename, { type: mime });

  if (typeof navigator !== "undefined" && navigator.share) {
    try {
      const canShareFiles =
        typeof navigator.canShare === "function" ? navigator.canShare({ files: [file] }) : true;
      if (canShareFiles) {
        await navigator.share({
          title: `${station.stationName} - ${receipt.receipt_no}`,
          text: `Thermal Receipt ${receipt.receipt_no}`,
          files: [file],
        });
        return { shared: true, downloaded: false };
      }
    } catch (err: any) {
      // If user cancelled share sheet, don't force download
      if (err?.name === "AbortError") {
        return { shared: false, downloaded: false };
      }
    }
  }

  triggerDownload(blob, filename);
  return { shared: false, downloaded: true };
}
