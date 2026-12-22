// System → All data (CEO change request #48): every kind of record people work with in the
// system, to view, edit, add or delete from one place. The form is built from each
// model's own schema, so saving runs the same validation as the rest of the app.
//   - CEO (and the coder) only, as themselves (not while viewing as someone).
//   - Not here: what only the system or the programmer writes (audit log, error log,
//     sign-ins, codes, counters, change log, Excel imports, notifications, deleted items),
//     the coder's account and role, and secrets (codes, keys, authenticator data).
//   - Deleting moves the record to Deleted items (models/Trash, kind "record") for 30
//     days: it can be put back from this tab. Every change is written to the audit log.
import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { CODER_ROLE, isTopRole } from "@/lib/permissions";
import "@/models/Appraisal";
import "@/models/Asset";
import "@/models/AttendanceDevice";
import "@/models/AttendanceOverride";
import "@/models/BankLine";
import "@/models/Branch";
import "@/models/Budget";
import "@/models/Client";
import "@/models/ClientChange";
import "@/models/Conversation";
import "@/models/Correspondence";
import "@/models/Department";
import "@/models/DepartmentMerge";
import "@/models/FinanceEntry";
import "@/models/FundTransfer";
import "@/models/HrMonth";
import "@/models/Interaction";
import "@/models/Invoice";
import "@/models/JobTitle";
import "@/models/JournalEntry";
import "@/models/KpiResult";
import "@/models/Lead";
import "@/models/LeaveRequest";
import "@/models/ManagerRating";
import "@/models/Meeting";
import "@/models/Message";
import "@/models/OfficeItem";
import "@/models/OvertimeRequest";
import "@/models/PayrollRecord";
import "@/models/Project";
import "@/models/ProjectFile";
import "@/models/ProjectIntake";
import "@/models/ProjectTemplate";
import "@/models/PurchaseRequest";
import "@/models/Quotation";
import "@/models/RawPunch";
import "@/models/Recruitment";
import "@/models/Role";
import "@/models/SalaryHistory";
import "@/models/SalaryPayment";
import "@/models/SavedReport";
import "@/models/Service";
import "@/models/Setting";
import "@/models/SiteContent";
import "@/models/Supplier";
import "@/models/Task";
import "@/models/TaskActivity";
import "@/models/TrainingTask";
import "@/models/Trash";
import "@/models/User";
import "@/models/WorkProject";
import "@/models/WorkRequest";

// [model name, group]. The page's names for them are in lib/i18n/allDataTranslations.js.
export const DATA_SETS = [
  ["User", "people"],
  ["Role", "people"],
  ["Department", "people"],
  ["DepartmentMerge", "people"],
  ["Branch", "people"],
  ["JobTitle", "people"],
  ["RawPunch", "hr"],
  ["AttendanceOverride", "hr"],
  ["AttendanceDevice", "hr"],
  ["LeaveRequest", "hr"],
  ["OvertimeRequest", "hr"],
  ["SalaryHistory", "hr"],
  ["SalaryPayment", "hr"],
  ["PayrollRecord", "hr"],
  ["HrMonth", "hr"],
  ["KpiResult", "hr"],
  // TeamRating is left out on purpose: employees rate their manager anonymously and
  // nobody, the CEO included, may see or change those scores (lib/teamRatings).
  ["ManagerRating", "hr"],
  ["AppraisalCycle", "hr"],
  ["Appraisal", "hr"],
  ["JobOpening", "hr"],
  ["Candidate", "hr"],
  ["TrainingTask", "hr"],
  ["WorkProject", "work"],
  ["Task", "work"],
  ["TaskActivity", "work"],
  ["ProjectTemplate", "work"],
  ["ProjectFile", "work"],
  ["ProjectIntake", "work"],
  ["WorkRequest", "work"],
  ["ClientChange", "work"],
  ["OfficeItem", "office"],
  ["Correspondence", "office"],
  ["Interaction", "office"],
  ["Meeting", "office"],
  ["Conversation", "office"],
  ["Message", "office"],
  ["Client", "finance"],
  ["Supplier", "finance"],
  ["FinanceEntry", "finance"],
  ["Invoice", "finance"],
  ["JournalEntry", "finance"],
  ["FundTransfer", "finance"],
  ["Budget", "finance"],
  ["BankLine", "finance"],
  ["PurchaseRequest", "finance"],
  ["Lead", "finance"],
  ["Quotation", "finance"],
  ["Asset", "finance"],
  ["SavedReport", "finance"],
  ["Project", "website"],
  ["Service", "website"],
  ["SiteContent", "website"],
  ["Setting", "system"],
];
export const DATA_GROUPS = ["people", "hr", "work", "office", "finance", "website", "system"];

