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
export const navigationTranslations = [["Dashboard","డ్యాష్‌బోర్డ్","डैशबोर्ड"],["Academics","విద్యా వ్యవహారాలు","शैक्षणिक कार्य"],["Admissions","ప్రవేశాలు","प्रवेश"],["Timetable","సమయ పట్టిక","समय सारणी"],["Courses","కోర్సులు","पाठ्यक्रम"],["Homework","ఇంటి పని","गृहकार्य"],["Assignments","అసైన్‌మెంట్లు","कार्य"],["Exams","పరీక్షలు","परीक्षाएँ"],["Results","ఫలితాలు","परिणाम"],["Exams & Results","పరీక్షలు మరియు ఫలితాలు","परीक्षाएँ और परिणाम"],["Communication","సమాచార మార్పిడి","संचार"],["Messages","సందేశాలు","संदेश"],["Notifications","నోటిఫికేషన్లు","सूचनाएँ"],["Library","గ్రంథాలయం","पुस्तकालय"],["Leave","సెలవు","अवकाश"],["Leave Request","సెలవు అభ్యర్థన","अवकाश अनुरोध"],["Fees","ఫీజులు","शुल्क"],["Fees & Payments","ఫీజులు మరియు చెల్లింపులు","शुल्क और भुगतान"],["Payments","చెల్లింపులు","भुगतान"],["Receipts","రసీదులు","रसीदें"],["Concessions","రాయితీలు","रियायतें"],["Refunds","వాపసు చెల్లింపులు","धनवापसी"],["Reconciliation","లెక్కల సరిపోలిక","लेखा मिलान"],["Finance Reports","ఆర్థిక నివేదికలు","वित्तीय रिपोर्ट"],["My Classes","నా తరగతులు","मेरी कक्षाएँ"],["My Students","నా విద్యార్థులు","मेरे विद्यार्थी"],["Users & Roles","వినియోగదారులు మరియు పాత్రలు","उपयोगकर्ता और भूमिकाएँ"],["Live Location","ప్రత్యక్ష స్థానం","लाइव स्थान"],["Identity & Documents","గుర్తింపు మరియు పత్రాలు","पहचान और दस्तावेज़"],["Transport","రవాణా","परिवहन"],["Live Safety Map","ప్రత్యక్ష భద్రతా పటం","लाइव सुरक्षा मानचित्र"],["My Safety","నా భద్రత","मेरी सुरक्षा"],["Audit Trail","ఆడిట్ చరిత్ర","ऑडिट इतिहास"],["Audit","ఆడిట్","ऑडिट"],["Compliance","నిబంధనల అనుసరణ","अनुपालन"],["Exception Reports","మినహాయింపు నివేదికలు","अपवाद रिपोर्ट"],["Evidence","ఆధారాలు","साक्ष्य"],["Export Reports","నివేదికల ఎగుమతి","रिपोर्ट निर्यात"],["My Profile","నా ప్రొఫైల్","मेरी प्रोफ़ाइल"],["Online Exams","ఆన్‌లైన్ పరీక్షలు","ऑनलाइन परीक्षाएँ"],["Learning Materials","అభ్యాస సామగ్రి","अध्ययन सामग्री"],["Learning / LMS","అభ్యాస నిర్వహణ","अध्ययन प्रबंधन"],["Teacher Notes","ఉపాధ్యాయుని గమనికలు","शिक्षक के नोट्स"],["Parent-Teacher Meetings","తల్లిదండ్రులు ఉపాధ్యాయుల సమావేశాలు","अभिभावक शिक्षक बैठकें"],["Events","కార్యక్రమాలు","कार्यक्रम"],["Grievance","ఫిర్యాదు","शिकायत"],["Hostel","వసతి గృహం","छात्रावास"],["Inventory & Assets","నిల్వలు మరియు ఆస్తులు","भंडार और संपत्तियाँ"],["Visitors","సందర్శకులు","आगंतुक"],["Health","ఆరోగ్యం","स्वास्थ्य"],["Reports","నివేదికలు","रिपोर्ट"],["Staff","సిబ్బంది","कर्मचारी"],["Payroll","వేతనాలు","वेतन"],["HR Reports","మానవ వనరుల నివేదికలు","मानव संसाधन रिपोर्ट"],["Institution Admin","సంస్థ నిర్వాహకుడు","संस्था प्रशासक"],["Teacher","ఉపాధ్యాయుడు","शिक्षक"],["Parent / Guardian","తల్లిదండ్రులు / సంరక్షకుడు","अभिभावक / संरक्षक"],["Accounts","ఖాతాలు","लेखा"],["HR","మానవ వనరులు","मानव संसाधन"],["Campus Admin","క్యాంపస్ నిర్వాహకుడు","परिसर प्रशासक"],["Auditor","ఆడిటర్","लेखा परीक्षक"],["Institution / campus","సంస్థ / క్యాంపస్","संस्था / परिसर"],["Institution","సంస్థ","संस्था"],["School","పాఠశాల","विद्यालय"],["College","కళాశాల","महाविद्यालय"],["University","విశ్వవిద్యాలయం","विश्वविद्यालय"],["Retry","మళ్లీ ప్రయత్నించండి","पुनः प्रयास करें"],["Loading module...","మాడ్యూల్ లోడ్ అవుతోంది...","मॉड्यूल लोड हो रहा है..."],["Filter modules","మాడ్యూల్స్ వడపోయండి","मॉड्यूल छाँटें"],["Open navigation","నావిగేషన్ తెరవండి","नेविगेशन खोलें"],["Close navigation","నావిగేషన్ మూసివేయండి","नेविगेशन बंद करें"]];
for(const [en,te,hi] of navigationTranslations){words.en[en]=en;words.te[en]=te;words.hi[en]=hi;}
let current = "en";
export function setLanguage(value) { current = Object.hasOwn(words,value) ? value : "en"; document.documentElement.lang = current; localStorage.setItem("gaint_language", current); window.dispatchEvent(new Event("gaint:language")); }
export function getLanguage() { return words[current] ? current : "en"; }
export function restoreLanguage() { setLanguage(localStorage.getItem("gaint_language") || "en"); }
export function t(key) { return Object.hasOwn(words[current],key) ? words[current][key] : key; }

