import * as XLSX from "xlsx";
import {
  QuizQuestion,
  QuestionType,
  SubjectName,
  ExplanationCard,
  ExplanationCardType,
} from "@/types";

export interface ParsedLessonGroup {
  lessonTitle: string;
  cards: ExplanationCard[];
  questions: QuizQuestion[];
}

export interface ParseResult {
  lessonGroups: ParsedLessonGroup[];
  allQuestions: QuizQuestion[];
  questions: QuizQuestion[];
  totalCards: number;
  errors: string[];
  warnings: string[];
}

/**
 * Parses a contextual, AI-ready or legacy Excel workbook into structured lesson groups and questions.
 */
export function parseExcelFile(
  fileBuffer: ArrayBuffer,
  defaultSubject?: SubjectName,
  defaultUnitId?: string,
  defaultUnitTitle?: string
): ParseResult {
  const result: ParseResult = {
    lessonGroups: [],
    allQuestions: [],
    questions: [],
    totalCards: 0,
    errors: [],
    warnings: [],
  };

  try {
    const workbook = XLSX.read(fileBuffer, { type: "array" });
    const lessonGroupMap = new Map<string, ParsedLessonGroup>();

    const getOrCreateGroup = (title: string): ParsedLessonGroup => {
      const cleanTitle = title.trim();
      if (!lessonGroupMap.has(cleanTitle)) {
        lessonGroupMap.set(cleanTitle, {
          lessonTitle: cleanTitle,
          cards: [],
          questions: [],
        });
      }
      return lessonGroupMap.get(cleanTitle)!;
    };

    // =========================================================================
    // 1. Parse Explanation Cards (دروس_وبطاقات_الشرح)
    // =========================================================================
    const cardsSheetName = workbook.SheetNames.find(
      (s) =>
        s.includes("دروس") ||
        s.includes("الشرح") ||
        s.includes("بطاقات") ||
        s.includes("Curriculum") ||
        s.includes("Cards")
    );

    if (cardsSheetName) {
      const sheet = workbook.Sheets[cardsSheetName];
      const rows: any[] = XLSX.utils.sheet_to_json(sheet);

      rows.forEach((r, idx) => {
        const lessonTitle = (
          r["اسم الدرس"] ||
          r["عنوان الدرس"] ||
          r["lessonTitle"] ||
          r["الدرس"] ||
          ""
        ).toString().trim();

        if (!lessonTitle) {
          return; // Skip empty header or divider row
        }

        const rawCardType = (
          r["نوع البطاقة"] ||
          r["نوع_البطاقة"] ||
          r["cardType"] ||
          "standard"
        ).toString().trim();

        const card = mapRowToExplanationCard(r, rawCardType, defaultSubject);
        if (card) {
          const group = getOrCreateGroup(lessonTitle);
          group.cards.push(card);
          result.totalCards++;
        }
      });
    }

    // =========================================================================
    // 2. Parse Questions Bank (بنك_الأسئلة)
    // =========================================================================
    const questionsSheetName = workbook.SheetNames.find(
      (s) =>
        s.includes("الأسئلة") ||
        s.includes("Questions") ||
        s.includes("بنك") ||
        s.includes("تمارين")
    );

    if (questionsSheetName) {
      const sheet = workbook.Sheets[questionsSheetName];
      const rows: any[] = XLSX.utils.sheet_to_json(sheet);

      rows.forEach((r, idx) => {
        const lessonTitle = (
          r["اسم الدرس التابع له"] ||
          r["اسم الدرس"] ||
          r["كود الدرس"] ||
          r["lessonTitle"] ||
          ""
        ).toString().trim();

        const rawType = (
          r["نوع السؤال"] ||
          r["نوع_السؤال"] ||
          r["type"] ||
          "mcq"
        ).toString().toLowerCase().trim();

        const instruction = (
          r["نص السؤال المطلوب من الطالب"] ||
          r["نص السؤال / المسألة"] ||
          r["نص السؤال / المطلب"] ||
          r["نص السؤال"] ||
          r["السؤال"] ||
          r["question_text"] ||
          r["instruction"] ||
          r["question"] ||
          ""
        ).toString().trim();

        const rawOptions = (
          r["الخيارات أو العناصر (مفصولة بشرطة مائلة /)"] ||
          r["الخيارات (مفصولة بشرطة مائلة /)"] ||
          r["الجملة أو الخيارات المتاحة"] ||
          r["options"] ||
          ""
        ).toString().trim();

        const correctAnswer = (
          r["الإجابة الصحيحة (الترتيب أو الفراغ أو الخيار)"] ||
          r["الإجابة الصحيحة"] ||
          r["answer"] ||
          ""
        ).toString().trim();

        const explanation = (
          r["التعليل والتوجيه الأزهري"] ||
          r["التعليل والتوضيح"] ||
          r["بيانات توضيحية"] ||
          r["note"] ||
          ""
        ).toString().trim();

        const difficulty = (
          r["مستوى الصعوبة"] ||
          r["الصعوبة"] ||
          "متوسط"
        ).toString().trim();

        if (!instruction && !correctAnswer) {
          return; // Skip empty row
        }

        // Detect normalized question type
        let type: QuestionType = "mcq";
        if (rawType.includes("صوّب") || rawType.includes("صوب") || rawType.includes("spot")) {
          type = "spot_error";
        } else if (rawType.includes("تصنيف") || rawType.includes("sort")) {
          type = "sorting";
        } else if (rawType.includes("صح") || rawType.includes("خطأ") || rawType.includes("true")) {
          type = "true_false";
        } else if (rawType.includes("ترتيب") || rawType.includes("rearrange")) {
          type = "rearrangement";
        } else if (rawType.includes("فراغ") || rawType.includes("اكمل") || rawType.includes("blank")) {
          type = "fill_blank";
        } else if (rawType.includes("توصيل") || rawType.includes("مطابقة") || rawType.includes("match")) {
          type = "matching";
        } else if (rawType.includes("مسألة") || rawType.includes("فتوى") || rawType.includes("فتيا") || rawType.includes("scenario")) {
          type = "scenario";
        } else if (rawType.includes("معاني") || rawType.includes("مفردات")) {
          type = "word_meaning";
        }

        const data: Record<string, any> = {
          difficulty,
          explanation,
        };

        if (type === "mcq" || type === "scenario") {
          const options = rawOptions
            ? rawOptions.split("/").map((o: string) => o.trim()).filter(Boolean)
            : ["الخيار الأول", "الخيار الثاني", "الخيار الثالث", "الخيار الرابع"];

          let correctIndex = options.findIndex(
            (o: string) => o.toLowerCase() === correctAnswer.toLowerCase()
          );
          if (correctIndex === -1) {
            const parsedNum = parseInt(correctAnswer, 10);
            correctIndex = !isNaN(parsedNum) && parsedNum >= 0 && parsedNum < options.length ? parsedNum : 0;
          }

          data.question = instruction;
          data.options = options;
          data.correctIndex = correctIndex;
        } else if (type === "true_false") {
          const isCorrect = ["صواب", "صح", "true", "نعم", "1"].includes(correctAnswer.toLowerCase());
          data.question = instruction;
          data.statement = instruction;
          data.answer = isCorrect;
          data.options = ["صواب", "خطأ"];
          data.correctIndex = isCorrect ? 0 : 1;
        } else if (type === "rearrangement") {
          // If answer has slashes, split by slash, otherwise by space
          const words = correctAnswer.includes("/")
            ? correctAnswer.split("/").map((w: string) => w.trim()).filter(Boolean)
            : correctAnswer.split(" ").map((w: string) => w.trim()).filter(Boolean);

          const sentence = words.join(" ");
          data.instruction = instruction;
          data.sentence = sentence;
          data.targetSentence = sentence;
          data.correct = words;
          data.pool = [...words].sort(() => Math.random() - 0.5);
        } else if (type === "fill_blank") {
          // Check if instruction or rawOptions has the sentence
          let sentence = instruction;
          let options: string[] = [];

          if (rawOptions.includes("/")) {
            options = rawOptions.split("/").map((o: string) => o.trim()).filter(Boolean);
          } else if (rawOptions) {
            options = [rawOptions];
          }

          if (!options.includes(correctAnswer) && correctAnswer) {
            options.push(correctAnswer);
          }

          if (!sentence.includes("___") && !sentence.includes("[blank]")) {
            sentence = `${sentence} ___`;
          }

          data.sentence = sentence;
          data.options = options;
          data.correctAnswer = correctAnswer;
          data.correctAnswers = [correctAnswer];
        } else if (type === "matching") {
          // Pairs format: "A = B / C = D"
          const rawPairs = (correctAnswer || rawOptions)
            .split("/")
            .map((p: string) => p.trim())
            .filter(Boolean);

          const left: string[] = [];
          const right: string[] = [];
          const pairs: { word: string; definition: string }[] = [];

          rawPairs.forEach((p: string) => {
            const [l, ...rest] = p.split("=").map((s: string) => s.trim());
            const r = rest.join("=").trim();
            if (l && r) {
              left.push(l);
              right.push(r);
              pairs.push({ word: l, definition: r });
            }
          });

          data.left = left;
          data.right = right;
          data.pairs = pairs;
        } else if (type === "spot_error") {
          let incorrectWord = "";
          let correctWord = "";
          if (correctAnswer.includes("=")) {
            const [inc, cor] = correctAnswer.split("=").map((s: string) => s.trim());
            incorrectWord = inc || "";
            correctWord = cor || "";
          } else {
            correctWord = correctAnswer;
          }
          data.sentence = rawOptions || instruction;
          data.incorrectWord = incorrectWord || "الخطأ";
          data.correctWord = correctWord;
        } else if (type === "sorting") {
          const categories = rawOptions ? rawOptions.split("/").map((c: string) => c.trim()).filter(Boolean) : ["القسم الأول", "القسم الثاني"];
          const rawItems = (correctAnswer || "").split("/").map((i: string) => i.trim()).filter(Boolean);
          const items = rawItems.map((it: string) => {
            const [text, cat] = it.split("=").map((s: string) => s.trim());
            return { text: text || it, category: cat || categories[0] };
          });
          data.categories = categories;
          data.items = items;
        } else {
          data.instruction = instruction;
          data.answer = correctAnswer;
          data.options = rawOptions.split("/").map((o: string) => o.trim()).filter(Boolean);
        }

        const questionObj: QuizQuestion = {
          id: `q_import_${Date.now()}_${idx}_${Math.random().toString(36).substring(2, 6)}`,
          lessonId: "", // Will be assigned during commit based on lessonTitle
          type,
          instruction: instruction || correctAnswer,
          data,
          subjectName: defaultSubject,
          unitId: defaultUnitId,
          unitTitle: defaultUnitTitle,
          lessonTitle,
        };

        result.allQuestions.push(questionObj);

        if (lessonTitle) {
          const group = getOrCreateGroup(lessonTitle);
          group.questions.push(questionObj);
        }
      });
    }

    result.lessonGroups = Array.from(lessonGroupMap.values());
    result.questions = result.allQuestions;

    if (result.lessonGroups.length === 0 && result.allQuestions.length === 0) {
      result.warnings.push("لم يتم العثور على أي دروس أو أسئلة صالحة في الملف المرفوع.");
    }
  } catch (err: any) {
    result.errors.push(`فشل قراءة ملف الإكسل: ${err.message || err}`);
  }

  return result;
}

