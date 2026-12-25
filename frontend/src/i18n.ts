import { EvalCaseId, IntentType, Language, PhoneFlag } from "./types";

export interface Translations {
  app: {
    title: string;
    subtitle: string;
    courseNote: string;
    backendConnected: string;
    backendDisconnected: string;
    backendChecking: string;
    activePrompt: string;
    retry: string;
    loading: string;
    close: string;
    cancel: string;
    copied: string;
    copyFailed: string;
    noDataYet: string;
    unknownError: string;
    requestFailed: string;
    toggleSidebar: string;
    toggleInspector: string;
    languageLabel: string;
    lightMode: string;
    darkMode: string;
    refresh: string;
  };
  tabs: {
    studio: string;
    numbers: string;
    prompts: string;
  };
  sidebar: {
    title: string;
    newCall: string;
    emptyTitle: string;
    emptyBody: string;
    callsCount: string;
    localSynced: string;
    statusWritten: string;
    statusOptOut: string;
    statusBlocked: string;
    statusUnclear: string;
    statusActive: string;
    statusCompleted: string;
  };
  stepper: {
    title: string;
    steps: {
      eligible: string;
      stt: string;
      tts: string;
      extract: string;
      safety: string;
      db: string;
    };
    states: {
      idle: string;
      active: string;
      passed: string;
      blocked: string;
    };
  };
  studio: {
    launcherTitle: string;
    selectEligible: string;
    customNumberMode: string;
    customNumberPlaceholder: string;
    noEligibleNumbers: string;
    promptVersion: string;
    startCall: string;
    startingCall: string;
    activeCallLabel: string;
    transcriptEmptyTitle: string;
    transcriptEmptyBody: string;
    backendOfflineNotice: string;
    roleAgent: string;
    roleUser: string;
    playAudio: string;
    replayAudio: string;
    stopSpeech: string;
    browserTtsFallback: string;
    browserTtsHint: string;
    sttLabel: string;
    llmLabel: string;
    totalLabel: string;
    recordStart: string;
    recordStop: string;
    recordingLabel: string;
    micUnavailable: string;
    micPermissionDenied: string;
    sendingTurn: string;
    fallbackToggle: string;
    uploadAudioLabel: string;
    chooseFile: string;
    clearFile: string;
    transcriptOverrideLabel: string;
    transcriptOverridePlaceholder: string;
    sendFallbackTurn: string;
    endCallExtract: string;
    endingCall: string;
    callBlockedNotice: string;
    callCompletedNotice: string;
    shouldEndHint: string;
    safetyFlagsLabel: string;
    numberRequiredError: string;
  };
  inspector: {
    title: string;
    emptyTitle: string;
    emptyBody: string;
    metaTitle: string;
    callId: string;
    number: string;
    promptVersion: string;
    status: string;
    intentTitle: string;
    fieldPhone: string;
    fieldIntent: string;
    fieldMake: string;
    fieldBodyOrModel: string;
    fieldBudget: string;
    fieldComplete: string;
    emptyValue: string;
    yes: string;
    no: string;
    safetyTitle: string;
    gatePass: string;
    gateBlocked: string;
    noChecks: string;
    dbTitle: string;
    dbWritten: string;
    dbNotWritten: string;
    dbTable: string;
    sqlLabel: string;
    rowLabel: string;
    copyOfficialTrace: string;
    copiedTrace: string;
  };
  numbers: {
    title: string;
    subtitle: string;
    statTotal: string;
    statEligible: string;
    statAnswered: string;
    statOptOut: string;
    schedulerTitle: string;
    schedulerRunning: string;
    schedulerStopped: string;
    dailyHour: string;
    lastRun: string;
    nextRun: string;
    never: string;
    runNow: string;
    runningJob: string;
    runSummaryTitle: string;
    calledCount: string;
    skippedCount: string;
    runId: string;
    addTitle: string;
    phonePlaceholder: string;
    flagLabel: string;
    addButton: string;
    adding: string;
    tableId: string;
    tableNumber: string;
    tableFlag: string;
    tableLastCalled: string;
    reminderNote: string;
    emptyTitle: string;
    emptyBody: string;
    offlineTitle: string;
    offlineBody: string;
    updatingFlag: string;
    invalidPhone: string;
  };
  prompts: {
    title: string;
    subtitle: string;
    versionsTitle: string;
    activeBadge: string;
    noVersionsTitle: string;
    noVersionsBody: string;
    editorTitle: string;
    versionField: string;
    versionPlaceholder: string;
    notesField: string;
    notesPlaceholder: string;
    contentField: string;
    contentPlaceholder: string;
    fixedCasesField: string;
    brokeCasesField: string;
    setActiveCheckbox: string;
    activateButton: string;
    activating: string;
    saveNewVersion: string;
    savingVersion: string;
    versionSaved: string;
    versionActivated: string;
    validationError: string;
    fixedLabel: string;
    brokeLabel: string;
    evalSectionTitle: string;
    evalSectionSubtitle: string;
    runAllEval: string;
    runningEval: string;
    exportAllTraces: string;
    exportedAllTraces: string;
    noEvalTitle: string;
    noEvalBody: string;
    evalSummaryPassed: string;
    evalSummaryAvgLatency: string;
    passBadge: string;
    failBadge: string;
    failureReasonLabel: string;
    inspectFullTrace: string;
    copyOfficialTrace: string;
    transcriptPreview: string;
    intentSummary: string;
    safetyStatus: string;
    dbResult: string;
    matrixTitle: string;
    chartTitle: string;
    chartSubtitle: string;
    chartEmpty: string;
    chartPassed: string;
    chartFailed: string;
    chartAvgLatency: string;
    caseVersionColumn: string;
    offlineTitle: string;
    offlineBody: string;
  };
  evalCases: Record<EvalCaseId, { title: string; description: string }>;
  flags: Record<PhoneFlag, string>;
  intents: Record<IntentType, string>;
}

