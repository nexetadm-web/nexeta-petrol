import Link from "next/link";
import { ArrowLeft, Lock } from "lucide-react";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8 text-slate-800">
      <div className="max-w-3xl mx-auto bg-white rounded-3xl shadow-md border border-slate-200 p-6 sm:p-10 space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900">پرائیویسی پالیسی (Privacy Policy)</h1>
              <p className="text-xs text-slate-500">Nexeta Petrol Pump SaaS</p>
            </div>
          </div>
          <Link href="/" className="text-xs font-bold text-indigo-600 hover:underline flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>واپس جائیں</span>
          </Link>
        </div>

        <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
          <section className="space-y-1.5">
            <h2 className="font-black text-slate-900">1. ہم کون سی معلومات جمع کرتے ہیں؟</h2>
            <p>
              رجسٹریشن کے وقت ہم صرف آپ کے پمپ کا نام، مالک کا نام، شہر، موبائل/واٹس ایپ نمبر اور لاگ ان ای میل محفوظ کرتے ہیں۔ ٹرائل اکاؤنٹ کے لیے شناختی کارڈ (CNIC) یا بینک کارڈ کی تفصیلات درکار نہیں ہوتیں۔
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-black text-slate-900">2. پاس ورڈ اور اکاؤنٹ سیکیورٹی</h2>
            <p>
              تمام پاس ورڈز کو انکرپٹڈ (hashed) شکل میں محفوظ کیا جاتا ہے اور سیشن ٹوکنز محفوظ HTTP-only کوکیز کے ذریعے کام کرتے ہیں۔ ہر اسٹیشن کا ڈیٹا الگ الگ (multi-tenant isolation) رکھا جاتا ہے۔
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-black text-slate-900">3. ڈیٹا کا استعمال</h2>
            <p>
              آپ کا موبائل نمبر اور ای میل صرف اکاؤنٹ لاگ ان، سپورٹ اور سبسکرپشن سے متعلق رابطے کے لیے استعمال ہوتے ہیں۔
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-black text-slate-900">4. رابطہ</h2>
            <p>
              پرائیویسی یا ڈیٹا حذف کرنے سے متعلق کسی بھی درخواست کے لیے واٹس ایپ{" "}
              <a href="https://wa.me/923400072030" target="_blank" rel="noopener noreferrer" className="text-emerald-600 font-bold hover:underline">
                0340-0072030
              </a>{" "}
              پر رابطہ کریں۔
            </p>
          </section>
        </div>

        <div className="pt-4 border-t border-slate-100 text-center text-xs text-slate-400">
          Developed by Naveed Bhatti 03400072030
        </div>
      </div>
    </div>
  );
}