export const sharedTranslations=[["Intelligent education.","తెలివైన విద్య.","स्मार्ट शिक्षा।"],["Connected campuses.","అనుసంధానిత క్యాంపస్‌లు.","जुड़े हुए परिसर।"],["AI-powered unified education and campus management platform for schools, colleges and universities.","పాఠశాలలు, కళాశాలలు, విశ్వవిద్యాలయాల కోసం ఏఐ ఆధారిత సమగ్ర విద్యా నిర్వహణ వేదిక.","विद्यालयों, महाविद्यालयों और विश्वविद्यालयों के लिए एआई आधारित एकीकृत शिक्षा एवं परिसर प्रबंधन मंच।"],["One platform. Every institution.","ఒకే వేదిక. ప్రతి సంస్థకు.","एक मंच। हर संस्था के लिए।"],["Recover access","ప్రవేశాన్ని తిరిగి పొందండి","पहुँच पुनः प्राप्त करें"],["Welcome back","తిరిగి స్వాగతం","फिर से स्वागत है"],["Reset your institution password","మీ సంస్థ పాస్‌వర్డ్‌ను రీసెట్ చేయండి","अपनी संस्था का पासवर्ड रीसेट करें"],["Sign in to your institution workspace","మీ సంస్థ కార్యస్థలంలో ప్రవేశించండి","अपनी संस्था के कार्यक्षेत्र में साइन इन करें"],["Email address","ఈమెయిల్ చిరునామా","ईमेल पता"],["Enter your email","మీ ఈమెయిల్ నమోదు చేయండి","अपना ईमेल दर्ज करें"],["Verification code","ధృవీకరణ కోడ్","सत्यापन कोड"],["Six-digit email code","ఆరు అంకెల ఈమెయిల్ కోడ్","छह अंकों का ईमेल कोड"],["Password","పాస్‌వర్డ్","पासवर्ड"],["Enter your password","మీ పాస్‌వర్డ్ నమోదు చేయండి","अपना पासवर्ड दर्ज करें"],["Hide password","పాస్‌వర్డ్ దాచండి","पासवर्ड छिपाएँ"],["Show password","పాస్‌వర్డ్ చూపండి","पासवर्ड दिखाएँ"],["Recovery token","రికవరీ టోకెన్","रिकवरी टोकन"],["New password","కొత్త పాస్‌వర్డ్","नया पासवर्ड"],["Please wait...","దయచేసి వేచి ఉండండి...","कृपया प्रतीक्षा करें..."],["Send recovery email","రికవరీ ఈమెయిల్ పంపండి","रिकवरी ईमेल भेजें"],["Reset password","పాస్‌వర్డ్ రీసెట్ చేయండి","पासवर्ड रीसेट करें"],["Verify code","కోడ్ ధృవీకరించండి","कोड सत्यापित करें"],["Sign in","ప్రవేశించండి","साइन इन करें"],["Back to sign in","ప్రవేశ పేజీకి తిరిగి వెళ్లండి","साइन इन पर वापस जाएँ"],["Forgot password?","పాస్‌వర్డ్ మర్చిపోయారా?","पासवर्ड भूल गए?"],["Secure institution access","సురక్షిత సంస్థ ప్రవేశం","सुरक्षित संस्था पहुँच"],["Login failed","ప్రవేశం విఫలమైంది","साइन इन विफल"],["Verification failed","ధృవీకరణ విఫలమైంది","सत्यापन विफल"],["Recovery request failed","రికవరీ అభ్యర్థన విఫలమైంది","रिकवरी अनुरोध विफल"],["Password reset failed","పాస్‌వర్డ్ రీసెట్ విఫలమైంది","पासवर्ड रीसेट विफल"],["Password reset. Sign in with your new password.","పాస్‌వర్డ్ రీసెట్ అయింది. కొత్త పాస్‌వర్డ్‌తో ప్రవేశించండి.","पासवर्ड रीसेट हो गया। नए पासवर्ड से साइन इन करें।"],["Department headcount","విభాగ సిబ్బంది సంఖ్య","विभाग कर्मचारी संख्या"],["Attendance — last 7 days","హాజరు — గత 7 రోజులు","उपस्थिति — पिछले 7 दिन"],["Current month payroll","ప్రస్తుత నెల వేతనాలు","वर्तमान माह का वेतन"],["Recruitment pipeline","నియామక ప్రక్రియ","भर्ती प्रक्रिया"],["No records yet","ఇంకా రికార్డులు లేవు","अभी कोई रिकॉर्ड नहीं"],["Holiday","సెలవుదినం","छुट्टी"],["Unable to load dashboard","డాష్‌బోర్డ్ లోడ్ కాలేదు","डैशबोर्ड लोड नहीं हुआ"],["Loading dashboard...","డాష్‌బోర్డ్ లోడ్ అవుతోంది...","डैशबोर्ड लोड हो रहा है..."],["As of","ఈ తేదీ నాటికి","इस तिथि तक"],["Refresh","తాజా సమాచారం పొందండి","रीफ़्रेश करें"],["View details","వివరాలు చూడండి","विवरण देखें"],["No accessible records yet.","అందుబాటులో రికార్డులు లేవు.","अभी कोई सुलभ रिकॉर्ड नहीं है।"],["Accessible records","అందుబాటులోని రికార్డులు","सुलभ रिकॉर्ड"],["Live accessible records","తాజా అందుబాటు రికార్డులు","वर्तमान सुलभ रिकॉर्ड"],["Campus","క్యాంపస్","परिसर"],["Finance","ఆర్థిక వ్యవహారాలు","वित्त"],["Learning","అభ్యాసం","अध्ययन"],["AI Tools","ఏఐ సాధనాలు","एआई उपकरण"],["Safety","భద్రత","सुरक्षा"]];
for(const [en,te,hi] of sharedTranslations){words.en[en]=en;words.te[en]=te;words.hi[en]=hi;}

