// Wording helpers for notification texts (lib/notify.js): dates, months, counts and
// reasons written properly in both languages.
import { dateFormat } from "./intlCache.js";
import { locale } from "./formatTime.js";

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const ISO_MONTH = /^\d{4}-\d{2}$/;

// "2026-12-23" → "23 Dec 2026" / "23 ديسمبر 2026" (anything else is left as it is).
export const day = (iso, lang) =>
  ISO_DAY.test(iso || "") ? dateFormat(locale(lang), { day: "numeric", month: lang === "ar" ? "long" : "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`)) : iso || "";

// "2026-12" → "December 2026" / "ديسمبر 2026".
export const month = (iso, lang) =>
  ISO_MONTH.test(iso || "") ? dateFormat(locale(lang), { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}-01T00:00:00Z`)) : iso || "";

// An instant on the office clock, in both languages (a param: notify() picks the language).
export function officeWhen(date, timeZone) {
  const text = (lang) =>
    dateFormat(locale(lang), { weekday: "long", day: "numeric", month: lang === "ar" ? "long" : "short", hour: "numeric", minute: "2-digit", timeZone }).format(new Date(date));
  return { ar: text("ar"), en: text("en") };
}

// Counted words: English one / many; Arabic one, two, 3–10, 11 and more.
const WORDS = {
  day: { en: ["day", "days"], ar: ["يوم واحد", "يومين", "أيام", "يوماً"] },
  hour: { en: ["hour", "hours"], ar: ["ساعة واحدة", "ساعتين", "ساعات", "ساعة"] },
  request: { en: ["request", "requests"], ar: ["طلب واحد", "طلبان", "طلبات", "طلباً"] },
  openTask: { en: ["open task", "open tasks"], ar: ["مهمة مفتوحة واحدة", "مهمتان مفتوحتان", "مهام مفتوحة", "مهمة مفتوحة"] },
};
export function count(value, word, lang) {
  const n = Math.round(Number(value) * 100) / 100;
  const w = WORDS[word][lang];
  if (lang === "en") return `${n} ${n === 1 ? w[0] : w[1]}`;
  if (n === 1) return w[0];
  if (n === 2) return w[1];
  const rest = n % 100;
  return `${n} ${Number.isInteger(n) && rest >= 3 && rest <= 10 ? w[2] : w[3]}`;
}

// " — the reason", or nothing when it isn't words (people type "." or "0" to get past it).
export const why = (reason, before = " — ") => (/\p{L}/u.test(String(reason || "")) ? `${before}${String(reason).trim()}` : "");

// Cut on purpose: shown with an ellipsis, so it doesn't read as the whole text.
export const cut = (text, max) => (String(text || "").length > max ? `${String(text).slice(0, max - 1).trimEnd()}…` : String(text || ""));

// { ar, en } params are resolved to the language of the text being written.
export function inLang(params, lang) {
  const out = {};
  for (const [k, v] of Object.entries(params)) {
    const two = v && typeof v === "object" && !Array.isArray(v) && ("ar" in v || "en" in v);
    out[k] = two ? v[lang] || v.en || v.ar || "" : v;
  }
  return out;
}
export const bilingual = (name, fallback = "") => ({ ar: name?.ar || name?.en || fallback, en: name?.en || name?.ar || fallback });