/**
 * Maps an Excel row with flexible semantic columns into an ExplanationCard with proper extraData
 */
function mapRowToExplanationCard(
  r: any,
  rawCardType: string,
  subjectName?: SubjectName
): ExplanationCard | null {
  const normType = rawCardType.toLowerCase();

  // 1. Tawheed Ruling (تأصيل وحكم عقدي)
  if (normType.includes("حكم") || normType.includes("تأصيل") || normType === "tawheedruling") {
    const title = (r["العنوان الرئيسي للمسألة"] || r["العنوان الرئيسي"] || r["العنوان أو المسألة"] || "").toString().trim();
    const defLang = (r["التعريف لغة"] || "").toString().trim();
    const defTerm = (r["التعريف اصطلاحاً"] || "").toString().trim();
    const rulingBadge = (r["شارة الحكم (واجب/جائز/مستحيل)"] || r["شارة الحكم"] || "واجب").toString().trim();
    const rulingText = (r["نص الحكم العقدي والتوجيه"] || r["نص الحكم العقدي"] || "").toString().trim();
    const naqliProof = (r["الدليل النقلي"] || "").toString().trim();
    const aqliProof = (r["الدليل العقلي"] || "").toString().trim();

    return {
      type: "tawheedRuling",
      content: title || "حكم المسألة العقدية",
      extraData: {
        title,
        defLang,
        defTerm,
        rulingTitle: "حكم المسألة والعقيدة",
        rulingBadge,
        rulingText,
        naqliProof,
        aqliProof,
      },
    };
  }

  // 2. Structured Sections & Categories (أقسام وتفصيل المسائل الفقهية والعقدية)
  if (
    normType.includes("تفصيل") ||
    normType.includes("أقسام") ||
    normType.includes("اقسام") ||
    normType.includes("تقسيم") ||
    normType.includes("عناصر") ||
    normType.includes("مباحث") ||
    normType.includes("detail") ||
    normType.includes("section") ||
    normType.includes("item") ||
    normType === "tawheeddetails"
  ) {
    const title = (
      r["العنوان الرئيسي للمسألة"] ||
      r["العنوان أو المسألة"] ||
      r["العنوان الرئيسي"] ||
      r["العنوان"] ||
      ""
    ).toString().trim();

    const explanation = (
      r["نص الحكم العقدي والتوجيه"] ||
      r["المحتوى والشرح الأساسي"] ||
      r["الشرح والبيان الإجمالي"] ||
      ""
    ).toString().trim();

    const rawItems = (
      r["أصناف ومهام المسألة (الصنف = المهمة)"] ||
      r["أصناف ومهام المسألة (الصنف = المهمة أو الشرح)"] ||
      r["الأقسام والعناصر (القسم = الحكم أو الشرح)"] ||
      r["أوجه المقارنة والخلاف (إن وجد)"] ||
      r["التوضيح والتعليل / الشاهد اللغوي"] ||
      ""
    ).toString().trim();

    const items: { name: string; task: string }[] = [];
    if (rawItems) {
      rawItems.split("/").forEach((part: string) => {
        const [n, ...rest] = part.split("=").map((s: string) => s.trim());
        const t = rest.join("=").trim();
        if (n || t) {
          items.push({ name: n || "", task: t || "" });
        }
      });
    }

    return {
      type: "tawheedDetails",
      content: title || "الأقسام والمباحث المنظمة",
      extraData: {
        title,
        explanation,
        itemsHeader: title ? `📌 عناصر وتفصيل (${title}):` : "📌 الأقسام والعناصر المنظمة:",
        items,
      },
    };
  }

  // 3. Hadith Text (نص الحديث)
  if (normType.includes("حديث") || normType === "hadithtext") {
    const title = (r["عنوان الحديث"] || r["العنوان الرئيسي"] || "الحديث الشريف").toString().trim();
    const hadithText = (r["نص الحديث الشريف كاملاً"] || r["المحتوى والشرح الأساسي"] || "").toString().trim();
    const narrator = (r["الراوي والتخريج"] || "").toString().trim();
    const explanation = (r["الشرح والبيان الإجمالي"] || "").toString().trim();

    return {
      type: "hadithText",
      content: hadithText || title,
      extraData: {
        title,
        hadithText,
        narrator,
        significance: explanation,
      },
    };
  }

  // 4. Hadith Vocab / Word Meaning (معاني المفردات)
  if (normType.includes("مفردات") || normType.includes("معاني") || normType === "hadithvocab" || normType === "wordmeaning") {
    const title = (r["عنوان الحديث"] || r["العنوان الرئيسي"] || "معاني المفردات").toString().trim();
    const rawVocab = (r["معاني المفردات (الكلمة = المعنى)"] || r["المحتوى والشرح الأساسي"] || "").toString().trim();

    const vocabList: { word: string; meaning: string }[] = [];
    if (rawVocab) {
      rawVocab.split("/").forEach((pair: string) => {
        const [w, m] = pair.split("=").map((s: string) => s.trim());
        if (w || m) {
          vocabList.push({ word: w || "", meaning: m || "" });
        }
      });
    }

    return {
      type: "hadithVocab",
      content: title,
      extraData: {
        title,
        vocabulary: vocabList,
      },
    };
  }

  // 5. Tafsir Analysis (تحليل تفسيري)
  if (normType.includes("تفسير") || normType === "tafsiranalysis") {
    const surahAndAyah = (r["اسم السورة ورقم الآيات"] || "").toString().trim();
    const verseText = (r["نص الآيات الكريمة"] || r["المحتوى والشرح الأساسي"] || "").toString().trim();
    const reason = (r["سبب النزول"] || "").toString().trim();
    const exegesis = (r["التفسير الإجمالي والأحكام"] || "").toString().trim();
    const rhetorical = (r["لطائف وبلاغة أزهرية"] || "").toString().trim();

    return {
      type: "tafsirAnalysis",
      content: verseText,
      extraData: {
        surahName: surahAndAyah,
        verseText,
        revelationReason: reason,
        generalExegesis: exegesis,
        rhetoricalPoints: rhetorical,
      },
    };
  }

  // 6. Comparison (مقارنة)
  if (
    normType.includes("مقارنة") ||
    normType.includes("مقارنه") ||
    normType === "comparison" ||
    normType === "compare"
  ) {
    const title = (
      r["العنوان أو المسألة"] ||
      r["العنوان الرئيسي للمسألة"] ||
      r["العنوان الرئيسي"] ||
      "مقارنة فقهية / علمية"
    ).toString().trim();
    const rawConceptA = (r["المحتوى والشرح الأساسي"] || r["الطرف الأول"] || "").toString().trim();
    const rawConceptB = (r["التوضيح والتعليل / الشاهد اللغوي"] || r["الطرف الثاني"] || "").toString().trim();
    const point = (r["أوجه المقارنة والخلاف (إن وجد)"] || r["وجه المقارنة"] || "").toString().trim();

    let col1_title = "الطرف الأول";
    let col1_text = rawConceptA;
    if (rawConceptA.includes(":") || rawConceptA.includes("：")) {
      const splitChar = rawConceptA.includes(":") ? ":" : "：";
      const [t, ...rest] = rawConceptA.split(splitChar);
      if (rest.length > 0) {
        col1_title = t.trim();
        col1_text = rest.join(splitChar).trim();
      }
    }

    let col2_title = "الطرف الثاني";
    let col2_text = rawConceptB;
    if (rawConceptB.includes(":") || rawConceptB.includes("：")) {
      const splitChar = rawConceptB.includes(":") ? ":" : "：";
      const [t, ...rest] = rawConceptB.split(splitChar);
      if (rest.length > 0) {
        col2_title = t.trim();
        col2_text = rest.join(splitChar).trim();
      }
    }

    return {
      type: "comparison",
      content: title,
      extraData: {
        title,
        col1_title,
        col1_text,
        col2_title,
        col2_text,
        conceptA: rawConceptA,
        conceptB: rawConceptB,
        comparisonPoint: point,
      },
    };
  }

  // 7. Micro Quiz (سؤال مصغر)
  if (normType.includes("سؤال") || normType.includes("quiz") || normType === "microquiz") {
    const question = (r["المحتوى والشرح الأساسي"] || r["العنوان أو المسألة"] || "").toString().trim();
    const answer = (r["التوضيح والتعليل / الشاهد اللغوي"] || "").toString().trim();
    const rawOpts = (r["سؤال مصغر وسريع (خيارات مفصولة بشرطة /)"] || "").toString().trim();
    const options = rawOpts ? rawOpts.split("/").map((o: string) => o.trim()).filter(Boolean) : [];

    return {
      type: "microQuiz",
      content: question,
      extraData: {
        question,
        answer,
        options,
      },
    };
  }

  // 8. Flip Card (اقلب واكتشف)
  if (normType.includes("اقلب") || normType === "flipcard" || normType === "flip") {
    const front = (r["المحتوى والشرح الأساسي"] || r["العنوان أو المسألة"] || "").toString().trim();
    const back = (r["التوضيح والتعليل / الشاهد اللغوي"] || "").toString().trim();

    return {
      type: "flipCard",
      content: front,
      extraData: {
        front,
        back,
      },
    };
  }

  // 9. Debate (مناظرة فقهية أو خلاف علمي)
  if (
    normType.includes("مناظرة") ||
    normType.includes("مناظره") ||
    normType.includes("خلاف") ||
    normType === "debate"
  ) {
    const title = (
      r["العنوان أو المسألة"] ||
      r["العنوان الرئيسي للمسألة"] ||
      r["العنوان الرئيسي"] ||
      "مناظرة وخلاف فقهي"
    ).toString().trim();
    const side1 = (r["المحتوى والشرح الأساسي"] || "").toString().trim();
    const side2 = (r["التوضيح والتعليل / الشاهد اللغوي"] || "").toString().trim();
    const verdict = (r["أوجه المقارنة والخلاف (إن وجد)"] || "القول الراجح").toString().trim();

    let side1_title = "الرأي الأول";
    let side1_text = side1;
    if (side1.includes(":") || side1.includes("：")) {
      const [t, ...rest] = side1.split(/:|：/);
      side1_title = t.trim();
      side1_text = rest.join(":").trim();
    }

    let side2_title = "الرأي الثاني";
    let side2_text = side2;
    if (side2.includes(":") || side2.includes("：")) {
      const [t, ...rest] = side2.split(/:|：/);
      side2_title = t.trim();
      side2_text = rest.join(":").trim();
    }

    return {
      type: "debate",
      content: title,
      extraData: {
        title,
        side1_title,
        side1_text,
        side2_title,
        side2_text,
        verdict,
        explanation: (r["ملاحظات إضافية"] || "").toString().trim(),
      },
    };
  }

  // 10. Hadith Explanation & Benefits (الشرح والمباحث والفوائد)
  if (
    normType.includes("فوائد") ||
    normType.includes("مباحث") ||
    normType === "hadithexplanation"
  ) {
    const title = (
      r["العنوان أو المسألة"] ||
      r["العنوان الرئيسي"] ||
      "الشرح والمباحث والفوائد"
    ).toString().trim();
    const rawItems = (
      r["المحتوى والشرح الأساسي"] ||
      r["أوجه المقارنة والخلاف (إن وجد)"] ||
      ""
    ).toString().trim();
    const items: { point: string; explanation: string }[] = [];
    if (rawItems) {
      rawItems.split("/").forEach((part: string) => {
        const [p, ...rest] = part.split("=").map((s: string) => s.trim());
        items.push({ point: p || "", explanation: rest.join("=").trim() });
      });
    }

    return {
      type: "hadithExplanation",
      content: title,
      extraData: {
        title,
        items,
      },
    };
  }

  // 11. Surah Intro (مقدمة السورة)
  if (
    normType.includes("مقدمة") ||
    normType.includes("سورة") ||
    normType === "surahintro"
  ) {
    const surahName = (
      r["اسم السورة ورقم الآيات"] ||
      r["العنوان أو المسألة"] ||
      "السورة الكريمة"
    ).toString().trim();
    const summary = (r["المحتوى والشرح الأساسي"] || "").toString().trim();
    const reason = (
      r["التوضيح والتعليل / الشاهد اللغوي"] ||
      r["سبب النزول"] ||
      ""
    ).toString().trim();
    const type = (r["شارة الحكم (واجب/جائز/مستحيل)"] || "مكّيّة").toString().trim();

    return {
      type: "surahIntro",
      content: surahName,
      extraData: {
        surahName,
        type,
        versesCount: "آياتها مقررة",
        revelationReason: reason,
        summary,
      },
    };
  }

  // 9. Standard (شرح عادي)
  const title = (r["العنوان أو المسألة"] || r["العنوان الرئيسي"] || "").toString().trim();
  const mainContent = (r["المحتوى والشرح الأساسي"] || r["المحتوى الأساسي"] || r["content"] || "").toString().trim();
  const subContent = (r["التوضيح والتعليل / الشاهد اللغوي"] || r["ملاحظات إضافية"] || r["extraData"] || "").toString().trim();

  return {
    type: "standard",
    content: title ? `${title}\n${mainContent}` : mainContent || "شرح",
    extraData: {
      explanation: subContent,
    },
  };
}