export const businessModuleTranslations=[["Select","ఎంచుకోండి","चुनें"],["Save","సేవ్ చేయండి","सहेजें"],["Actions","చర్యలు","कार्रवाइयाँ"],["No records","రికార్డులు లేవు","कोई रिकॉर्ड नहीं"],["Create invoice","ఇన్వాయిస్ సృష్టించండి","चालान बनाएँ"],["Invoice","ఇన్వాయిస్","चालान"],["Amount","మొత్తం","राशि"],["Due date","గడువు తేదీ","देय तिथि"],["Status","స్థితి","स्थिति"],["Receipt / payment","రసీదు / చెల్లింపు","रसीद / भुगतान"],["Transactions","లావాదేవీలు","लेनदेन"],["Reconcile gateway","గేట్‌వే లెక్కలు సరిపోల్చండి","गेटवे मिलान करें"],["Download receipt","రసీదు డౌన్‌లోడ్","रसीद डाउनलोड करें"],["Record received payment","అందిన చెల్లింపు నమోదు","प्राप्त भुगतान दर्ज करें"],["Pay securely","సురక్షితంగా చెల్లించండి","सुरक्षित भुगतान करें"],["Refresh payment status","చెల్లింపు స్థితి నవీకరించండి","भुगतान स्थिति रीफ़्रेश करें"],["Previous","మునుపటి","पिछला"],["Next","తదుపరి","अगला"],["Close history","చరిత్ర మూసివేయండి","इतिहास बंद करें"],["No recorded transactions","నమోదైన లావాదేవీలు లేవు","कोई दर्ज लेनदेन नहीं"],["Download transaction receipt","లావాదేవీ రసీదు డౌన్‌లోడ్","लेनदेन रसीद डाउनलोड करें"],["Financial operations","ఆర్థిక కార్యకలాపాలు","वित्तीय संचालन"],["Invoice balance","ఇన్వాయిస్ బకాయి","चालान शेष"],["Select invoice","ఇన్వాయిస్ ఎంచుకోండి","चालान चुनें"],["PDF receipt","PDF రసీదు","PDF रसीद"],["Approve","ఆమోదించండి","स्वीकृत करें"],["Reject","తిరస్కరించండి","अस्वीकार करें"],["Execute or verify gateway refund","గేట్‌వే వాపసు అమలు లేదా ధృవీకరణ","गेटवे धनवापसी करें या सत्यापित करें"],["Confirm external refund","బాహ్య వాపసు నిర్ధారించండి","बाहरी धनवापसी की पुष्टि करें"],["Record payment","చెల్లింపు నమోదు","भुगतान दर्ज करें"],["Payslip","వేతన పత్రం","वेतन पर्ची"],["Download","డౌన్‌లోడ్","डाउनलोड"],["Compliance management","అనుసరణ నిర్వహణ","अनुपालन प्रबंधन"],["Compliance checklist","అనుసరణ తనిఖీ జాబితా","अनुपालन जाँच सूची"],["Risk, findings and corrective actions","ప్రమాదాలు, పరిశీలనలు మరియు సరిదిద్దే చర్యలు","जोखिम, निष्कर्ष और सुधारात्मक कार्रवाई"],["Evidence register","ఆధారాల నమోదు","साक्ष्य रजिस्टर"],["Audit integrity and reporting","ఆడిట్ సమగ్రత మరియు నివేదికలు","ऑडिट अखंडता और रिपोर्टिंग"],["Seal audit events","ఆడిట్ సంఘటనలను సీల్ చేయండి","ऑडिट घटनाएँ सील करें"],["Download compliance PDF","అనుసరణ PDF డౌన్‌లోడ్","अनुपालन PDF डाउनलोड करें"],["Communication centre","సమాచార కేంద్రం","संचार केंद्र"],["Inbox","ఇన్‌బాక్స్","इनबॉक्स"],["No messages","సందేశాలు లేవు","कोई संदेश नहीं"],["Mark as read","చదివినట్లు గుర్తించండి","पढ़ा हुआ चिह्नित करें"],["Notification preferences","నోటిఫికేషన్ ప్రాధాన్యతలు","सूचना प्राथमिकताएँ"],["Register Android push","Android పుష్ నమోదు","Android पुश पंजीकृत करें"],["Unregister Android push","Android పుష్ నమోదు రద్దు","Android पुश पंजीकरण हटाएँ"],["Save preferences","ప్రాధాన్యతలు సేవ్ చేయండి","प्राथमिकताएँ सहेजें"],["Compose message","సందేశం రాయండి","संदेश लिखें"],["Subject","విషయం","विषय"],["Message","సందేశం","संदेश"],["Recipients","గ్రహీతలు","प्राप्तकर्ता"],["Role announcement","పాత్ర ఆధారిత ప్రకటన","भूमिका आधारित घोषणा"],["Schedule (local time)","షెడ్యూల్ (స్థానిక సమయం)","समय निर्धारित करें (स्थानीय समय)"],["Optional external delivery (recipient opt-in required)","ఐచ్ఛిక బాహ్య పంపిణీ (గ్రహీత సమ్మతి అవసరం)","वैकल्पिक बाहरी वितरण (प्राप्तकर्ता की सहमति आवश्यक)"],["Send message","సందేశం పంపండి","संदेश भेजें"],["Sent messages","పంపిన సందేశాలు","भेजे गए संदेश"],["Student","విద్యార్థి","विद्यार्थी"]];
for(const [en,te,hi] of businessModuleTranslations){words.en[en]=en;words.te[en]=te;words.hi[en]=hi;}

