const words = {
  en: { dashboard:"Dashboard", modules:"Modules", logout:"Logout", home:"Home", online:"Online", offline:"Offline", pending:"pending", conflicts:"conflicts", language:"Language", search:"Find a module" },
  te: { dashboard:"డ్యాష్‌బోర్డ్", modules:"మాడ్యూల్స్", logout:"లాగ్ అవుట్", home:"హోమ్", online:"ఆన్‌లైన్", offline:"ఆఫ్‌లైన్", pending:"పెండింగ్", conflicts:"విరుద్ధాలు", language:"భాష", search:"మాడ్యూల్‌ను కనుగొనండి" },
  hi: { dashboard:"डैशबोर्ड", modules:"मॉड्यूल", logout:"लॉग आउट", home:"होम", online:"ऑनलाइन", offline:"ऑफ़लाइन", pending:"लंबित", conflicts:"विवाद", language:"भाषा", search:"मॉड्यूल खोजें" },
};
const attendanceWords = [
  [
    "Attendance",
    "హాజరు",
    "उपस्थिति"
  ],
  [
    "Campus Attendance",
    "క్యాంపస్ హాజరు",
    "परिसर उपस्थिति"
  ],
  [
    "Academic group",
    "విద్యా బృందం",
    "शैक्षणिक समूह"
  ],
  [
    "Select group",
    "బృందాన్ని ఎంచుకోండి",
    "समूह चुनें"
  ],
  [
    "Student",
    "విద్యార్థి",
    "विद्यार्थी"
  ],
  [
    "Select student",
    "విద్యార్థిని ఎంచుకోండి",
    "विद्यार्थी चुनें"
  ],
  [
    "Date",
    "తేదీ",
    "तारीख"
  ],
  [
    "Status",
    "స్థితి",
    "स्थिति"
  ],
  [
    "Present",
    "హాజరు",
    "उपस्थित"
  ],
  [
    "Absent",
    "గైర్హాజరు",
    "अनुपस्थित"
  ],
  [
    "Late",
    "ఆలస్యం",
    "विलंबित"
  ],
  [
    "Excused",
    "అనుమతితో గైర్హాజరు",
    "स्वीकृत अनुपस्थिति"
  ],
  [
    "Pending",
    "పెండింగ్",
    "लंबित"
  ],
  [
    "Conflict",
    "వైరుధ్యం",
    "टकराव"
  ],
  [
    "Failed",
    "విఫలమైంది",
    "विफल"
  ],
  [
    "Save attendance",
    "హాజరు నమోదు చేయండి",
    "उपस्थिति सहेजें"
  ],
  [
    "Enrolled students",
    "నమోదైన విద్యార్థులు",
    "नामांकित विद्यार्थी"
  ],
  [
    "No students enrolled.",
    "విద్యార్థులు నమోదు కాలేదు.",
    "कोई विद्यार्थी नामांकित नहीं है।"
  ],
  [
    "Attendance records",
    "హాజరు రికార్డులు",
    "उपस्थिति रिकॉर्ड"
  ],
  [
    "No attendance recorded yet.",
    "ఇంకా హాజరు నమోదు కాలేదు.",
    "अभी उपस्थिति दर्ज नहीं हुई है।"
  ],
  [
    "Attendance awaiting synchronization",
    "సమకాలీకరణ కోసం వేచి ఉన్న హాజరు",
    "समन्वयन की प्रतीक्षा में उपस्थिति"
  ],
  [
    "Remove local copy",
    "స్థానిక ప్రతిని తొలగించండి",
    "स्थानीय प्रति हटाएँ"
  ],
  [
    "Review server record",
    "సర్వర్ రికార్డును పరిశీలించండి",
    "सर्वर रिकॉर्ड की समीक्षा करें"
  ],
  [
    "Server status",
    "సర్వర్ స్థితి",
    "सर्वर स्थिति"
  ],
  [
    "Not recorded",
    "నమోదు కాలేదు",
    "दर्ज नहीं"
  ],
  [
    "Keep server record",
    "సర్వర్ రికార్డును ఉంచండి",
    "सर्वर रिकॉर्ड रखें"
  ],
  [
    "Submit reviewed change",
    "పరిశీలించిన మార్పును సమర్పించండి",
    "समीक्षित बदलाव भेजें"
  ],
  [
    "Saved successfully",
    "విజయవంతంగా సేవ్ చేయబడింది",
    "सफलतापूर्वक सहेजा गया"
  ],
  [
    "Attendance synchronized with the server",
    "హాజరు సర్వర్‌తో సమకాలీకరించబడింది",
    "उपस्थिति सर्वर से समन्वित हुई"
  ],
  [
    "Attendance saved on this device. Pending synchronization; keep the app open when connection returns.",
    "హాజరు ఈ పరికరంలో సేవ్ అయింది. కనెక్షన్ తిరిగి వచ్చినప్పుడు యాప్ తెరిచి ఉంచండి.",
    "उपस्थिति इस डिवाइस पर सहेजी गई है। कनेक्शन लौटने पर ऐप खुला रखें।"
  ],
  [
    "Open this group's attendance while connected before recording offline.",
    "ఆఫ్‌లైన్ నమోదు ముందు కనెక్షన్ ఉన్నప్పుడు ఈ బృందం హాజరును తెరవండి.",
    "ऑफ़लाइन दर्ज करने से पहले ऑनलाइन इस समूह की उपस्थिति खोलें।"
  ],
  [
    "This mark is pending. Synchronize or review it before entering another change.",
    "ఈ నమోదు పెండింగ్‌లో ఉంది. మరో మార్పు ముందు సమకాలీకరించండి లేదా పరిశీలించండి.",
    "यह प्रविष्टि लंबित है। दूसरा बदलाव करने से पहले समन्वयन या समीक्षा करें।"
  ],
  [
    "These marks are stored on this device and are not yet confirmed by the server. Conflicts require reviewing the latest server record. Removing a local copy does not undo a mark that may already have reached the server.",
    "ఈ నమోదులు పరికరంలో ఉన్నాయి; సర్వర్ ఇంకా నిర్ధారించలేదు. వైరుధ్యాలకు తాజా సర్వర్ రికార్డు పరిశీలన అవసరం. స్థానిక ప్రతిని తొలగించడం సర్వర్ నమోదును రద్దు చేయదు.",
    "ये प्रविष्टियाँ डिवाइस पर हैं और सर्वर ने पुष्टि नहीं की है। टकराव में नवीनतम सर्वर रिकॉर्ड देखें। स्थानीय प्रति हटाने से सर्वर पर पहुँची प्रविष्टि रद्द नहीं होती।"
  ],
  [
    "Request failed",
    "అభ్యర్థన విఫలమైంది",
    "अनुरोध विफल"
  ],
  [
    "Unable to load group",
    "బృందాన్ని లోడ్ చేయలేకపోయాము",
    "समूह लोड नहीं हुआ"
  ],
  [
    "Unable to load academic groups",
    "విద్యా బృందాలను లోడ్ చేయలేకపోయాము",
    "शैक्षणिक समूह लोड नहीं हुए"
  ],
  [
    "Synchronization status",
    "సమకాలీకరణ స్థితి",
    "समन्वयन स्थिति"
  ],
  [
    "Review conflicts in the relevant module",
    "సంబంధిత మాడ్యూల్‌లో వైరుధ్యాలను పరిశీలించండి",
    "संबंधित मॉड्यूल में टकराव की समीक्षा करें"
  ]
];
for (const [en,te,hi] of attendanceWords) { words.en[en]=en; words.te[en]=te; words.hi[en]=hi; }
let current = "en";
export function setLanguage(value) { current = words[value] ? value : "en"; document.documentElement.lang = current; localStorage.setItem("gaint_language", current); window.dispatchEvent(new Event("gaint:language")); }
export function getLanguage() { return words[current] ? current : "en"; }
export function restoreLanguage() { setLanguage(localStorage.getItem("gaint_language") || "en"); }
export function t(key) { return words[current]?.[key] || words.en[key] || key; }
