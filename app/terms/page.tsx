import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8 text-slate-800">
      <div className="max-w-3xl mx-auto bg-white rounded-3xl shadow-md border border-slate-200 p-6 sm:p-10 space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900">شرائط و ضوابط (Terms of Service)</h1>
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
            <h2 className="font-black text-slate-900">1. سروس کا استعمال (Use of Service)</h2>
            <p>
              Nexeta Petrol SaaS پٹرول پمپ مالکان اور مینیجرز کے لیے روزانہ نوزل ریڈنگز، ٹینک اسٹاک، ادھار کھاتہ اور اخراجات کے ریکارڈ کے لیے کلاؤڈ سافٹ ویئر ہے۔ آپ اپنے اکاؤنٹ کے لاگ ان اور ڈیٹا کی درستگی کے خود ذمہ دار ہیں۔
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-black text-slate-900">2. 14 دن کا مفت ٹرائل اور ماہانہ فیس</h2>
            <p>
              نئے اسٹیشن کی رجسٹریشن پر 14 دن کا مکمل مفت ٹرائل دیا جاتا ہے۔ ٹرائل ختم ہونے پر کوئی خودکار کٹوتی نہیں ہوتی۔ سروس جاری رکھنے کے لیے ماہانہ فیس Rs. 3,000 Easypaisa، JazzCash یا Meezan Bank کے ذریعے ادا کر کے اکاؤنٹ ری نیو کروایا جا سکتا ہے۔
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-black text-slate-900">3. ڈیٹا کی ملکیت (Data Ownership)</h2>
            <p>
              آپ کے اسٹیشن کا تمام ریکارڈ (ریڈنگز، سیلز، کھاتہ، اخراجات) آپ کی ملکیت ہے۔ ہم آپ کا ڈیٹا کسی تیسرے فریق کو فروخت یا شیئر نہیں کرتے۔
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-black text-slate-900">4. سپورٹ اور رابطہ</h2>
            <p>
              کسی بھی تکنیکی مدد یا اکاؤنٹ کی بحالی کے لیے واٹس ایپ نمبر{" "}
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
