"use client";

import React, { useState, useEffect, useRef } from "react";
import { Header } from "@/components/layout/Header";
import {
  SUBJECTS_LIST,
  getUnitsForSubject,
  addUnit,
  updateUnit,
  deleteUnit,
  saveLesson,
  deleteLesson,
  getAllQuestions,
  saveQuestion,
  deleteQuestion,
  batchDeleteQuestions,
  batchSaveQuestions,
  moveLesson,
} from "@/lib/firestore-admin";
import { generateSubjectExcelTemplate, downloadExcelFile } from "@/lib/excel-templates";
import { parseExcelFile, ParseResult } from "@/lib/excel-importer";
import {
  generateToonPromptTemplate,
  generateLessonQuestionsToonPrompt,
  generateHadithComprehensiveBookletPrompt,
  parseToonText,
} from "@/lib/toon-parser";
import { parseDslToCards, serializeCardsToDsl } from "@/lib/dsl-converter";
import { CardTypePickerModal } from "@/components/curriculum/CardTypePickerModal";
import { CardEditorItem } from "@/components/curriculum/CardEditorItem";
import { CardPreview } from "@/components/curriculum/CardPreview";
import { QuestionEditorModal } from "@/components/questions/QuestionEditorModal";
import {
  SubjectName,
  Unit,
  Lesson,
  ExplanationCard,
  ExplanationCardType,
  QuizQuestion,
} from "@/types";
import {
  BookOpen,
  Plus,
  Trash2,
  Edit2,
  Save,
  Download,
  Upload,
  Eye,
  Layers,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  HelpCircle,
  Sparkles,
  FoldHorizontal,
  UnfoldHorizontal,
  Code,
  X,
  FileQuestion,
  FileSpreadsheet,
  FileText,
  AlertTriangle,
  Loader2,
  Copy,
  ArrowRightLeft,
  Calendar,
} from "lucide-react";

