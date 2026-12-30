// The file list a sender announces: names, sizes and types, checked. Never the files.
const MAX_FILES = 100;

export function cleanFiles(v) {
  if (!Array.isArray(v) || !v.length || v.length > MAX_FILES) return null;
  const out = [];
  for (const f of v) {
    if (!f || typeof f !== "object") return null;
    const { name, size } = f; let type = f.type ?? "";
    if (typeof name !== "string" || !name || name.length > 255) return null;
    if (!Number.isSafeInteger(size) || size < 0) return null;
    if (typeof type !== "string" || type.length > 100) type = "";
    out.push(f.note === true && v.length === 1 ? { name, size, type, note: true } : { name, size, type }); // a note is text sent on its own
  }
  return out;
}