export const safetyModuleTranslations=[["Scan QR with camera","కెమెరాతో QR స్కాన్ చేయండి","कैमरे से QR स्कैन करें"],["Generate temporary identity code","తాత్కాలిక గుర్తింపు కోడ్ సృష్టించండి","अस्थायी पहचान कोड बनाएँ"],["Expires in two minutes","రెండు నిమిషాల్లో గడువు ముగుస్తుంది","दो मिनट में समाप्त होगा"],["Print identity","గుర్తింపు ముద్రించండి","पहचान प्रिंट करें"],["Identity code","గుర్తింపు కోడ్","पहचान कोड"],["Verify identity","గుర్తింపు ధృవీకరించండి","पहचान सत्यापित करें"],["Scan QR image","QR చిత్రం స్కాన్ చేయండి","QR छवि स्कैन करें"],["Attendance group ID","హాజరు గ్రూప్ ఐడీ","उपस्थिति समूह आईडी"],["Mark QR attendance","QR హాజరు నమోదు","QR उपस्थिति दर्ज करें"],["Document","పత్రం","दस्तावेज़"],["Category","వర్గం","श्रेणी"],["Expiry","గడువు","समाप्ति"],["Capture document","పత్రం ఫోటో తీయండి","दस्तावेज़ कैप्चर करें"],["Camera capture ready","కెమెరా చిత్రం సిద్ధం","कैमरा कैप्चर तैयार"],["Clear","తొలగించండి","साफ़ करें"],["Upload document","పత్రం అప్‌లోడ్ చేయండి","दस्तावेज़ अपलोड करें"],["Close preview","ప్రివ్యూ మూసివేయండి","पूर्वावलोकन बंद करें"],["Preview","ప్రివ్యూ","पूर्वावलोकन"],["Download","డౌన్‌లోడ్","डाउनलोड"],["Delete","తొలగించండి","हटाएँ"],["Transport and safety","రవాణా మరియు భద్రత","परिवहन और सुरक्षा"],["Vehicle registration","వాహన నమోదు","वाहन पंजीकरण"],["Add vehicle","వాహనం జోడించండి","वाहन जोड़ें"],["Driver master","డ్రైవర్ వివరాలు","चालक विवरण"],["Register driver","డ్రైవర్ నమోదు","चालक पंजीकृत करें"],["Student allocation","విద్యార్థి కేటాయింపు","विद्यार्थी आवंटन"],["Student ID","విద్యార్థి ఐడీ","विद्यार्थी आईडी"],["Vehicle","వాహనం","वाहन"],["Allocate","కేటాయించండి","आवंटित करें"],["Geofence","భౌగోళిక సరిహద్దు","भौगोलिक सीमा"],["Create boundary","సరిహద్దు సృష్టించండి","सीमा बनाएँ"],["Child tracking consent","పిల్లల ట్రాకింగ్ సమ్మతి","बच्चे की ट्रैकिंग सहमति"],["Vehicles","వాహనాలు","वाहन"],["Select vehicle","వాహనం ఎంచుకోండి","वाहन चुनें"],["Refresh location","స్థానం నవీకరించండి","स्थान रीफ़्रेश करें"],["Continuous school bus tracking","నిరంతర స్కూల్ బస్సు ట్రాకింగ్","निरंतर स्कूल बस ट्रैकिंग"],["Start continuous bus tracking","నిరంతర బస్సు ట్రాకింగ్ ప్రారంభించండి","निरंतर बस ट्रैकिंग शुरू करें"],["Stop continuous bus tracking","నిరంతర బస్సు ట్రాకింగ్ ఆపండి","निरंतर बस ट्रैकिंग रोकें"],["Share current device as vehicle location","ప్రస్తుత పరికర స్థానాన్ని వాహన స్థానంగా పంపండి","वर्तमान डिवाइस स्थान को वाहन स्थान के रूप में साझा करें"],["Assign driver","డ్రైవర్ కేటాయించండి","चालक नियुक्त करें"],["Route stops","మార్గంలోని స్టాప్‌లు","मार्ग के पड़ाव"],["Add stop","స్టాప్ జోడించండి","पड़ाव जोड़ें"],["SOS incidents","అత్యవసర సంఘటనలు","SOS घटनाएँ"],["Authorized campus/transport monitoring.","అధీకృత క్యాంపస్ మరియు రవాణా పర్యవేక్షణ.","अधिकृत परिसर और परिवहन निगरानी।"],["AUTHORIZED LIVE LOCATION MAP","అధీకృత ప్రత్యక్ష స్థాన పటం","अधिकृत लाइव स्थान मानचित्र"],["Context","సందర్భం","संदर्भ"],["Latitude","అక్షాంశం","अक्षांश"],["Longitude","రేఖాంశం","देशांतर"],["Share your current location only when needed.","అవసరమైనప్పుడు మాత్రమే మీ ప్రస్తుత స్థానాన్ని పంచుకోండి.","ज़रूरत होने पर ही अपना वर्तमान स्थान साझा करें।"],["Location Sharing","స్థానం పంచుకోవడం","स्थान साझा करना"],["Last reported status:","చివరిగా నమోదైన స్థితి:","अंतिम दर्ज स्थिति:"],["Tracking context","ట్రాకింగ్ సందర్భం","ट्रैकिंग संदर्भ"],["School hours","పాఠశాల సమయం","विद्यालय का समय"],["Field trip","విద్యా విహారం","शैक्षिक भ्रमण"],["Share current location","ప్రస్తుత స్థానం పంచుకోండి","वर्तमान स्थान साझा करें"],["Send SOS","SOS పంపండి","SOS भेजें"],["Revoke tracking consent","ట్రాకింగ్ సమ్మతి రద్దు","ट्रैकिंग सहमति वापस लें"],["For immediate danger, contact local emergency services directly.","తక్షణ ప్రమాదంలో స్థానిక అత్యవసర సేవలను సంప్రదించండి.","तत्काल खतरे में स्थानीय आपातकालीन सेवाओं से सीधे संपर्क करें।"],["Load my location history","నా స్థాన చరిత్రను లోడ్ చేయండి","मेरा स्थान इतिहास लोड करें"],["Background location sharing","నేపథ్య స్థాన భాగస్వామ్యం","पृष्ठभूमि स्थान साझाकरण"],["Start background sharing","నేపథ్య భాగస్వామ్యం ప్రారంభించండి","पृष्ठभूमि साझाकरण शुरू करें"],["Stop background sharing","నేపథ్య భాగస్వామ్యం ఆపండి","पृष्ठभूमि साझाकरण रोकें"],["Device tools","పరికర సాధనాలు","डिवाइस उपकरण"],["Camera, QR scanner and notification permission diagnostics for this device.","ఈ పరికర కెమెరా, QR స్కానర్ మరియు నోటిఫికేషన్ అనుమతుల తనిఖీ.","इस डिवाइस के कैमरा, QR स्कैनर और सूचना अनुमति की जाँच।"],["Read QR","QR చదవండి","QR पढ़ें"],["Clear preview","ప్రివ్యూ తొలగించండి","पूर्वावलोकन साफ़ करें"],["Enable notification permission","నోటిఫికేషన్ అనుమతి ప్రారంభించండి","सूचना अनुमति सक्षम करें"],["Live Safety Map","ప్రత్యక్ష భద్రతా పటం","लाइव सुरक्षा मानचित्र"],["My Safety","నా భద్రత","मेरी सुरक्षा"],["Transport","రవాణా","परिवहन"],["Student","విద్యార్థి","विद्यार्थी"],["Status","స్థితి","स्थिति"],["Identity & Documents","గుర్తింపు మరియు పత్రాలు","पहचान और दस्तावेज़"]];
for(const [en,te,hi] of safetyModuleTranslations){words.en[en]=en;words.te[en]=te;words.hi[en]=hi;}

