"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Mail, MessageCircle, ArrowLeft, KeyRound } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [pumpName, setPumpName] = useState("");

  const waMessage = encodeURIComponent(
    `السلام علیکم! میں اپنے Nexeta Petrol اکاؤنٹ کا پاس ورڈ ری سیٹ کروانا چاہتا ہوں۔\n\nای میل: ${email || "(ای میل درج کریں)"}\nپمپ کا نام: ${pumpName || "(پمپ کا نام)"}`
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 text-slate-800">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-amber-400 text-slate-900 shadow-lg mb-4">
          <KeyRound className="w-7 h-7" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-white">پاس ورڈ ری سیٹ (Reset Password)</h1>
        <p className="mt-2 text-sm text-indigo-200">
          اکاؤنٹ کی تصدیق کے بعد نیا پاس ورڈ فوری طور پر سیٹ کر دیا جائے گا
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white/95 backdrop-blur-md py-8 px-6 sm:px-8 shadow-2xl rounded-3xl border border-white/20 space-y-5">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
              رجسٹرڈ ای میل (Registered Email)
            </label>
            <div className="relative">
              <Mail className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="email"
                placeholder="pump@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 text-sm font-medium"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
              پٹرول پمپ کا نام (Station Name)
            </label>
            <input
              type="text"
              placeholder="مثال: المدینہ پٹرولیم سروس"
              value={pumpName}
              onChange={(e) => setPumpName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 text-sm font-medium"
            />
          </div>

          <a
            href={`https://wa.me/923400072030?text=${waMessage}`}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl text-white font-bold bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-600/25 transition-all text-sm"
          >
            <MessageCircle className="w-4 h-4 fill-white" />
            <span>واٹس ایپ پر پاس ورڈ ری سیٹ کی درخواست بھیجیں</span>
          </a>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-xs">
            <Link href="/login" className="font-bold text-indigo-600 hover:underline flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>لاگ ان پر واپس جائیں</span>
            </Link>
            <span className="text-slate-400">0340-0072030</span>
          </div>
        </div>
      </div>
    </div>
  );
}