export const canManageAllData = (user) => Boolean(user?.isStaff && isTopRole(user.role) && !user.actingAs);

// Secrets are never shown or written here.
const SECRET = /(^|\.)(password\w*|otp\w*|totp\w*|mfa|mfaSecret|secret\w*|recovery\w*|token\w*|keyHash|sessions?|codeHash|hash)(\.|$)/i;
const SKIP = new Set(["_id", "__v", "createdAt", "updatedAt"]);

export function dataSet(name) {
  const entry = DATA_SETS.find(([n]) => n === name);
  if (!entry) return null;
  const Model = mongoose.models[name];
  return Model ? { name, group: entry[1], Model } : null;
}

// The coder's own account and role never show here.
export function hiddenFilter(name) {
  if (name === "User") return { role: { $ne: CODER_ROLE } };
  if (name === "Role") return { key: { $ne: CODER_ROLE } };
  return {};
}
export function isHiddenDoc(name, doc) {
  return (name === "User" && doc?.role === CODER_ROLE) || (name === "Role" && doc?.key === CODER_ROLE);
}

// One form field per schema path: { path, type, enum?, ref?, required }. type: string,
// number, boolean, date, ref, refs, strings, numbers, id, json.
export function fieldsOf(Model) {
  const fields = [];
  const covered = [];
  Model.schema.eachPath((path, type) => {
    if (SKIP.has(path) || SECRET.test(path)) return;
    // Inside an array of sub-documents: edited as part of the array.
    if (covered.some((c) => path.startsWith(`${c}.`))) return;
    const inst = type.instance;
    const f = { path, required: Boolean(type.isRequired) };
    if (inst === "String") {
      f.type = type.enumValues?.length ? "enum" : "string";
      if (f.type === "enum") f.enum = type.enumValues;
    } else if (inst === "Number") f.type = "number";
    else if (inst === "Boolean") f.type = "boolean";
    else if (inst === "Date") f.type = "date";
    else if (inst === "ObjectId" || inst === "ObjectID") {
      f.type = type.options?.ref ? "ref" : "id";
      if (type.options?.ref) f.ref = String(type.options.ref);
    } else if (inst === "Array") {
      const caster = type.caster || type.$embeddedSchemaType;
      const ci = caster?.instance;
      if (type.schema || !caster) {
        f.type = "json";
        covered.push(path);
      } else if (ci === "String") f.type = "strings";
      else if (ci === "Number") f.type = "numbers";
      else if ((ci === "ObjectId" || ci === "ObjectID") && caster.options?.ref) {
        f.type = "refs";
        f.ref = String(caster.options.ref);
      } else {
        f.type = "json";
        covered.push(path);
      }
    } else {
      // Mixed, Map, sub-document arrays and anything else: JSON.
      f.type = "json";
      covered.push(path);
    }
    fields.push(f);
  });
  return fields;
}

const get = (obj, path) => path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);

// One stored value as the form shows it (ids as strings, dates ISO).
export function showValue(f, v) {
  if (v === undefined || v === null) return f.type === "refs" || f.type === "strings" || f.type === "numbers" ? [] : null;
  if (f.type === "date") return new Date(v).toISOString();
  if (f.type === "ref" || f.type === "id") return String(v);
  if (f.type === "refs") return [].concat(v).map(String);
  if (f.type === "json" || Array.isArray(v)) return JSON.parse(JSON.stringify(v));
  return v;
}

// A record as the form shows it: { path: value }.
export function valuesOf(doc, fields) {
  return Object.fromEntries(fields.map((f) => [f.path, showValue(f, get(doc, f.path))]));
}

// Mongoose's save errors as the page's messages.
export function saveError(err) {
  if (err instanceof mongoose.Error.ValidationError) {
    const first = Object.values(err.errors)[0];
    return NextResponse.json({ error: "data_invalid", field: first?.path || "", message: first?.message || "" }, { status: 400 });
  }
  if (err?.code === 11000) return NextResponse.json({ error: "data_duplicate", field: Object.keys(err.keyValue || {})[0] || "" }, { status: 409 });
  if (err instanceof mongoose.Error.CastError) return NextResponse.json({ error: "data_invalid", field: err.path || "" }, { status: 400 });
  console.error("all data save", err);
  return NextResponse.json({ error: "server_error" }, { status: 500 });
}