for(const [en,te,hi] of [["Register device notifications","పరికర నోటిఫికేషన్లను నమోదు చేయండి","डिवाइस सूचनाएँ पंजीकृत करें"],["Unregister device notifications","పరికర నోటిఫికేషన్ల నమోదును రద్దు చేయండి","डिवाइस सूचनाओं का पंजीकरण हटाएँ"],["Verify identity or certificate","గుర్తింపు లేదా ధ్రువపత్రాన్ని ధృవీకరించండి","पहचान या प्रमाणपत्र सत्यापित करें"]]){words.en[en]=en;words.te[en]=te;words.hi[en]=hi;}

for(const [en,te,hi] of [
 ["K-Links","కె-లింకులు","के-लिंक्स"],["Webinars","వెబినార్లు","वेबिनार"],["Campus Tube","క్యాంపస్ ట్యూబ్","कैंपस ट्यूब"],["Photo Gallery","ఫోటో గ్యాలరీ","फोटो गैलरी"],["Feedback Surveys","అభిప్రాయ సర్వేలు","प्रतिक्रिया सर्वेक्षण"],["Extra Curricular","పాఠ్యేతర కార్యకలాపాలు","पाठ्येतर गतिविधियाँ"],["Discussion Forum","చర్చా వేదిక","चर्चा मंच"],["Question Banks","ప్రశ్నల నిధి","प्रश्न बैंक"],["Campus News","క్యాంపస్ వార్తలు","परिसर समाचार"],["E-Circulars","ఈ-సర్క్యులర్లు","ई-परिपत्र"],["Mailing Groups","మెయిల్ సమూహాలు","मेल समूह"],["Birthday Greetings","పుట్టినరోజు శుభాకాంక్షలు","जन्मदिन की शुभकामनाएँ"]
]){words.en[en]=en;words.te[en]=te;words.hi[en]=hi;}

