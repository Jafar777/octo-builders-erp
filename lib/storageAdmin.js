// The System page's Storage tab (CEO change request #31): how much room the uploaded
// files and the database take, which files are still used by a record, and clean-up:
// downloading a folder as .zip, deleting files, and archiving old notifications and
// audit entries (downloaded as a file, then removed from the database).
import fsp from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { UPLOAD_ROOT, PUBLIC_PREFIX } from "@/lib/storage";

// Everything is stored under UPLOAD_ROOT/octabuilders/<folder>/...; files right in
// "octabuilders" (photos, CVs and site media from before folders) are the "_root" folder.
export const BASE = "octabuilders";
const baseDir = () => path.join(UPLOAD_ROOT, BASE);
export const ROOT_KEY = "_root";
const FOLDER_OK = /^[A-Za-z0-9_-]{1,64}$/;

async function walk(dir) {
  const out = [];
  let entries;
  try {
    entries = await fsp.readdir(dir, { withFileTypes: true, recursive: true });
  } catch (err) {
    if (err.code === "ENOENT") return out;
    throw err;
  }
  for (const e of entries) {
    if (!e.isFile() || e.name.endsWith(".part")) continue;
    const abs = path.join(e.parentPath ?? e.path, e.name);
    const st = await fsp.stat(abs).catch(() => null);
    if (st) out.push({ abs, size: st.size, mtime: st.mtimeMs });
  }
  return out;
}

// The files of one folder key (only that folder; "_root" = the loose files).
export async function folderFiles(key) {
  if (key === ROOT_KEY) {
    const entries = await fsp.readdir(baseDir(), { withFileTypes: true }).catch(() => []);
    const out = [];
    for (const e of entries) {
      if (!e.isFile() || e.name.endsWith(".part")) continue;
      const abs = path.join(baseDir(), e.name);
      const st = await fsp.stat(abs).catch(() => null);
      if (st) out.push({ abs, size: st.size, mtime: st.mtimeMs });
    }
    return out;
  }
  if (!FOLDER_OK.test(key || "")) return null;
  return walk(path.join(baseDir(), key));
}

export const relOf = (abs) => path.relative(UPLOAD_ROOT, abs).split(path.sep).join("/");
export const urlOf = (abs) => `${PUBLIC_PREFIX}/${relOf(abs)}`;

// A path from the client ("octabuilders/hr/x.pdf" or "/uploads/octabuilders/...") back
// to a file inside the uploads — or null.
export function safeUploadPath(rel) {
  const clean = String(rel || "").replace(/^\/?uploads\//, "").replace(/^\/+/, "");
  if (!clean.startsWith(`${BASE}/`)) return null;
  const abs = path.resolve(UPLOAD_ROOT, clean);
  return abs.startsWith(path.join(UPLOAD_ROOT, BASE) + path.sep) ? abs : null;
}

// Sizes: the disk, every upload folder and every database collection.
export async function storageSummary() {
  await connectDB();
  const db = mongoose.connection.db;
  const [disk, rootEntries] = await Promise.all([fsp.statfs(UPLOAD_ROOT).catch(() => fsp.statfs("/")).catch(() => null), fsp.readdir(baseDir(), { withFileTypes: true }).catch(() => [])]);
  const keys = [ROOT_KEY, ...rootEntries.filter((e) => e.isDirectory() && FOLDER_OK.test(e.name)).map((e) => e.name)];
  const folders = [];
  for (const key of keys) {
    const files = (await folderFiles(key)) || [];
    folders.push({ key, size: files.reduce((a, f) => a + f.size, 0), count: files.length, newest: files.reduce((a, f) => Math.max(a, f.mtime), 0) || null });
  }
  folders.sort((a, b) => b.size - a.size);

  const names = (await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name).filter((n) => !n.startsWith("system."));
  const collections = [];
  for (const name of names) {
    const [s] = await db
      .collection(name)
      .aggregate([{ $collStats: { storageStats: {} } }])
      .toArray()
      .catch(() => [null]);
    const st = s?.storageStats || {};
    collections.push({ name, size: (st.storageSize || 0) + (st.totalIndexSize || 0), data: st.size || 0, count: st.count || 0 });
  }
  collections.sort((a, b) => b.size - a.size);
  const stats = await db.stats();

  return {
    disk: disk ? { total: disk.blocks * disk.bsize, free: disk.bavail * disk.bsize, used: (disk.blocks - disk.bfree) * disk.bsize } : null,
    uploads: { size: folders.reduce((a, f) => a + f.size, 0), count: folders.reduce((a, f) => a + f.count, 0), folders },
    db: { size: (stats.storageSize || 0) + (stats.indexSize || 0), data: stats.dataSize || 0, collections },
  };
}

// Which of these files a record still points at: every collection is read once and
// searched for the file's stored path. (The database is a few MB; past 300 MB the check
// is skipped and every file shows as "unknown".)
export async function filesInUse(rels) {
  await connectDB();
  const db = mongoose.connection.db;
  const stats = await db.stats();
  if ((stats.dataSize || 0) > 300 * 1024 * 1024) return null;
  const names = (await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name).filter((n) => !n.startsWith("system."));
  const left = new Set(rels);
  const used = new Set();
  for (const name of names) {
    if (!left.size) break;
    for await (const doc of db.collection(name).find({})) {
      const text = JSON.stringify(doc);
      for (const rel of left) {
        if (text.includes(rel)) {
          used.add(rel);
          left.delete(rel);
        }
      }
      if (!left.size) break;
    }
  }
  return used;
}

// Old records that can go to an archive file.
//   notifications: already read, older than the cut-off
//   audit:         audit log entries older than the cut-off
export const ARCHIVE_KINDS = {
  notifications: { collection: "notifications", query: (before) => ({ read: true, createdAt: { $lt: before } }) },
  audit: { collection: "auditlogs", query: (before) => ({ createdAt: { $lt: before } }) },
};
export function archiveCutoff(months) {
  const m = Math.min(60, Math.max(1, Math.round(Number(months) || 6)));
  const d = new Date();
  d.setUTCMonth(d.getUTCMonth() - m);
  return { months: m, before: d };
}
export async function archiveCounts(months) {
  await connectDB();
  const db = mongoose.connection.db;
  const { before } = archiveCutoff(months);
  const out = {};
  for (const [k, v] of Object.entries(ARCHIVE_KINDS)) out[k] = await db.collection(v.collection).countDocuments(v.query(before));
  return out;
}
