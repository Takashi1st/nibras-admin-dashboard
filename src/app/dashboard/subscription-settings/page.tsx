"use client";

import React, { useEffect, useState } from "react";
import { Header } from "@/components/layout/Header";
import {
  getSubscriptionSettings,
  saveSubscriptionSettings,
} from "@/lib/firestore-admin";
import { useAuth } from "@/lib/auth-context";
import { PlatformSubscriptionSettings } from "@/types";
import {
  ShieldCheck,
  Phone,
  Banknote,
  MessageSquareText,
  CheckCircle2,
  Save,
  Power,
  AlertTriangle,
  Plus,
  X,
} from "lucide-react";

const INITIAL_FORM: PlatformSubscriptionSettings = {
  whatsappNumber: "",
  monthlyPrice: 50,
  yearlyPrice: 350,
  currency: "ج.م",
  monthlyLabel: "اشتراك شهري",
  yearlyLabel: "اشتراك سنوي",
  yearlyTag: "وفر ٤٠٪",
  welcomeMessage:
    "السلام عليكم ورحمة الله وبركاته، أود الاشتراك وتفعيل باقة تطبيق الأظهر لطالب الأزهر 🌟",
  paymentMethods: ["فودافون كاش", "إنستاباي", "محافظ إلكترونية"],
  isActive: true,
};