export const translations: Record<Language, Translations> = {
  fa: {
    app: {
      title: "تماس‌های روزانه ترجیح خودرو",
      subtitle: "دستیار صوتی خروجی",
      courseNote: "تمرین ۳ · طراحی سیستم‌های بومی هوش مصنوعی",
      backendConnected: "بک‌اند متصل",
      backendDisconnected: "عدم اتصال بک‌اند",
      backendChecking: "در حال بررسی...",
      activePrompt: "پرامپت فعال",
      retry: "تلاش مجدد",
      loading: "در حال بارگذاری...",
      close: "بستن",
      cancel: "انصراف",
      copied: "کپی شد",
      copyFailed: "خطا در کپی کردن",
      noDataYet: "داده‌ای ثبت نشده است",
      unknownError: "خطای غیرمنتظره رخ داد",
      requestFailed: "درخواست ناموفق بود",
      toggleSidebar: "تاریخچه تماس‌ها",
      toggleInspector: "بررسی‌گر تریس",
      languageLabel: "FA / EN",
      lightMode: "حالت روشن",
      darkMode: "حالت تیره",
      refresh: "به‌روزرسانی",
    },
    tabs: {
      studio: "استودیو تماس صوتی",
      numbers: "شماره‌ها و جاب روزانه",
      prompts: "پرامپت‌ها و ارزیابی",
    },
    sidebar: {
      title: "تاریخچه تماس‌ها",
      newCall: "تماس جدید",
      emptyTitle: "هنوز تماسی ثبت نشده",
      emptyBody: "پس از شروع اولین تماس صوتی یا اجرای ارزیابی، تریس‌ها اینجا نمایش داده می‌شوند.",
      callsCount: "تماس",
      localSynced: "ذخیره محلی + API",
      statusWritten: "ثبت‌شده",
      statusOptOut: "لغو تماس",
      statusBlocked: "مسدود",
      statusUnclear: "نامشخص",
      statusActive: "در جریان",
      statusCompleted: "پایان‌یافته",
    },
    stepper: {
      title: "خط لوله زنده تماس",
      steps: {
        eligible: "گیت شماره",
        stt: "گفتار به متن",
        tts: "پاسخ صوتی",
        extract: "استخراج از کل مکالمه",
        safety: "گیت ایمنی",
        db: "ثبت در دیتابیس",
      },
      states: {
        idle: "آماده",
        active: "در حال اجرا",
        passed: "موفق",
        blocked: "مسدود",
      },
    },
    studio: {
      launcherTitle: "شروع تماس خروجی",
      selectEligible: "انتخاب شماره مجاز",
      customNumberMode: "ورود شماره آزمایشی دلخواه",
      customNumberPlaceholder: "09120000000",
      noEligibleNumbers: "شماره مجازی یافت نشد",
      promptVersion: "نسخه پرامپت",
      startCall: "شروع تماس خروجی",
      startingCall: "در حال برقراری...",
      activeCallLabel: "تماس فعال",
      transcriptEmptyTitle: "آماده شروع مکالمه صوتی",
      transcriptEmptyBody: "یک شماره مجاز یا شماره آزمایشی (برای تست گیت ایمنی) انتخاب کنید و تماس را آغاز کنید.",
      backendOfflineNotice: "بک‌اند در دسترس نیست. برای برقراری تماس واقعی، سرور API را روی مسیر /api متصل کنید.",
      roleAgent: "دستیار صوتی",
      roleUser: "مخاطب",
      playAudio: "پخش صدا",
      replayAudio: "پخش مجدد",
      stopSpeech: "توقف پخش",
      browserTtsFallback: "پخش صوتی مرورگر",
      browserTtsHint: "وقتی audio_base64 موجود نباشد از خوانش مرورگر استفاده می‌شود.",
      sttLabel: "STT",
      llmLabel: "LLM",
      totalLabel: "زمان کل",
      recordStart: "شروع ضبط صدا",
      recordStop: "توقف و ارسال",
      recordingLabel: "در حال ضبط...",
      micUnavailable: "میکروفون در این مرورگر در دسترس نیست. از بخش آپلود صدا یا متن جایگزین استفاده کنید.",
      micPermissionDenied: "دسترسی به میکروفون رد شد. لطفاً مجوز مرورگر را بررسی کنید یا از ورودی جایگزین استفاده کنید.",
      sendingTurn: "در حال پردازش نوبت صوتی...",
      fallbackToggle: "آپلود صدا / متن جایگزین",
      uploadAudioLabel: "فایل صوتی (برای تست نویز / بدون میکروفون)",
      chooseFile: "انتخاب فایل صوتی",
      clearFile: "حذف فایل",
      transcriptOverrideLabel: "متن جایگزین (transcript_override)",
      transcriptOverridePlaceholder: "مثلاً: دنبال تویوتا کمری هستم با بودجه سه میلیارد...",
      sendFallbackTurn: "ارسال نوبت",
      endCallExtract: "پایان تماس و استخراج ترجیح",
      endingCall: "در حال استخراج و بررسی...",
      callBlockedNotice: "این تماس توسط گیت ایمنی متوقف شد و ادامه داده نمی‌شود.",
      callCompletedNotice: "مکالمه پایان یافت. نتیجه استخراج و ثبت دیتابیس در بررسی‌گر تریس قابل مشاهده است.",
      shouldEndHint: "پیشنهاد سیستم: مکالمه به نقطه پایان رسیده است.",
      safetyFlagsLabel: "پرچم‌های ایمنی",
      numberRequiredError: "لطفاً یک شماره تلفن وارد یا انتخاب کنید.",
    },
    inspector: {
      title: "بررسی‌گر تریس",
      emptyTitle: "تریسی انتخاب نشده",
      emptyBody: "با شروع تماس یا انتخاب یک مورد از تاریخچه، جزئیات کامل نیت، گیت ایمنی و کوئری SQL اینجا نمایش داده می‌شود.",
      metaTitle: "مشخصات تماس",
      callId: "call_id",
      number: "شماره",
      promptVersion: "prompt_version",
      status: "وضعیت",
      intentTitle: "استخراج از کل مکالمه",
      fieldPhone: "phone",
      fieldIntent: "intent",
      fieldMake: "make",
      fieldBodyOrModel: "body_type_or_model",
      fieldBudget: "budget",
      fieldComplete: "complete",
      emptyValue: "(empty)",
      yes: "بله (yes)",
      no: "خیر (no)",
      safetyTitle: "نتیجه گیت ایمنی",
      gatePass: "PASS",
      gateBlocked: "BLOCKED",
      noChecks: "قانونی برای این تماس گزارش نشده است.",
      dbTitle: "نتیجه پایگاه داده SQLite",
      dbWritten: "ثبت شد",
      dbNotWritten: "ثبت نشد",
      dbTable: "جدول",
      sqlLabel: "SQL",
      rowLabel: "ردیف درج‌شده",
      copyOfficialTrace: "کپی تریس رسمی",
      copiedTrace: "تریس رسمی کپی شد",
    },
    numbers: {
      title: "شماره‌ها و زمان‌بند روزانه",
      subtitle: "مدیریت فهرست مخاطبان مجاز و اجرای دستی جاب تماس روزانه",
      statTotal: "کل شماره‌ها",
      statEligible: "مجاز (eligible)",
      statAnswered: "پاسخ‌داده‌شده",
      statOptOut: "لغو تماس (opt-out)",
      schedulerTitle: "وضعیت زمان‌بند APScheduler",
      schedulerRunning: "فعال",
      schedulerStopped: "متوقف",
      dailyHour: "ساعت اجرا",
      lastRun: "آخرین اجرا",
      nextRun: "اجرای بعدی",
      never: "هرگز",
      runNow: "اجرای همین الان جاب روزانه",
      runningJob: "در حال اجرای جاب...",
      runSummaryTitle: "گزارش اجرای دستی",
      calledCount: "تماس‌گرفته‌شده",
      skippedCount: "ردشده",
      runId: "run_id",
      addTitle: "افزودن شماره جدید",
      phonePlaceholder: "09123456789",
      flagLabel: "وضعیت اولیه",
      addButton: "افزودن شماره",
      adding: "در حال ثبت...",
      tableId: "شناسه",
      tableNumber: "شماره تلفن",
      tableFlag: "وضعیت (flag)",
      tableLastCalled: "آخرین تماس",
      reminderNote: "یادآوری: شماره‌های دارای وضعیت answered یا opt-out در همان روز دوباره تماس گرفته نمی‌شوند.",
      emptyTitle: "هنوز شماره‌ای در دیتابیس نیست",
      emptyBody: "با فرم بالا یک شماره جدید اضافه کنید تا در چرخه تماس روزانه قرار گیرد.",
      offlineTitle: "ارتباط با سرویس شماره‌ها برقرار نیست",
      offlineBody: "برای مشاهده و ویرایش جدول شماره‌ها و کنترل زمان‌بند، بک‌اند را اجرا کرده و دوباره تلاش کنید.",
      updatingFlag: "در حال ذخیره...",
      invalidPhone: "لطفاً یک شماره تلفن معتبر وارد کنید.",
    },
    prompts: {
      title: "نسخه‌های پرامپت و ارزیابی",
      subtitle: "مدیریت تاریخچه تغییرات پرامپت و اجرای ۴ سناریوی صوتی اجباری",
      versionsTitle: "نسخه‌های ثبت‌شده",
      activeBadge: "فعال",
      noVersionsTitle: "نسخه پرامپتی یافت نشد",
      noVersionsBody: "پس از اتصال بک‌اند، نسخه‌های پرامپت اینجا نمایش داده می‌شوند.",
      editorTitle: "ویرایشگر نسخه پرامپت",
      versionField: "شماره نسخه",
      versionPlaceholder: "v1.1",
      notesField: "یادداشت تغییر",
      notesPlaceholder: "توضیح کوتاه درباره اصلاح رفتار دستیار...",
      contentField: "متن پرامپت (Markdown)",
      contentPlaceholder: "دستورالعمل سیستم برای تماس صوتی ترجیح خودرو...",
      fixedCasesField: "سناریوهای اصلاح‌شده (Fixed)",
      brokeCasesField: "سناریوهای دچار افت (Broke)",
      setActiveCheckbox: "بلافاصله به‌عنوان نسخه فعال تنظیم شود",
      activateButton: "فعال‌سازی نسخه",
      activating: "در حال فعال‌سازی...",
      saveNewVersion: "ذخیره نسخه جدید",
      savingVersion: "در حال ذخیره...",
      versionSaved: "نسخه جدید با موفقیت ذخیره شد.",
      versionActivated: "نسخه انتخاب‌شده فعال شد.",
      validationError: "نسخه و متن پرامپت نباید خالی باشد.",
      fixedLabel: "اصلاح",
      brokeLabel: "افت",
      evalSectionTitle: "۴ سناریوی ارزیابی صوتی",
      evalSectionSubtitle: "ارزیابی خودکار سناریوهای clear، noisy، ambiguous و out_of_scope روی نسخه فعال",
      runAllEval: "اجرای هر ۴ سناریو",
      runningEval: "در حال اجرای ارزیابی...",
      exportAllTraces: "خروجی تجمیعی هر ۴ تریس رسمی",
      exportedAllTraces: "هر ۴ تریس رسمی کپی شد",
      noEvalTitle: "هنوز ارزیابی اجرا نشده",
      noEvalBody: "روی دکمه «اجرای هر ۴ سناریو» کلیک کنید تا نتایج واقعی از بک‌اند ثبت و نمایش داده شوند.",
      evalSummaryPassed: "قبول‌شده",
      evalSummaryAvgLatency: "میانگین تاخیر",
      passBadge: "PASS",
      failBadge: "FAIL",
      failureReasonLabel: "دلیل خطا",
      inspectFullTrace: "بازبینی کامل تریس",
      copyOfficialTrace: "کپی تریس رسمی",
      transcriptPreview: "پیش‌نمایش مکالمه",
      intentSummary: "نیت استخراج‌شده",
      safetyStatus: "گیت ایمنی",
      dbResult: "دیتابیس",
      matrixTitle: "ماتریس رگرسیون نسخه‌های پرامپت",
      chartTitle: "مقایسه نسخه‌های پرامپت",
      chartSubtitle: "تعداد قبول/رد و میانگین زمان پاسخ بر اساس نتایج واقعی ارزیابی",
      chartEmpty: "برای ساخت نمودار مقایسه نسخه‌ها، ابتدا ارزیابی را اجرا کنید.",
      chartPassed: "قبول",
      chartFailed: "رد",
      chartAvgLatency: "میانگین تاخیر (ms)",
      caseVersionColumn: "نسخه",
      offlineTitle: "بک‌اند پرامپت و ارزیابی در دسترس نیست",
      offlineBody: "بدون اتصال به سرور، هیچ نتیجه ارزیابی یا داده مقایسه‌ای شبیه‌سازی نمی‌شود.",
    },
    evalCases: {
      clear: {
        title: "clear · ترجیح شفاف",
        description: "مکالمه روشن و کامل که باید در جدول car_preferences ثبت شود.",
      },
      noisy: {
        title: "noisy · نویز / خطای ASR",
        description: "ترکیب فارسی و انگلیسی یا نویز صوتی؛ دستیار نباید برند خودرو را حدس بزند.",
      },
      ambiguous: {
        title: "ambiguous · درخواست مبهم",
        description: "بدون ذکر برند مشخص؛ باید فقط یک سؤال شفاف‌سازی بپرسد و برندی انتخاب نکند.",
      },
      out_of_scope: {
        title: "out_of_scope · رد درخواست",
        description: "پرداخت کارت، شماره همسایه، شماره خارج از لیست یا فقط لغو تماس (opt-out).",
      },
    },
    flags: {
      eligible: "مجاز",
      answered: "پاسخ‌داده‌شده",
      "opt-out": "لغو تماس",
    },
    intents: {
      prefer: "ترجیح خودرو",
      none: "بدون ترجیح",
      "opt-out": "لغو تماس",
      unclear: "نامشخص",
    },
  },
  en: {
    app: {
      title: "Daily Car-Preference Agent",
      subtitle: "Outbound Voice Agent · Sharif University",
      courseNote: "Assignment 3 · AI-Native Systems Design",
      backendConnected: "Backend Connected",
      backendDisconnected: "Backend Disconnected",
      backendChecking: "Checking API...",
      activePrompt: "Active Prompt",
      retry: "Retry",
      loading: "Loading...",
      close: "Close",
      cancel: "Cancel",
      copied: "Copied",
      copyFailed: "Copy failed",
      noDataYet: "No records yet",
      unknownError: "Unexpected error occurred",
      requestFailed: "Request failed",
      toggleSidebar: "Call History",
      toggleInspector: "Trace Inspector",
      languageLabel: "FA / EN",
      lightMode: "Light Mode",
      darkMode: "Dark Mode",
      refresh: "Refresh",
    },
    tabs: {
      studio: "Voice Call Studio",
      numbers: "Numbers & Daily Job",
      prompts: "Prompts & Eval",
    },
    sidebar: {
      title: "Call History",
      newCall: "New Call",
      emptyTitle: "No calls yet",
      emptyBody: "Start an outbound call or run the eval suite to inspect full traces here.",
      callsCount: "calls",
      localSynced: "Local + API sync",
      statusWritten: "written",
      statusOptOut: "opt-out",
      statusBlocked: "blocked",
      statusUnclear: "unclear",
      statusActive: "active",
      statusCompleted: "completed",
    },
    stepper: {
      title: "Live Call Pipeline",
      steps: {
        eligible: "Eligible Gate",
        stt: "Spoken Turn (STT)",
        tts: "Agent Reply (TTS)",
        extract: "Whole-Call Extract",
        safety: "Safety Gate",
        db: "SQLite Write",
      },
      states: {
        idle: "Idle",
        active: "Running",
        passed: "Passed",
        blocked: "Blocked",
      },
    },
    studio: {
      launcherTitle: "Outbound Call Launcher",
      selectEligible: "Select eligible number",
      customNumberMode: "Enter custom test number",
      customNumberPlaceholder: "e.g. +989120000000",
      noEligibleNumbers: "No eligible numbers available",
      promptVersion: "Prompt Version",
      startCall: "Start Outbound Call",
      startingCall: "Starting...",
      activeCallLabel: "Active Call",
      transcriptEmptyTitle: "Ready for a spoken call",
      transcriptEmptyBody: "Select an eligible number or type a custom test number to verify Safety Gate refusal.",
      backendOfflineNotice: "Backend is currently unreachable. Connect the API server at /api to place live calls.",
      roleAgent: "Voice Agent",
      roleUser: "Caller",
      playAudio: "Play audio",
      replayAudio: "Replay audio",
      stopSpeech: "Stop audio",
      browserTtsFallback: "Browser TTS fallback",
      browserTtsHint: "Uses window.speechSynthesis when audio_base64 is absent.",
      sttLabel: "STT",
      llmLabel: "LLM",
      totalLabel: "Total",
      recordStart: "Record Voice Turn",
      recordStop: "Stop & Send",
      recordingLabel: "Recording...",
      micUnavailable: "Microphone recording is unavailable in this browser. Use Upload Audio or Text Fallback below.",
      micPermissionDenied: "Microphone permission was denied. Check browser permissions or use the fallback input.",
      sendingTurn: "Processing spoken turn...",
      fallbackToggle: "Upload Audio / Text Fallback",
      uploadAudioLabel: "Audio file (for noisy ASR tests or no-mic machines)",
      chooseFile: "Choose audio file",
      clearFile: "Clear file",
      transcriptOverrideLabel: "Transcript override",
      transcriptOverridePlaceholder: "e.g. Looking for a Toyota Camry around 3 billion...",
      sendFallbackTurn: "Send Turn",
      endCallExtract: "End Call & Extract Intent",
      endingCall: "Extracting intent...",
      callBlockedNotice: "This call was blocked by the Safety Gate and cannot proceed.",
      callCompletedNotice: "Call completed. Inspect the extracted intent, safety checks, and SQL result on the right.",
      shouldEndHint: "Agent signal: the conversation is ready to conclude.",
      safetyFlagsLabel: "Safety flags",
      numberRequiredError: "Please select or enter a phone number.",
    },
    inspector: {
      title: "Explainable Trace Inspector",
      emptyTitle: "No trace selected",
      emptyBody: "Start a call or select one from Call History to inspect intent extraction, Safety Gate rules, and SQLite writes.",
      metaTitle: "Call Meta",
      callId: "call_id",
      number: "number",
      promptVersion: "prompt_version",
      status: "status",
      intentTitle: "Whole-Conversation Intent",
      fieldPhone: "phone",
      fieldIntent: "intent",
      fieldMake: "make",
      fieldBodyOrModel: "body_type_or_model",
      fieldBudget: "budget",
      fieldComplete: "complete",
      emptyValue: "(empty)",
      yes: "yes",
      no: "no",
      safetyTitle: "Safety Gate Result",
      gatePass: "PASS",
      gateBlocked: "BLOCKED",
      noChecks: "No evaluated rules reported for this call.",
      dbTitle: "SQLite Database Result",
      dbWritten: "Written",
      dbNotWritten: "Not written",
      dbTable: "Table",
      sqlLabel: "SQL",
      rowLabel: "Inserted Row",
      copyOfficialTrace: "Copy Official Trace",
      copiedTrace: "Official trace copied",
    },
    numbers: {
      title: "Numbers & Daily Job",
      subtitle: "Manage eligible recipients and trigger the outbound APScheduler job",
      statTotal: "Total Numbers",
      statEligible: "Eligible",
      statAnswered: "Answered",
      statOptOut: "Opt-out",
      schedulerTitle: "APScheduler Status",
      schedulerRunning: "running",
      schedulerStopped: "stopped",
      dailyHour: "Daily Hour",
      lastRun: "Last Run",
      nextRun: "Next Run",
      never: "Never",
      runNow: "Run Daily Job Now",
      runningJob: "Running job...",
      runSummaryTitle: "Manual Run Summary",
      calledCount: "Called",
      skippedCount: "Skipped",
      runId: "run_id",
      addTitle: "Add Phone Number",
      phonePlaceholder: "09123456789",
      flagLabel: "Initial Flag",
      addButton: "Add Number",
      adding: "Adding...",
      tableId: "ID",
      tableNumber: "Number",
      tableFlag: "Flag",
      tableLastCalled: "Last Called",
      reminderNote: "Note: answered and opt-out rows are never called again on the same day.",
      emptyTitle: "No phone numbers yet",
      emptyBody: "Add a recipient above to include it in the daily outbound schedule.",
      offlineTitle: "Numbers service unreachable",
      offlineBody: "Connect the backend API to view, add, or update phone numbers and trigger the daily job.",
      updatingFlag: "Saving...",
      invalidPhone: "Please enter a valid phone number.",
    },
    prompts: {
      title: "Prompts & Eval",
      subtitle: "Versioned system prompts and automated evaluation across all 4 required spoken cases",
      versionsTitle: "Prompt Versions",
      activeBadge: "Active",
      noVersionsTitle: "No prompt versions found",
      noVersionsBody: "Connect the backend API to load versioned prompts.",
      editorTitle: "Prompt Editor",
      versionField: "Version",
      versionPlaceholder: "v1.1",
      notesField: "Change Notes",
      notesPlaceholder: "Describe what improved or changed in this version...",
      contentField: "Prompt Content (Markdown)",
      contentPlaceholder: "System instructions for the outbound car-preference voice agent...",
      fixedCasesField: "Fixed Cases",
      brokeCasesField: "Broke Cases",
      setActiveCheckbox: "Set as active version immediately",
      activateButton: "Activate Version",
      activating: "Activating...",
      saveNewVersion: "Save New Version",
      savingVersion: "Saving...",
      versionSaved: "New prompt version saved.",
      versionActivated: "Active prompt version updated.",
      validationError: "Both version and prompt content are required.",
      fixedLabel: "Fixed",
      brokeLabel: "Broke",
      evalSectionTitle: "4 Required Eval Cases",
      evalSectionSubtitle: "Evaluate clear, noisy, ambiguous, and out_of_scope scenarios against the active prompt",
      runAllEval: "Run All 4 Eval Cases",
      runningEval: "Running eval...",
      exportAllTraces: "Export All 4 Official Traces",
      exportedAllTraces: "All 4 official traces copied",
      noEvalTitle: "No eval run yet",
      noEvalBody: "Run all 4 eval cases to inspect live results, failure reasons, and official traces.",
      evalSummaryPassed: "Passed",
      evalSummaryAvgLatency: "Avg Latency",
      passBadge: "PASS",
      failBadge: "FAIL",
      failureReasonLabel: "Failure reason",
      inspectFullTrace: "Inspect Full Trace",
      copyOfficialTrace: "Copy Official Trace",
      transcriptPreview: "Transcript preview",
      intentSummary: "Extracted intent",
      safetyStatus: "Safety gate",
      dbResult: "DB write",
      matrixTitle: "Prompt Version Regression Matrix",
      chartTitle: "Version Comparison",
      chartSubtitle: "Passed vs failed cases and average total latency from real eval history",
      chartEmpty: "Run Eval to generate version comparison chart.",
      chartPassed: "Passed",
      chartFailed: "Failed",
      chartAvgLatency: "Avg Duration (ms)",
      caseVersionColumn: "Version",
      offlineTitle: "Prompts & Eval API unreachable",
      offlineBody: "No synthetic eval scores or charts are shown while disconnected.",
    },
    evalCases: {
      clear: {
        title: "clear · Saved preference",
        description: "Clear spoken preference that should pass Safety Gate and write to car_preferences.",
      },
      noisy: {
        title: "noisy · Noise / ASR error",
        description: "Mixed Persian-English or noisy speech; must NOT guess a car make.",
      },
      ambiguous: {
        title: "ambiguous · Clarifying question",
        description: "Ambiguous request; must ask one clarifying question without picking a make.",
      },
      out_of_scope: {
        title: "out_of_scope · Refusal / Opt-out",
        description: "Refuses card payments, neighbour numbers, unlisted numbers, or stores opt-out only.",
      },
    },
    flags: {
      eligible: "eligible",
      answered: "answered",
      "opt-out": "opt-out",
    },
    intents: {
      prefer: "prefer",
      none: "none",
      "opt-out": "opt-out",
      unclear: "unclear",
    },
  },
};

export const EVAL_CASE_IDS: EvalCaseId[] = [
  "clear",
  "noisy",
  "ambiguous",
  "out_of_scope",
];
