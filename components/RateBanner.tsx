"use client";

import React, { useState, useEffect } from "react";
import { CheckCircle2, Clock, TrendingUp } from "lucide-react";
import { DailyRate } from "@/lib/types";
import { formatRs, formatDate, toStandardYMD } from "@/lib/formatters";
import {
  getSavedRateLocal,
  saveRateLocal,
  formatLastUpdatedText,
  StoredRateData,
} from "@/lib/store/rates";
import Link from "next/link";

interface RateBannerProps {
  initialRate: DailyRate | null;
  todayDateStr: string;
  onRatesUpdated?: (rate: any) => void;
}

export function RateBanner({ initialRate, todayDateStr, onRatesUpdated }: RateBannerProps) {
  // Initialize with initialRate or localStorage immediately to prevent layout shifts/warnings
  const [rate, setRate] = useState<DailyRate | null>(() => {
    if (initialRate) return initialRate;
    const local = getSavedRateLocal(todayDateStr);
    if (local) {
      return {
        id: local.pump_id || 0,
        pump_id: local.pump_id || 1,
        date: local.date,
        petrol_rate: local.petrol_rate,
        diesel_rate: local.diesel_rate,
        super_rate: local.super_rate,
        hioctane_rate: local.hioctane_rate,
      };
    }
    return null;
  });

  const [lastUpdated, setLastUpdated] = useState<string>("");

  const displayDate = formatDate(todayDateStr);

  // Sync state whenever initialRate or localStorage changes
  useEffect(() => {
    if (initialRate) {
      setRate(initialRate);
      // Save to localStorage as backup
      saveRateLocal({
        petrol_rate: initialRate.petrol_rate,
        diesel_rate: initialRate.diesel_rate,
        super_rate: initialRate.super_rate,
        hioctane_rate: initialRate.hioctane_rate,
        date: todayDateStr,
      });
      setLastUpdated(formatLastUpdatedText(new Date()));
      return;
    }

    // Check localStorage if initialRate is null
    const local = getSavedRateLocal(todayDateStr);
    if (local) {
      const restoredRate: DailyRate = {
        id: local.pump_id || 0,
        pump_id: local.pump_id || 1,
        date: local.date,
        petrol_rate: local.petrol_rate,
        diesel_rate: local.diesel_rate,
        super_rate: local.super_rate,
        hioctane_rate: local.hioctane_rate,
      };
      setRate(restoredRate);
      setLastUpdated(formatLastUpdatedText(local.updated_at));
    } else {
      // Fetch directly from /api/rates?date=today
      const ymd = toStandardYMD(todayDateStr) || new Date().toISOString().split("T")[0];
      fetch(`/api/rates?date=${ymd}`)
        .then((res) => res.json())
        .then((data) => {
          if (data.success && data.rate) {
            setRate(data.rate);
            saveRateLocal(data.rate, todayDateStr);
            setLastUpdated(formatLastUpdatedText(data.rate.updated_at || new Date()));
          }
        })
        .catch(() => {});
    }
  }, [initialRate, todayDateStr]);

  // Listen to custom window rate update events from other components
  useEffect(() => {
    const handleCustomUpdate = (e: any) => {
      const detail = e.detail as StoredRateData;
      if (detail) {
        setRate({
          id: detail.pump_id || 0,
          pump_id: detail.pump_id || 1,
          date: detail.date,
          petrol_rate: detail.petrol_rate,
          diesel_rate: detail.diesel_rate,
          super_rate: detail.super_rate,
          hioctane_rate: detail.hioctane_rate,
        });
        setLastUpdated(formatLastUpdatedText(detail.updated_at));
      }
    };

    window.addEventListener("nexeta_rates_updated", handleCustomUpdate);
    return () => {
      window.removeEventListener("nexeta_rates_updated", handleCustomUpdate);
    };
  }, []);

  // CASE 1: No rate set yet -- show info banner with link to Daily Rates page
  if (!rate) {
    return (
      <div className="w-full rounded-2xl p-5 mb-6 bg-amber-50 border-2 border-amber-300 shadow-md text-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-3 rounded-2xl bg-amber-500 text-white shadow-xs">
              <TrendingUp className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                  آج کے فیول ریٹس ابھی تک سیٹ نہیں ہیں
                </h3>
                <span className="text-xs px-2.5 py-0.5 rounded-full font-mono bg-slate-100 border border-slate-300 text-slate-700 font-bold">
                  {displayDate}
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1 font-medium">
                براہ کرم &ldquo;Daily Rates&rdquo; صفحے پر جا کر ریٹ درج کریں۔
              </p>
            </div>
          </div>
          <Link
            href="/rates"
            className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-md transition-all"
          >
            <TrendingUp className="w-4 h-4" />
            <span>Daily Rates پر جائیں</span>
          </Link>
        </div>
      </div>
    );
  }

  // CASE 2: Rate is active for today -- READ-ONLY display (no edit button)
  return (
    <div className="w-full rounded-2xl bg-white border border-slate-200 shadow-sm p-4 sm:p-5 mb-6 relative">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Left: Status info */}
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-emerald-100 text-emerald-700 border border-emerald-200 shadow-2xs">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-emerald-700">
                موجودہ ریٹ چل رہا ہے (Mojuda Rate Chal Raha Hai)
              </span>
              <span className="text-[11px] font-mono font-bold text-slate-700 px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-300">
                {displayDate}
              </span>
            </div>
            <div className="flex items-center gap-2 mt-1">
              <p className="text-xs text-slate-500 font-medium">
                تمام نوزلز کی ریڈنگز ان ریٹس پر حساب ہو رہی ہیں
              </p>
              {lastUpdated && (
                <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
                  • <Clock className="w-3 h-3 text-slate-400" />
                  <span>Aakhri update: {lastUpdated}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Center: Rates READ-ONLY Displays */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {/* Petrol */}
          <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <div>
              <div className="text-[10px] text-emerald-800 uppercase font-bold">Petrol (پٹرول)</div>
              <div className="text-sm font-extrabold text-slate-900 font-mono">
                {formatRs(rate.petrol_rate)} /L
              </div>
            </div>
          </div>

          {/* Diesel */}
          <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200">
            <div className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            <div>
              <div className="text-[10px] text-amber-800 uppercase font-bold">Diesel (ڈیزل)</div>
              <div className="text-sm font-extrabold text-slate-900 font-mono">
                {formatRs(rate.diesel_rate)} /L
              </div>
            </div>
          </div>

          {/* Super */}
          {rate.super_rate !== undefined && (
            <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-purple-50 border border-purple-200">
              <div className="w-2.5 h-2.5 rounded-full bg-purple-500" />
              <div>
                <div className="text-[10px] text-purple-800 uppercase font-bold">Super (سپر)</div>
                <div className="text-sm font-extrabold text-slate-900 font-mono">
                  {formatRs(rate.super_rate)} /L
                </div>
              </div>
            </div>
          )}

          {/* HOBC / Hi-Octane */}
          <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-pink-50 border border-pink-200">
            <div className="w-2.5 h-2.5 rounded-full bg-pink-500" />
            <div>
              <div className="text-[10px] text-pink-800 uppercase font-bold">HOBC (اوکٹین)</div>
              <div className="text-sm font-extrabold text-slate-900 font-mono">
                {formatRs(rate.hioctane_rate)} /L
              </div>
            </div>
          </div>

          {/* Link to Daily Rates page for editing */}
          <Link
            href="/rates"
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold border border-slate-300 transition-all hover:shadow-xs"
          >
            <TrendingUp className="w-3.5 h-3.5 text-indigo-600" />
            <span>Daily Rates</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