export default function SubscriptionSettingsPage() {
  const { user } = useAuth();
  const [form, setForm] = useState<PlatformSubscriptionSettings>(INITIAL_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [newMethod, setNewMethod] = useState("");

  useEffect(() => {
    async function load() {
      setLoading(true);
      const data = await getSubscriptionSettings();
      if (data) {
        setForm(data);
      }
      setLoading(false);
    }
    load();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    const cleanPhone = form.whatsappNumber.replace(/[^\d+]/g, "");
    if (!cleanPhone || cleanPhone.length < 10) {
      setErrorMsg("يرجى إدخال رقم واتساب صحيح (مثال: +2010xxxxxxxx)");
      return;
    }

    if (form.monthlyPrice < 0 || form.yearlyPrice < 0) {
      setErrorMsg("لا يمكن أن يكون سعر الاشتراك أقل من صفر.");
      return;
    }

    setSaving(true);
    try {
      await saveSubscriptionSettings({
        ...form,
        whatsappNumber: cleanPhone,
        updatedBy: user?.email || "admin",
      });
      setForm((prev) => ({ ...prev, whatsappNumber: cleanPhone }));
      setSuccessMsg(
        "تم حفظ إعدادات الاشتراك ورقم التواصل والأسعار بنجاح، وتم تحديث التطبيق فورياً!"
      );
      setTimeout(() => setSuccessMsg(""), 5000);
    } catch (err: any) {
      console.error(err);
      setErrorMsg("تعذر حفظ الإعدادات. تأكد من صلاحيات المشرف وقواعد Firestore.");
    } finally {
      setSaving(false);
    }
  }

  function handleAddPaymentMethod() {
    const trimmed = newMethod.trim();
    if (!trimmed || form.paymentMethods.includes(trimmed)) return;
    setForm((prev) => ({
      ...prev,
      paymentMethods: [...prev.paymentMethods, trimmed],
    }));
    setNewMethod("");
  }

  function handleRemovePaymentMethod(method: string) {
    setForm((prev) => ({
      ...prev,
      paymentMethods: prev.paymentMethods.filter((m) => m !== method),
    }));
  }

  return (
    <div className="flex-1 flex flex-col pb-12">
      <Header
        title="إدارة الاشتراك وأسعار الباقات"
        subtitle="التحكم الآمن والمركزي في رقم الدفع والأسعار"
        breadcrumbs={[
          { title: "الرئيسية", href: "/dashboard" },
          { title: "إعدادات الاشتراك والأسعار" },
        ]}
      />

      <main className="p-8 max-w-4xl mx-auto w-full space-y-6">
        {/* Security Notice */}
        <div className="p-4 rounded-xl bg-primary/10 border border-primary/25 flex items-start gap-3 text-xs">
          <ShieldCheck className="w-5 h-5 text-primary shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold text-primary">
              بيانات محمية ومشفرة الصلاحية
            </div>
            <p className="text-on-surface-muted leading-relaxed">
              لا يتم تخزين رقم التواصل أو الأسعار داخل كود تطبيق الطالب نهائياً؛ بل
              تُجلب مباشرة من هذه اللوحة عبر Firestore بحيث لا يستطيع أي مستخدم
              أو جهة خارجية التعديل عليها سوى المشرف العام.
            </p>
          </div>
        </div>

        {successMsg && (
          <div className="flex items-center gap-3 p-3.5 rounded-xl bg-secondary/10 border border-secondary/30 text-secondary text-xs font-semibold">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="flex items-center gap-3 p-3.5 rounded-xl bg-error/10 border border-error/30 text-error text-xs font-semibold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {loading ? (
          <div className="p-12 rounded-2xl bg-surface-low border border-white/5 text-center text-xs text-on-surface-muted">
            جاري تحميل إعدادات الاشتراك الحالية...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* 1. Activation Toggle & WhatsApp Number */}
            <div className="rounded-2xl bg-surface-low border border-white/5 p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-white/5 pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-secondary/15 border border-secondary/25 flex items-center justify-center text-secondary">
                    <Phone className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-on-surface">
                      رقم واتساب لاستقبال الاشتراكات
                    </h2>
                    <p className="text-[11px] text-on-surface-muted">
                      يظهر للطلاب داخل صفحة الاشتراك مع زر فتح المحادثة الفوري
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({ ...prev, isActive: !prev.isActive }))
                  }
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                    form.isActive
                      ? "bg-secondary/15 border-secondary/40 text-secondary"
                      : "bg-error/15 border-error/40 text-error"
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>{form.isActive ? "الاشتراكات مفعلة" : "متوقف مؤقتاً"}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block text-on-surface-muted mb-1.5 font-medium">
                    رقم الواتساب الرسمي (بالكود الدولي)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    required
                    placeholder="+2010xxxxxxxx"
                    value={form.whatsappNumber}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        whatsappNumber: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl bg-surface-container border border-white/10 px-4 py-2.5 text-on-surface font-mono text-sm focus:outline-none focus:border-primary"
                  />
                </div>

                <div>
                  <label className="block text-on-surface-muted mb-1.5 font-medium">
                    العملة المعروضة
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="ج.م"
                    value={form.currency}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, currency: e.target.value }))
                    }
                    className="w-full rounded-xl bg-surface-container border border-white/10 px-4 py-2.5 text-on-surface text-sm focus:outline-none focus:border-primary"
                  />
                </div>
              </div>
            </div>

            {/* 2. Pricing Plans */}
            <div className="rounded-2xl bg-surface-low border border-white/5 p-6 space-y-5">
              <div className="flex items-center gap-2.5 border-b border-white/5 pb-4">
                <div className="w-9 h-9 rounded-xl bg-primary/15 border border-primary/25 flex items-center justify-center text-primary">
                  <Banknote className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-on-surface">
                    أسعار الباقات
                  </h2>
                  <p className="text-[11px] text-on-surface-muted">
                    حدد سعر الباقة الشهرية والسنوية والشارة الترويجية
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-surface-container/60 border border-white/5 space-y-3">
                  <div className="font-bold text-primary">الباقة الأولى (شهرية)</div>
                  <div>
                    <label className="block text-on-surface-muted mb-1">
                      عنوان الباقة
                    </label>
                    <input
                      type="text"
                      value={form.monthlyLabel}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          monthlyLabel: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg bg-surface-low border border-white/10 px-3 py-2 text-on-surface focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-on-surface-muted mb-1">
                      السعر ({form.currency})
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={form.monthlyPrice}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          monthlyPrice: Number(e.target.value),
                        }))
                      }
                      className="w-full rounded-lg bg-surface-low border border-white/10 px-3 py-2 text-on-surface font-mono font-bold focus:outline-none focus:border-primary"
                    />
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-surface-container/60 border border-white/5 space-y-3">
                  <div className="font-bold text-secondary">الباقة الثانية (سنوية / ترم)</div>
                  <div>
                    <label className="block text-on-surface-muted mb-1">
                      عنوان الباقة
                    </label>
                    <input
                      type="text"
                      value={form.yearlyLabel}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          yearlyLabel: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg bg-surface-low border border-white/10 px-3 py-2 text-on-surface focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-on-surface-muted mb-1">
                        السعر ({form.currency})
                      </label>
                      <input
                        type="number"
                        min={0}
                        required
                        value={form.yearlyPrice}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            yearlyPrice: Number(e.target.value),
                          }))
                        }
                        className="w-full rounded-lg bg-surface-low border border-white/10 px-3 py-2 text-on-surface font-mono font-bold focus:outline-none focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="block text-on-surface-muted mb-1">
                        شارة العرض
                      </label>
                      <input
                        type="text"
                        placeholder="وفر ٤٠٪"
                        value={form.yearlyTag}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            yearlyTag: e.target.value,
                          }))
                        }
                        className="w-full rounded-lg bg-surface-low border border-white/10 px-3 py-2 text-on-surface focus:outline-none focus:border-primary"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Message & Payment Methods */}
            <div className="rounded-2xl bg-surface-low border border-white/5 p-6 space-y-4 text-xs">
              <div className="flex items-center gap-2.5 border-b border-white/5 pb-3">
                <MessageSquareText className="w-4 h-4 text-primary" />
                <h2 className="text-sm font-bold text-on-surface">
                  رسالة واتساب التلقائية ووسائل الدفع
                </h2>
              </div>

              <div>
                <label className="block text-on-surface-muted mb-1.5 font-medium">
                  الرسالة الجاهزة عند فتح واتساب
                </label>
                <textarea
                  rows={2}
                  value={form.welcomeMessage}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      welcomeMessage: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl bg-surface-container border border-white/10 p-3 text-on-surface focus:outline-none focus:border-primary resize-none"
                />
              </div>

              <div>
                <label className="block text-on-surface-muted mb-1.5 font-medium">
                  وسائل الدفع المتاحة
                </label>
                <div className="flex flex-wrap gap-2 mb-2.5">
                  {form.paymentMethods.map((method) => (
                    <span
                      key={method}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container border border-white/10 text-on-surface"
                    >
                      <span>{method}</span>
                      <button
                        type="button"
                        onClick={() => handleRemovePaymentMethod(method)}
                        className="text-on-surface-muted hover:text-error cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="أضف وسيلة دفع (مثال: فوري)"
                    value={newMethod}
                    onChange={(e) => setNewMethod(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddPaymentMethod();
                      }
                    }}
                    className="flex-1 rounded-lg bg-surface-container border border-white/10 px-3 py-2 text-on-surface focus:outline-none focus:border-primary"
                  />
                  <button
                    type="button"
                    onClick={handleAddPaymentMethod}
                    className="px-3 py-2 rounded-lg bg-surface-high hover:bg-surface-highest text-on-surface font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-3 rounded-xl bg-primary text-[#0b0f19] font-bold text-xs flex items-center gap-2 hover:brightness-105 active:scale-95 disabled:opacity-50 transition-all cursor-pointer shadow-lg shadow-primary/20"
              >
                <Save className="w-4 h-4" />
                <span>
                  {saving ? "جاري الحفظ..." : "حفظ وتحديث إعدادات الاشتراك"}
                </span>
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
