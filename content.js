export const CONTENT_PATH = "content/site.json";
export const ASPECTS = { "16:9": [16, 9], "4:3": [4, 3], "1:1": [1, 1], "9:16": [9, 16] };
export const FORM_ID = /^[a-zA-Z0-9_-]{4,64}$/;
export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function webUrl(value) {
  if (typeof value !== "string") return "";
  const input = value.trim();
  if (/^https:\/\//i.test(input)) {
    try {
      const url = new URL(input);
      return url.username || url.password ? "" : url.href;
    } catch {
      return "";
    }
  }
  const relative = input.replace(/^\.\//, "");
  const path = relative.split(/[?#]/, 1)[0];
  if (/^[a-z0-9_][\w./%~-]*$/i.test(path) &&
      !path.split("/").some(part => part === "." || part === "..") &&
      !/%(?:2e|2f|5c)/i.test(path) && !/[\\\s]/.test(relative)) return relative;
  return "";
}

export function youtubeId(value) {
  const input = String(value || "").trim();
  if (/^[\w-]{11}$/.test(input)) return input;
  try {
    const url = new URL(input);
    if (url.protocol !== "https:") return "";
    const host = url.hostname.replace(/^www\./, "");
    const [, type, part] = url.pathname.split("/");
    let id;
    if (host === "youtu.be") id = type;
    if (["youtube.com", "m.youtube.com", "youtube-nocookie.com"].includes(host)) {
      if (type === "watch") id = url.searchParams.get("v");
      if (["embed", "shorts", "live"].includes(type)) id = part;
    }
    return /^[\w-]{11}$/.test(id || "") ? id : "";
  } catch {
    return "";
  }
}

export function demoUrl(value) {
  const source = String(value || "").trim();
  const iframeSrc = source.startsWith("<")
    ? source.match(/<iframe\b[^>]*?\ssrc\s*=\s*(?:"([^"]+)"|'([^']+)')/i)
    : null;
  const url = webUrl(iframeSrc ? (iframeSrc[1] || iframeSrc[2]).replaceAll("&amp;", "&") : source);
  if (!url) return "";
  if (!url.startsWith("https://")) return url;
  const { hostname, pathname } = new URL(url);
  if (hostname === "itch.io" || hostname.endsWith(".itch.io")) {
    return /^\/embed-upload\/\d+\/?$/.test(pathname) ? url : "";
  }
  return url;
}

export async function publicContent(base = "./") {
  const response = await fetch(base + CONTENT_PATH, { cache: "no-store" });
  if (!response.ok) throw new Error("The site content could not be loaded.");
  return response.json();
}

async function database() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("millennium-gaming-editor", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("drafts");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

export async function draftStorage(sitePath, value) {
  const db = await database();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("drafts", value === undefined ? "readonly" : "readwrite");
      const store = tx.objectStore("drafts");
      const key = new URL(sitePath, location.href).pathname;
      const request = value === undefined ? store.get(key) : store.put(value, key);
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