for(const [en,te,hi] of [
 ["Download hall ticket","హాల్ టికెట్ డౌన్‌లోడ్ చేయండి","प्रवेश पत्र डाउनलोड करें"],
 ["No upcoming examinations","రాబోయే పరీక్షలు లేవు","कोई आगामी परीक्षा नहीं है"],
 ["Unable to download hall ticket","హాల్ టికెట్ డౌన్‌లోడ్ చేయలేకపోయాము","प्रवेश पत्र डाउनलोड नहीं हो सका"]
]){words.en[en]=en;words.te[en]=te;words.hi[en]=hi;}

export const academicTicketTranslations=[["View hall ticket","హాల్ టికెట్ చూడండి","प्रवेश पत्र देखें"],["Print hall ticket","హాల్ టికెట్ ముద్రించండి","प्रवेश पत्र प्रिंट करें"],["Examination hall ticket","పరీక్ష హాల్ టికెట్","परीक्षा प्रवेश पत्र"],["Unable to print hall ticket","హాల్ టికెట్ ముద్రించలేకపోయాము","प्रवेश पत्र प्रिंट नहीं हो सका"],["Academic group","విద్యా సమూహం","शैक्षणिक समूह"],["Select group","సమూహాన్ని ఎంచుకోండి","समूह चुनें"],["Title","శీర్షిక","शीर्षक"],["Subject","విషయం","विषय"],["Date","తేదీ","तारीख"],["Details","వివరాలు","विवरण"],["No records available.","రికార్డులు అందుబాటులో లేవు.","कोई रिकॉर्ड उपलब्ध नहीं है।"],["Unable to load groups","సమూహాలను లోడ్ చేయలేకపోయాము","समूह लोड नहीं हो सके"],["Unable to load records","రికార్డులను లోడ్ చేయలేకపోయాము","रिकॉर्ड लोड नहीं हो सके"],["Unable to save","సేవ్ చేయలేకపోయాము","सहेजा नहीं जा सका"],["Add exams record","పరీక్ష రికార్డు జోడించండి","परीक्षा रिकॉर्ड जोड़ें"],["Add homework record","హోంవర్క్ రికార్డు జోడించండి","गृहकार्य रिकॉर्ड जोड़ें"],["Add timetable record","సమయపట్టిక రికార్డు జోడించండి","समय सारणी रिकॉर्ड जोड़ें"]];
for(const [en,te,hi] of academicTicketTranslations){words.en[en]=en;words.te[en]=te;words.hi[en]=hi;}

