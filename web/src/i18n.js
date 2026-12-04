const words = {
  en: { dashboard:"Dashboard", modules:"Modules", logout:"Logout", home:"Home", online:"Online", offline:"Offline", pending:"pending", conflicts:"conflicts", language:"Language", search:"Find a module" },
  te: { dashboard:"డ్యాష్‌బోర్డ్", modules:"మాడ్యూల్స్", logout:"లాగ్ అవుట్", home:"హోమ్", online:"ఆన్‌లైన్", offline:"ఆఫ్‌లైన్", pending:"పెండింగ్", conflicts:"విరుద్ధాలు", language:"భాష", search:"మాడ్యూల్‌ను కనుగొనండి" },
  hi: { dashboard:"डैशबोर्ड", modules:"मॉड्यूल", logout:"लॉग आउट", home:"होम", online:"ऑनलाइन", offline:"ऑफ़लाइन", pending:"लंबित", conflicts:"विवाद", language:"भाषा", search:"मॉड्यूल खोजें" },
};
let current = "en";
export function setLanguage(value) { current = words[value] ? value : "en"; document.documentElement.lang = current; localStorage.setItem("gaint_language", current); window.dispatchEvent(new Event("gaint:language")); }
export function getLanguage() { return words[current] ? current : "en"; }
export function restoreLanguage() { setLanguage(localStorage.getItem("gaint_language") || "en"); }
export function t(key) { return words[current]?.[key] || words.en[key] || key; }
