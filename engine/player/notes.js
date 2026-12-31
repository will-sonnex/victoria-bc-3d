// A page that Safari kills can't say so. So it leaves crumbs as it goes: what it was doing, when, and how many bytes it held. The next start reads them, sends them once, and waits
// for a tap before it tries again, or Safari would load it over and over.
const KEY = `crumbs ${location.pathname}`;
const born = performance.now(), MB = (x) => Math.round(x / 1e5) / 10;
const held = { js: 0, gpu: 0, peak: 0, peakJs: 0 };
let run = null;
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
const write = () => { try { localStorage.setItem(KEY, JSON.stringify(run)); } catch { /* full, or not allowed */ } };

export const holds = (js = 0, gpu = 0) => { held.js += js; held.gpu += gpu; held.peak = Math.max(held.peak, held.js + held.gpu); held.peakJs = Math.max(held.peakJs, held.js); };
export const bytes = () => ({ js: MB(held.js), gpu: MB(held.gpu), peak: MB(held.peak), peakJs: MB(held.peakJs) });
// what it does now, or has just done
export function crumb(what) { if (!run) return; run.at.push([Math.round(performance.now() - born), what, MB(held.js), MB(held.gpu)]); if (run.at.length > 90) run.at.splice(40, 1); run.peak = MB(held.peak); write(); }
export const left = () => { if (run) { run.end = "began again"; write(); } };
export function broke(what) { if (!run || run.broke) return; run.broke = String(what).slice(0, 700); crumb("broke"); send(run); run.sent = true; write(); }
const send = (r) => fetch("/result", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "cartoon crumbs", ...r }), keepalive: true }).catch(() => {});

// Resolves when it may begin. load: where to say things
export async function begin(load) {
  const before = load.innerHTML;
  const last = read(), died = last && !last.end;
  if (died || last?.broke) {
    const [t, what, js, gpu] = last.at[last.at.length - 1] || [0, "nothing yet", 0, 0];
    if (died && !last.sent) { last.end = "died"; await Promise.race([send(last), new Promise((r) => setTimeout(r, 2500))]); last.sent = true; localStorage.setItem(KEY, JSON.stringify(last)); }
    load.innerHTML = `<h1>It stopped last time</h1><div></div><div class="ways"></div>`;
    load.children[1].textContent = `${last.broke ? `It said: ${last.broke.slice(0, 160)}\n` : ""}The last thing it did, after ${(t / 1000).toFixed(1)} seconds: ${what}.\nIt held ${Math.round(js + gpu)} MB by its own count, ${Math.round(last.peak || 0)} MB at the most.`;
    await new Promise((r) => { const b = document.createElement("button"); b.textContent = "Try again"; b.onclick = r; load.children[2].append(b); });
    load.innerHTML = before;
  }
  run = { way: location.search.slice(0, 80), when: new Date().toISOString().slice(0, 16), screen: [innerWidth, innerHeight, devicePixelRatio], browser: navigator.userAgent.slice(0, 140), at: [], peak: 0 };
  crumb("began");
  // leaving is not dying. Nor is being put away: Safari may drop a page nobody looks at
  addEventListener("pagehide", () => { run.end = "left"; write(); });
  addEventListener("pageshow", () => { delete run.end; write(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) run.end = "put away"; else delete run.end; write(); });
  addEventListener("error", (e) => broke(`${e.message} ${(e.filename || "").split("/").pop()}:${e.lineno}`));
  addEventListener("unhandledrejection", (e) => broke(e.reason?.stack || e.reason));
}
