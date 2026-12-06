"use client";

import React, { useState, useEffect } from "react";
import { Header } from "@/components/layout/Header";
import {
  getAllQuestions,
  saveQuestion,
  deleteQuestion,
  batchDeleteQuestions,
  cleanupOrphanedQuestions,
  batchSaveQuestions,
  getUnitsForSubject,
  SUBJECTS_LIST,
} from "@/lib/firestore-admin";
import { generateSubjectExcelTemplate, downloadExcelFile } from "@/lib/excel-templates";
import { parseExcelFile, ParseResult } from "@/lib/excel-importer";
import {
  generateToonPromptTemplate,
  generateSubjectBookletPrompt,
  parseToonText,
} from "@/lib/toon-parser";
import { QuestionEditorModal } from "@/components/questions/QuestionEditorModal";
import { QuizQuestion, QuestionType, SubjectName, Unit } from "@/types";
import {
  FileSpreadsheet,
  Plus,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
  Search,
  Filter,
  X,
  HelpCircle,
  Sparkles,
  Layers,
  Edit2,
  Trash2,
} from "lucide-react";

export default function QuestionsBankPage() {
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSubject, setSelectedSubject] = useState<SubjectName>("فقه");
  const [units, setUnits] = useState<Unit[]>([]);

  // Filter & Search
  const [selectedType, setSelectedType] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedUnitFilter, setSelectedUnitFilter] = useState<string>("all");
  const [selectedLessonFilter, setSelectedLessonFilter] = useState<string>("all");
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const subj = params.get("subject");
    const uId = params.get("unitId");
    const lId = params.get("lessonId");
    if (subj && SUBJECTS_LIST.some((s) => s.name === subj)) {
      setSelectedSubject(subj as SubjectName);
    }
    if (uId) setSelectedUnitFilter(uId);
    if (lId) setSelectedLessonFilter(lId);
  }, []);

  // Excel & TOON Bulk Import State
  const [showImportBox, setShowImportBox] = useState(false);
  const [importResult, setImportResult] = useState<ParseResult | null>(null);
  const [importingToDb, setImportingToDb] = useState(false);
  const [importSuccessMsg, setImportSuccessMsg] = useState("");
  const [copiedToon, setCopiedToon] = useState(false);
  const [copiedBookletToon, setCopiedBookletToon] = useState(false);
  const [toonInput, setToonInput] = useState("");
  const [importTab, setImportTab] = useState<"file" | "toon">("file");

  // Question Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<QuizQuestion | null>(
    null
  );

  useEffect(() => {
    loadAllData(selectedSubject);
  }, [selectedSubject]);

  async function loadAllData(subject: SubjectName) {
    setLoading(true);
    try {
      const [allQ, loadedUnits] = await Promise.all([
        getAllQuestions(),
        getUnitsForSubject(subject),
      ]);
      setQuestions(allQ);
      setUnits(loadedUnits);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function refreshQuestions() {
    try {
      const allQ = await getAllQuestions();
      setQuestions(allQ);
    } catch (e) {
      console.error(e);
    }
  }

  // Filter questions by subject
  const subjectQuestions = questions.filter(
    (q) => q.subjectName === selectedSubject
  );

  // Detect orphaned questions (whose lesson/unit no longer exists in Firestore)
  const validLessonIds = new Set<string>();
  units.forEach((u) => {
    validLessonIds.add(`unit_exam_${u.id}`);
    u.lessons.forEach((l) => validLessonIds.add(l.id));
  });
  const orphanedSubjectQuestions =
    !loading && units.length > 0
      ? subjectQuestions.filter((q) => !validLessonIds.has(q.lessonId))
      : [];

  // Filter by Unit, Lesson, Type, and Search
  const activeFilterUnit = units.find((u) => u.id === selectedUnitFilter);
  const filteredQuestions = subjectQuestions.filter((q) => {
    if (selectedUnitFilter === "orphaned_only_unit") {
      if (validLessonIds.has(q.lessonId)) return false;
    } else if (selectedUnitFilter !== "all") {
      const unitLessonIds = new Set(activeFilterUnit?.lessons.map((l) => l.id) || []);
      unitLessonIds.add(`unit_exam_${selectedUnitFilter}`);
      if (q.unitId !== selectedUnitFilter && !unitLessonIds.has(q.lessonId)) {
        return false;
      }
    }
    if (selectedLessonFilter === "orphaned_only") {
      if (validLessonIds.has(q.lessonId)) return false;
    } else if (selectedLessonFilter !== "all" && q.lessonId !== selectedLessonFilter) {
      return false;
    }
    if (selectedType !== "all" && q.type !== selectedType) return false;
    if (searchQuery.trim()) {
      const qText = `${q.id} ${q.instruction} ${JSON.stringify(
        q.data || {}
      )}`.toLowerCase();
      if (!qText.includes(searchQuery.toLowerCase())) return false;
    }
    return true;
  });

  async function handleDeleteQuestion(id: string) {
    if (!confirm("هل أنت متأكد من حذف هذا السؤال؟")) return;
    try {
      await deleteQuestion(id);
      setQuestions((prev) => prev.filter((q) => q.id !== id));
      setSelectedQuestionIds((prev) => prev.filter((x) => x !== id));
    } catch (e) {
      alert("حدث خطأ أثناء حذف السؤال");
    }
  }

  async function handleBulkDelete(idsToDelete: string[], confirmMsg: string) {
    if (idsToDelete.length === 0) return;
    if (!confirm(confirmMsg)) return;
    setBulkDeleting(true);
    try {
      const deletedCount = await batchDeleteQuestions(idsToDelete);
      const idSet = new Set(idsToDelete);
      setQuestions((prev) => prev.filter((q) => !idSet.has(q.id)));
      setSelectedQuestionIds((prev) => prev.filter((x) => !idSet.has(x)));
      setImportSuccessMsg(`تم حذف ${deletedCount} سؤالاً بنجاح.`);
      setTimeout(() => setImportSuccessMsg(""), 4000);
    } catch (e) {
      console.error(e);
      alert("حدث خطأ أثناء الحذف الجماعي للأسئلة");
    } finally {
      setBulkDeleting(false);
    }
  }

  function toggleQuestionSelection(id: string) {
    setSelectedQuestionIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  // Excel Importer
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const buffer = evt.target?.result as ArrayBuffer;
      const parsed = parseExcelFile(buffer, selectedSubject);
      setImportResult(parsed);
    };
    reader.readAsArrayBuffer(file);
  };

  async function handleCommitImport() {
    if (!importResult || importResult.questions.length === 0) return;
    setImportingToDb(true);
    try {
      const res = await batchSaveQuestions(importResult.questions);
      setImportSuccessMsg(
        `تم بنجاح استيراد واعتماد ${res.saved} سؤالاً في قاعدة Firestore!`
      );
      setImportResult(null);
      await refreshQuestions();
      setTimeout(() => setImportSuccessMsg(""), 5000);
    } catch (e) {
      console.error(e);
      alert("حدث خطأ أثناء اعتماد الأسئلة.");
    } finally {
      setImportingToDb(false);
    }
  }

  return (
    <div className="flex-1 flex flex-col pb-12">
      <Header
        title="بنك الأسئلة المركزي ومركز الإكسل"
        subtitle={`المادة: ${selectedSubject} • ${subjectQuestions.length} سؤالاً`}
        breadcrumbs={[
          { title: "الرئيسية", href: "/dashboard" },
          { title: "بنك الأسئلة" },
        ]}
      />

      <main className="p-6 space-y-5 max-w-7xl mx-auto w-full">
        {/* Top Control Bar: Subject Selector & Primary Actions */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3 rounded-xl bg-surface-low border border-white/5">
          <div className="flex flex-wrap items-center gap-1.5">
            {SUBJECTS_LIST.map((sub) => (
              <button
                key={sub.name}
                onClick={() => setSelectedSubject(sub.name)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  selectedSubject === sub.name
                    ? "bg-primary text-[#0b0f19] font-bold shadow-sm"
                    : "bg-surface-container text-on-surface-muted hover:text-on-surface hover:bg-surface-high"
                }`}
              >
                {sub.title}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowImportBox(!showImportBox)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
                showImportBox
                  ? "bg-primary/10 border-primary/30 text-primary"
                  : "bg-surface-container border-white/5 text-on-surface hover:bg-surface-high"
              }`}
            >
              <Upload className="w-3.5 h-3.5 text-primary" />
              <span>استيراد شيت إكسل</span>
            </button>

            <button
              onClick={() => {
                setImportTab("toon");
                setShowImportBox(true);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/15 hover:bg-primary/25 text-xs text-primary font-bold transition-colors cursor-pointer border border-primary/30"
              title="فتح لوحة اقتراح برومبت TOON واستيراد الأسئلة"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>استيراد وبرومبت TOON ({selectedSubject})</span>
            </button>

            <button
              onClick={() => {
                const buffer = generateSubjectExcelTemplate(selectedSubject);
                downloadExcelFile(buffer, `قالب_أسئلة_${selectedSubject}.xlsx`);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-high border border-white/5 text-xs text-on-surface-muted hover:text-on-surface transition-colors cursor-pointer"
              title="تحميل شيت إكسل مهيأ للمادة"
            >
              <Download className="w-3.5 h-3.5 text-secondary" />
              <span>قالب إكسل</span>
            </button>

            <button
              onClick={() => {
                setEditingQuestion(null);
                setModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary text-[#0b0f19] text-xs font-bold hover:brightness-105 active:scale-95 transition-all cursor-pointer shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ إضافة سؤال بالمعالج</span>
            </button>
          </div>
        </div>

        {/* Success Alert */}
        {importSuccessMsg && (
          <div className="p-3.5 rounded-xl bg-secondary/15 border border-secondary/30 flex items-center gap-2.5 text-secondary text-xs font-bold">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{importSuccessMsg}</span>
          </div>
        )}

        {/* Orphaned Questions Cleanup Alert */}
        {orphanedSubjectQuestions.length > 0 && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-rose-200">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>
                يوجد <strong className="text-white">{orphanedSubjectQuestions.length}</strong> سؤالاً يتيماً في مادة{" "}
                <strong>{selectedSubject}</strong> مرتبطاً بدروس أو وحدات محذوفة سابقاً وتستهلك مساحة في Firestore.
              </span>
            </div>
            <button
              type="button"
              disabled={bulkDeleting}
              onClick={async () => {
                if (
                  !confirm(
                    `هل تريد تنظيف وحذف ${orphanedSubjectQuestions.length} سؤالاً يتيماً (غير مرتبط بأي درس أو وحدة حالية) من Firestore نهائياً؟`
                  )
                )
                  return;
                setBulkDeleting(true);
                try {
                  const deletedCount = await cleanupOrphanedQuestions(selectedSubject);
                  await refreshQuestions();
                  setImportSuccessMsg(`تم تنظيف وحذف ${deletedCount} سؤالاً يتيماً من Firestore بنجاح!`);
                  setTimeout(() => setImportSuccessMsg(""), 5000);
                } catch (e) {
                  console.error(e);
                  alert("حدث خطأ أثناء تنظيف الأسئلة اليتيمة");
                } finally {
                  setBulkDeleting(false);
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer disabled:opacity-50"
            >
              🧹 تنظيف الأسئلة اليتيمة ({orphanedSubjectQuestions.length})
            </button>
          </div>
        )}

        {/* Excel & TOON Bulk Import Panel */}
        {showImportBox && (
          <div className="p-5 rounded-xl bg-surface-low border border-white/10 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-white/5 pb-2.5">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-primary" />
                <h3 className="text-xs font-bold text-on-surface">
                  الاستيراد الجماعي الذكي (Excel / TOON) — مادة {selectedSubject}
                </h3>
              </div>
              <button
                onClick={() => {
                  setShowImportBox(false);
                  setImportResult(null);
                  setToonInput("");
                }}
                className="p-1 text-on-surface-muted hover:text-on-surface cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Mode Switcher */}
            <div className="flex rounded-lg bg-surface-container/60 p-1 border border-white/5 max-w-md">
              <button
                onClick={() => setImportTab("file")}
                className={`flex-1 py-1 text-xs font-bold rounded-md transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                  importTab === "file"
                    ? "bg-primary text-[#0b0f19] shadow-sm"
                    : "text-on-surface-muted hover:text-on-surface"
                }`}
              >
                <FileSpreadsheet className="w-3 h-3" />
                <span>ملف Excel (.xlsx)</span>
              </button>
              <button
                onClick={() => setImportTab("toon")}
                className={`flex-1 py-1 text-xs font-bold rounded-md transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                  importTab === "toon"
                    ? "bg-amber-400 text-[#0b0f19] shadow-sm"
                    : "text-on-surface-muted hover:text-on-surface"
                }`}
              >
                <Sparkles className="w-3 h-3" />
                <span>لصق كود TOON للذكاء الاصطناعي</span>
              </button>
            </div>

            {importTab === "file" ? (
              <div className="space-y-2">
                <p className="text-[11px] text-on-surface-muted leading-relaxed">
                  ارفع شيت إكسل بصيغة <code>.xlsx</code>. يقوم النظام بفحص الأعمدة والصفوف آلياً وعرض تقرير الأخطاء قبل الاعتماد النهائي في قاعدة Firestore.
                </p>
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary text-[#0b0f19] text-xs font-bold shadow-sm hover:brightness-105 transition-all cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>اختيار ملف Excel (.xlsx)</span>
                  <input
                    type="file"
                    accept=".xlsx, .xls"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Merged Prompt Suggestion / Download Bar directly above the Import Box */}
                <div className="p-3 rounded-xl bg-surface-container border border-white/10 flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-on-surface">
                      1. اقتراح التنزيل / نسخ برومبت TOON ({selectedSubject})
                    </div>
                    <p className="text-[11px] text-on-surface-muted">
                      انسخ البرومبت للذكاء الاصطناعي ثم الصق الناتج في مربع الاستيراد أسفله مباشرة.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const text = generateToonPromptTemplate(selectedSubject, "بنك الأسئلة والتمارين");
                        navigator.clipboard.writeText(text);
                        setCopiedToon(true);
                        setTimeout(() => setCopiedToon(false), 3000);
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/15 hover:bg-primary/25 text-xs text-primary font-bold transition-colors cursor-pointer border border-primary/30"
                    >
                      {copiedToon ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <Sparkles className="w-3.5 h-3.5" />}
                      <span>{copiedToon ? "تم نسخ برومبت TOON!" : `نسخ برومبت ${selectedSubject}`}</span>
                    </button>
                    {["حديث", "توحيد", "تفسير"].includes(selectedSubject) && (
                      <button
                        type="button"
                        onClick={() => {
                          const targetUnit = units.find((u) => u.id === selectedUnitFilter) || units[0];
                          const text = generateSubjectBookletPrompt(
                            selectedSubject,
                            targetUnit?.title || `الوحدة المقررة لمادة ${selectedSubject}`,
                            targetUnit?.lessons || []
                          );
                          navigator.clipboard.writeText(text);
                          setCopiedBookletToon(true);
                          setTimeout(() => setCopiedBookletToon(false), 3000);
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-high hover:bg-white/10 text-xs text-on-surface font-bold transition-colors cursor-pointer border border-white/10"
                      >
                        {copiedBookletToon ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <Sparkles className="w-3.5 h-3.5 text-primary" />}
                        <span>{copiedBookletToon ? "تم نسخ برومبت البوكليت!" : `📋 برومبت بوكليت ${selectedSubject}`}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const targetUnit = units.find((u) => u.id === selectedUnitFilter) || units[0];
                        const text = ["حديث", "توحيد", "تفسير"].includes(selectedSubject)
                          ? generateSubjectBookletPrompt(
                              selectedSubject,
                              targetUnit?.title || `الوحدة المقررة لمادة ${selectedSubject}`,
                              targetUnit?.lessons || []
                            )
                          : generateToonPromptTemplate(selectedSubject, targetUnit?.title || "بنك الأسئلة والتمارين");
                        const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = `TOON_الشرح_والأسئلة_${selectedSubject}.txt`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-high hover:bg-white/10 text-xs text-on-surface font-bold transition-colors cursor-pointer border border-white/10"
                    >
                      <Download className="w-3.5 h-3.5 text-primary" />
                      <span>تنزيل ملف (.txt)</span>
                    </button>
                  </div>
                </div>

                {/* Import Box directly underneath */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-on-surface">
                      2. مربع استيراد كود TOON (رفع ملف أو لصق):
                    </span>
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-container hover:bg-surface-high border border-white/10 text-[11px] font-bold text-primary cursor-pointer">
                      <Upload className="w-3 h-3" />
                      <span>رفع ملف (.txt / .toon)</span>
                      <input
                        type="file"
                        accept=".txt,.toon"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = (ev) => {
                            const content = String(ev.target?.result || "");
                            setToonInput(content);
                            if (content.trim()) {
                              setImportResult(parseToonText(content, selectedSubject));
                            }
                          };
                          reader.readAsText(file, "utf-8");
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </div>
                  <textarea
                    value={toonInput}
                    onChange={(e) => setToonInput(e.target.value)}
                    placeholder={`questions[N]{lesson_title,type,difficulty,instruction,options,answer,explanation}:\n  "الدرس الأول",mcq,easy,"نص السؤال","أ/ب/ج/د","أ","التعليل"...`}
                    rows={4}
                    className="w-full bg-[#0b0f19] border border-white/10 rounded-xl p-3 text-xs text-on-surface font-mono focus:outline-none focus:border-primary/50 resize-y"
                  />
                  <button
                    onClick={() => {
                      const parsed = parseToonText(toonInput, selectedSubject);
                      setImportResult(parsed);
                    }}
                    disabled={!toonInput.trim()}
                    className="px-4 py-1.5 rounded-lg bg-primary text-[#0b0f19] font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>تحليل ومعاينة أسئلة TOON</span>
                  </button>
                </div>
              </div>
            )}

            {/* Import Result Feedback */}
            {importResult && (
              <div className="flex items-center gap-3 text-xs p-3 rounded-lg bg-surface-container border border-white/5 flex-wrap">
                <span className="text-on-surface">
                  الأسئلة المستخرجة:{" "}
                  <strong className="text-primary font-mono">
                    {importResult.questions.length}
                  </strong>
                </span>
                {importResult.errors.length > 0 ? (
                  <span className="text-rose-400 font-bold">
                    ({importResult.errors.length} خطأ بحاجة لمراجعة)
                  </span>
                ) : (
                  <span className="text-secondary font-bold">
                    ✓ كافة الصفوف سليمة
                  </span>
                )}
                <button
                  onClick={handleCommitImport}
                  disabled={
                    importingToDb || importResult.questions.length === 0
                  }
                  className="px-3.5 py-1.5 bg-secondary text-[#0b0f19] rounded-lg font-bold text-xs transition-all disabled:opacity-50 cursor-pointer"
                >
                  {importingToDb ? "جاري الحفظ..." : "اعتماد الأسئلة في Firestore"}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Filters and Search Bar */}
        <div className="flex flex-col sm:flex-row items-center gap-3 p-3.5 rounded-xl bg-surface-low border border-white/5 text-xs">
          <div className="relative flex-1 w-full">
            <input
              type="text"
              placeholder="ابحث في نص السؤال، التوجيه، أو التعليل..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-surface-container rounded-lg pr-9 pl-4 py-2 text-on-surface border border-white/5 focus:outline-none focus:border-primary text-xs placeholder:text-outline"
            />
            <Search className="w-4 h-4 text-outline absolute right-3 top-1/2 -translate-y-1/2" />
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {/* Unit Filter */}
            <select
              value={selectedUnitFilter}
              onChange={(e) => {
                setSelectedUnitFilter(e.target.value);
                setSelectedLessonFilter("all");
                setSelectedQuestionIds([]);
              }}
              className="bg-surface-container rounded-lg px-3 py-2 text-on-surface border border-white/5 focus:outline-none focus:border-primary text-xs"
            >
              <option value="all">كافة الوحدات</option>
              <option value="orphaned_only_unit">⚠️ الأسئلة اليتيمة فقط ({orphanedSubjectQuestions.length})</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.title}
                </option>
              ))}
            </select>

            {/* Lesson / Unit Exam Filter (when a unit is selected) */}
            {selectedUnitFilter !== "all" && activeFilterUnit && (
              <select
                value={selectedLessonFilter}
                onChange={(e) => {
                  setSelectedLessonFilter(e.target.value);
                  setSelectedQuestionIds([]);
                }}
                className="bg-surface-container rounded-lg px-3 py-2 text-on-surface border border-white/5 focus:outline-none focus:border-primary text-xs"
              >
                <option value="all">كافة دروس الوحدة</option>
                {activeFilterUnit.lessons.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title}
                  </option>
                ))}
                <option value={`unit_exam_${selectedUnitFilter}`}>
                  🏆 الامتحان الشامل للوحدة
                </option>
              </select>
            )}

            {/* Type Filter */}
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="bg-surface-container rounded-lg px-3 py-2 text-on-surface border border-white/5 focus:outline-none focus:border-primary text-xs"
            >
              <option value="all">كافة الأنواع</option>
              <option value="mcq">اختيار من متعدد (MCQ)</option>
              <option value="true_false">صح أو خطأ</option>
              <option value="scenario">سيناريو فقهي / نازلة</option>
              <option value="spot_error">اكتشف الخطأ وصححه</option>
              <option value="fill_blank">أكمل الفراغ</option>
              <option value="matching">توصيل ومطابقة</option>
              <option value="rearrangement">ترتيب</option>
              <option value="sorting">تصنيف</option>
              <option value="short_answer">سؤال مقالي قصير (علل)</option>
              <option value="multi_text_field">كراسة البوكليت (حقول مسطرة)</option>
              <option value="sarf_transform">تحليل وتحويل صرفي (صرف)</option>
            </select>
          </div>
        </div>

        {/* Questions List */}
        <div className="rounded-xl bg-surface-low border border-white/5 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-muted pb-3 border-b border-white/5">
            <span>
              عرض <strong className="text-on-surface">{filteredQuestions.length}</strong> سؤالاً من إجمالي{" "}
              <strong className="text-on-surface">{subjectQuestions.length}</strong> في مادة {selectedSubject}
            </span>

            {filteredQuestions.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const visibleIds = filteredQuestions.map((q) => q.id);
                    const allSelected = visibleIds.every((id) => selectedQuestionIds.includes(id));
                    if (allSelected) {
                      setSelectedQuestionIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
                    } else {
                      setSelectedQuestionIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg bg-surface-container hover:bg-surface-high text-on-surface border border-white/10 font-semibold cursor-pointer"
                >
                  {filteredQuestions.every((q) => selectedQuestionIds.includes(q.id))
                    ? "إلغاء تحديد الكل"
                    : `تحديد الكل (${filteredQuestions.length})`}
                </button>

                {selectedQuestionIds.length > 0 && (
                  <button
                    type="button"
                    disabled={bulkDeleting}
                    onClick={() =>
                      handleBulkDelete(
                        selectedQuestionIds,
                        `هل أنت متأكد من حذف ${selectedQuestionIds.length} سؤالاً محدداً نهائياً؟`
                      )
                    }
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 font-bold cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف المحدد ({selectedQuestionIds.length})</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={bulkDeleting}
                  onClick={() =>
                    handleBulkDelete(
                      filteredQuestions.map((q) => q.id),
                      `تحذير: سيتم حذف جميع الأسئلة المطابقة للفلتر الحالي (${filteredQuestions.length} سؤالاً) نهائياً. هل تريد المتابعة؟`
                    )
                  }
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 text-white hover:bg-rose-700 font-bold cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف الكل المطابق ({filteredQuestions.length})</span>
                </button>
              </div>
            )}
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-on-surface-muted">
              جاري جلب الأسئلة...
            </div>
          ) : filteredQuestions.length === 0 ? (
            <div className="py-12 text-center text-xs text-on-surface-muted space-y-2">
              <HelpCircle className="w-8 h-8 text-outline mx-auto opacity-40" />
              <p>لا توجد أسئلة مطابقة للبحث الحالي في مادة {selectedSubject}.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredQuestions.map((q) => {
                const isChecked = selectedQuestionIds.includes(q.id);
                return (
                <div
                  key={q.id}
                  className={`p-4 rounded-xl border transition-colors space-y-2 ${
                    isChecked
                      ? "bg-primary/10 border-primary/40"
                      : "bg-surface-container/60 border-white/5 hover:border-white/10"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleQuestionSelection(q.id)}
                        className="w-4 h-4 rounded accent-primary cursor-pointer shrink-0"
                        title="تحديد للحذف الجماعي"
                      />
                      <span className="px-2 py-0.5 rounded bg-white/5 text-[10px] font-bold text-primary border border-white/5">
                        {q.type}
                      </span>
                      {q.unitTitle && (
                        <span className="px-2 py-0.5 rounded bg-white/5 text-[10px] text-on-surface-muted border border-white/5">
                          {q.unitTitle}
                        </span>
                      )}
                      <span className="text-xs font-bold text-on-surface">
                        {q.data?.question ||
                          q.data?.statement ||
                          q.data?.sentence ||
                          q.instruction ||
                          "سؤال بدون عنوان"}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => {
                          setEditingQuestion(q);
                          setModalOpen(true);
                        }}
                        className="p-1.5 rounded-lg hover:bg-white/5 text-on-surface-muted hover:text-primary transition-colors cursor-pointer"
                        title="تعديل السؤال"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteQuestion(q.id)}
                        className="p-1.5 rounded-lg hover:bg-white/5 text-on-surface-muted hover:text-error transition-colors cursor-pointer"
                        title="حذف السؤال"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Question details preview */}
                  {q.data?.situation && (
                    <div className="p-2.5 rounded-lg bg-[#0b0f19] text-[11px] text-secondary border border-white/5">
                      الواقعة: {q.data.situation}
                    </div>
                  )}

                  {q.data?.options && Array.isArray(q.data.options) && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {q.data.options.map((opt: string, idx: number) => (
                        <span
                          key={idx}
                          className={`text-[11px] px-2 py-0.5 rounded border ${
                            q.data.correctIndex === idx
                              ? "bg-secondary/15 border-secondary/40 text-secondary font-bold"
                              : "bg-surface-low border-white/5 text-on-surface-muted"
                          }`}
                        >
                          {opt}
                        </span>
                      ))}
                    </div>
                  )}

                  {q.data?.explanation && (
                    <p className="text-[11px] text-on-surface-muted pt-1 border-t border-white/5 line-clamp-1">
                      التعليل الأزهري: {q.data.explanation}
                    </p>
                  )}
                </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* Question Wizard Modal */}
      <QuestionEditorModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={async (q) => {
          await saveQuestion(q);
          await refreshQuestions();
        }}
        initialQuestion={editingQuestion}
        subjectName={selectedSubject}
        units={units}
      />
    </div>
  );
}
