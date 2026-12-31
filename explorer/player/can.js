// Can this browser and this machine do it? It's asked before anything else, and whoever can't is told so in plain words. ?anyway tries all the same, ?still is for pictures.
const $ = (q) => document.querySelector(q), ask = new URLSearchParams(location.search);
// the end of it: a heading, what's the matter, and a button if there's something to do. Whatever comes after says nothing any more
let ended = false; export function sorry(title, text, button, go) {
  if (ended) return; ended = true; window.failed ||= title; document.body.classList.remove("ready"); $("#title").textContent = title; $("#about").textContent = text; $("#note").textContent = ""; $("#bar").hidden = true; if (button) { const b = document.createElement("button"); b.className = "big"; b.textContent = button; b.onclick = go; $("#load").append(b); }
}
export const over = () => ended;
const NEED = "Here you fly over Victoria, British Columbia, with its streets, houses and trees, all drawn in your browser. That’s too much for a phone or a tablet, so please open this page on your computer, in Chrome or Edge.";
export const safari = /^((?!chrome|chromium|crios|android|edg).)*safari/i.test(navigator.userAgent), touch = /iphone|ipad|ipod|android/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && /macintosh/i.test(navigator.userAgent) || matchMedia("(hover: none) and (pointer: coarse)").matches && !matchMedia("(any-pointer: fine)").matches;
// a page that's ended by the browser, mostly for its memory, says nothing. So it leaves a note while it runs, and takes it away when it goes by itself. For this tab only, and only if the page was loaded again: that's how a browser brings it back
const NOTE = "explorer open", read = (k) => { try { return sessionStorage.getItem(k); } catch { return null; } }, write = (k, v) => { try { v === null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch { /* not allowed: then it can't know */ } };
const quiet = ask.has("still") || ask.has("measure"), again = performance.getEntriesByType("navigation")[0]?.type === "reload", was = quiet || !again ? null : read(NOTE), age = was ? Date.now() - +was.split(" ")[0] : 1e12; export const fell = age < 6e5 ? +(was.split(" ")[1] || 0) + 1 : 0;
export const running = (on) => { if (!quiet) write(NOTE, on ? `${Date.now()} ${fell}` : null); };
export function check() {
  const c = document.createElement("canvas"), g = c.getContext("webgl2"); const X = g && g.getExtension("EXT_color_buffer_float"), big = g && g.getParameter(g.MAX_TEXTURE_SIZE) >= 4096; g?.getExtension("WEBGL_lose_context")?.loseContext();
  if (touch && !ask.has("anyway")) { sorry("This one needs a computer", NEED); /* the picture that a link to it shows, so that it’s something to look forward to */ const at = document.querySelector("meta[property='og:image']")?.content; if (at) { const i = new Image(); i.crossOrigin = "anonymous"; i.className = "card-picture"; i.alt = "The harbour, as it looks in there"; i.src = at; $("#title").before(i); } return; }
  if (!g) return sorry("This browser can't draw it", "It needs WebGL 2, which is switched off or missing here. A newer Chrome or Edge has it. If yours is new, look in its settings for “graphics acceleration”.");
  if (!X || !big || !window.OffscreenCanvas || !window.DecompressionStream || !window.Worker) return sorry("This browser is too old for it", "Please try a newer Chrome or Edge.");
  if (fell >= 2 && !ask.has("anyway")) return sorry("It stopped twice", "The browser has ended this page twice, most likely as it took too much memory. Close other tabs and windows, or try Chrome or Edge.", "Try again", () => { write(NOTE, null); location.reload(); });
  return true;
}
if (!check()) throw new Error(window.failed);
addEventListener("pagehide", () => running(false)); addEventListener("pageshow", (e) => { if (e.persisted) running(true); });
for (const n of ["error", "unhandledrejection"]) addEventListener(n, (e) => { if (!document.body.classList.contains("ready") && !quiet) sorry("It didn't start", `Something went wrong while loading (${String((e.reason || e.error || e).message || e.message || "no reason given").slice(0, 140)}).`, "Try again", () => location.reload()); });
