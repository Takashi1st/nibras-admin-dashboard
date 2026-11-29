import {
  QuizQuestion,
  QuestionType,
  SubjectName,
  ExplanationCard,
} from "@/types";
import { ParseResult, ParsedLessonGroup } from "./excel-importer";

/**
 * Generates an AI prompt & ready-to-fill TOON schema dedicated ONLY to generating questions for a specific lesson
 */
export function generateLessonQuestionsToonPrompt(
  subjectName: SubjectName,
  unitTitle: string,
  lessonTitle: string
): string {
  return `أنت خبير قياس وتقويم ومناهج أزهرية متخصص في بناء بنوك الأسئلة التفاعلية لتطبيق "نبراس الأزهر".
مهمتك: قراءة صفحات ومحتوى درس (${lessonTitle}) التابع لوحدة (${unitTitle}) في مادة (${subjectName})، واستخراج بنك أسئلة تدريبية واختبارات شاملة للدرس حصراً.

=====================================================================
⚠️ تنبيهات جوهرية وإلزامية (يرجى التركيز الشديد):
=====================================================================
1. هذا الملف مخصص للأسئلة فقط لهذا الدرس المحدد (${lessonTitle}). لا تضع جدول بطاقات الشرح cards، بل جدول الأسئلة questions فقط.
2. التفرقة الحاسمة بين [نص التوجيه - instruction] و [نص السؤال الفعلي - question_text]:
   - (instruction): هو صيغة الأمر أو التوجيه العام الموجه للطالب في أعلى الشاشة بحسب نوع السؤال (مثال: "اختر الإجابة الصحيحة مما يلي:", "هل العبارة الآتية صحيحة أم خاطئة؟", "رتّب المقاطع الآتية ترتيباً صحيحاً:").
   - (question_text): هو متن السؤال أو المسألة أو القضية أو الجملة المطلوب حلها (مثال: "ما حكم التطهر بالماء المتغير بطاهر؟", "النية شرط لصحة الصلاة", "رجل صلى ونسي الوضوء فما حكم صلاته؟").
   - ⛔ يُمنع منعاً باتاً وضع نص التوجيه في خانة متن السؤال، أو وضع عنوان الدرس كمتن سؤال!
3. الفاصل المعتمد بين العناصر والقوائم هو (||) حصراً.
4. الالتزام الصارم بكل حقل وقيمته وفق دليل أنواع الأسئلة أدناه.

=====================================================================
📋 دليل أنواع الأسئلة وقواعد ملء كل سؤال للذكاء الاصطناعي:
=====================================================================

1. اختيار من متعدد (mcq):
   - type: mcq
   - difficulty: سهل أو متوسط أو صعب
   - instruction: "اختر الإجابة الصحيحة من بين البدائل التالية:"
   - question_text: نص السؤال كاملاً بأسلوب واضح ومباشر.
   - options: أربعة خيارات دقيقة ومتباينة مفصولة بـ || (مثال: "فرض || سنة مؤكدة || مستحب || مباح")
   - answer: الخيار الصحيح حرفياً ومطابق تماماً لأحد الخيارات الأربعة.
   - explanation: تعليل علمي أزهري رصين لسبب صحة هذا الخيار.

2. صح أم خطأ (true_false):
   - type: true_false
   - difficulty: سهل أو متوسط
   - instruction: "هل العبارة التالية صحيحة أم خاطئة؟"
   - question_text: عبارة خبرية متماسكة تحتمل الصدق أو الكذب (لا تكتب سؤالاً، بل جملة خبرية).
   - options: "صواب || خطأ"
   - answer: "صواب" أو "خطأ"
   - explanation: بيان سبب الصواب أو تصويب الخطأ مع التعليل الشرعي/اللغوي.

3. مسألة وسيناريو ونازلة فقهية / تطبيقية (scenario):
   - type: scenario
   - difficulty: متوسط أو صعب
   - instruction: "اقرأ الموقف التالي ثم استنبط الحكم الأزهري المعتمد:"
   - question_text: سرد واقعة عملية أو موقف واقعي (مثال: "توضأ شخص بماء وقعت فيه قطرة عصير فلم يتغير لونه ولا طعمه ولا ريحه، وصلى به..").
   - options: أربعة حلول أو أحكام محتملة مفصولة بـ ||
   - answer: الحكم الصحيح الفاصل المطابق لأحد الخيارات.
   - explanation: التأصيل الفقهي والعلة الشرعية للحكم.

4. أكمل الفراغ (fill_blank):
   - type: fill_blank
   - difficulty: سهل أو متوسط
   - instruction: "امْلأ الفراغ بالكلمة المناسبة:"
   - question_text: الجملة وبها علامة الفراغ ___ في الموضع المناسب (مثال: "الماء المستعمل هو ما رُفع به ___").
   - options: الكلمة الصحيحة وثلاث مشتتات قريبة منها مفصولة بـ || (مثال: "حدث || خبث || نجس || شك")
   - answer: الكلمة الصحيحة التي تسد الفراغ بدقة.
   - explanation: المعنى المتمم للتعريف أو القاعدة.

5. صوّب الخطأ (spot_error):
   - type: spot_error
   - difficulty: متوسط أو صعب
   - instruction: "حدّد الكلمة الخاطئة في العبارة التالية وصوّبها:"
   - question_text: الجملة الأصلية التي تحتوي على كلمة واحدة خاطئة أو ضبط نحوي خاطئ.
   - options: نفس الجملة كاملة.
   - answer: بصيغة: الكلمة_الخاطئة => الكلمة_الصحيحة (مثال: "المستعمل => المتنجس" أو "مرفوعاً => منصوباً").
   - explanation: بيان سبب الخطأ والوجه الصواب لغوياً أو حكمياً.

6. طابق ووصل (matching):
   - type: matching
   - difficulty: متوسط
   - instruction: "طابق المصطلحات بما يناسبها من أحكام وتعريفات:"
   - question_text: عنوان المطابقة (مثال: "صل كل مصطلح فقهي بحكمه الشرعي المعتمد:").
   - options: أزواج المطابقة بصيغة: الطرف_الأول => الطرف_الثاني مفصولة بـ || (من 3 إلى 4 أزواج).
   - answer: نفس الأزواج الصحيحة تماماً: الطرف_الأول => الطرف_الثاني || الطرف_الثالث => الطرف_الرابع
   - explanation: تلخيص للعلاقة والربط بين المصطلحات والمفاهيم.

7. ترتيب المقاطع والكلمات (rearrangement):
   - type: rearrangement
   - difficulty: متوسط
   - instruction: "رتّب المقاطع التالية ترتيباً صحيحاً لتكوين نص متكامل:"
   - question_text: موضوع الترتيب (مثال: "رتب مقاطع الحديث الشريف / تعريف علم التوحيد:").
   - options: المقاطع مجزأة إلى (3 أو 4 أجزاء ذات معنى فقط - ممنوع التقطيع المفرط كلمة بكلمة) مفصولة بـ ||.
   - answer: المقاطع بالترتيب الصحيح التام مفصولة بـ ||.
   - explanation: النص كاملاً مرتباً وسياقه الأزهري.

8. تصنيف المجموعات (sorting):
   - type: sorting
   - difficulty: متوسط أو صعب
   - instruction: "صنّف المسائل الآتية إلى مجموعتيها المناسبتين:"
   - question_text: موضوع التصنيف (مثال: "صنف الأفعال الآتية إلى ما يبطل الصلاة وما لا يبطلها:").
   - options: اسم الفئتين أو المجموعتين فقط مفصولتين بـ || (مثال: "مبطلات الصلاة || مكروهات الصلاة").
   - answer: توزيع العناصر على الفئتين بصيغة: العنصر => الفئة || العنصر => الفئة
   - explanation: معيار وقاعدة التفريق بين المجموعتين.

9. معنى المفردة والمصطلح (word_meaning):
   - type: word_meaning
   - difficulty: سهل أو متوسط
   - instruction: "بيّن معنى المفردة أو المصطلح المذكور:"
   - question_text: اللفظة أو المفردة المراد بيان معناها.
   - options: أربعة معانٍ محتملة مفصولة بـ ||.
   - answer: المعنى اللغوي أو الاصطلاحي الصحيح.
   - explanation: الأصل الاشتقاقي للمفردة وشاهدها.

=====================================================================
التنسيق البرمجي النهائي المطلوب حصراً (TOON Format):
=====================================================================
أخرج جدول الأسئلة فقط بدون أي مقدمات أو خاتمات خارج الجدول، وكل خانة محاطة بعلامتي تنصيص:

questions[N]{lesson_title,type,difficulty,instruction,question_text,options,answer,explanation}:
  "${lessonTitle}",mcq,easy,"اختر الإجابة الصحيحة من بين البدائل التالية:","ما هو الحكم الفقهي المعتمد في التطهر بالماء المطلق؟","طاهر مطهر غير مكروه || طاهر غير مطهر || نجس محرم || مكروه تحريماً","طاهر مطهر غير مكروه","لأنه الباقي على أصل خلقته ولم يسلبه شيء طهوريته"
  "${lessonTitle}",true_false,easy,"هل العبارة التالية صحيحة أم خاطئة؟","الماء المستعمل في رفع حدث طاهر في نفسه مطهر لغيره عند جمهور الفقهاء.","صواب || خطأ","خطأ","الماء المستعمل طاهر في نفسه غير مطهر لغيره عند جمهور أئمة المذاهب"
  "${lessonTitle}",fill_blank,medium,"امْلأ الفراغ بالكلمة المناسبة:","الماء الذي تغير لونه أو طعمه بمخالطة النجاسة يسمى بالماء ___ وهو محرم الاستعمال.","المتنجس || المستعمل || الآجن || الراكد","المتنجس","الماء المتنجس هو ما حلت فيه نجاسة فغيرت أحد أوصافه"
  "${lessonTitle}",matching,medium,"طابق المصطلحات بما يناسبها من أحكام وتعريفات:","صل كل قسم من أقسام المياه بحكمه الشرعي:","الماء المطلق => طاهر مطهر غير مكروه || الماء المستعمل => طاهر في نفسه غير مطهر || الماء المتنجس => نجس يحرم التطهر به","الماء المطلق => طاهر مطهر غير مكروه || الماء المستعمل => طاهر في نفسه غير مطهر || الماء المتنجس => نجس يحرم التطهر به","أقسام المياه وأحكامها الفقهية المعتمدة"
  "${lessonTitle}",spot_error,hard,"حدّد الكلمة الخاطئة في العبارة التالية وصوّبها:","الماء المستعمل هو ما لاقى نجاسة فغيّرت أحد أوصافه الثلاثة.","الماء المستعمل هو ما لاقى نجاسة فغيّرت أحد أوصافه الثلاثة.","المستعمل => المتنجس","الماء الذي يلاقي النجاسة فيتغير هو المتنجس، أما المستعمل فهو ما رُفع به حدث"
  "${lessonTitle}",rearrangement,medium,"رتّب المقاطع التالية ترتيباً صحيحاً لتكوين نص متكامل:","رتب أجزاء التعريف الأزهري للماء المطلق:","هو الماء الباقي || على أصل خلقته || حقيقة أو حكماً","هو الماء الباقي || على أصل خلقته || حقيقة أو حكماً","التعريف المعتمد في كتب المذهب بالأزهر"
`;
}

