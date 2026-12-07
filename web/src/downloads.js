import { session } from "./session.js";

const MAX_BYTES = 20 * 1024 * 1024;
const TYPES = Object.freeze({
  zip: "application/zip", pdf: "application/pdf", csv: "text/csv", txt: "text/plain", json: "application/json",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp",
  mp4: "video/mp4", mp3: "audio/mpeg",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
});

export function documentType(filename, supplied = "") {
  if (typeof filename !== "string" || filename.length < 1 || filename.length > 180 || filename.trim() !== filename || filename.startsWith(".") || /[\p{Cc}\p{Cf}/\\<>:"|?*]/u.test(filename) || filename.includes("..")) throw new Error("Choose a safe document filename");
  const extension = filename.split(".").at(-1).toLowerCase();
  const expected = TYPES[extension];
  const mime = supplied.split(";", 1)[0].trim().toLowerCase();
  if (!expected || mime && mime !== "application/octet-stream" && mime !== expected) throw new Error("Document type does not match its filename");
  return expected;
}

function contentMatches(bytes, mime) {
  const starts = signature => signature.every((value, index) => bytes[index] === value);
  if (mime === "application/pdf") return starts([37, 80, 68, 70, 45]);
  if (mime === "image/png") return starts([137, 80, 78, 71, 13, 10, 26, 10]);
  if (mime === "image/jpeg") return starts([255, 216, 255]);
  if (mime === "image/webp") return starts([82, 73, 70, 70]) && [87, 69, 66, 80].every((value, index) => bytes[index + 8] === value);
  if (mime === "video/mp4") return bytes.length >= 12 && [102, 116, 121, 112].every((value, index) => bytes[index + 4] === value);
  if (mime === "audio/mpeg") return bytes.length >= 10 && starts([73, 68, 51]) && [2, 3, 4].includes(bytes[3]) && [6, 7, 8, 9].every(index => bytes[index] < 128) ||
    bytes.length >= 4 && bytes[0] === 255 && (bytes[1] & 224) === 224 && (bytes[1] & 24) !== 8 && (bytes[1] & 6) !== 0 && (bytes[2] & 240) !== 240 && (bytes[2] & 12) !== 12;
  if (mime === "application/zip" || mime.includes("openxmlformats")) return starts([80, 75, 3, 4]);
  return true;
}

function encode(bytes, encoder = globalThis.btoa) {
  if (!encoder) throw new Error("Document encoding is unavailable");
  const parts = [];
  for (let offset = 0; offset < bytes.length; offset += 8192) parts.push(String.fromCharCode(...bytes.subarray(offset, offset + 8192)));
  return encoder(parts.join(""));
}

/** Accept only an already-authorized API response Blob; no URL or bearer token crosses this bridge. */
export async function saveDownload(blob, filename, options = {}) {
  const platform = options.platform ?? globalThis.Capacitor;
  const native = platform?.isNativePlatform?.() === true;
  const plugin = platform?.Plugins?.AcademyDownloads;
  const share = options.action === "share";
  if (options.action != null && !["open", "share"].includes(options.action)) throw new Error("Unsupported document action");
  if (share && (!native || platform.getPlatform?.() !== "ios")) throw new Error("Native document sharing is unavailable on this platform");
  if (native && (!["android", "ios"].includes(platform.getPlatform?.()) || !plugin?.open)) throw new Error("Native document handling is unavailable on this platform");
  const getToken = options.getToken ?? (() => session?.getToken?.() ?? null);
  const expected = options.expectedToken ?? getToken();
  const assertSession = () => {
    if ((native || expected != null) && (!expected || getToken() !== expected)) throw new Error("Session changed before document could be opened. Download it again from the current session.");
  };
  assertSession();
  if (!blob || typeof blob.arrayBuffer !== "function" || !Number.isFinite(blob.size) || blob.size <= 0 || blob.size > MAX_BYTES) throw new Error("Document must be between 1 byte and 20 MB");
  const mimeType = documentType(filename, options.mimeType ?? blob.type ?? "");
  if (native && mimeType === "application/zip") throw new Error("ZIP downloads are available on the web only");
  const bytes = new Uint8Array(await blob.arrayBuffer());
  assertSession();
  if (bytes.byteLength !== blob.size || !contentMatches(bytes, mimeType)) throw new Error("Document content does not match its type");
  if (native) {
    return plugin.open({ filename, mimeType, base64: encode(bytes, options.encode ?? globalThis.btoa), ...(share ? { action: "share" } : {}) });
  }
  const doc = options.document ?? globalThis.document;
  const urls = options.URL ?? globalThis.URL;
  const schedule = options.schedule ?? globalThis.setTimeout;
  if (!doc?.createElement || !urls?.createObjectURL || !urls?.revokeObjectURL || !schedule) throw new Error("Document download is unavailable");
  const url = urls.createObjectURL(new Blob([bytes], { type: mimeType }));
  const anchor = doc.createElement("a");
  try {
    anchor.href = url; anchor.download = filename; anchor.rel = "noopener";
    doc.body?.appendChild(anchor); anchor.click();
  } finally {
    anchor.remove(); schedule(() => urls.revokeObjectURL(url), 60000);
  }
  return { downloaded: true, filename };
}

export const downloadFile = saveDownload;