// The form's values back into what the schema stores. Returns { set, error }.
export function parseValues(values, fields) {
  const set = {};
  for (const f of fields) {
    if (!(f.path in (values || {}))) continue;
    const v = values[f.path];
    const empty = v === null || v === undefined || v === "";
    try {
      if (f.type === "number") set[f.path] = empty ? null : Number(v);
      else if (f.type === "boolean") set[f.path] = Boolean(v);
      else if (f.type === "date") set[f.path] = empty ? null : new Date(v);
      else if (f.type === "ref" || f.type === "id") set[f.path] = empty ? null : new mongoose.Types.ObjectId(String(v));
      else if (f.type === "refs") set[f.path] = (Array.isArray(v) ? v : []).filter(Boolean).map((id) => new mongoose.Types.ObjectId(String(id)));
      else if (f.type === "strings") set[f.path] = (Array.isArray(v) ? v : String(v || "").split("\n")).map((s) => String(s).trim()).filter(Boolean);
      else if (f.type === "numbers") set[f.path] = (Array.isArray(v) ? v : String(v || "").split(/[\n,]/)).map(Number).filter(Number.isFinite);
      else if (f.type === "json") set[f.path] = typeof v === "string" ? (v.trim() ? JSON.parse(v) : null) : v;
      else set[f.path] = empty ? (f.type === "enum" ? undefined : "") : String(v);
    } catch {
      return { error: "data_invalid", field: f.path };
    }
    if (f.type === "number" && set[f.path] !== null && !Number.isFinite(set[f.path])) return { error: "data_invalid", field: f.path };
    if (f.type === "date" && set[f.path] && Number.isNaN(set[f.path].getTime())) return { error: "data_invalid", field: f.path };
  }
  return { set };
}

// A short name for a record in lists and pickers.
const LABEL_PATHS = ["number", "code", "name.ar", "name.en", "name", "displayName", "title.ar", "title.en", "title", "subject", "key", "email", "badgeId", "summary", "text", "date", "month", "from", "to", "time", "type", "status"];
export function labelOf(doc) {
  const parts = [];
  for (const p of LABEL_PATHS) {
    const v = get(doc, p);
    if (v === undefined || v === null || v === "" || typeof v === "object") continue;
    parts.push(p === "number" ? `#${v}` : String(v));
    if (parts.length === 2) break;
  }
  return (parts.join(" · ") || String(doc?._id || "")).slice(0, 140);
}

// The text search: the record's text fields contain it, or it is the record's id / number.
export function searchFilter(q, fields) {
  const text = String(q || "").trim().slice(0, 100);
  if (!text) return {};
  const or = [];
  const rx = new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  for (const f of fields) if (f.type === "string" || f.type === "enum" || f.type === "strings") or.push({ [f.path]: rx });
  if (mongoose.isValidObjectId(text) && /^[a-f0-9]{24}$/i.test(text)) or.push({ _id: new mongoose.Types.ObjectId(text) });
  const n = Number(text.replace(/^#/, ""));
  if (Number.isFinite(n)) for (const f of fields) if (f.type === "number") or.push({ [f.path]: n });
  return or.length ? { $or: or.slice(0, 40) } : { _id: null };
}

// Resolves ref ids to labels: { "<id>": "label" } for every ref in `docs`.
export async function refLabels(docs, fields) {
  const byModel = {};
  for (const f of fields) {
    if (f.type !== "ref" && f.type !== "refs") continue;
    for (const d of docs) {
      const v = get(d, f.path);
      for (const id of [].concat(v || [])) if (id) (byModel[f.ref] ||= new Set()).add(String(id));
    }
  }
  const out = {};
  for (const [name, ids] of Object.entries(byModel)) {
    const Model = mongoose.models[name];
    if (!Model) continue;
    const list = await Model.collection.find({ _id: { $in: [...ids].filter((i) => /^[a-f0-9]{24}$/i.test(i)).map((i) => new mongoose.Types.ObjectId(i)) } }).limit(2000).toArray();
    for (const d of list) out[String(d._id)] = labelOf(d);
  }
  return out;
}