/**
 * Generates an AI prompt & ready-to-fill TOON schema dedicated to a subject and unit
 */
function generateHadithToonPrompt(unitTitle: string): string {
  return `أنت خبير مناهج أزهرية ومساعد متخصص في استخراج وتفريغ دروس مادة (الحديث الشريف) لمنصة "الأظهر" التعليمية بصيغة TOON.
اقرأ صفحات الدرس المرفقة من كتاب الأزهر داخل (${unitTitle}) واستخرجها كاملةً بدقة وأمانة علمية تامة دون اختصار مخل ودون اختلاق معلومات من خارج المقرر.

=====================================================================
أولاً: قواعد بطاقات الشرح (4 بطاقات متخصصة لمادة الحديث فقط)
=====================================================================
يُمنع استخدام أي نوع بطاقة آخر في الشرح. التزم بهذا الترتيب الدقيق لكل حديث:

1) hadithText (البطاقة الأولى - متن الحديث والتخريج والراوي):
- main_title: رقم الحديث وعنوانه كما في الكتاب (مثال: "الحديث الأول: الأعمال بالنيات").
- content_or_items: متن الحديث كاملاً مضبوطاً بالشكل من أول السند المذكور في الكتاب حتى نهايته.
  * ⚠️ قاعدة تمييز السند عن نص الحديث تلقائياً في التطبيق:
    التطبيق يُصغّر السند تلقائياً ويميز نص الحديث النبوي بلون وحجم أكبر إذا كتبته بهذه الصيغة:
    أ) ابدأ السند بـ (عَنْ ...) مشكولاً، وأنهِ السند بعبارة مثل (قَالَ: سَمِعْتُ رَسُولَ اللَّهِ ﷺ يَقُولُ:) أو (أَنَّ رَسُولَ اللَّهِ ﷺ قَالَ:) أو (قَالَ:).
    ب) ضع نص الحديث النبوي مباشرة بعدها بين علامتي «...» (مثال: "عَنْ عُمَرَ بْنِ الْخَطَّابِ رَضِيَ اللَّهُ عَنْهُ قَالَ: سَمِعْتُ رَسُولَ اللَّهِ ﷺ يَقُولُ: «إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ...»").
    ج) إذا كان الحديث قصةً (مثل حديث جبريل)، أنهِ السند بـ (قَالَ:) ثم ضع القصة كاملة داخل «...»؛ ولا تستخدم «...» إلا لبداية النص المراد تمييزه.
- takhrij_or_subheader: التخريج والمصدر كما ورد في الكتاب (مثال: "متفق عليه — رواه البخاري ومسلم").
- narrator_or_extra: ترجمة الصحابي راوي الحديث فقط (اسمه ونسبه، إسلامه، مناقبه، مروياته، وفاته).
  * قاعدة مهمة: إذا ورد في سند الحديث أو قصته شخصية أخرى عرّفها الكتاب (غير الصحابي الراوي)، افصلها بـ || كالتالي:
    "الراوي: ... || شخصية في الحديث: ..."
- extra_margin: (اختياري) إذا وجد سبب ورود مطوّل أو رواية أخرى زائدة على المتن الأساسي.

2) hadithVocab (البطاقة الثانية - معاني الكلمات والمباحث العربية):
- main_title: "معاني المفردات والمباحث العربية".
- content_or_items: استخرج كل المفردات والتراكيب المشروحة في الكتاب مفصولة بـ || وفق الصيغة:
  الكلمة => المعنى :: المبحث العربي
  * قاعدة المبحث العربي: كل إعراب أو صرف أو سر بلاغي يخص لفظة محددة من الحديث يُوضع بعد (::) مع تلك اللفظة نفسها (وإذا لم يكن للفظة مبحث عربي، اكتب: الكلمة => المعنى فقط بدون ::).
- takhrij_or_subheader: اتركه فارغاً "".
- narrator_or_extra: اتركه فارغاً "".
- extra_margin: (اختياري) شواهد شعرية أو استطرادات لغوية زائدة لا تلزم في البطاقة الرئيسية.

3) hadithExplanation (البطاقة الثالثة وما يليها - الشرح والمباحث والفوائد):
- main_title: عنوان القسم (مثال: "الشرح والمباحث (1)" ثم "الشرح والمباحث (2)" عند التعدد).
- content_or_items: نقاط الشرح مفصولة بـ || بصيغة:
  عنوان النقطة أو السؤال => الشرح التفصيلي الوافي
- ⚠️ قاعدة الحد الأقصى الصارمة: يُمنع وضع أكثر من (3 نقاط) في بطاقة hadithExplanation الواحدة!
  * إذا زادت المسائل عن 3 نقاط، أنشئ بطاقة hadithExplanation جديدة بالتسلسل (كل بطاقة 3 نقاط كحد أقصى).
  * إذا كانت المسألة في الكتاب طويلة وتحتوي على عدة أفكار أو تعليلات (يمكن استخراج 3–4 أسئلة منها)، فكّكها إلى نقطتين أو 3 نقاط فرعية مستقلة مع ذكر جميع القيود والشروط والتعليلات دون حذف.
- takhrij_or_subheader و narrator_or_extra: اتركهما فارغين "".
- extra_margin: (اختياري) خلافات فرعية أو حواشٍ استزادية من الكتاب.

4) tawheedDetails (البطاقة الأخيرة في الشرح - ما يرشد إليه الحديث):
- main_title: "ما يرشد إليه الحديث".
- takhrij_or_subheader: "📌 أبرز الفوائد والدروس المستفادة من الحديث:".
- content_or_items: كل فائدة مفصولة بـ || بصيغة:
  عنوان مستخلص من النقطة نفسها => نص النقطة والشرح المختصر لها
  (مثال: حرص الصحابة على التعلم => لذلك يسألون النبي ﷺ عما ينفعهم في دينهم ودنياهم).
- narrator_or_extra: اتركه فارغاً "".

📌 قاعدة الهامش (extra_margin):
- صيغته: "عنوان الهامش :: محتوى الهامش" أو "" إذا لم يوجد هامش.
- يُحظر وضع أي معلومة أساسية مقررة في الامتحان داخل الهامش وحدها؛ الهامش للاستزادة والحواشي والروايات والشواهد الإضافية فقط.

=====================================================================
ثانياً: قواعد بنك الأسئلة المرافق للدرس (questions)
=====================================================================
غطِّ بالأسئلة كل أجزاء الحديث (الراوي/الشخصية، التخريج، المفردات، المباحث العربية، نقاط الشرح، وما يرشد إليه الحديث) من الأنواع الآتية:
- mcq: السؤال في question_text، 4 خيارات مفصولة بـ ||، الإجابة المطابقة لأحد الخيارات، والتعليل.
- true_false: عبارة خبرية دقيقة، الخيارات "صواب || خطأ"، الإجابة "صواب" أو "خطأ"، والتعليل.
- matching: مطابقة المفردات أو الأحكام بصيغة: الطرف1 => الطرف2 || الطرف1 => الطرف2 (في options و answer).
- fill_blank: الجملة وبها علامة ___، المشتتات مفصولة بـ ||، والكلمة الصحيحة في answer.
- spot_error: الجملة المغلوطة في options، وفي answer: الكلمة_الخطأ => الكلمة_الصحيحة.
- rearrangement (⚠️ قاعدة تقسيم النص): يُمنع منعاً باتاً تقطيع الحديث كلمةً بكلمة (10–12 قطعة)! قسّم النص المراد ترتيبه إلى (3 أو 4 مقاطع كاملة ذات معنى) فقط مفصولة بـ || في خانة answer (وفي options اكتب نفس المقاطع).

=====================================================================
ثالثاً: التنسيق المطلوب إخراجه حصراً (TOON Format)
=====================================================================
ضع كل خانة نصية بين علامتي تنصيص مزدوجة "..." ولا تكتب أي مقدمات أو شروحات خارج الجدولين:

cards[N]{lesson_title,card_type,main_title,content_or_items,takhrij_or_subheader,narrator_or_extra,extra_margin}:
  "الحديث الأول: الأعمال بالنيات",hadithText,"الحديث الأول: الأعمال بالنيات","عن أمير المؤمنين أبي حفص عمر بن الخطاب رضي الله عنه قال: سمعت رسول الله ﷺ يقول: «إنما الأعمال بالنيات، وإنما لكل امرئ ما نوى...»","متفق عليه — رواه البخاري ومسلم","عمر بن الخطاب بن نفيل القرشي العدوي رضي الله عنه، ثاني الخلفاء الراشدين، أسلم في السنة السادسة من البعثة، واستشهد سنة 23 هـ وروى 537 حديثاً.","سبب ورود الحديث :: ذُكر أن رجلاً هاجر لامرأة يُقال لها أم قيس فتزوجها فسمي مهاجر أم قيس"
  "الحديث الأول: الأعمال بالنيات",hadithVocab,"معاني المفردات والمباحث العربية","إنما => أداة حصر تثبت الحكم للمذكور وتنفيه عما سواه :: أصلها (إنّ) الناسخة اتصلت بها (ما) الكافة فكفّتها عن العمل وأفادت القصر || الأعمال => المقصود بها الأعمال الشرعية الصادرة عن المكلف || لكل امرئ => لكل إنسان ذكراً كان أو أنثى :: أُفرد (امرئ) ليشمل كل مكلف على حدة","","",""
  "الحديث الأول: الأعمال بالنيات",hadithExplanation,"الشرح والمباحث (1)","ما المراد بالنية وما محلها؟ => النية لغة القصد، وشرعاً قصد الشيء مقترناً بفعله، ومحلها القلب والتلفظ بها مستحب للإعانة عند الشافعية || أهمية النية في العبادات => تميّز العبادة عن العادة كالجلوس في المسجد، وتميّز العبادات بعضها عن بعض كالظهر والعصر || حكم إخلاص النية => الإخلاص شرط لقبول العمل الصالح ولا يُقبل عمل خالطه شرك أو رياء","","","تنبيه لطيف :: للنية عند الأصوليين والفقهاء فوائد أخرى في أبواب الأيمان والنذور"
  "الحديث الأول: الأعمال بالنيات",hadithExplanation,"الشرح والمباحث (2)","أجر العازم على الخير => من همّ بحسنة فلم يعملها كُتبت له حسنة كاملة بفضل الله || التحذير من الهجرة لغير الله => من هاجر لمصلحة دنيوية أو زواج لم ينل ثواب الهجرة إلى الله ورسوله","","",""
  "الحديث الأول: الأعمال بالنيات",tawheedDetails,"ما يرشد إليه الحديث","النية شرط صحة العبادات => لا تُقبل العبادة ولا تصح إلا بنية خالصة لله || تمييز العادات عن العبادات => بالنية الصالحة تتحول العادات المباحة إلى طاعات مثاب عليها || الإخلاص أساس القبول => وجوب تجريد القصد لله تعالى في الأقوال والأعمال","📌 أبرز الفوائد والدروس المستفادة من الحديث:","",""

questions[M]{lesson_title,type,difficulty,question_text,options,answer,explanation}:
  "الحديث الأول: الأعمال بالنيات",mcq,easy,"كم حديثاً روى الصحابي الجليل عمر بن الخطاب رضي الله عنه؟","537 حديثاً || 312 حديثاً || 700 حديث || 2210 أحاديث","537 حديثاً","روى عمر بن الخطاب رضي الله عنه 537 حديثاً عن النبي ﷺ"
  "الحديث الأول: الأعمال بالنيات",rearrangement,medium,"رتب مقاطع الحديث الشريف الآتية ترتيباً صحيحاً:","إنما الأعمال بالنيات || وإنما لكل امرئ ما نوى || فمن كانت هجرته إلى الله ورسوله || فهجرته إلى الله ورسوله","إنما الأعمال بالنيات || وإنما لكل امرئ ما نوى || فمن كانت هجرته إلى الله ورسوله || فهجرته إلى الله ورسوله","التقسيم المعتمد لألفاظ الحديث الشريف"`;
}