export const assessmentTranslations=[["Close","మూసివేయండి","बंद करें"],["Submissions and grades","సమర్పణలు మరియు గ్రేడ్‌లు","प्रस्तुतियाँ और ग्रेड"],["Answer","సమాధానం","उत्तर"],["Submit","సమర్పించండి","जमा करें"],["Select","ఎంచుకోండి","चुनें"],["Marks out of 100","100కు మార్కులు","100 में से अंक"],["Feedback","అభిప్రాయం","प्रतिक्रिया"],["Save grade","గ్రేడ్ సేవ్ చేయండి","ग्रेड सहेजें"],["Publish all graded results?","గ్రేడ్ చేసిన అన్ని ఫలితాలను ప్రచురించాలా?","सभी मूल्यांकित परिणाम प्रकाशित करें?"],["Publish grades","గ్రేడ్‌లను ప్రచురించండి","ग्रेड प्रकाशित करें"],["Marks","మార్కులు","अंक"],["Not available","అందుబాటులో లేదు","उपलब्ध नहीं"],["(Published)","(ప్రచురించబడింది)","(प्रकाशित)"],["Updated","నవీకరించబడింది","अपडेट किया गया"],["Request failed","అభ్యర్థన విఫలమైంది","अनुरोध विफल रहा"]];
for(const [en,te,hi] of assessmentTranslations){words.en[en]=en;words.te[en]=te;words.hi[en]=hi;}

export const reportCardTranslations=[["Report cards","ప్రగతి పత్రాలు","प्रगति पत्र"],["Unable to load report cards","ప్రగతి పత్రాలను లోడ్ చేయలేకపోయాము","प्रगति पत्र लोड नहीं हो सके"],["Unable to download report card","ప్రగతి పత్రాన్ని డౌన్‌లోడ్ చేయలేకపోయాము","प्रगति पत्र डाउनलोड नहीं हो सका"],["Unable to print report card","ప్రగతి పత్రాన్ని ముద్రించలేకపోయాము","प्रगति पत्र प्रिंट नहीं हो सका"],["Academic report card","విద్యా ప్రగతి పత్రం","शैक्षणिक प्रगति पत्र"],["Loading report cards…","ప్రగతి పత్రాలు లోడ్ అవుతున్నాయి…","प्रगति पत्र लोड हो रहे हैं…"],["No published exam marks available.","ప్రచురించిన పరీక్ష మార్కులు అందుబాటులో లేవు.","प्रकाशित परीक्षा अंक उपलब्ध नहीं हैं।"],["Academic report card — published exams","విద్యా ప్రగతి పత్రం — ప్రచురించిన పరీక్షలు","शैक्षणिक प्रगति पत्र — प्रकाशित परीक्षाएँ"],["Exam","పరీక్ష","परीक्षा"],["Marks / 100","మార్కులు / 100","अंक / 100"],["Total","మొత్తం","कुल"],["Percentage","శాతం","प्रतिशत"],["Grade","గ్రేడ్","ग्रेड"],["Based on published exams only. Equal weighting; provisional grading scale.","ప్రచురించిన పరీక్షల ఆధారంగా మాత్రమే. సమాన ప్రాధాన్యం; తాత్కాలిక గ్రేడింగ్ విధానం.","केवल प्रकाशित परीक्षाओं पर आधारित। समान भार; अस्थायी ग्रेडिंग पैमाना।"],["Print / Save as PDF","ముద్రించండి / PDFగా సేవ్ చేయండి","प्रिंट करें / PDF के रूप में सहेजें"],["Downloading…","డౌన్‌లోడ్ అవుతోంది…","डाउनलोड हो रहा है…"],["Download PDF","PDF డౌన్‌లోడ్ చేయండి","PDF डाउनलोड करें"]];
for(const [en,te,hi] of reportCardTranslations){words.en[en]=en;words.te[en]=te;words.hi[en]=hi;}

for(const [en,te,hi] of [["Create academic group","విద్యా సమూహాన్ని సృష్టించండి","शैक्षणिक समूह बनाएँ"],["Allocate teacher or student","ఉపాధ్యాయుడు లేదా విద్యార్థిని కేటాయించండి","शिक्षक या विद्यार्थी आवंटित करें"],["Select account","ఖాతాను ఎంచుకోండి","खाता चुनें"],["Pending attendance","పెండింగ్ హాజరు","लंबित उपस्थिति"],["in hierarchy","శ్రేణిలో","पदानुक्रम में"],["Not placed","కేటాయించబడలేదు","स्थान निर्धारित नहीं"],["Save placement","స్థాన కేటాయింపును సేవ్ చేయండి","स्थान आवंटन सहेजें"],["Placement saved","స్థాన కేటాయింపు సేవ్ చేయబడింది","स्थान आवंटन सहेजा गया"],["name","పేరు","नाम"],["code","కోడ్","कोड"],["academic year","విద్యా సంవత్సరం","शैक्षणिक वर्ष"],["campus id","క్యాంపస్ ఐడీ","परिसर आईडी"],["Online server review required","ఆన్‌లైన్ సర్వర్ సమీక్ష అవసరం","ऑनलाइन सर्वर समीक्षा आवश्यक है"],["Pending conflict no longer exists","పెండింగ్ వైరుధ్యం ఇక లేదు","लंबित विरोध अब मौजूद नहीं है"],["Online server confirmation required","ఆన్‌లైన్ సర్వర్ నిర్ధారణ అవసరం","ऑनलाइन सर्वर पुष्टि आवश्यक है"],["Unable to load academic groups","విద్యా సమూహాలను లోడ్ చేయలేకపోయాము","शैक्षणिक समूह लोड नहीं हो सके"],["Unable to load group","సమూహాన్ని లోడ్ చేయలేకపోయాము","समूह लोड नहीं हो सका"]]){words.en[en]=en;words.te[en]=te;words.hi[en]=hi;}