export default function UnifiedCurriculumPage() {
  const [selectedSubject, setSelectedSubject] = useState<SubjectName>("فقه");
  const [selectedSemester, setSelectedSemester] = useState<number>(1);
  const [units, setUnits] = useState<Unit[]>([]);
  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  // Tree collapse state
  const [isTreeVisible, setIsTreeVisible] = useState(true);
  const [expandedUnits, setExpandedUnits] = useState<Record<string, boolean>>({});

  // Dialog / form states
  const [showAddUnit, setShowAddUnit] = useState(false);
  const [newUnitTitle, setNewUnitTitle] = useState("");
  const [newUnitSemester, setNewUnitSemester] = useState<number>(1);
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const [editingUnitTitle, setEditingUnitTitle] = useState("");
  const [editingUnitSemester, setEditingUnitSemester] = useState<number>(1);

  const [showAddLesson, setShowAddLesson] = useState<string | null>(null);
  const [newLessonTitle, setNewLessonTitle] = useState("");

  // Move Lesson Modal State
  const [movingLesson, setMovingLesson] = useState<{ unitId: string; lesson: Lesson } | null>(null);
  const [targetMoveUnitId, setTargetMoveUnitId] = useState<string>("");
  const [isMovingLesson, setIsMovingLesson] = useState(false);

  // Cards in currently open lesson
  const [cards, setCards] = useState<ExplanationCard[]>([]);
  const [showCardPicker, setShowCardPicker] = useState(false);

  // Lesson tabs: 'cards' | 'questions' | 'raw_dsl'
  const [activeTab, setActiveTab] = useState<"cards" | "questions" | "raw_dsl">("cards");

  // Phone preview slide-over drawer
  const [showPhonePreview, setShowPhonePreview] = useState(false);

  // Questions for this lesson
  const [lessonQuestions, setLessonQuestions] = useState<QuizQuestion[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [questionModalOpen, setQuestionModalOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<QuizQuestion | null>(null);

  // Selected Unit Comprehensive Exam (3 stages inside curriculum workspace, no explanation)
  const [selectedUnitExamUnitId, setSelectedUnitExamUnitId] = useState<string | null>(null);
  const [activeExamStage, setActiveExamStage] = useState<1 | 2 | 3>(1);
  const [unitExamQuestions, setUnitExamQuestions] = useState<QuizQuestion[]>([]);
  const [loadingUnitExamQuestions, setLoadingUnitExamQuestions] = useState(false);
  const [unitExamToonInput, setUnitExamToonInput] = useState("");
  const [unitExamToonFileName, setUnitExamToonFileName] = useState("");
  const unitExamToonFileInputRef = useRef<HTMLInputElement>(null);
  const [copiedUnitExamToon, setCopiedUnitExamToon] = useState(false);
  const [downloadedUnitExamToon, setDownloadedUnitExamToon] = useState(false);
  const [isImportingUnitExamToon, setIsImportingUnitExamToon] = useState(false);
  const [selectedLessonQIds, setSelectedLessonQIds] = useState<string[]>([]);
  const [selectedExamQIds, setSelectedExamQIds] = useState<string[]>([]);
  const [bulkDeletingQuestions, setBulkDeletingQuestions] = useState(false);

  // Dedicated Lesson TOON Questions Import Modal
  const [isLessonToonModalOpen, setIsLessonToonModalOpen] = useState(false);
  const [lessonToonInput, setLessonToonInput] = useState("");
  const [isImportingLessonQuestions, setIsImportingLessonQuestions] = useState(false);
  const [downloadedLessonToon, setDownloadedLessonToon] = useState(false);
  const [copiedLessonToon, setCopiedLessonToon] = useState(false);
  const lessonToonFileInputRef = useRef<HTMLInputElement>(null);

  // Contextual Excel & TOON Template & Import States
  const fileInputRef = useRef<HTMLInputElement>(null);
  const toonFileInputRef = useRef<HTMLInputElement>(null);
  const [importPreview, setImportPreview] = useState<ParseResult | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importTargetUnitId, setImportTargetUnitId] = useState<string>("");
  const [downloadedToon, setDownloadedToon] = useState(false);
  const [copiedToon, setCopiedToon] = useState(false);
  const [toonInputText, setToonInputText] = useState("");
  const [toonFileName, setToonFileName] = useState("");
  const [importTab, setImportTab] = useState<"file" | "toon">("file");

  const handleDownloadToonTemplate = () => {
    const currentUnit = units.find((u) => u.id === selectedUnitId) || units[0];
    const unitTitle = currentUnit ? currentUnit.title : "الوحدة_الأولى";
    const text = generateToonPromptTemplate(selectedSubject, unitTitle);
    const safeUnitName = unitTitle.replace(/[\/\\?%*:|"<>]/g, "_").replace(/\s+/g, "_");
    const blob = new Blob(["\uFEFF" + text], { type: "text/plain;charset=utf-8" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `قالب_TOON_${selectedSubject}_${safeUnitName}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    setDownloadedToon(true);
    setTimeout(() => setDownloadedToon(false), 3000);
  };

  const handleCopyOrCreateToon = () => {
    const currentUnit = units.find((u) => u.id === selectedUnitId) || units[0];
    const text = generateToonPromptTemplate(selectedSubject, currentUnit?.title || "الوحدة الأولى");
    navigator.clipboard.writeText(text);
    setCopiedToon(true);
    setTimeout(() => setCopiedToon(false), 3000);
  };

  const handleParseToon = (overrideText?: string) => {
    const sourceText = overrideText !== undefined ? overrideText : toonInputText;
    const currentUnit = units.find((u) => u.id === selectedUnitId) || units[0];
    const targetUnitId = importTargetUnitId || (currentUnit ? currentUnit.id : (units[0]?.id || ""));
    const parsed = parseToonText(
      sourceText,
      selectedSubject,
      targetUnitId,
      currentUnit?.title
    );
    setImportPreview(parsed);
  };

  const handleToonFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setToonFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = (event.target?.result as string) || "";
      setToonInputText(text);
      handleParseToon(text);
    };
    reader.readAsText(file, "UTF-8");
    e.target.value = "";
  };

  const handleDownloadTemplate = () => {
    const currentUnit = units.find((u) => u.id === selectedUnitId) || units[0];
    const unitTitle = currentUnit ? currentUnit.title : "الوحدة_الأولى";
    const unitId = currentUnit ? currentUnit.id : undefined;
    const buffer = generateSubjectExcelTemplate(selectedSubject, unitTitle, unitId);
    const safeUnitName = unitTitle.replace(/[\/\\?%*:|"<>]/g, "_").replace(/\s+/g, "_");
    const fileName = `قالب_${selectedSubject}_${safeUnitName}.xlsx`;
    downloadExcelFile(buffer, fileName);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const currentUnit = units.find((u) => u.id === selectedUnitId) || units[0];
    const targetUnitId = currentUnit ? currentUnit.id : (units[0]?.id || "");
    setImportTargetUnitId(targetUnitId);

    const reader = new FileReader();
    reader.onload = (event) => {
      const buffer = event.target?.result as ArrayBuffer;
      if (buffer) {
        const parsed = parseExcelFile(
          buffer,
          selectedSubject,
          targetUnitId,
          currentUnit?.title
        );
        setImportPreview(parsed);
        setIsImportModalOpen(true);
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = "";
  };

  const handleCommitImport = async () => {
    if (!importPreview) return;

    setIsImporting(true);
    try {
      let targetUnitId = importTargetUnitId;
      if (!targetUnitId) {
        targetUnitId = await addUnit(selectedSubject, "الوحدة الأولى: الباب العام");
      }

      const allQuestionsToSave: QuizQuestion[] = [];

      for (const group of importPreview.lessonGroups) {
        const lessonId = `l_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const dslContent = serializeCardsToDsl(group.cards);

        await saveLesson(
          selectedSubject,
          targetUnitId,
          lessonId,
          group.lessonTitle,
          dslContent,
          "available"
        );

        group.questions.forEach((q) => {
          q.lessonId = lessonId;
          q.unitId = targetUnitId;
          q.subjectName = selectedSubject;
          q.lessonTitle = group.lessonTitle;
          allQuestionsToSave.push(q);
        });
      }

      if (allQuestionsToSave.length > 0) {
        await batchSaveQuestions(allQuestionsToSave);
      }

      await loadUnits(selectedSubject, targetUnitId);
      setIsImportModalOpen(false);
      setImportPreview(null);
      setToonInputText("");
      setToonFileName("");
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err: any) {
      console.error("Error committing import:", err);
      alert(`حدث خطأ أثناء الاستيراد: ${err.message || err}`);
    } finally {
      setIsImporting(false);
    }
  };

  useEffect(() => {
    loadUnits(selectedSubject);
  }, [selectedSubject]);

  useEffect(() => {
    if (selectedLesson && activeTab === "questions") {
      loadLessonQuestions();
    }
  }, [selectedLesson, activeTab]);

  async function loadUnits(subject: SubjectName, preferredUnitId?: string) {
    setLoading(true);
    try {
      const data = await getUnitsForSubject(subject);
      setUnits(data);

      const targetUnit =
        (preferredUnitId ? data.find((u) => u.id === preferredUnitId) : undefined) || data[0];

      const initialExpanded: Record<string, boolean> = {};
      data.forEach((u) => {
        initialExpanded[u.id] = targetUnit ? u.id === targetUnit.id : false;
      });
      setExpandedUnits(initialExpanded);

      if (targetUnit) {
        setSelectedUnitId(targetUnit.id);
        setImportTargetUnitId(targetUnit.id);
        if (targetUnit.lessons.length > 0) {
          selectLesson(targetUnit.id, targetUnit.lessons[0]);
        } else {
          setSelectedLesson(null);
          setCards([]);
        }
      } else {
        setSelectedLesson(null);
        setSelectedUnitId(null);
        setImportTargetUnitId("");
        setCards([]);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function loadLessonQuestions() {
    if (!selectedLesson) return;
    setLoadingQuestions(true);
    try {
      const allQ = await getAllQuestions(selectedSubject);
      const filtered = allQ.filter((q) => q.lessonId === selectedLesson.id);
      setLessonQuestions(filtered);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingQuestions(false);
    }
  }

  function toggleUnit(unitId: string) {
    setSelectedUnitId(unitId);
    setImportTargetUnitId(unitId);
    setExpandedUnits((prev) => ({
      ...prev,
      [unitId]: !prev[unitId],
    }));
  }

  function collapseAllUnits() {
    const collapsed: Record<string, boolean> = {};
    units.forEach((u) => {
      collapsed[u.id] = false;
    });
    setExpandedUnits(collapsed);
  }

  function expandAllUnits() {
    const expanded: Record<string, boolean> = {};
    units.forEach((u) => {
      expanded[u.id] = true;
    });
    setExpandedUnits(expanded);
  }

  async function loadUnitExamQuestions(unitId: string) {
    setLoadingUnitExamQuestions(true);
    try {
      const allQ = await getAllQuestions(selectedSubject);
      const filtered = allQ.filter((q) => q.lessonId === `unit_exam_${unitId}`);
      setUnitExamQuestions(filtered);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingUnitExamQuestions(false);
    }
  }

  function selectUnitExam(unitId: string) {
    setSelectedUnitId(unitId);
    setImportTargetUnitId(unitId);
    setSelectedLesson(null);
    setSelectedUnitExamUnitId(unitId);
    setCards([]);
    setSavedSuccess(false);
    loadUnitExamQuestions(unitId);
  }

  function selectLesson(unitId: string, lesson: Lesson) {
    setSelectedUnitExamUnitId(null);
    setSelectedUnitId(unitId);
    setImportTargetUnitId(unitId);
    setSelectedLesson(lesson);
    const parsedCards = parseDslToCards(lesson.explanation);
    setCards(parsedCards);
    setSavedSuccess(false);
  }

  async function handleAddUnit() {
    if (!newUnitTitle.trim()) return;
    try {
      const unitId = await addUnit(selectedSubject, newUnitTitle.trim(), undefined, newUnitSemester);
      const newUnit: Unit = {
        id: unitId,
        title: newUnitTitle.trim(),
        order: units.length,
        semester: newUnitSemester,
        lessons: [],
        subjectName: selectedSubject,
      };
      setUnits([...units, newUnit]);
      setExpandedUnits((prev) => ({ ...prev, [unitId]: true }));
      setSelectedUnitId(unitId);
      setImportTargetUnitId(unitId);
      setSelectedLesson(null);
      setCards([]);
      setNewUnitTitle("");
      setNewUnitSemester(selectedSemester);
      setShowAddUnit(false);
    } catch (e) {
      alert("حدث خطأ أثناء إضافة الوحدة");
    }
  }

  async function handleUpdateUnit(unitId: string) {
    if (!editingUnitTitle.trim()) return;
    try {
      await updateUnit(selectedSubject, unitId, editingUnitTitle.trim(), editingUnitSemester);
      setUnits((prev) =>
        prev.map((u) =>
          u.id === unitId
            ? { ...u, title: editingUnitTitle.trim(), semester: editingUnitSemester }
            : u
        )
      );
      setEditingUnitId(null);
    } catch (e) {
      alert("حدث خطأ أثناء تعديل الوحدة");
    }
  }

  async function handleMoveLessonSubmit() {
    if (!movingLesson || !targetMoveUnitId) return;
    if (movingLesson.unitId === targetMoveUnitId) {
      alert("الدرس موجود بالفعل في هذه الوحدة");
      return;
    }

    setIsMovingLesson(true);
    try {
      await moveLesson(
        selectedSubject,
        movingLesson.unitId,
        targetMoveUnitId,
        movingLesson.lesson.id
      );

      // Reload units to maintain order and structure
      await loadUnits(selectedSubject, targetMoveUnitId);

      // Update selected lesson if it was the one moved
      if (selectedLesson?.id === movingLesson.lesson.id) {
        setSelectedUnitId(targetMoveUnitId);
      }

      setMovingLesson(null);
      setTargetMoveUnitId("");
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err: any) {
      console.error("Error moving lesson:", err);
      alert(`حدث خطأ أثناء نقل الدرس: ${err.message || err}`);
    } finally {
      setIsMovingLesson(false);
    }
  }

  async function handleDeleteUnit(unitId: string, title: string) {
    if (!confirm(`هل أنت متأكد من حذف الوحدة "${title}" وكافة دروسها؟`)) return;
    try {
      await deleteUnit(selectedSubject, unitId);
      setUnits((prev) => prev.filter((u) => u.id !== unitId));
      if (selectedUnitId === unitId) {
        setSelectedLesson(null);
        setSelectedUnitId(null);
        setCards([]);
      }
    } catch (e) {
      alert("حدث خطأ أثناء حذف الوحدة");
    }
  }

  async function handleAddLesson(unitId: string) {
    if (!newLessonTitle.trim()) return;
    const lessonId = `l_${Date.now()}`;
    try {
      await saveLesson(
        selectedSubject,
        unitId,
        lessonId,
        newLessonTitle.trim(),
        "",
        "available"
      );
      const newLesson: Lesson = {
        id: lessonId,
        title: newLessonTitle.trim(),
        status: "available",
        explanation: "",
        order: 99,
        unitId,
        subjectName: selectedSubject,
      };

      setUnits((prev) =>
        prev.map((u) => {
          if (u.id === unitId) {
            return { ...u, lessons: [...u.lessons, newLesson] };
          }
          return u;
        })
      );

      selectLesson(unitId, newLesson);
      setNewLessonTitle("");
      setShowAddLesson(null);
    } catch (e) {
      alert("حدث خطأ أثناء إضافة الدرس");
    }
  }

  async function handleDeleteLesson(unitId: string, lessonId: string) {
    if (!confirm("هل أنت متأكد من حذف هذا الدرس؟")) return;
    try {
      await deleteLesson(selectedSubject, unitId, lessonId);
      setUnits((prev) =>
        prev.map((u) => {
          if (u.id === unitId) {
            return { ...u, lessons: u.lessons.filter((l) => l.id !== lessonId) };
          }
          return u;
        })
      );
      if (selectedLesson?.id === lessonId) {
        setSelectedLesson(null);
        setCards([]);
      }
    } catch (e) {
      alert("حدث خطأ أثناء حذف الدرس");
    }
  }

  function handleAddCard(type: ExplanationCardType) {
    let initialExtra: Record<string, any> = {};

    switch (type) {
      case "tawheedRuling":
        initialExtra = {
          issue_title: "",
          ruling_badge: "واجب عقلاً",
          definition: "",
          naqli_proof: "",
          aqli_proof: "",
        };
        break;
      case "tawheedDetails":
        initialExtra = {
          title: "",
          items: [{ point: "", explanation: "" }],
        };
        break;
      case "surahIntro":
        initialExtra = {
          surah_name: "",
          is_makki: true,
          verses_count: 0,
          revelation_order: 0,
          cause_of_revelation: "",
          key_themes: [],
        };
        break;
      case "tafsirAnalysis":
        initialExtra = {
          ayah_text: "",
          surah_name: "",
          ayah_number: 1,
          vocabulary: [{ word: "", meaning: "" }],
          qiraat: [],
          grammar_notes: "",
        };
        break;
      case "hadithText":
        initialExtra = {
          title: "",
          takhrij: "متفق عليه",
          hadithText: "",
          narrator: "",
          extraCharacter: "",
        };
        break;
      case "hadithVocab":
        initialExtra = {
          title: "معاني المفردات والمباحث العربية",
          items: [{ word: "", meaning: "", linguistic: "" }],
        };
        break;
      case "hadithExplanation":
        initialExtra = {
          title: "الشرح والمباحث والفوائد",
          items: [{ point: "", explanation: "" }],
        };
        break;
      case "comparison":
        initialExtra = {
          title: "مقارنة فقهية بين المذاهب",
          col1_title: "الرأي الأول",
          col1_text: "",
          col2_title: "الرأي الثاني",
          col2_text: "",
        };
        break;
      case "wordMeaning":
        initialExtra = {
          title: "معاني مفردات ومصطلحات الدرس",
          items: [{ word: "", meaning: "" }],
        };
        break;
      case "microQuiz":
        initialExtra = {
          question: "",
          is_true: true,
          explanation: "",
        };
        break;
      default:
        initialExtra = {};
        break;
    }

    const newCard: ExplanationCard = {
      type,
      content: "",
      extraData: initialExtra,
    };

    setCards([...cards, newCard]);
  }

  function handleUpdateCard(index: number, updated: ExplanationCard) {
    const next = [...cards];
    next[index] = updated;
    setCards(next);
  }

  function handleDeleteCard(index: number) {
    const next = [...cards];
    next.splice(index, 1);
    setCards(next);
  }

  function handleMoveCard(index: number, direction: "up" | "down") {
    if (direction === "up" && index === 0) return;
    if (direction === "down" && index === cards.length - 1) return;
    const targetIdx = direction === "up" ? index - 1 : index + 1;
    const next = [...cards];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    setCards(next);
  }

  async function handleSaveLessonCards() {
    if (!selectedLesson || !selectedUnitId) return;
    setSaving(true);
    try {
      const dslExplanation = serializeCardsToDsl(cards);
      await saveLesson(
        selectedSubject,
        selectedUnitId,
        selectedLesson.id,
        selectedLesson.title,
        dslExplanation,
        selectedLesson.status
      );

      setUnits((prev) =>
        prev.map((u) => {
          if (u.id === selectedUnitId) {
            return {
              ...u,
              lessons: u.lessons.map((l) =>
                l.id === selectedLesson.id ? { ...l, explanation: dslExplanation } : l
              ),
            };
          }
          return u;
        })
      );

      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (e) {
      alert("حدث خطأ أثناء حفظ الشرح");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteQuestion(qId: string) {
    if (!confirm("هل أنت متأكد من حذف هذا السؤال؟")) return;
    try {
      await deleteQuestion(qId);
      setLessonQuestions((prev) => prev.filter((q) => q.id !== qId));
      setUnitExamQuestions((prev) => prev.filter((q) => q.id !== qId));
      setSelectedLessonQIds((prev) => prev.filter((id) => id !== qId));
      setSelectedExamQIds((prev) => prev.filter((id) => id !== qId));
    } catch (e) {
      alert("حدث خطأ أثناء حذف السؤال");
    }
  }

  async function handleBulkDeleteCurriculumQuestions(idsToDelete: string[], confirmMsg: string) {
    if (idsToDelete.length === 0) return;
    if (!confirm(confirmMsg)) return;
    setBulkDeletingQuestions(true);
    try {
      await batchDeleteQuestions(idsToDelete);
      const idSet = new Set(idsToDelete);
      setLessonQuestions((prev) => prev.filter((q) => !idSet.has(q.id)));
      setUnitExamQuestions((prev) => prev.filter((q) => !idSet.has(q.id)));
      setSelectedLessonQIds((prev) => prev.filter((id) => !idSet.has(id)));
      setSelectedExamQIds((prev) => prev.filter((id) => !idSet.has(id)));
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (e) {
      console.error(e);
      alert("حدث خطأ أثناء الحذف الجماعي للأسئلة");
    } finally {
      setBulkDeletingQuestions(false);
    }
  }

  // Handle Download TOON Questions Prompt for CURRENT LESSON
  const handleDownloadLessonQuestionsToonPrompt = () => {
    if (!selectedLesson) return;
    const unitTitle = currentUnit ? currentUnit.title : "الوحدة الحالية";
    const text = generateLessonQuestionsToonPrompt(selectedSubject, unitTitle, selectedLesson.title);
    const safeLessonName = selectedLesson.title.replace(/[\/\\?%*:|"<>]/g, "_").replace(/\s+/g, "_");
    const blob = new Blob(["\uFEFF" + text], { type: "text/plain;charset=utf-8" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `أسئلة_TOON_${selectedSubject}_${safeLessonName}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    setDownloadedLessonToon(true);
    setTimeout(() => setDownloadedLessonToon(false), 3000);
  };

  const handleCopyLessonQuestionsToonPrompt = () => {
    if (!selectedLesson) return;
    const unitTitle = currentUnit ? currentUnit.title : "الوحدة الحالية";
    const text = generateLessonQuestionsToonPrompt(selectedSubject, unitTitle, selectedLesson.title);
    navigator.clipboard.writeText(text);
    setCopiedLessonToon(true);
    setTimeout(() => setCopiedLessonToon(false), 3000);
  };

  // Commit TOON questions strictly scoped to the active lesson
  const handleCommitLessonToonQuestions = async () => {
    if (!selectedLesson || !selectedUnitId || !lessonToonInput.trim()) return;

    setIsImportingLessonQuestions(true);
    try {
      const parsed = parseToonText(
        lessonToonInput,
        selectedSubject,
        selectedUnitId,
        currentUnit?.title
      );

      if (parsed.errors.length > 0) {
        alert(`أخطاء في التنسيق:\n${parsed.errors.join("\n")}`);
        setIsImportingLessonQuestions(false);
        return;
      }

      if (parsed.allQuestions.length === 0) {
        alert("لم يتم العثور على أي أسئلة في النص المدخل. تأكد من وجود قسم questions[N]{...}");
        setIsImportingLessonQuestions(false);
        return;
      }

      // STRICT SCOPING: Every question is forcefully attached to this exact lesson and unit!
      const questionsToSave: QuizQuestion[] = parsed.allQuestions.map((q) => ({
        ...q,
        lessonId: selectedLesson.id,
        lessonTitle: selectedLesson.title,
        unitId: selectedUnitId,
        unitTitle: currentUnit?.title,
        subjectName: selectedSubject,
      }));

      await batchSaveQuestions(questionsToSave);

      // Refresh lesson questions
      const updatedQuestions = await getAllQuestions(selectedSubject);
      setLessonQuestions(updatedQuestions.filter((q) => q.lessonId === selectedLesson.id));

      setLessonToonInput("");
      setIsLessonToonModalOpen(false);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err: any) {
      console.error("Error saving lesson TOON questions:", err);
      alert(`حدث خطأ أثناء حفظ الأسئلة: ${err.message || err}`);
    } finally {
      setIsImportingLessonQuestions(false);
    }
  };

  const currentUnit = units.find((u) => u.id === selectedUnitId);

  return (
    <div className="flex-1 flex flex-col pb-12">
      <Header
        title="استوديو المناهج والدروس الموحد"
        subtitle={`المادة: ${selectedSubject} • شروحات وأسئلة تفاعلية`}
        breadcrumbs={[
          { title: "الرئيسية", href: "/dashboard" },
          { title: "استوديو المحتوى" },
        ]}
      />

      <main className="p-6 space-y-5 max-w-7xl mx-auto w-full">
        {/* Top Control Bar: Subject Selector & Actions */}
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
            {/* Hidden File Input for Excel Import */}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              accept=".xlsx,.xls"
              className="hidden"
            />

            {/* Contextual Template Download */}
            <button
              onClick={handleDownloadTemplate}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-high text-xs text-on-surface-muted hover:text-on-surface transition-colors cursor-pointer border border-white/5"
              title="تحميل شيت إكسل ذكي مهيأ لهذه المادة والوحدة الحالية"
            >
              <Download className="w-3.5 h-3.5 text-secondary" />
              <span>قالب إكسل</span>
            </button>

            {/* Open Import Modal */}
            <button
              onClick={() => {
                const currentUnit = units.find((u) => u.id === selectedUnitId) || units[0];
                setImportTargetUnitId(currentUnit ? currentUnit.id : (units[0]?.id || ""));
                setIsImportModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 hover:bg-primary/20 text-xs text-primary font-bold transition-colors cursor-pointer border border-primary/20"
              title="استيراد دروس وشروحات وبنك أسئلة من ملف إكسل أو نص TOON"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>استيراد المنهج (Excel / TOON)</span>
            </button>

            {/* Toggle Tree View */}
            <button
              onClick={() => setIsTreeVisible(!isTreeVisible)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                isTreeVisible
                  ? "bg-surface-container text-on-surface"
                  : "bg-primary/10 text-primary font-bold border border-primary/20"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{isTreeVisible ? "إخفاء الشجرة" : "إظهار شجرة المنهج"}</span>
            </button>
          </div>
        </div>

        {/* Main Work Area */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Collapsible Units & Lessons Tree */}
          {isTreeVisible && (
            <div className="lg:col-span-4 rounded-xl bg-surface-low border border-white/5 p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-white/5 pb-2.5">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-primary" />
                  <span className="text-xs font-bold text-on-surface">وحدات ودروس المنهج</span>
                </div>
                <button
                  onClick={() => {
                    setNewUnitSemester(selectedSemester);
                    setShowAddUnit(true);
                  }}
                  className="px-2 py-1 rounded-md bg-primary text-[#0b0f19] font-bold text-[11px] hover:brightness-105 cursor-pointer"
                >
                  + وحدة جديدة
                </button>
              </div>

              {/* Semester Tabs Switcher */}
              <div className="flex rounded-lg bg-surface-container p-1 border border-white/5">
                <button
                  onClick={() => setSelectedSemester(1)}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
                    selectedSemester === 1
                      ? "bg-primary text-[#0b0f19] shadow-sm"
                      : "text-on-surface-muted hover:text-on-surface"
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>الفصل الأول</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                      selectedSemester === 1
                        ? "bg-[#0b0f19]/20 text-[#0b0f19]"
                        : "bg-surface-high text-on-surface-muted"
                    }`}
                  >
                    {units.filter((u) => (u.semester ?? 1) === 1).length}
                  </span>
                </button>
                <button
                  onClick={() => setSelectedSemester(2)}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
                    selectedSemester === 2
                      ? "bg-primary text-[#0b0f19] shadow-sm"
                      : "text-on-surface-muted hover:text-on-surface"
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>الفصل الثاني</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                      selectedSemester === 2
                        ? "bg-[#0b0f19]/20 text-[#0b0f19]"
                        : "bg-surface-high text-on-surface-muted"
                    }`}
                  >
                    {units.filter((u) => (u.semester ?? 1) === 2).length}
                  </span>
                </button>
              </div>

              {/* Add Unit Field */}
              {showAddUnit && (
                <div className="p-2.5 rounded-lg bg-surface-container border border-primary/30 space-y-2">
                  <input
                    type="text"
                    placeholder="عنوان الوحدة الجديدة..."
                    value={newUnitTitle}
                    onChange={(e) => setNewUnitTitle(e.target.value)}
                    className="w-full text-xs p-1.5 rounded bg-surface-low border border-white/10 text-on-surface focus:outline-none focus:border-primary"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1 text-[11px] text-on-surface-muted">
                      <span>الفصل:</span>
                      <select
                        value={newUnitSemester}
                        onChange={(e) => setNewUnitSemester(Number(e.target.value))}
                        className="bg-surface-low text-xs border border-white/10 rounded px-1.5 py-0.5 text-on-surface"
                      >
                        <option value={1}>الفصل الأول</option>
                        <option value={2}>الفصل الثاني</option>
                      </select>
                    </div>
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => setShowAddUnit(false)}
                        className="px-2 py-0.5 text-[11px] text-on-surface-muted"
                      >
                        إلغاء
                      </button>
                      <button
                        onClick={handleAddUnit}
                        className="px-2.5 py-0.5 bg-primary text-[#0b0f19] font-bold text-[11px] rounded"
                      >
                        حفظ
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Units List */}
              {loading ? (
                <div className="py-8 text-center text-xs text-on-surface-muted">
                  جاري جلب الوحدات...
                </div>
              ) : units.filter((u) => (u.semester ?? 1) === selectedSemester).length === 0 ? (
                <div className="py-8 text-center text-xs text-on-surface-muted space-y-2">
                  <p>
                    لا توجد وحدات بعد في مادة {selectedSubject} (
                    {selectedSemester === 1 ? "الفصل الأول" : "الفصل الثاني"}).
                  </p>
                  <button
                    onClick={() => {
                      setNewUnitSemester(selectedSemester);
                      setShowAddUnit(true);
                    }}
                    className="text-primary hover:underline text-[11px] font-semibold"
                  >
                    + أضف وحدة الآن
                  </button>
                </div>
              ) : (
                <div className="space-y-2 max-h-[70vh] overflow-y-auto pr-1">
                  {units
                    .filter((u) => (u.semester ?? 1) === selectedSemester)
                    .map((unit, uIdx) => {
                    const isExpanded = !!expandedUnits[unit.id];
                    const isEditing = editingUnitId === unit.id;
                    const isSelectedUnit = selectedUnitId === unit.id;

                    return (
                      <div
                        key={unit.id}
                        className={`rounded-lg overflow-hidden transition-all ${
                          isSelectedUnit
                            ? "bg-surface-container/80 border border-primary/50 ring-1 ring-primary/20"
                            : "bg-surface-container/60 border border-white/5"
                        }`}
                      >
                        <div
                          className={`p-2 flex items-center justify-between gap-1.5 ${
                            isSelectedUnit ? "bg-primary/10" : "bg-surface-container"
                          }`}
                        >
                          <div
                            onClick={() => toggleUnit(unit.id)}
                            className="flex items-center gap-1.5 flex-1 min-w-0 cursor-pointer select-none"
                          >
                            <span className="text-on-surface-muted">
                              {isExpanded ? (
                                <ChevronDown className="w-3.5 h-3.5 text-primary" />
                              ) : (
                                <ChevronLeft className="w-3.5 h-3.5" />
                              )}
                            </span>
                            {isEditing ? (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className="flex flex-col gap-1.5 flex-1"
                              >
                                <input
                                  type="text"
                                  value={editingUnitTitle}
                                  onChange={(e) => setEditingUnitTitle(e.target.value)}
                                  className="w-full text-xs p-1 rounded bg-[#0b0f19] border border-primary text-on-surface"
                                />
                                <div className="flex items-center justify-between gap-1">
                                  <div className="flex items-center gap-1 text-[10px] text-on-surface-muted">
                                    <span>الفصل:</span>
                                    <select
                                      value={editingUnitSemester}
                                      onChange={(e) => setEditingUnitSemester(Number(e.target.value))}
                                      className="bg-[#0b0f19] text-[10px] border border-white/10 rounded px-1 py-0.5 text-on-surface"
                                    >
                                      <option value={1}>فصل أول</option>
                                      <option value={2}>فصل ثاني</option>
                                    </select>
                                  </div>
                                  <div className="flex items-center gap-1">
                                    <button
                                      onClick={() => setEditingUnitId(null)}
                                      className="px-1.5 py-0.5 text-[10px] text-on-surface-muted"
                                    >
                                      إلغاء
                                    </button>
                                    <button
                                      onClick={() => handleUpdateUnit(unit.id)}
                                      className="px-2 py-0.5 bg-primary text-[#0b0f19] text-[10px] font-bold rounded"
                                    >
                                      حفظ
                                    </button>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1.5 truncate">
                                <span
                                  className={`text-xs font-semibold truncate ${
                                    isSelectedUnit ? "text-primary font-bold" : "text-on-surface"
                                  }`}
                                >
                                  {unit.title}
                                </span>
                                <span className="text-[10px] text-on-surface-muted shrink-0">
                                  ({unit.lessons.length})
                                </span>
                                {isSelectedUnit && (
                                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-primary/20 text-primary font-bold shrink-0">
                                    محددة
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          {!isEditing && (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                onClick={() => {
                                  setSelectedUnitId(unit.id);
                                  setImportTargetUnitId(unit.id);
                                  setShowAddLesson(unit.id);
                                  if (!isExpanded) {
                                    setExpandedUnits((prev) => ({ ...prev, [unit.id]: true }));
                                  }
                                }}
                                className="px-1.5 py-0.5 rounded bg-surface-high hover:bg-primary/20 text-primary text-[10px] font-bold transition-colors cursor-pointer"
                                title="إضافة درس"
                              >
                                + درس
                              </button>
                              <button
                                onClick={() => {
                                  setSelectedUnitId(unit.id);
                                  setImportTargetUnitId(unit.id);
                                  setEditingUnitId(unit.id);
                                  setEditingUnitTitle(unit.title);
                                  setEditingUnitSemester(unit.semester ?? 1);
                                }}
                                className="p-1 text-on-surface-muted hover:text-on-surface rounded cursor-pointer"
                                title="تعديل الوحدة والفصل"
                              >
                                <Edit2 className="w-3 h-3" />
                              </button>
                              <button
                                onClick={() => handleDeleteUnit(unit.id, unit.title)}
                                className="p-1 text-on-surface-muted hover:text-error rounded cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>

                        {showAddLesson === unit.id && (
                          <div className="p-2 bg-surface-low border-b border-white/5 space-y-1.5">
                            <input
                              type="text"
                              placeholder="عنوان الدرس الجديد..."
                              value={newLessonTitle}
                              onChange={(e) => setNewLessonTitle(e.target.value)}
                              className="w-full text-xs p-1.5 rounded bg-[#0b0f19] border border-white/10 text-on-surface"
                            />
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => setShowAddLesson(null)}
                                className="text-[10px] text-on-surface-muted"
                              >
                                إلغاء
                              </button>
                              <button
                                onClick={() => handleAddLesson(unit.id)}
                                className="px-2.5 py-0.5 bg-secondary text-[#0b0f19] font-bold text-[10px] rounded"
                              >
                                حفظ الدرس
                              </button>
                            </div>
                          </div>
                        )}

                        {isExpanded && (
                          <div className="p-1 space-y-0.5 bg-[#0b0f19]/40">
                            {unit.lessons.length === 0 ? (
                              <div className="p-2 text-center text-[10px] text-on-surface-muted">
                                لا توجد دروس بعد.
                              </div>
                            ) : (
                              unit.lessons.map((lesson) => {
                                const isSelected = selectedLesson?.id === lesson.id;
                                return (
                                  <div
                                    key={lesson.id}
                                    onClick={() => selectLesson(unit.id, lesson)}
                                    className={`flex items-center justify-between p-2 rounded-md text-xs transition-colors cursor-pointer group ${
                                      isSelected
                                        ? "bg-primary/15 text-primary font-bold border-r-2 border-primary"
                                        : "hover:bg-white/5 text-on-surface-muted hover:text-on-surface"
                                    }`}
                                  >
                                    <span className="truncate max-w-[150px]">
                                      {lesson.title}
                                    </span>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setMovingLesson({ unitId: unit.id, lesson });
                                          // Default target to any other unit
                                          const otherUnits = units.filter((u) => u.id !== unit.id);
                                          setTargetMoveUnitId(otherUnits[0]?.id || "");
                                        }}
                                        className="p-1 text-on-surface-muted hover:text-primary rounded opacity-80 hover:opacity-100 transition-opacity"
                                        title="نقل الدرس إلى وحدة أو فصل آخر"
                                      >
                                        <ArrowRightLeft className="w-3 h-3" />
                                      </button>
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleDeleteLesson(unit.id, lesson.id);
                                        }}
                                        className="p-1 text-on-surface-muted hover:text-error rounded"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    </div>
                                </div>
                              );
                            })
                          )}

                          {/* Fixed Automatic Unit Exam Footer */}
                          <button
                            type="button"
                            onClick={() => selectUnitExam(unit.id)}
                            className={`w-full mt-1.5 flex items-center justify-between p-2 rounded-lg border transition-colors text-xs font-bold cursor-pointer ${
                              selectedUnitExamUnitId === unit.id
                                ? "bg-primary/20 border-primary text-primary"
                                : "bg-primary/10 border-primary/25 text-on-surface hover:bg-primary/20"
                            }`}
                          >
                            <span className="truncate">🏆 الامتحان الشامل للوحدة (3 مراحل)</span>
                            <span className="text-[10px] text-primary shrink-0">فتح ←</span>
                          </button>
                        </div>
                      )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Unified Lesson Workspace */}
          <div
            className={`${
              isTreeVisible ? "lg:col-span-8" : "lg:col-span-12"
            } rounded-xl bg-surface-low border border-white/5 p-6 shadow-sm space-y-5`}
          >
            {selectedLesson ? (
              <>
                {/* Lesson Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/5">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-primary" />
                      <h2 className="text-base font-bold text-on-surface">
                        {selectedLesson.title}
                      </h2>
                    </div>
                    <p className="text-[11px] text-on-surface-muted">
                      الوحدة: {currentUnit?.title} • المادة: {selectedSubject}
                    </p>
                  </div>

                  {/* Actions & Tab Switcher */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setShowPhonePreview(true)}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-high text-xs text-on-surface-muted hover:text-on-surface transition-colors cursor-pointer"
                      title="معاينة شاشة الهاتف الحية"
                    >
                      <Eye className="w-3.5 h-3.5 text-secondary" />
                      <span>معاينة الهاتف</span>
                    </button>

                    {activeTab === "cards" && (
                      <button
                        onClick={handleSaveLessonCards}
                        disabled={saving}
                        className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary text-[#0b0f19] font-bold text-xs hover:brightness-105 active:scale-95 disabled:opacity-50 transition-all cursor-pointer shadow-sm"
                      >
                        {saving ? (
                          <span>جاري الحفظ...</span>
                        ) : savedSuccess ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>تم الحفظ!</span>
                          </>
                        ) : (
                          <>
                            <Save className="w-3.5 h-3.5" />
                            <span>حفظ الشرح</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {/* Two Core Tabs: Cards vs Questions */}
                <div className="flex items-center gap-2 border-b border-white/5 pb-2">
                  <button
                    onClick={() => setActiveTab("cards")}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      activeTab === "cards"
                        ? "bg-surface-container text-primary font-bold border border-primary/20"
                        : "text-on-surface-muted hover:text-on-surface"
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>بطاقات الشرح والتأصيل ({cards.length})</span>
                  </button>

                  <button
                    onClick={() => setActiveTab("questions")}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      activeTab === "questions"
                        ? "bg-surface-container text-primary font-bold border border-primary/20"
                        : "text-on-surface-muted hover:text-on-surface"
                    }`}
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>أسئلة واختبارات الدرس ({lessonQuestions.length})</span>
                  </button>

                  <button
                    onClick={() => setActiveTab("raw_dsl")}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      activeTab === "raw_dsl"
                        ? "bg-surface-container text-on-surface"
                        : "text-on-surface-muted hover:text-on-surface"
                    }`}
                  >
                    <Code className="w-3.5 h-3.5" />
                    <span>DSL</span>
                  </button>
                </div>

                {/* TAB 1: CARDS BUILDER */}
                {activeTab === "cards" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-on-surface-muted">
                        البطاقات المعروضة للطالب داخل تطبيق الموبايل:
                      </span>
                      <button
                        onClick={() => setShowCardPicker(true)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary/10 border border-primary/20 text-primary text-xs font-bold hover:bg-primary/20 transition-all cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>+ إضافة كتلة متخصصة للمادة</span>
                      </button>
                    </div>

                    {cards.length === 0 ? (
                      <div className="p-8 text-center rounded-xl bg-surface-container/30 border border-dashed border-white/10 space-y-2.5">
                        <Sparkles className="w-7 h-7 text-primary mx-auto opacity-70" />
                        <p className="text-xs text-on-surface-muted">
                          لا توجد بطاقات شرح في هذا الدرس بعد.
                        </p>
                        <button
                          onClick={() => setShowCardPicker(true)}
                          className="px-3.5 py-1.5 bg-primary text-[#0b0f19] rounded-lg text-xs font-bold cursor-pointer"
                        >
                          + إضافة أول بطاقة شرح
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {cards.map((card, idx) => (
                          <CardEditorItem
                            key={idx}
                            card={card}
                            index={idx}
                            totalCards={cards.length}
                            onUpdate={(updated) => handleUpdateCard(idx, updated)}
                            onDelete={() => handleDeleteCard(idx)}
                            onMoveUp={() => handleMoveCard(idx, "up")}
                            onMoveDown={() => handleMoveCard(idx, "down")}
                          />
                        ))}

                        <button
                          onClick={() => setShowCardPicker(true)}
                          className="w-full py-2.5 rounded-xl border border-dashed border-white/10 hover:border-primary/40 text-on-surface-muted hover:text-primary text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer bg-surface-container/20 hover:bg-surface-container/40"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>إضافة كتلة شرح أخرى لهذا الدرس</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 2: LESSON QUESTIONS */}
                {activeTab === "questions" && (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl bg-surface-container/40 border border-white/5">
                      <div>
                        <span className="text-xs font-bold text-on-surface block">
                          بنك أسئلة الدرس: {selectedLesson.title}
                        </span>
                        <span className="text-[11px] text-on-surface-muted">
                          جميع الأسئلة المضافة هنا ستكون مقيدة بهذا الدرس حصراً ولن تختلط بأي درس آخر.
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {/* 1. Add Question Manually via Wizard */}
                        <button
                          onClick={() => {
                            setEditingQuestion(null);
                            setQuestionModalOpen(true);
                          }}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-surface-high hover:bg-surface-highest text-on-surface text-xs font-semibold transition-all cursor-pointer border border-white/10"
                          title="إضافة سؤال واحد يدوياً عبر المعالج"
                        >
                          <Plus className="w-3.5 h-3.5 text-primary" />
                          <span>إضافة عادية (معالج)</span>
                        </button>

                        {/* 2. Import TOON Questions specifically for this lesson */}
                        <button
                          onClick={() => setIsLessonToonModalOpen(true)}
                          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary text-[#0b0f19] font-bold text-xs hover:brightness-105 transition-all cursor-pointer shadow-sm"
                          title="استيراد وتوليد أسئلة هذا الدرس بصيغة TOON المتقدمة"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>استيراد أسئلة TOON للدرس</span>
                        </button>
                      </div>
                    </div>

                    {loadingQuestions ? (
                      <div className="py-8 text-center text-xs text-on-surface-muted">
                        جاري جلب أسئلة الدرس...
                      </div>
                    ) : lessonQuestions.length === 0 ? (
                      <div className="p-8 text-center rounded-xl bg-surface-container/30 border border-dashed border-white/10 space-y-3">
                        <HelpCircle className="w-8 h-8 text-primary mx-auto opacity-70" />
                        <div>
                          <p className="text-xs font-bold text-on-surface">
                            لا توجد أسئلة مرتبطة بهذا الدرس بعد.
                          </p>
                          <p className="text-[11px] text-on-surface-muted mt-1">
                            يمكنك إضافة الأسئلة يدوياً عبر المعالج أو استيرادها دفعة واحدة بصيغة TOON.
                          </p>
                        </div>
                        <div className="flex items-center justify-center gap-2 pt-1">
                          <button
                            onClick={() => {
                              setEditingQuestion(null);
                              setQuestionModalOpen(true);
                            }}
                            className="px-3.5 py-1.5 bg-surface-high hover:bg-surface-highest border border-white/10 text-on-surface rounded-lg text-xs font-semibold cursor-pointer"
                          >
                            + إضافة عادية (معالج)
                          </button>
                          <button
                            onClick={() => setIsLessonToonModalOpen(true)}
                            className="px-4 py-1.5 bg-primary text-[#0b0f19] rounded-lg text-xs font-bold hover:brightness-105 cursor-pointer shadow-sm"
                          >
                            ⚡ استيراد أسئلة TOON للدرس
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {/* Bulk Delete Toolbar for Lesson Questions */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/5 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              const ids = lessonQuestions.map((q) => q.id);
                              const allSel = ids.every((id) => selectedLessonQIds.includes(id));
                              setSelectedLessonQIds(allSel ? [] : ids);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-surface-container hover:bg-surface-high text-on-surface border border-white/10 font-semibold cursor-pointer"
                          >
                            {lessonQuestions.every((q) => selectedLessonQIds.includes(q.id))
                              ? "إلغاء تحديد الكل"
                              : `تحديد الكل (${lessonQuestions.length})`}
                          </button>

                          <div className="flex items-center gap-2">
                            {selectedLessonQIds.length > 0 && (
                              <button
                                type="button"
                                disabled={bulkDeletingQuestions}
                                onClick={() =>
                                  handleBulkDeleteCurriculumQuestions(
                                    selectedLessonQIds,
                                    `هل تريد حذف ${selectedLessonQIds.length} سؤالاً محدداً من هذا الدرس؟`
                                  )
                                }
                                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 font-bold cursor-pointer disabled:opacity-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>حذف المحدد ({selectedLessonQIds.length})</span>
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={bulkDeletingQuestions}
                              onClick={() =>
                                handleBulkDeleteCurriculumQuestions(
                                  lessonQuestions.map((q) => q.id),
                                  `تحذير: سيتم حذف جميع أسئلة هذا الدرس (${lessonQuestions.length} سؤالاً) نهائياً. هل تريد المتابعة؟`
                                )
                              }
                              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 text-white hover:bg-rose-700 font-bold cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>حذف الكل ({lessonQuestions.length})</span>
                            </button>
                          </div>
                        </div>

                        {lessonQuestions.map((q) => {
                          const isChecked = selectedLessonQIds.includes(q.id);
                          return (
                          <div
                            key={q.id}
                            className={`p-3.5 rounded-xl border flex items-start justify-between gap-3 transition-colors ${
                              isChecked
                                ? "bg-primary/10 border-primary/40"
                                : "bg-surface-container/60 border-white/5 hover:border-white/10"
                            }`}
                          >
                            <div className="space-y-1 flex-1">
                              <div className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() =>
                                    setSelectedLessonQIds((prev) =>
                                      prev.includes(q.id)
                                        ? prev.filter((id) => id !== q.id)
                                        : [...prev, q.id]
                                    )
                                  }
                                  className="w-4 h-4 rounded accent-primary cursor-pointer shrink-0"
                                />
                                <span className="px-2 py-0.5 rounded bg-white/5 text-[10px] font-semibold text-primary border border-white/5">
                                  {q.type}
                                </span>
                                <span className="text-xs font-bold text-on-surface">
                                  {q.data?.question ||
                                    q.data?.statement ||
                                    q.data?.sentence ||
                                    q.instruction ||
                                    "سؤال بدون عنوان"}
                                </span>
                              </div>
                              {q.data?.explanation && (
                                <p className="text-[11px] text-on-surface-muted line-clamp-1">
                                  التعليل: {q.data.explanation}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                onClick={() => {
                                  setEditingQuestion(q);
                                  setQuestionModalOpen(true);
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
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 3: RAW DSL */}
                {activeTab === "raw_dsl" && (
                  <div className="space-y-3">
                    <span className="text-xs text-on-surface-muted">
                      تنسيق DSL المتوافق 100% مع تطبيق الموبايل:
                    </span>
                    <textarea
                      rows={14}
                      value={serializeCardsToDsl(cards)}
                      onChange={(e) => {
                        const parsed = parseDslToCards(e.target.value);
                        setCards(parsed);
                      }}
                      className="w-full text-xs font-mono p-3 rounded-xl bg-[#0b0f19] border border-white/10 text-on-surface focus:outline-none focus:border-primary leading-relaxed"
                    />
                  </div>
                )}
              </>
            ) : selectedUnitExamUnitId ? (
              (() => {
                const examUnit = units.find((u) => u.id === selectedUnitExamUnitId);
                const stageQuestions = unitExamQuestions.filter((q) => {
                  const s = Number(q.data?.examStage || q.examStage || 1);
                  return s === activeExamStage;
                });

                const stageTabs: { stage: 1 | 2 | 3; label: string; desc: string }[] = [
                  { stage: 1, label: "الامتحان الأول", desc: "الأكثر تكراراً (90%)" },
                  { stage: 2, label: "الامتحان الثاني", desc: "متوسطة الذكر (70%)" },
                  { stage: 3, label: "الامتحان الثالث", desc: "الأصعب (50%)" },
                ];

                return (
                  <>
                    {/* Unit Exam Header (No Explanation) */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/5">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-primary" />
                          <h2 className="text-base font-bold text-on-surface">
                            🏆 الامتحان الشامل — {examUnit?.title || "الوحدة"}
                          </h2>
                        </div>
                        <p className="text-[11px] text-on-surface-muted">
                          نظام الامتحان الرسمي من 3 مراحل متتالية (لا يوجد شرح لهذا القسم) • المادة: {selectedSubject}
                        </p>
                      </div>

                      <button
                        onClick={() => {
                          setEditingQuestion(null);
                          setQuestionModalOpen(true);
                        }}
                        className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary text-[#0b0f19] font-bold text-xs hover:brightness-105 transition-all cursor-pointer shadow-sm"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>+ إضافة سؤال للامتحان {activeExamStage}</span>
                      </button>
                    </div>

                    {/* 3 Side-by-Side Exam Stage Tabs */}
                    <div className="grid grid-cols-3 gap-2 border-b border-white/5 pb-3">
                      {stageTabs.map((t) => {
                        const count = unitExamQuestions.filter(
                          (q) => Number(q.data?.examStage || q.examStage || 1) === t.stage
                        ).length;
                        const isActive = activeExamStage === t.stage;
                        return (
                          <button
                            key={t.stage}
                            type="button"
                            onClick={() => setActiveExamStage(t.stage)}
                            className={`p-2.5 rounded-xl border text-right transition-all cursor-pointer ${
                              isActive
                                ? "bg-primary/15 border-primary text-primary shadow-sm"
                                : "bg-surface-container/60 border-white/5 text-on-surface-muted hover:text-on-surface hover:bg-surface-container"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-extrabold">{t.label}</span>
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-black/20">
                                {count}
                              </span>
                            </div>
                            <div className="text-[10px] opacity-80 mt-0.5">{t.desc}</div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Merged TOON Section: Prompt Suggestion Button + Import Box Directly Underneath */}
                    <div className="p-3.5 rounded-xl bg-surface-container/50 border border-white/10 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-on-surface">
                            استيراد وتوليد أسئلة الامتحان {activeExamStage} بنظام TOON ({selectedSubject})
                          </div>
                          <div className="text-[11px] text-on-surface-muted">
                            نزّل ملف الشرح والبرومبت أو انسخه للذكاء الاصطناعي، ثم ارفع ملف TOON الناتج أو الصقه هنا.
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const promptText =
                                selectedSubject === "حديث"
                                  ? generateHadithComprehensiveBookletPrompt(
                                      examUnit?.title || "الوحدة",
                                      examUnit?.lessons || [],
                                      activeExamStage
                                    )
                                  : generateToonPromptTemplate(selectedSubject, examUnit?.title || "الوحدة");
                              const blob = new Blob([promptText], { type: "text/plain;charset=utf-8" });
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement("a");
                              a.href = url;
                              a.download = `TOON_الامتحان_الشامل_${selectedSubject}_المرحلة_${activeExamStage}.txt`;
                              a.click();
                              URL.revokeObjectURL(url);
                              setDownloadedUnitExamToon(true);
                              setTimeout(() => setDownloadedUnitExamToon(false), 3000);
                            }}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/15 hover:bg-primary/25 text-xs text-primary font-bold transition-colors cursor-pointer border border-primary/30"
                          >
                            {downloadedUnitExamToon ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Download className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {downloadedUnitExamToon
                                ? "تم تنزيل ملف TOON!"
                                : "تنزيل ملف البرومبت والشرح (.txt)"}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              const promptText =
                                selectedSubject === "حديث"
                                  ? generateHadithComprehensiveBookletPrompt(
                                      examUnit?.title || "الوحدة",
                                      examUnit?.lessons || [],
                                      activeExamStage
                                    )
                                  : generateToonPromptTemplate(selectedSubject, examUnit?.title || "الوحدة");
                              navigator.clipboard.writeText(promptText);
                              setCopiedUnitExamToon(true);
                              setTimeout(() => setCopiedUnitExamToon(false), 3000);
                            }}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-high hover:bg-white/10 text-xs text-on-surface font-bold transition-colors cursor-pointer border border-white/10"
                          >
                            {copiedUnitExamToon ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>{copiedUnitExamToon ? "تم النسخ!" : "نسخ البرومبت"}</span>
                          </button>
                        </div>
                      </div>

                      {/* Upload .txt / .toon file directly */}
                      <input
                        ref={unitExamToonFileInputRef}
                        type="file"
                        accept=".txt,.toon"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          setUnitExamToonFileName(file.name);
                          const reader = new FileReader();
                          reader.onload = (ev) => {
                            setUnitExamToonInput(String(ev.target?.result || ""));
                          };
                          reader.readAsText(file, "utf-8");
                          e.target.value = "";
                        }}
                      />
                      <div
                        onClick={() => unitExamToonFileInputRef.current?.click()}
                        className="p-3 rounded-xl border-2 border-dashed border-primary/25 hover:border-primary/50 bg-[#0b0f19]/60 hover:bg-[#0b0f19] text-center cursor-pointer transition-all flex items-center justify-center gap-2"
                      >
                        <Upload className="w-4 h-4 text-primary shrink-0" />
                        <span className="text-xs font-bold text-on-surface">
                          {unitExamToonFileName
                            ? `تم تحميل الملف: ${unitExamToonFileName} (اضغط للاستبدال)`
                            : "رفع ملف TOON جاهز من جهازك (.txt / .toon)"}
                        </span>
                      </div>

                      <textarea
                        value={unitExamToonInput}
                        onChange={(e) => setUnitExamToonInput(e.target.value)}
                        placeholder={`أو الصق جدول TOON هنا لاستيراد أسئلة الامتحان ${activeExamStage} مباشرة...`}
                        rows={3}
                        className="w-full bg-[#0b0f19] border border-white/10 rounded-xl p-2.5 text-xs text-on-surface font-mono focus:outline-none focus:border-primary/50 resize-y"
                      />

                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={!unitExamToonInput.trim() || isImportingUnitExamToon}
                          onClick={async () => {
                            if (!examUnit) return;
                            setIsImportingUnitExamToon(true);
                            try {
                              const parsed = parseToonText(
                                unitExamToonInput,
                                selectedSubject,
                                examUnit.id,
                                examUnit.title
                              );
                              if (parsed.allQuestions.length === 0) {
                                alert("لم يتم العثور على أسئلة صالحة في نص TOON.");
                                return;
                              }
                              const readyQuestions: QuizQuestion[] = parsed.allQuestions.map((q) => ({
                                ...q,
                                lessonId: `unit_exam_${examUnit.id}`,
                                lessonTitle: `الامتحان الشامل — المرحلة ${activeExamStage}`,
                                unitId: examUnit.id,
                                unitTitle: examUnit.title,
                                examStage: activeExamStage,
                                data: {
                                  ...q.data,
                                  examStage: activeExamStage,
                                },
                              }));
                              await batchSaveQuestions(readyQuestions);
                              setUnitExamToonInput("");
                              await loadUnitExamQuestions(examUnit.id);
                              setSavedSuccess(true);
                              setTimeout(() => setSavedSuccess(false), 3000);
                            } catch (err) {
                              console.error(err);
                              alert("حدث خطأ أثناء استيراد أسئلة TOON");
                            } finally {
                              setIsImportingUnitExamToon(false);
                            }
                          }}
                          className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-primary text-[#0b0f19] font-bold text-xs hover:brightness-105 disabled:opacity-40 transition-all cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>
                            {isImportingUnitExamToon
                              ? "جاري الاستيراد..."
                              : `استيراد للامتحان ${activeExamStage}`}
                          </span>
                        </button>
                      </div>
                    </div>

                    {/* Stage Questions List */}
                    {loadingUnitExamQuestions ? (
                      <div className="py-10 text-center text-xs text-on-surface-muted">
                        جاري تحميل أسئلة الامتحان...
                      </div>
                    ) : stageQuestions.length === 0 ? (
                      <div className="py-10 text-center rounded-xl border border-dashed border-white/10 text-xs text-on-surface-muted">
                        لا توجد أسئلة مضافة بعد في {stageTabs[activeExamStage - 1].label}. أضف سؤالاً يدوياً أو استورده بصيغة TOON أعلاه.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {/* Bulk Delete Toolbar for Unit Exam Stage Questions */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/5 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              const ids = stageQuestions.map((q) => q.id);
                              const allSel = ids.every((id) => selectedExamQIds.includes(id));
                              setSelectedExamQIds(allSel ? [] : ids);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-surface-container hover:bg-surface-high text-on-surface border border-white/10 font-semibold cursor-pointer"
                          >
                            {stageQuestions.every((q) => selectedExamQIds.includes(q.id))
                              ? "إلغاء تحديد الكل"
                              : `تحديد الكل (${stageQuestions.length})`}
                          </button>

                          <div className="flex items-center gap-2">
                            {selectedExamQIds.length > 0 && (
                              <button
                                type="button"
                                disabled={bulkDeletingQuestions}
                                onClick={() =>
                                  handleBulkDeleteCurriculumQuestions(
                                    selectedExamQIds,
                                    `هل تريد حذف ${selectedExamQIds.length} سؤالاً محدداً من الامتحان ${activeExamStage}؟`
                                  )
                                }
                                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 font-bold cursor-pointer disabled:opacity-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>حذف المحدد ({selectedExamQIds.length})</span>
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={bulkDeletingQuestions}
                              onClick={() =>
                                handleBulkDeleteCurriculumQuestions(
                                  stageQuestions.map((q) => q.id),
                                  `تحذير: سيتم حذف جميع أسئلة الامتحان ${activeExamStage} (${stageQuestions.length} سؤالاً) نهائياً. هل تريد المتابعة؟`
                                )
                              }
                              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 text-white hover:bg-rose-700 font-bold cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>حذف كل الامتحان {activeExamStage} ({stageQuestions.length})</span>
                            </button>
                          </div>
                        </div>

                        {stageQuestions.map((q) => {
                          const isChecked = selectedExamQIds.includes(q.id);
                          return (
                          <div
                            key={q.id}
                            className={`p-3.5 rounded-xl border flex items-start justify-between gap-3 transition-colors ${
                              isChecked
                                ? "bg-primary/10 border-primary/40"
                                : "bg-surface-container/60 border-white/5 hover:border-white/10"
                            }`}
                          >
                            <div className="space-y-1 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() =>
                                    setSelectedExamQIds((prev) =>
                                      prev.includes(q.id)
                                        ? prev.filter((id) => id !== q.id)
                                        : [...prev, q.id]
                                    )
                                  }
                                  className="w-4 h-4 rounded accent-primary cursor-pointer shrink-0"
                                />
                                <span className="px-2 py-0.5 rounded bg-white/5 text-[10px] font-semibold text-primary border border-white/5">
                                  {q.type}
                                </span>
                                {Number(q.data?.repeatCount || q.repeatCount || 0) > 0 && (
                                  <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-[10px] font-bold text-emerald-400 border border-emerald-500/30">
                                    تكرر {q.data?.repeatCount || q.repeatCount} مرات
                                  </span>
                                )}
                                <span className="text-xs font-bold text-on-surface">
                                  {q.data?.question ||
                                    q.data?.statement ||
                                    q.data?.sentence ||
                                    q.data?.contextTitle ||
                                    q.instruction ||
                                    "سؤال بدون عنوان"}
                                </span>
                              </div>
                              {q.data?.explanation && (
                                <p className="text-[11px] text-on-surface-muted line-clamp-1">
                                  التعليل: {q.data.explanation}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                onClick={() => {
                                  setEditingQuestion(q);
                                  setQuestionModalOpen(true);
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
                          );
                        })}
                      </div>
                    )}
                  </>
                );
              })()
            ) : (
              <div className="py-20 text-center space-y-2 text-on-surface-muted">
                <BookOpen className="w-8 h-8 mx-auto opacity-40 text-primary" />
                <h4 className="text-sm font-bold text-on-surface">لم يتم اختيار درس بعد</h4>
                <p className="text-xs max-w-sm mx-auto">
                  اختر درساً من قائمة الوحدات لتحرير بطاقات شرحه أو إدارة أسئلته.
                </p>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Slide-over Phone Preview Drawer (Pinned to Left, opposite to Right Sidebar) */}
      {showPhonePreview && selectedLesson && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-[90] bg-black/60 backdrop-blur-xs"
            onClick={() => setShowPhonePreview(false)}
          />

          {/* Drawer Canvas on the left */}
          <div className="fixed top-0 left-0 h-screen w-full max-w-md bg-[#121622] border-r border-white/10 shadow-2xl z-[100] flex flex-col select-none">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-white/5 bg-[#0e121d]">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-secondary/10 text-secondary border border-secondary/20">
                  <Eye className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-on-surface">
                    📱 محاكاة شاشة هاتف الطالب
                  </h3>
                  <p className="text-[10px] text-on-surface-muted truncate max-w-[240px]">
                    {selectedLesson.title}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowPhonePreview(false)}
                className="p-1.5 rounded-lg hover:bg-white/5 text-on-surface-muted hover:text-on-surface cursor-pointer"
                title="إغلاق المعاينة"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Simulated Phone Body */}
            <div className="flex-1 overflow-y-auto p-4 bg-[#0b0f19]">
              <div className="rounded-2xl border border-white/10 p-3 bg-[#0e121d] shadow-inner">
                <CardPreview cards={cards} lessonTitle={selectedLesson.title} />
              </div>
            </div>
          </div>
        </>
      )}

      {/* Card Type Picker Modal */}
      <CardTypePickerModal
        isOpen={showCardPicker}
        onClose={() => setShowCardPicker(false)}
        onSelect={handleAddCard}
        currentSubject={selectedSubject}
      />

      {/* Step-by-Step Question Wizard Modal */}
      <QuestionEditorModal
        isOpen={questionModalOpen}
        onClose={() => setQuestionModalOpen(false)}
        onSave={async (q) => {
          await saveQuestion(q);
          if (selectedUnitExamUnitId) {
            await loadUnitExamQuestions(selectedUnitExamUnitId);
          } else if (selectedLesson) {
            await loadLessonQuestions();
          }
        }}
        initialQuestion={editingQuestion}
        subjectName={selectedSubject}
        units={units}
        defaultUnitId={selectedUnitExamUnitId || selectedUnitId || undefined}
        defaultLessonId={
          selectedUnitExamUnitId
            ? `unit_exam_${selectedUnitExamUnitId}`
            : selectedLesson?.id || undefined
        }
        defaultExamStage={selectedUnitExamUnitId ? activeExamStage : undefined}
      />

      {/* Excel / TOON Import Preview & Confirmation Modal */}
      {isImportModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0e121d] border border-white/10 rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-4 border-b border-white/5 flex items-center justify-between bg-surface-low">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                  <FileSpreadsheet className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-on-surface">
                    استيراد المناهج والأسئلة (Excel / TOON)
                  </h3>
                  <p className="text-[11px] text-on-surface-muted">
                    المادة: <span className="text-primary font-semibold">{selectedSubject}</span>
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setIsImportModalOpen(false);
                  setImportPreview(null);
                  setToonInputText("");
                  setToonFileName("");
                }}
                className="p-1.5 rounded-lg hover:bg-white/5 text-on-surface-muted hover:text-on-surface transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Target Unit Selector */}
              <div className="p-3.5 rounded-xl bg-surface-container/60 border border-white/5 space-y-2">
                <label className="text-xs font-semibold text-on-surface-muted block">
                  الوحدة المستهدفة لإسقاط الدروس والأسئلة بداخلها:
                </label>
                <select
                  value={importTargetUnitId}
                  onChange={(e) => setImportTargetUnitId(e.target.value)}
                  className="w-full bg-surface-low border border-white/10 rounded-lg px-3 py-2 text-xs text-on-surface focus:outline-none focus:border-primary/40 cursor-pointer"
                >
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.title} (تحتوي على {u.lessons.length} دروس)
                    </option>
                  ))}
                  <option value="">+ إنشاء وحدة جديدة تلقائياً باسم الباب العام</option>
                </select>
              </div>

              {/* Mode Selector Tabs */}
              <div className="flex rounded-xl bg-surface-low p-1 border border-white/5">
                <button
                  onClick={() => setImportTab("file")}
                  className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                    importTab === "file"
                      ? "bg-primary text-[#0b0f19] shadow-sm"
                      : "text-on-surface-muted hover:text-on-surface"
                  }`}
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>ملف إكسل (.xlsx)</span>
                </button>
                <button
                  onClick={() => setImportTab("toon")}
                  className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                    importTab === "toon"
                      ? "bg-amber-400 text-[#0b0f19] shadow-sm"
                      : "text-on-surface-muted hover:text-on-surface"
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>ملف أو كود TOON للذكاء الاصطناعي</span>
                </button>
              </div>

              {/* Tab 1: File Upload Box */}
              {importTab === "file" && !importPreview && (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="p-6 rounded-xl border-2 border-dashed border-white/10 hover:border-primary/40 bg-surface-low/50 hover:bg-surface-low text-center cursor-pointer transition-all space-y-2 group"
                >
                  <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto group-hover:scale-105 transition-transform">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div className="text-xs font-bold text-on-surface">
                    اضغط لاختيار ملف الإكسل من جهازك (.xlsx)
                  </div>
                  <div className="text-[11px] text-on-surface-muted">
                    يدعم شيتات بطاقات الشرح المتخصصة وبنك الأسئلة
                  </div>
                </div>
              )}

              {/* Tab 2: TOON File Upload & Textarea Input */}
              {importTab === "toon" && (
                <div className="space-y-3 p-3.5 rounded-xl bg-surface-low border border-white/5">
                  <input
                    type="file"
                    ref={toonFileInputRef}
                    onChange={handleToonFileUpload}
                    accept=".txt,.toon,.md"
                    className="hidden"
                  />

                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <label className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>ارفع ملف TOON النصي (.txt / .toon) أو الصق الكود:</span>
                    </label>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={handleDownloadToonTemplate}
                        className="text-[11px] text-amber-300 hover:underline flex items-center gap-1 cursor-pointer"
                        title={`تنزيل ملف TOON لمادة (${selectedSubject})`}
                      >
                        <Download className="w-3 h-3" />
                        <span>{downloadedToon ? "تم التنزيل!" : "تنزيل القالب (.txt)"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyOrCreateToon}
                        className="text-[11px] text-secondary hover:underline flex items-center gap-1 cursor-pointer"
                        title="نسخ نص البرومبت النموذجي"
                      >
                        <Copy className="w-3 h-3" />
                        <span>{copiedToon ? "تم النسخ!" : "نسخ"}</span>
                      </button>
                    </div>
                  </div>

                  {/* Upload Box for .txt / .toon */}
                  <div
                    onClick={() => toonFileInputRef.current?.click()}
                    className="p-4 rounded-xl border-2 border-dashed border-amber-500/25 hover:border-amber-400/60 bg-[#0b0f19]/60 hover:bg-[#0b0f19] text-center cursor-pointer transition-all space-y-1.5 group"
                  >
                    <div className="w-8 h-8 rounded-full bg-amber-500/10 text-amber-400 flex items-center justify-center mx-auto group-hover:scale-105 transition-transform">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="text-xs font-bold text-on-surface">
                      {toonFileName
                        ? `تم تحميل الملف: ${toonFileName}`
                        : "اضغط لاختيار ملف TOON من جهازك (.txt / .toon)"}
                    </div>
                    <div className="text-[11px] text-on-surface-muted">
                      يقرأ الملف تلقائياً ويعرض معاينة البطاقات والأسئلة فوراً
                    </div>
                  </div>

                  <textarea
                    value={toonInputText}
                    onChange={(e) => setToonInputText(e.target.value)}
                    placeholder={
                      selectedSubject === "حديث"
                        ? `cards[N]{lesson_title,card_type,main_title,content_or_items,takhrij_or_subheader,narrator_or_extra,extra_margin}:\n  "الحديث الأول",hadithText,...\n\nquestions[M]{lesson_title,type,difficulty,question_text,options,answer,explanation}:`
                        : `cards[N]{lesson_title,card_type,main_title,definition_or_content,ruling_badge_and_text,proofs_or_items}:\n  "اسم الدرس",tawheedRuling,"العنوان",...\n\nquestions[M]{lesson_title,type,difficulty,instruction,options,answer,explanation}:`
                    }
                    rows={5}
                    className="w-full bg-[#0b0f19] border border-white/10 rounded-xl p-3 text-xs text-on-surface font-mono focus:outline-none focus:border-amber-400/50 resize-y"
                  />
                  <button
                    type="button"
                    onClick={() => handleParseToon()}
                    disabled={!toonInputText.trim()}
                    className="w-full py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed border border-amber-500/30"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>تحليل ومعاينة بيانات TOON</span>
                  </button>
                </div>
              )}

              {/* Preview Section (Shown when parsed) */}
              {importPreview && (
                <>
                  {/* Stats Summary */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="p-3 rounded-xl bg-surface-low border border-white/5 text-center">
                      <div className="text-xs text-on-surface-muted mb-1 flex items-center justify-center gap-1">
                        <BookOpen className="w-3.5 h-3.5 text-secondary" />
                        <span>الدروس المكتشفة</span>
                      </div>
                      <div className="text-lg font-bold text-on-surface">
                        {importPreview.lessonGroups.length}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-surface-low border border-white/5 text-center">
                      <div className="text-xs text-on-surface-muted mb-1 flex items-center justify-center gap-1">
                        <Sparkles className="w-3.5 h-3.5 text-primary" />
                        <span>بطاقات الشرح</span>
                      </div>
                      <div className="text-lg font-bold text-primary">
                        {importPreview.totalCards}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-surface-low border border-white/5 text-center">
                      <div className="text-xs text-on-surface-muted mb-1 flex items-center justify-center gap-1">
                        <FileQuestion className="w-3.5 h-3.5 text-amber-400" />
                        <span>الأسئلة والتمارين</span>
                      </div>
                      <div className="text-lg font-bold text-amber-400">
                        {importPreview.allQuestions.length}
                      </div>
                    </div>
                  </div>

                  {/* Warnings / Errors */}
                  {importPreview.errors.length > 0 && (
                    <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs space-y-1">
                      <div className="font-bold flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>أخطاء في التحليل:</span>
                      </div>
                      <ul className="list-disc list-inside space-y-0.5 text-[11px]">
                        {importPreview.errors.map((err, i) => (
                          <li key={i}>{err}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {importPreview.warnings.length > 0 && (
                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs space-y-1">
                      <div className="font-bold flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>ملاحظات وتنبيهات:</span>
                      </div>
                      <ul className="list-disc list-inside space-y-0.5 text-[11px]">
                        {importPreview.warnings.map((w, i) => (
                          <li key={i}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Lesson Groups Breakdown */}
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-on-surface block">
                      تفاصيل الدروس والبطاقات المستخرجة:
                    </span>
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {importPreview.lessonGroups.map((group, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-xl bg-surface-low border border-white/5 flex items-start justify-between gap-3"
                        >
                          <div className="space-y-1.5 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="w-5 h-5 rounded-full bg-primary/10 text-primary text-[10px] font-bold flex items-center justify-center">
                                {idx + 1}
                              </span>
                              <span className="text-xs font-bold text-on-surface">
                                {group.lessonTitle}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {group.cards.map((c, cIdx) => (
                                <span
                                  key={cIdx}
                                  className="px-2 py-0.5 rounded-md bg-surface-container text-[10px] text-on-surface-muted border border-white/5"
                                >
                                  {c.type === "tawheedRuling"
                                    ? "⚖️ تأصيل وحكم"
                                    : c.type === "tawheedDetails"
                                    ? selectedSubject === "حديث"
                                      ? "✨ ما يرشد إليه"
                                      : "✨ تفصيل التوحيد"
                                    : c.type === "hadithText"
                                    ? "📜 نص الحديث"
                                    : c.type === "hadithVocab"
                                    ? "📖 المفردات"
                                    : c.type === "hadithExplanation"
                                    ? "💡 شرح ومباحث"
                                    : c.type === "tafsirAnalysis"
                                    ? "🔍 تحليل تفسيري"
                                    : c.type === "comparison"
                                    ? "⚖️ مقارنة"
                                    : c.type === "microQuiz"
                                    ? "❓ سؤال مصغر"
                                    : "📄 شرح"}
                                </span>
                              ))}
                            </div>
                          </div>
                          <div className="text-left shrink-0">
                            <span className="text-[11px] font-semibold text-amber-400 bg-amber-400/10 px-2 py-1 rounded-md border border-amber-400/20">
                              {group.questions.length} أسئلة
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Modal Actions */}
            <div className="p-4 border-t border-white/5 flex items-center justify-between gap-2.5 bg-surface-low">
              {importPreview ? (
                <button
                  onClick={() => {
                    setImportPreview(null);
                    setToonInputText("");
                    setToonFileName("");
                  }}
                  className="text-xs text-on-surface-muted hover:text-on-surface cursor-pointer"
                >
                  ← إعادة التحليل / رفع ملف آخر
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2.5">
                <button
                  onClick={() => {
                    setIsImportModalOpen(false);
                    setImportPreview(null);
                    setToonInputText("");
                    setToonFileName("");
                  }}
                  disabled={isImporting}
                  className="px-4 py-2 rounded-lg text-xs text-on-surface-muted hover:text-on-surface hover:bg-white/5 transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  onClick={handleCommitImport}
                  disabled={isImporting || !importPreview || importPreview.lessonGroups.length === 0}
                  className="flex items-center gap-2 px-5 py-2 rounded-lg bg-primary text-[#0b0f19] font-bold text-xs hover:brightness-105 transition-all cursor-pointer shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isImporting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>جارٍ الحفظ في قاعدة البيانات...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>تأكيد واستيراد إلى الوحدة</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Move Lesson Modal */}
      {movingLesson && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-surface border border-white/10 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/5 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-primary/10 text-primary">
                  <ArrowRightLeft className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-on-surface">نقل الدرس بين الوحدات والفصول</h3>
                  <p className="text-[11px] text-on-surface-muted">
                    مادة: {selectedSubject}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setMovingLesson(null)}
                className="p-1 rounded-lg text-on-surface-muted hover:text-on-surface hover:bg-white/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-surface-container/60 border border-white/5 space-y-1">
                <span className="text-[11px] text-on-surface-muted">الدرس المراد نقله:</span>
                <p className="font-bold text-on-surface">{movingLesson.lesson.title}</p>
                <p className="text-[10px] text-primary">
                  الوحدة الحالية: {units.find((u) => u.id === movingLesson.unitId)?.title || "غير معروف"} (
                  {(units.find((u) => u.id === movingLesson.unitId)?.semester ?? 1) === 1
                    ? "الفصل الأول"
                    : "الفصل الثاني"}
                  )
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-on-surface block">
                  اختر الوحدة المستهدفة (مع الفصل التابع لها):
                </label>
                {units.filter((u) => u.id !== movingLesson.unitId).length === 0 ? (
                  <p className="text-amber-400 text-[11px] bg-amber-400/10 p-2.5 rounded-lg border border-amber-400/20">
                    لا توجد وحدات أخرى متاحة في هذه المادة للنقل إليها. يرجى إنشاء وحدة جديدة أولاً في الفصل المستهدف.
                  </p>
                ) : (
                  <select
                    value={targetMoveUnitId}
                    onChange={(e) => setTargetMoveUnitId(e.target.value)}
                    className="w-full text-xs p-2.5 rounded-lg bg-[#0b0f19] border border-white/10 text-on-surface focus:outline-none focus:border-primary"
                  >
                    <option value="" disabled>
                      -- اختر الوحدة المستهدفة --
                    </option>
                    {units
                      .filter((u) => u.id !== movingLesson.unitId)
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {(u.semester ?? 1) === 1 ? "【فصل أول】" : "【فصل ثاني】"} {u.title} (
                          {u.lessons.length} دروس)
                        </option>
                      ))}
                  </select>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/5">
              <button
                onClick={() => setMovingLesson(null)}
                className="px-3.5 py-1.5 rounded-lg text-xs text-on-surface-muted hover:text-on-surface hover:bg-white/5 transition-colors"
                disabled={isMovingLesson}
              >
                إلغاء
              </button>
              <button
                onClick={handleMoveLessonSubmit}
                disabled={
                  isMovingLesson ||
                  !targetMoveUnitId ||
                  targetMoveUnitId === movingLesson.unitId
                }
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-primary text-[#0b0f19] font-bold text-xs hover:brightness-105 transition-all shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isMovingLesson ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>جارٍ النقل...</span>
                  </>
                ) : (
                  <>
                    <ArrowRightLeft className="w-3.5 h-3.5" />
                    <span>تأكيد نقل الدرس</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lesson TOON Questions Import Modal */}
      {isLessonToonModalOpen && selectedLesson && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-surface border border-white/10 rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-white/5 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-primary/10 text-primary">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-on-surface">
                    استيراد أسئلة TOON للدرس: {selectedLesson.title}
                  </h3>
                  <p className="text-[11px] text-on-surface-muted">
                    الوحدة: {currentUnit?.title} • المادة: {selectedSubject}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsLessonToonModalOpen(false)}
                className="p-1 rounded-lg text-on-surface-muted hover:text-on-surface hover:bg-white/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Guide & Actions */}
            <div className="space-y-3 flex-1 overflow-y-auto pr-1">
              <div className="p-3 rounded-xl bg-primary/5 border border-primary/20 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-primary flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>قالب وبرومبت TOON الذكي لأسئلة هذا الدرس</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={handleCopyLessonQuestionsToonPrompt}
                      className="flex items-center gap-1 px-2.5 py-1 rounded bg-surface-high hover:bg-surface-highest text-[11px] text-on-surface font-semibold transition-colors cursor-pointer border border-white/10"
                    >
                      {copiedLessonToon ? (
                        <CheckCircle2 className="w-3 h-3 text-green-400" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>{copiedLessonToon ? "تم النسخ!" : "نسخ البرومبت"}</span>
                    </button>
                    <button
                      onClick={handleDownloadLessonQuestionsToonPrompt}
                      className="flex items-center gap-1 px-2.5 py-1 rounded bg-primary text-[#0b0f19] text-[11px] font-bold hover:brightness-105 transition-all cursor-pointer shadow-sm"
                    >
                      {downloadedLessonToon ? (
                        <CheckCircle2 className="w-3 h-3 text-[#0b0f19]" />
                      ) : (
                        <Download className="w-3 h-3" />
                      )}
                      <span>{downloadedLessonToon ? "تم التنزيل!" : "تنزيل القالب (.txt)"}</span>
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-on-surface-muted leading-relaxed">
                  يحتوي القالب على شرح تفصيلي لجميع أنواع الأسئلة (اختيار، صح/خطأ، سيناريو، فراغات، ترتيب، مطابقة، تصنيف، تصويب خطأ) مع التفرقة الصارمة بين نص التوجيه ونص السؤال. أعطِ الملف للذكاء الاصطناعي مع صفحات الدرس ثم الصق الناتج أدناه.
                </p>
              </div>

              {/* Paste or Upload File */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-bold text-on-surface">
                    الصق نص جدول الأسئلة (questions[N]&#123;...&#125;) هنا:
                  </label>
                  <label className="text-primary hover:underline cursor-pointer text-[11px] flex items-center gap-1">
                    <Upload className="w-3 h-3" />
                    <span>أو ارفع ملف نصي</span>
                    <input
                      type="file"
                      ref={lessonToonFileInputRef}
                      accept=".txt,.toon"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onload = (ev) => {
                            setLessonToonInput(ev.target?.result as string || "");
                          };
                          reader.readAsText(file, "UTF-8");
                        }
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
                <textarea
                  value={lessonToonInput}
                  onChange={(e) => setLessonToonInput(e.target.value)}
                  placeholder={`questions[N]{lesson_title,type,difficulty,instruction,question_text,options,answer,explanation}:\n  "${selectedLesson.title}",mcq,easy,"اختر الإجابة الصحيحة:","نص السؤال...","خيار1 || خيار2 || خيار3 || خيار4","خيار1","التعليل..."`}
                  rows={10}
                  className="w-full text-xs font-mono p-3 rounded-xl bg-[#0b0f19] border border-white/10 text-on-surface placeholder:text-on-surface-muted/40 focus:outline-none focus:border-primary leading-relaxed"
                />
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between pt-3 border-t border-white/5">
              <span className="text-[11px] text-on-surface-muted">
                🔒 ضمان تقييد الأسئلة بدرس: <strong className="text-primary">{selectedLesson.title}</strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsLessonToonModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg text-xs text-on-surface-muted hover:text-on-surface hover:bg-white/5 transition-colors"
                  disabled={isImportingLessonQuestions}
                >
                  إلغاء
                </button>
                <button
                  onClick={handleCommitLessonToonQuestions}
                  disabled={isImportingLessonQuestions || !lessonToonInput.trim()}
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-primary text-[#0b0f19] font-bold text-xs hover:brightness-105 transition-all shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isImportingLessonQuestions ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>جارٍ حفظ الأسئلة في الدرس...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>تأكيد واستيراد الأسئلة للدرس</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