export function generateToonPromptTemplate(
  subjectName: SubjectName,
  unitTitle: string = "الوحدة المحددة"
): string {
  if (subjectName === "حديث") {
    return generateHadithToonPrompt(unitTitle);
  }

  const isTawheed = subjectName === "توحيد";
  const isTafsir = subjectName === "تفسير";

  return `أنت خبير مناهج تعليمية أزهرية ومساعد متخصص في إدخال وتوليد بيانات منصة "الأظهر" التعليمية التفاعلية.
اقرأ صفحات ومقرر الكتاب المرفق، واستخرج واشرح المنهج كاملاً لمادة (${subjectName}) داخل (${unitTitle}).

⚠️ قاعدة ذهبية وإلزامية في الشرح:
يجب شرح الدرس كاملاً من أوله إلى آخره بطريقة "البطاقات التفاعلية المتتابعة" (من 4 إلى 8 بطاقات تفاعلية متسلسلة للدرس الواحد). يمنع تماماً وضع الدرس كفقرة نصية عادية أو الاكتفاء بـ standard!

💡 حرية اختيار الذكاء الاصطناعي:
أنت حر تماماً في اختيار التشكيلة والأنواع الأنسب لمحتوى الدرس من بين جميع بطاقات الشرح (11 نوعاً) وبنك الأسئلة (8 أنواع). لا تقتصر أبداً على بطاقة أو اثنتين، بل اختر ما يناسب طبيعة المادة والمسائل لشرح الدرس كاملاً بنسبة 100%.

📋 دليل بطاقات الشرح الـ 11 المعتمدة (متى وكيف تُستخدم كل بطاقة):
1. tawheedDetails (أقسام وتفصيل المسائل): عندما يحتوي الدرس على تقسيمات، فروع، شروط، أركان، أو عناصر (مثل: أقسام المياه، شروط الوضوء، أقسام التوحيد، أصناف الملائكة). في حقل proofs_or_items اكتب العناصر بصيغة: الصنف = الشرح أو الحكم مفصولة بشرطة مائلة /.
2. comparison (مقارنة ثنائية): عند وجود مفهومين متقابلين أو حكمين للتفريق بينهما (المطلق vs المستعمل، الملائكة vs البشر). في حقل definition اكتب: "الطرف الأول: شرحه"، وفي ruling اكتب: "الطرف الثاني: شرحه"، وفي proofs اكتب: "وجه الفرق: ضابط التمييز".
3. tawheedRuling (تأصيل وحكم ودليل): للمسائل التي تتضمن حكماً شرعياً ودليلاً. اكتب التعريف لغة واصطلاحاً، ثم شارة الحكم (واجب/سنة/جائز/مكروه/حرام) مع نصه، ثم الدليل النقلي والعقلي.
4. guessReveal (اقلب واكتشف): لطرح لغز فقهي أو إشكال علمي مشوق في منتصف الدرس. اكتب اللغز في المحتوى والجواب الكاشف في التوضيح.
5. microQuiz (سؤال مصغر مرحلي): سؤال خاطف (Checkpoint) بعد نقطة مهمة للتأكد من فهم الطالب الفوري قبل الانتقال للبطاقة التالية.
6. debate (مناظرة وخلاف فقهي): عند وجود خلاف بين الأئمة أو المذاهب. اكتب في definition الرأي الأول، وفي ruling الرأي الثاني، وفي proofs القول الراجح وسببه.
7. hadithVocab (معاني المفردات): للغويات والمصطلحات بصيغة: الكلمة = المعنى / الكلمة = المعنى.
8. hadithText (نص الحديث والسند): لعرض متن الحديث كاملاً مع راوي الحديث والتخريج وما يرشد إليه.
9. tafsirAnalysis (تحليل تفسيري): للآيات القرآنية وسبب النزول والتفسير الإجمالي واللطائف البلاغية.
10. hadithExplanation (الشرح والمباحث والفوائد): للمباحث المستنبطة والقواعد الكلية بصيغة: الفائدة = شرحها / الفائدة = شرحها.
11. standard (شرح عادي): للمقدمات التمهيدية العامة أو الخلاصات السردية الختامية فقط.

❓ دليل بطاقات بنك الأسئلة الـ 8 (متى وكيف تُستخدم):
⚠️ تنبيه حاسم: في خانة (question_text) اكتب منطوق السؤال الفعلي الموجه للطالب كاملاً، وإياك أن تضع عنوان الدرس أو عنوان المسألة مكانه!
1. mcq (اختيار من متعدد): السؤال، 4 خيارات مفصولة بـ /، الإجابة الصحيحة المطابقة لأحد الخيارات، وتعليل أزهري رصين.
2. true_false (صح وخطأ): عبارة خبرية دقيقة، خيارات "صواب / خطأ"، الإجابة "صواب" أو "خطأ"، وتصويب الخطأ مع التعليل.
3. matching (توصيل): لمطابقة الأقسام بأحكامها أو المصطلحات بتعريفاتها بصيغة: الطرف1 = الطرف2 / الطرف1 = الطرف2.
4. rearrangement (ترتيب): لترتيب خطوات عملية أو نص تعريف أو حديث. الكلمات مرتبة في خانة answer مفصولة بشرطة /.
5. fill_blank (اكمل الفراغ): الجملة مع علامة ___ ومشتتات مفصولة بـ / والكلمة الصحيحة في answer.
6. scenario (مسألة وفُتيا): نازلة فقهية أو واقعة عملية يطبق فيها الطالب الحكم الشرعي.
7. sorting (تصنيف المجموعات): تصنيف العناصر إلى فئتين متقابلتين. الفئتان في الخيارات، وفي الإجابة: العنصر = الفئة / العنصر = الفئة.
8. spot_error (صوّب الخطأ): الجملة المغلوطة في الخيارات، وفي خانة الإجابة: الكلمة_الخطأ = الكلمة_الصحيحة.

قم بتفريغ المحتوى كاملاً حصراً بصيغة TOON Format التالية بدون أي مقدمات أو شروحات خارج الجدولين:

cards[N]{lesson_title,card_type,main_title,definition_or_content,ruling_badge_and_text,proofs_or_items}:
${
  isTawheed
    ? `  "الدرس الأول: الإيمان بالملائكة",tawheedRuling,"الإيمان بوجود الملائكة الكرام","لغة: جمع مَلَك من الألوكة | اصطلاحاً: أجسام نورانية لطيفة","واجب | فرض عين يكفر جاحده","نقلي: ﴿آمن الرسول بما أنزل إليه﴾ | عقلي: أخبر به الصادق المصدوق"
  "الدرس الأول: الإيمان بالملائكة",tawheedDetails,"أصناف الملائكة ومهامهم الوظيفية","الملائكة خلق كثير لا يعصون الله ما أمرهم ويفعلون ما يؤمرون","","جبريل = الوحي والتنزيل / ميكائيل = القطر والنبات / إسرافيل = النفخ في الصُّور / عزرائيل = قبض الأرواح"
  "الدرس الأول: الإيمان بالملائكة",comparison,"الملائكة والبشر في العصمة والشهوة","الملائكة: مجبولون على الطاعة لا يعصون الله ولا يشتهون","البشر: مركبون من عقل وشهوة وهم مكلفون يخطئون ويصيبون","وجه الفرق: العصمة التامة للملائكة وقبول الخطأ والتوبة في البشر"
  "الدرس الأول: الإيمان بالملائكة",guessReveal,"لغز عقدي: مخلوقات لا توصف بالذكورة ولا بالأنوثة؟","مخلوقات مكرمة منزهة عن الشهوات، ما حكم من وصفهم بالذكورة وما حكم من وصفهم بالأنوثة؟","","من وصفهم بالذكورة فاسق مبتدع، ومن وصفهم بالأنوثة كافر لمخالفته صريح القرآن"
  "الدرس الأول: الإيمان بالملائكة",microQuiz,"هل يوصف الملائكة بالذكورة أو الأنوثة؟","وصفهم بالأنوثة كفر ووصفهم بالذكورة فسق وضلال.","لا يوصفون بالذكورة ولا الأنوثة / يوصفون بالذكورة فقط / يوصفون بالأنوثة","لا يوصفون بالذكورة ولا الأنوثة"`
    : isTafsir
    ? `  "الدرس الأول: سورة الحجرات",tafsirAnalysis,"سورة الحجرات (الآية 1)","قوله تعالى: ﴿يَا أَيُّهَا الَّذِينَ آمَنُوا لَا تُقَدِّمُوا بَيْنَ يَدَيِ اللَّهِ وَرَسُولِهِ﴾","سبب النزول: نزلت في خلاف أبي بكر وعمر رضي الله عنهما في تأمير القعقاع أو الأقرع عند وفد بني تميم","لا تقدموا = لا تقطعوا بأمر ولا تقضوا بحكم قبل حكم الله ورسوله / اللطيفة البلاغية: التصدير بالنداء لاستنهاض الهمم للامتثال"
  "الدرس الأول: سورة الحجرات",tawheedDetails,"الآداب النبوية والتشريعية المستفادة","تضمنت الآية الكريمة تأديباً إلهياً رفيعاً للمؤمنين في حضرة النبي ﷺ","","تعظيم مقام النبوة = لا يُقضى أمر دون رسول الله / التثبت في الحكم = انتظار التشريع والتوجيه النبوي / مراقبة التقوى = استحضار علم الله وسمعه وبصره"
  "الدرس الأول: سورة الحجرات",guessReveal,"لطيفة قرآنية: لماذا قيل بين يدي الله ورسوله؟","استعارة تمثيلية بديعة في القرآن الكريم، فما سر التعبير بها؟","","تصوير لحال المتقدم كأنه يمشي بين يدي متبوعه متقدماً عليه في المسير دلالة على سوء الأدب"
  "الدرس الأول: سورة الحجرات",microQuiz,"ما فائدة تصدير الآية الكريمة بالنداء ﴿يَا أَيُّهَا الَّذِينَ آمَنُوا﴾؟","استنهاض همم المؤمنين وتذكيرهم بمقتضى الإيمان لسرعة الامتثال والتسليم.","استنهاض الهمم للامتثال / مجرد الإخبار بالوحي / التوبيخ المجرد","استنهاض الهمم للامتثال"`
    : `  "الدرس الأول: كتاب الطهارة",tawheedDetails,"أقسام المياه وأحكامها الفقهية","الماء الذي يصح به التطهير ينقسم إلى أقسام أصلية بيّنها فقهاء المذهب","","الماء المطلق (طهور) = طاهر في نفسه مطهر لغيره غير مكروه / الماء المستعمل = طاهر في نفسه غير مطهر لغيره وهو ما رفع به حدث / الماء المتنجس = نجس يحرم التطهر به وهو ما حلت فيه نجاسة فغيرت أحد أوصافه"
  "الدرس الأول: كتاب الطهارة",comparison,"المقارنة بين الماء المطلق والماء المستعمل","الماء المطلق: باقٍ على أصل خلقته يرفع الحدث ويزيل النجس","الماء المستعمل: ما استعمل في فرض طهارة، طاهر في نفسه غير مطهر لغيره","وجه الفرق: الأول يرفع الحدث ويزيل الخبث مطلقاً، والثاني طاهر لا يطهر غيره"
  "الدرس الأول: كتاب الطهارة",tawheedRuling,"حكم التطهر بالماء المتغير بمخالط طاهر","التغير لغة: التحول من حال إلى حال | اصطلاحاً: زوال وصف من أوصاف الماء","جائز مع الكراهة إن كان يسيراً، ولا يصح إن سلب عنه اسم الماء كالشاي وماء الورد","نقلي: ﴿فَلَمْ تَجِدُوا مَاءً فَتَيَمَّمُوا﴾ | عقلي: زوال اسم الماء المطلق عنه فلا يتناوله النص"
  "الدرس الأول: كتاب الطهارة",guessReveal,"لغز فقهي: ماء طاهر لا تصح الطهارة به؟","ماء طاهر في ذاته يحل شربه والطبخ به، لكن لا يرفع حدثاً ولا يزيل نجساً، فما هو؟","","الماء المستعمل في فرض طهارة سابقة، أو الماء المتغير بمخالط طاهر كالشاي"
  "الدرس الأول: كتاب الطهارة",debate,"خلاف الفقهاء في الوضوء بنبيذ التمر عند فقد الماء","رأي الجمهور: لا يجوز الوضوء به ويجب التيمم لعموم الآية","رأي الإمام أبي حنيفة في رواية: يجوز الوضوء به للمسافر استناداً لحديث ليلة الجن","القول الراجح: مذهب الجمهور؛ لضعف الحديث وعموم نص التيمم"
  "الدرس الأول: كتاب الطهارة",microQuiz,"إذا وقعت نجاسة في ماء قليل ولم يتغير أحد أوصافه، فما حكمه؟","الماء القليل ينجس بمجرد ملاقاة النجاسة وإن لم يتغير، بخلاف الماء الكثير (القلتين).","نجس بمجرد الملاقاة / طاهر مطهر / مكروه فقط","نجس بمجرد الملاقاة"`
}

questions[M]{lesson_title,type,difficulty,question_text,options,answer,explanation}:
  "الدرس الأول",mcq,easy,"ما هو الحكم الفقهي المعتمد في التطهر بالماء المطلق؟","طاهر مطهر غير مكروه / طاهر غير مطهر / نجس محرم / مكروه تحريماً","طاهر مطهر غير مكروه","لأنه الأصل في التطهير ورفع الأحداث وإزالة النجاسات"
  "الدرس الأول",true_false,easy,"يجوز رفع الحدث بالماء المستعمل الذي رُفع به حدث سابق عند جمهور الفقهاء.","صواب / خطأ","خطأ","الماء المستعمل طاهر في نفسه غير مطهر لغيره عند أئمة المذاهب"
  "الدرس الأول",matching,medium,"صل بين كل قسم من أقسام المياه وحكمه الفقهي الصحيح:","الماء المطلق = طاهر مطهر غير مكروه / الماء المستعمل = طاهر غير مطهر / الماء المتنجس = نجس يحرم التطهر به","الماء المطلق = طاهر مطهر غير مكروه / الماء المستعمل = طاهر غير مطهر / الماء المتنجس = نجس يحرم التطهر به","الأحكام الفقهية المعتمدة لأقسام المياه"
  "الدرس الأول",rearrangement,medium,"رتب الكلمات الآتية لتكوين التعريف الأزهري المعتمد للماء المطلق:","هو / الماء / الباقي / على / أصل / خلقته / حقيقة / أو / حكماً","هو / الماء / الباقي / على / أصل / خلقته / حقيقة / أو / حكماً","التعريف المعتمد في المنهج الأزهري"
  "الدرس الأول",fill_blank,easy,"الماء الذي تغير لونه أو طعمه بمخالطة النجاسة يسمى بالماء ___ وهو محرم الاستعمال.","المتنجس / المستعمل / الآجن","المتنجس","الماء المتنجس هو ما حلت فيه نجاسة فغيرت أحد أوصافه أو كان دون القلتين"
  "الدرس الأول",scenario,hard,"توضأ رجل بماء خالطه تراب طاهر يسير فتكدر لونه قليلاً وصلى، فما حكم صلاته ووضوئه؟","وضوؤه صحيح وصلاته صحيحة / وضوؤه باطل وعليه الإعادة / يكره وضوؤه ويعيد الصلاة / يتيمم مع وجود الماء","وضوؤه صحيح وصلاته صحيحة","لأن التغير بالتراب مما يشق الاحتراز منه وهو موافق للماء في الطهورية"
  "الدرس الأول",sorting,medium,"صنف المياه التالية إلى مياه يجوز التطهر بها ومياه لا يجوز التطهر بها:","يجوز التطهر به / لا يجوز التطهر به","ماء المطر = يجوز التطهر به / ماء الورد = لا يجوز التطهر به / ماء البحر = يجوز التطهر به / الماء المتنجس = لا يجوز التطهر به / ماء البئر = يجوز التطهر به","الضابط هو بقاء اسم الماء المطلق عليه دون تغير يسلبه الطهورية"
  "الدرس الأول",spot_error,medium,"الماء المستعمل هو ما لاقى نجاسة فغيرت أحد أوصافه الثلاثة.","الماء المستعمل هو ما لاقى نجاسة فغيرت أحد أوصافه الثلاثة.","المستعمل = المتنجس","الماء الذي يلاقي النجاسة فيتغير هو المتنجس، أما المستعمل فهو ما رُفع به حدث"`;
}