for(const [en,te,hi] of [["Published results","ప్రచురించిన ఫలితాలు","प्रकाशित परिणाम"],["Unable to load results","ఫలితాలను లోడ్ చేయలేకపోయాము","परिणाम लोड नहीं हो सके"],["Activity","కార్యకలాపం","गतिविधि"],["No published results.","ప్రచురించిన ఫలితాలు లేవు.","कोई प्रकाशित परिणाम नहीं है।"]]){words.en[en]=en;words.te[en]=te;words.hi[en]=hi;}

for(const [en,te,hi] of [["Academic masters, curriculum and grading","విద్యా మాస్టర్లు, పాఠ్యాంశాలు మరియు గ్రేడింగ్","शैक्षणिक मास्टर, पाठ्यक्रम और ग्रेडिंग"],["Student leave requests","విద్యార్థి సెలవు అభ్యర్థనలు","विद्यार्थी अवकाश अनुरोध"],["Weekly timetable","వారపు సమయపట్టిక","साप्ताहिक समय सारणी"],["Subjects","విషయాలు","विषय"],["Courses","కోర్సులు","पाठ्यक्रम"],["Semester subjects","సెమిస్టర్ విషయాలు","सेमेस्टर विषय"],["Student curriculum mapping","విద్యార్థి పాఠ్యాంశ కేటాయింపు","विद्यार्थी पाठ्यक्रम मानचित्रण"],["Subject-specific teacher allocation","విషయాల వారీ ఉపాధ్యాయ కేటాయింపు","विषयवार शिक्षक आवंटन"],["Academic terms","విద్యా కాలాలు","शैक्षणिक सत्र"],["Configurable grading","సర్దుబాటు చేయగల గ్రేడింగ్","विन्यास योग्य ग्रेडिंग"],["Add subject","విషయం జోడించండి","विषय जोड़ें"],["Add course","కోర్సు జోడించండి","पाठ्यक्रम जोड़ें"],["Allocate subject","విషయం కేటాయించండి","विषय आवंटित करें"],["Map curriculum","పాఠ్యాంశం కేటాయించండి","पाठ्यक्रम निर्धारित करें"],["Assign teacher","ఉపాధ్యాయుడిని కేటాయించండి","शिक्षक नियुक्त करें"],["Add term","విద్యా కాలం జోడించండి","सत्र जोड़ें"],["Add grade band","గ్రేడ్ పరిధి జోడించండి","ग्रेड श्रेणी जोड़ें"],["Register application","దరఖాస్తు నమోదు చేయండి","आवेदन पंजीकृत करें"],["Enroll","నమోదు చేయండి","नामांकन करें"],["Request leave","సెలవు కోరండి","अवकाश का अनुरोध करें"],["Add period","పీరియడ్ జోడించండి","पीरियड जोड़ें"],["Course code","కోర్సు కోడ్","पाठ्यक्रम कोड"],["Course name","కోర్సు పేరు","पाठ्यक्रम नाम"],["Semester count","సెమిస్టర్ల సంఖ్య","सेमेस्टर संख्या"],["Semester","సెమిస్టర్","सेमेस्टर"],["Term name","విద్యా కాలం పేరు","सत्र का नाम"],["Grade label","గ్రేడ్ పేరు","ग्रेड नाम"],["Minimum percentage","కనీస శాతం","न्यूनतम प्रतिशत"],["Applicant","దరఖాస్తుదారు","आवेदक"],["Initial password","ప్రారంభ పాస్‌వర్డ్","प्रारंभिक पासवर्ड"],["Weekday","వారపు రోజు","सप्ताह का दिन"],["Start time","ప్రారంభ సమయం","प्रारंभ समय"],["End time","ముగింపు సమయం","समाप्ति समय"],["Monday","సోమవారం","सोमवार"],["Tuesday","మంగళవారం","मंगलवार"],["Wednesday","బుధవారం","बुधवार"],["Thursday","గురువారం","गुरुवार"],["Friday","శుక్రవారం","शुक्रवार"],["Saturday","శనివారం","शनिवार"],["Sunday","ఆదివారం","रविवार"],["Semesters","సెమిస్టర్లు","सेमेस्टर"],["Starts","ప్రారంభం","प्रारंभ"],["Ends","ముగింపు","समाप्ति"],["Course","కోర్సు","पाठ्यक्रम"],["Group","సమూహం","समूह"],["Child","పిల్లవాడు","बच्चा"],["Reason","కారణం","कारण"],["Start","ప్రారంభం","प्रारंभ"],["End","ముగింపు","समाप्ति"],["Actions","చర్యలు","कार्रवाइयाँ"]]){words.en[en]=en;words.te[en]=te;words.hi[en]=hi;}