/**
 * Splits raw TOON text into logical lines while preserving multi-line quoted cells
 */
function splitToonLogicalLines(rawText: string): string[] {
  const normalized = rawText.replace(/\r\n/g, "\n");
  const lines: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (ch === '"') {
      if (inQuotes && normalized[i + 1] === '"') {
        current += '""';
        i++;
      } else {
        inQuotes = !inQuotes;
        current += ch;
      }
    } else if (ch === "\n" && !inQuotes) {
      lines.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Splits a single CSV/TOON line respecting quotes and escapes
 */
function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++; // skip escaped quote
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      result.push(current.replace(/\\n/g, "\n").trim());
      current = "";
    } else {
      current += char;
    }
  }

  result.push(current.replace(/\\n/g, "\n").trim());
  return result;
}

/**
 * Splits an encoded list using safe delimiter `||` first, falling back to `/` for legacy TOON
 */
function splitListItems(raw: string): string[] {
  if (!raw || !raw.trim()) return [];
  const delim = raw.includes("||") ? "||" : "/";
  return raw
    .split(delim)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Splits a key-value pair using `=>` first, falling back to `=`
 */
function splitPair(raw: string): [string, string] {
  const delim = raw.includes("=>") ? "=>" : "=";
  if (!raw.includes(delim)) return [raw.trim(), ""];
  const [first, ...rest] = raw.split(delim);
  return [first.trim(), rest.join(delim).trim()];
}

/**
 * Parses raw TOON text into structured lesson groups, explanation cards, and quiz questions
 */
export function parseToonText(
  rawText: string,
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

  if (!rawText || !rawText.trim()) {
    result.errors.push("نص TOON فارغ، يرجى رفع ملف أو لصق كود صالح.");
    return result;
  }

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

  type Mode = "none" | "cards" | "questions";
  let mode: Mode = "none";

  const lines = splitToonLogicalLines(rawText);

  for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
    const line = lines[lineIndex].trim();
    if (!line || line.startsWith("#") || line.startsWith("//") || line.startsWith("```")) continue;

    // Detect Section Header: cards[...] or questions[...]
    if (line.startsWith("cards") && line.includes("{")) {
      mode = "cards";
      continue;
    }
    if (line.startsWith("questions") && line.includes("{")) {
      mode = "questions";
      continue;
    }

    if (mode === "cards") {
      const parts = parseCsvLine(line);
      if (parts.length < 2) continue;

      const [
        lessonTitle,
        cardType,
        mainTitle = "",
        defOrContent = "",
        rulingBadgeAndText = "",
        proofsOrItems = "",
        extraMargin = "",
      ] = parts;

      if (!lessonTitle) continue;

      const card = mapToonCard(
        cardType,
        mainTitle,
        defOrContent,
        rulingBadgeAndText,
        proofsOrItems,
        extraMargin,
        parts.length,
        defaultSubject
      );

      if (card) {
        const group = getOrCreateGroup(lessonTitle);
        group.cards.push(card);
        result.totalCards++;
      }
    } else if (mode === "questions") {
      const parts = parseCsvLine(line);
      if (parts.length < 4) continue;

      let lessonTitle = "";
      let rawType = "mcq";
      let difficulty = "متوسط";
      let instruction = "";
      let rawQuestionText = "";
      let rawOptions = "";
      let answer = "";
      let explanation = "";

      // Support 8-column format: lesson_title, type, difficulty, instruction, question_text, options, answer, explanation
      if (parts.length >= 8) {
        [
          lessonTitle,
          rawType,
          difficulty = "متوسط",
          instruction = "",
          rawQuestionText = "",
          rawOptions = "",
          answer = "",
          explanation = "",
        ] = parts;
      } else {
        // Fallback for 7-column format: lesson_title, type, difficulty, question_text, options, answer, explanation
        [
          lessonTitle,
          rawType,
          difficulty = "متوسط",
          rawQuestionText = "",
          rawOptions = "",
          answer = "",
          explanation = "",
        ] = parts;
      }

      if (!rawQuestionText && !instruction && !answer) continue;

      let type: QuestionType = "mcq";
      const normType = rawType.toLowerCase();
      if (normType.includes("spot") || normType.includes("صوّب") || normType.includes("صوب")) {
        type = "spot_error";
      } else if (normType.includes("sort") || normType.includes("تصنيف") || normType.includes("مجموعات")) {
        type = "sorting";
      } else if (normType.includes("true") || normType.includes("صح") || normType.includes("خطأ")) {
        type = "true_false";
      } else if (normType.includes("rearrange") || normType.includes("ترتيب")) {
        type = "rearrangement";
      } else if (normType.includes("blank") || normType.includes("فراغ") || normType.includes("اكمل")) {
        type = "fill_blank";
      } else if (normType.includes("match") || normType.includes("توصيل")) {
        type = "matching";
      } else if (normType.includes("scenario") || normType.includes("مسألة") || normType.includes("فتيا") || normType.includes("فُتيا")) {
        type = "scenario";
      } else if (normType.includes("vocab") || normType.includes("معاني")) {
        type = "word_meaning";
      }

      let defaultInstruction = "اختر الإجابة الصحيحة من بين الخيارات التالية:";
      let questionContent = rawQuestionText || instruction;

      if (type === "spot_error") {
        defaultInstruction = "حدّد الكلمة الخاطئة في العبارة التالية وصوّب ضبطها:";
      } else if (type === "sorting") {
        defaultInstruction = "صنّف المسائل التالية إلى مجموعتيها المناسبتين:";
      } else if (type === "true_false") {
        defaultInstruction = "هل العبارة التالية صحيحة أم خاطئة؟";
      } else if (type === "rearrangement") {
        defaultInstruction = "رتّب الكلمات أو المقاطع التالية ترتيباً صحيحاً:";
      } else if (type === "fill_blank") {
        defaultInstruction = "امْلأ الفراغ بالكلمة المناسبة:";
      } else if (type === "matching") {
        defaultInstruction = "طابق المصطلحات بما يناسبها من أحكام وتعريفات:";
      } else if (type === "scenario") {
        defaultInstruction = "اقرأ الموقف التالي ثم استنبط الحكم الأزهري المعتمد:";
      } else if (type === "word_meaning") {
        defaultInstruction = "بيّن معنى المفردة أو المصطلح المذكور:";
      }

      // If instruction is given and separate from questionContent, use it; otherwise fallback to default
      const finalInstruction = instruction && rawQuestionText ? instruction : defaultInstruction;
      const finalQuestion = rawQuestionText || questionContent;

      const data: Record<string, any> = {
        difficulty,
        explanation,
      };

      if (type === "mcq" || type === "scenario") {
        const parsedOpts = splitListItems(rawOptions);
        const options =
          parsedOpts.length > 0
            ? parsedOpts
            : ["الخيار الأول", "الخيار الثاني", "الخيار الثالث", "الخيار الرابع"];

        let correctIndex = options.findIndex(
          (o: string) => o.toLowerCase() === answer.toLowerCase()
        );
        if (correctIndex === -1) {
          const parsedNum = parseInt(answer, 10);
          correctIndex = !isNaN(parsedNum) && parsedNum >= 0 && parsedNum < options.length ? parsedNum : 0;
        }

        data.question = finalQuestion;
        data.options = options;
        data.correctIndex = correctIndex;
      } else if (type === "true_false") {
        const isCorrect = ["صواب", "صح", "true", "نعم", "1"].includes(answer.toLowerCase());
        data.question = finalQuestion;
        data.statement = finalQuestion;
        data.answer = isCorrect;
        data.options = ["صواب", "خطأ"];
        data.correctIndex = isCorrect ? 0 : 1;
      } else if (type === "rearrangement") {
        const words = answer.includes("||")
          ? answer.split("||").map((w: string) => w.trim()).filter(Boolean)
          : answer.includes("/")
          ? answer.split("/").map((w: string) => w.trim()).filter(Boolean)
          : answer.split(" ").map((w: string) => w.trim()).filter(Boolean);

        const sentence = words.join(" ");
        data.instruction = finalInstruction;
        data.sentence = sentence;
        data.targetSentence = sentence;
        data.correct = words;
        data.pool = [...words].sort(() => Math.random() - 0.5);
      } else if (type === "fill_blank") {
        let sentence = finalQuestion;
        const options = splitListItems(rawOptions);
        if (!options.includes(answer) && answer) {
          options.push(answer);
        }
        if (!sentence.includes("___") && !sentence.includes("[blank]")) {
          sentence = `${sentence} ___`;
        }
        data.sentence = sentence;
        data.options = options;
        data.correctAnswer = answer;
        data.correctAnswers = [answer];
      } else if (type === "matching") {
        const rawPairs = splitListItems(answer || rawOptions);

        const left: string[] = [];
        const right: string[] = [];
        const pairs: { word: string; definition: string }[] = [];

        rawPairs.forEach((p: string) => {
          const [l, r] = splitPair(p);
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
        if (answer.includes("=>") || answer.includes("=")) {
          const [inc, cor] = splitPair(answer);
          incorrectWord = inc || "";
          correctWord = cor || "";
        } else {
          correctWord = answer;
        }
        data.sentence = finalQuestion || rawOptions;
        data.incorrectWord = incorrectWord || "الخطأ";
        data.correctWord = correctWord;
      } else if (type === "sorting") {
        const parsedCats = splitListItems(rawOptions);
        const categories = parsedCats.length > 0 ? parsedCats : ["القسم الأول", "القسم الثاني"];
        const rawItems = splitListItems(answer || "");
        const items = rawItems.map((it: string) => {
          const [text, cat] = splitPair(it);
          return { text: text || it, category: cat || categories[0] };
        });
        data.categories = categories;
        data.items = items;
      } else {
        data.instruction = finalInstruction;
        data.question = finalQuestion;
        data.answer = answer;
        data.options = splitListItems(rawOptions);
      }

      const qObj: QuizQuestion = {
        id: `q_toon_${Date.now()}_${lineIndex}_${Math.random().toString(36).substring(2, 6)}`,
        lessonId: "",
        type,
        instruction: finalInstruction,
        data,
        subjectName: defaultSubject,
        unitId: defaultUnitId,
        unitTitle: defaultUnitTitle,
        lessonTitle,
      };

      result.allQuestions.push(qObj);

      if (lessonTitle) {
        const group = getOrCreateGroup(lessonTitle);
        group.questions.push(qObj);
      }
    }
  }

  result.lessonGroups = Array.from(lessonGroupMap.values());
  result.questions = result.allQuestions;

  if (result.lessonGroups.length === 0 && result.allQuestions.length === 0) {
    result.warnings.push("لم يتم العثور على أي بطاقات أو أسئلة بتنسيق TOON صالح.");
  }

  return result;
}

/**
 * Attaches optional [MORE] extra margin metadata from TOON column 7 to any card
 */
function attachExtraMargin(card: ExplanationCard, extraMargin: string): ExplanationCard {
  const cleanMargin = (extraMargin || "").trim();
  if (!cleanMargin) return card;

  let extraTitle = "📜 الأدلة الشرعية وحواشي المسألة";
  let extraContent = cleanMargin;

  if (cleanMargin.includes("::")) {
    const [t, ...rest] = cleanMargin.split("::");
    if (t.trim() && rest.join("::").trim()) {
      extraTitle = t.trim();
      extraContent = rest.join("::").trim();
    }
  }

  return {
    ...card,
    extraData: {
      ...(card.extraData || {}),
      hasExtra: true,
      extraTitle,
      extraContent,
    },
  };
}

/**
 * Maps a single TOON card row to an ExplanationCard
 */
function mapToonCard(
  cardType: string,
  mainTitle: string,
  defOrContent: string,
  rulingBadgeAndText: string,
  proofsOrItems: string,
  extraMargin: string = "",
  partsLength: number = 6,
  subjectName?: SubjectName
): ExplanationCard | null {
  const card = mapToonCardCore(
    cardType,
    mainTitle,
    defOrContent,
    rulingBadgeAndText,
    proofsOrItems,
    partsLength,
    subjectName
  );
  return card ? attachExtraMargin(card, extraMargin) : null;
}

function mapToonCardCore(
  cardType: string,
  mainTitle: string,
  defOrContent: string,
  rulingBadgeAndText: string,
  proofsOrItems: string,
  partsLength: number,
  subjectName?: SubjectName
): ExplanationCard | null {
  const normType = cardType.toLowerCase();

  // 1. Tawheed Ruling (تأصيل وحكم عقدي)
  if (normType.includes("ruling") || normType.includes("حكم") || normType.includes("تأصيل")) {
    let defLang = "";
    let defTerm = "";
    if (defOrContent.includes("|")) {
      const parts = defOrContent.split("|");
      parts.forEach((p) => {
        if (p.includes("لغة")) defLang = p.replace(/.*لغة[:：]\s*/, "").trim();
        else if (p.includes("اصطلاح")) defTerm = p.replace(/.*اصطلاحاً?[:：]\s*/, "").trim();
      });
    } else {
      defTerm = defOrContent;
    }

    let rulingBadge = "واجب";
    let rulingText = rulingBadgeAndText;
    if (rulingBadgeAndText.includes("|")) {
      const [b, ...rest] = rulingBadgeAndText.split("|");
      rulingBadge = b.trim();
      rulingText = rest.join(" ").trim();
    }

    let naqliProof = "";
    let aqliProof = "";
    if (proofsOrItems.includes("|")) {
      const parts = proofsOrItems.split("|");
      parts.forEach((p) => {
        if (p.includes("نقلي")) naqliProof = p.replace(/.*نقلي[:：]\s*/, "").trim();
        else if (p.includes("عقلي")) aqliProof = p.replace(/.*عقلي[:：]\s*/, "").trim();
      });
    } else {
      naqliProof = proofsOrItems;
    }

    return {
      type: "tawheedRuling",
      content: mainTitle || "حكم المسألة العقدية",
      extraData: {
        title: mainTitle,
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

  // 2. Structured Sections & Categories (أقسام وتفصيل المسائل / ما يرشد إليه الحديث)
  if (
    normType.includes("detail") ||
    normType.includes("تفصيل") ||
    normType.includes("أقسام") ||
    normType.includes("اقسام") ||
    normType.includes("تقسيم") ||
    normType.includes("عناصر") ||
    normType.includes("يرشد") ||
    normType.includes("section") ||
    normType.includes("item") ||
    normType === "tawheeddetails"
  ) {
    const items: { name: string; task: string }[] = [];
    const usesContentAsItems =
      !proofsOrItems && (defOrContent.includes("=>") || defOrContent.includes("||") || defOrContent.includes("="));
    const rawItemsSource = usesContentAsItems ? defOrContent : proofsOrItems;

    if (rawItemsSource) {
      splitListItems(rawItemsSource).forEach((part) => {
        const [n, t] = splitPair(part);
        if (n || t) items.push({ name: n || "", task: t || "" });
      });
    }

    const customHeader = usesContentAsItems && rulingBadgeAndText ? rulingBadgeAndText : "";
    return {
      type: "tawheedDetails",
      content: mainTitle || "الأقسام والمباحث المنظمة",
      extraData: {
        title: mainTitle,
        explanation: usesContentAsItems ? "" : defOrContent,
        itemsHeader:
          customHeader ||
          (mainTitle ? `📌 عناصر وتفصيل (${mainTitle}):` : "📌 الأقسام والعناصر المنظمة:"),
        items,
      },
    };
  }

  // 3. Hadith Explanation (الشرح والمباحث والفوائد) — checked before generic "حديث"
  if (
    normType.includes("hadithexplanation") ||
    normType.includes("فوائد") ||
    normType.includes("مباحث")
  ) {
    const items: { point: string; explanation: string }[] = [];
    const rawExpSource = defOrContent || proofsOrItems;
    if (rawExpSource) {
      splitListItems(rawExpSource).forEach((part) => {
        const [p, exp] = splitPair(part);
        if (p || exp) items.push({ point: p || "", explanation: exp || "" });
      });
    }

    return {
      type: "hadithExplanation",
      content: mainTitle || "الشرح والمباحث والفوائد",
      extraData: {
        title: mainTitle,
        items,
      },
    };
  }

  // 4. Hadith Text (نص الحديث والتخريج والراوي والشخصية الإضافية)
  if (normType.includes("hadithtext") || normType.includes("حديث")) {
    const isNewSchema = Boolean(proofsOrItems.trim()) || partsLength >= 7 || subjectName === "حديث";
    let takhrij = "";
    let narrator = "";
    let extraCharacter = "";

    if (isNewSchema) {
      takhrij = rulingBadgeAndText.trim();
      const rawNarrators = proofsOrItems.trim();
      if (rawNarrators.includes("||")) {
        const [n1, ...rest] = rawNarrators.split("||").map((s) => s.trim()).filter(Boolean);
        narrator = n1 || "";
        extraCharacter = rest.join(" — ").trim();
      } else {
        narrator = rawNarrators;
      }
    } else {
      narrator = rulingBadgeAndText.trim();
    }

    return {
      type: "hadithText",
      content: defOrContent || mainTitle,
      extraData: {
        title: mainTitle,
        takhrij,
        hadithText: defOrContent,
        narrator,
        extraCharacter,
      },
    };
  }

  // 5. Hadith Vocab (معاني المفردات والمباحث العربية)
  if (normType.includes("vocab") || normType.includes("مفردات") || normType.includes("معاني")) {
    const items: { word: string; meaning: string; linguistic: string }[] = [];
    if (defOrContent) {
      splitListItems(defOrContent).forEach((pair) => {
        const [w, rest] = splitPair(pair);
        let meaning = rest;
        let linguistic = "";
        if (rest.includes("::")) {
          const [mPart, ...lingParts] = rest.split("::");
          meaning = mPart.trim();
          linguistic = lingParts.join("::").trim();
        }
        if (w || meaning) {
          items.push({ word: w || "", meaning: meaning || "", linguistic });
        }
      });
    }

    return {
      type: "hadithVocab",
      content: mainTitle || "معاني المفردات والمباحث العربية",
      extraData: {
        title: mainTitle || "معاني المفردات والمباحث العربية",
        items,
      },
    };
  }

  // 5. Comparison (مقارنة)
  if (normType.includes("compar") || normType.includes("مقارنة") || normType.includes("مقارنه")) {
    let col1_title = "الطرف الأول";
    let col1_text = defOrContent;
    if (defOrContent.includes(":") || defOrContent.includes("：")) {
      const splitChar = defOrContent.includes(":") ? ":" : "：";
      const [t, ...rest] = defOrContent.split(splitChar);
      if (rest.length > 0) {
        col1_title = t.trim();
        col1_text = rest.join(splitChar).trim();
      }
    }

    let col2_title = "الطرف الثاني";
    let col2_text = rulingBadgeAndText;
    if (rulingBadgeAndText.includes(":") || rulingBadgeAndText.includes("：")) {
      const splitChar = rulingBadgeAndText.includes(":") ? ":" : "：";
      const [t, ...rest] = rulingBadgeAndText.split(splitChar);
      if (rest.length > 0) {
        col2_title = t.trim();
        col2_text = rest.join(splitChar).trim();
      }
    }

    return {
      type: "comparison",
      content: mainTitle || "مقارنة",
      extraData: {
        title: mainTitle,
        col1_title,
        col1_text,
        col2_title,
        col2_text,
        conceptA: defOrContent,
        conceptB: rulingBadgeAndText,
        comparisonPoint: proofsOrItems,
      },
    };
  }

  // 6. Guess / Reveal (اقلب واكتشف / خمن واكتشف)
  if (normType.includes("guess") || normType.includes("خمن") || normType.includes("اقلب") || normType.includes("reveal")) {
    return {
      type: "guessReveal",
      content: defOrContent || mainTitle,
      extraData: {
        question: defOrContent || mainTitle,
        answer: rulingBadgeAndText || proofsOrItems || "الجواب التوضيحي",
      },
    };
  }

  // 7. Micro Quiz (سؤال مصغر)
  if (normType.includes("quiz") || normType.includes("سؤال")) {
    const rawOpts = proofsOrItems ? proofsOrItems.split("/").map((o: string) => o.trim()).filter(Boolean) : [];
    return {
      type: "microQuiz",
      content: mainTitle,
      extraData: {
        question: defOrContent || mainTitle,
        answer: rulingBadgeAndText,
        options: rawOpts,
      },
    };
  }

  // 8. Debate (مناظرة وخلاف فقهي)
  if (normType.includes("debate") || normType.includes("مناظرة") || normType.includes("مناظره") || normType.includes("خلاف")) {
    let side1_title = "الرأي الأول";
    let side1_text = defOrContent;
    if (defOrContent.includes(":") || defOrContent.includes("：")) {
      const [t, ...rest] = defOrContent.split(/:|：/);
      side1_title = t.trim();
      side1_text = rest.join(":").trim();
    }

    let side2_title = "الرأي الثاني";
    let side2_text = rulingBadgeAndText;
    if (rulingBadgeAndText.includes(":") || rulingBadgeAndText.includes("：")) {
      const [t, ...rest] = rulingBadgeAndText.split(/:|：/);
      side2_title = t.trim();
      side2_text = rest.join(":").trim();
    }

    return {
      type: "debate",
      content: mainTitle,
      extraData: {
        title: mainTitle,
        side1_title,
        side1_text,
        side2_title,
        side2_text,
        verdict: proofsOrItems || "القول الراجح",
      },
    };
  }

  // 10. Surah Intro (مقدمة السورة)
  if (normType.includes("مقدمة") || normType.includes("سورة") || normType === "surahintro") {
    return {
      type: "surahIntro",
      content: mainTitle,
      extraData: {
        surahName: mainTitle,
        type: rulingBadgeAndText || "مكّيّة",
        versesCount: "آياتها مقررة",
        revelationReason: proofsOrItems,
        summary: defOrContent,
      },
    };
  }

  // 11. Standard (شرح عادي)
  return {
    type: "standard",
    content: mainTitle ? `${mainTitle}\n${defOrContent}` : defOrContent || "شرح",
    extraData: {
      explanation: rulingBadgeAndText || proofsOrItems,
    },
  };
}
