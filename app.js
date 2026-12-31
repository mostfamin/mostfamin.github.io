'use strict';
const BOOKS = ['الكل', 'صحيح البخاري', 'صحيح مسلم', 'صحيح أبي داود', 'صحيح الترمذي', 'صحيح النسائي', 'صحيح ابن ماجه'];
const BOOK_NAMES = BOOKS.slice(1);
const LIMIT = 50;
let spg = 0;
const KEY = 'sahih.read.v1';
const DIAC = /[\u0610-\u061A\u064B-\u0655\u0670\u06D6-\u06ED\u0640]/g;
function norm(s) {
  return nz(s, false);
}
// single-pass normaliser: mode false = norm (ة→ه), true = mnorm (ة kept). Same output as the old regex chains.
function nz(s, keepTa) {
  let o = '', sp = true;
  for (let i = 0, n = s.length; i < n; i++) {
    let c = s.charCodeAt(i);
    if ((c >= 0x610 && c <= 0x61A) || (c >= 0x64B && c <= 0x655) || c === 0x670 || (c >= 0x6D6 && c <= 0x6ED) || c === 0x640) continue;
    if (c === 0x623 || c === 0x625 || c === 0x622) c = 0x627; else if (c === 0x649) c = 0x64A; else if (c === 0x629 && !keepTa) c = 0x647;
    if ((c >= 0x621 && c <= 0x64A) || (c >= 0x30 && c <= 0x39)) { o += String.fromCharCode(c); sp = false; }
    else if (!sp) { o += ' '; sp = true; }
  }
  return sp && o.length ? o.slice(0, -1) : o;
}
const snorm = (s) => norm(s).replace(/\u0624/g, '\u0648').replace(/\u0626/g, '\u064A');
const HAR = '[\\u0610-\\u061A\\u064B-\\u0655\\u0670]*';
const SAL = '\\u0635' + HAR + '\\u0644' + HAR + '[\\u0649\\u064A]' + HAR + '\\s+\\u0627' + HAR + '\\u0644' + HAR + '\\u0644' + HAR + '\\u0647' + HAR +
  '\\s+\\u0639' + HAR + '\\u0644' + HAR + '\\u064A' + HAR + '\\u0647' + HAR + '\\s+\\u0648' + HAR + '\\u0633' + HAR + '\\u0644' + HAR + '\\u0645' + HAR;
const TOKEN = new RegExp(SAL + '|\\{[^{}]*\\}|\\uFD3F[^\\uFD3E]*(?:\\uFD3E|$)|\\([^()]*\\)', 'g');
const TOKEN_NOPAREN = new RegExp(SAL + '|\\{[^{}]*\\}|\\uFD3F[^\\uFD3E]*(?:\\uFD3E|$)', 'g');
const VREF = /\[[\u0621-\u064A\u0671\u064B-\u0652 ]{1,24}: [\u0660-\u0669\-]{1,7}\]/g;
const parenIsVerse = (inner, book) => book.includes('الترمذي') || norm(inner) === 'الحمد';
const arDigits = '\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669';
// الأرقام: من ١٠٠٠ لـ٩٩٩٩ من غير فاصل، ومن ١٠٠٠٠ فطالع بفاصلة
const ar = (n) => {
  const s = String(n);
  const g = Math.abs(n) >= 10000 ? s.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : s;
  return g.replace(/[0-9]/g, (d) => arDigits[+d]);
};
const $ = (id) => document.getElementById(id);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

// ---- تثبيت التطبيق: بطاقة صغيرة تظهر مرة واحدة، وخطوات حسب نوع الجهاز ----
const IKEY = 'sahih.inst.v1';
let INST = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); INST = e; });
window.addEventListener('appinstalled', () => { instDone(); });
const instStandalone = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
function instHide() { const el = $('inst'); if (el) el.hidden = true; }
function instDone() { try { localStorage.setItem(IKEY, '1'); } catch (e) {} instHide(); }
const IIC = {
  dots: '<svg class="isti" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><g fill="currentColor"><circle cx="12" cy="5" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="12" cy="19" r="1.7"/></g></svg>',
  share: '<svg class="isti" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3"/><path d="M8.5 6.5L12 3l3.5 3.5"/><path d="M6 12H4.5A1.5 1.5 0 0 0 3 13.5v6A1.5 1.5 0 0 0 4.5 21h15a1.5 1.5 0 0 0 1.5-1.5v-6A1.5 1.5 0 0 0 19.5 12H18"/></svg>',
  plus: '<svg class="isti" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  dl: '<svg class="isti" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v11"/><path d="M8 10.5l4 4 4-4"/><path d="M4 20h16"/></svg>'
};
function instPlat() {
  const ua = navigator.userAgent;
  return {
    ios: /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
    android: /Android/.test(ua),
    safari: /Safari/.test(ua) && !/Chrome|CriOS|Edg|EdgiOS|OPR|Firefox|FxiOS|SamsungBrowser/.test(ua)
  };
}
function iosSteps() {
  return '<ol class="instl"><li>اضغط زر المشاركة ' + IIC.share + ' في شريط سفاري.</li><li>اختر ' + IIC.plus + ' «إضافة إلى الشاشة الرئيسية».</li><li>اضغط «إضافة».</li></ol>';
}
function instSteps() {
  const p = instPlat();
  if (p.ios) return (p.safari ? '' : '<p class="instn">التثبيت على آيفون من سفاري وحده. افتح الموقع في سفاري ثم:</p>') + iosSteps();
  if (p.android) return '<ol class="instl"><li>اضغط قائمة النقاط الثلاث ' + IIC.dots + ' في أعلى المتصفح.</li><li>اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».</li><li>اضغط «تثبيت».</li></ol>';
  return '<ol class="instl"><li>اضغط أيقونة التثبيت ' + IIC.dl + ' في شريط العنوان، أو قائمة ' + IIC.dots + ' ثم «تثبيت».</li><li>اضغط «تثبيت» في النافذة التي تظهر.</li></ol>';
}
function instForce() {
  const el = $('inst'); if (!el) return;
  el.hidden = false;
  $('instSteps').innerHTML = instSteps();
  $('instSteps').hidden = false;
  $('instGo').hidden = true;
}
function instShow() {
  if (instStandalone()) { instHide(); return; }
  let off = '';
  try { off = localStorage.getItem(IKEY) || ''; } catch (e) {}
  if (off === '1') { instHide(); return; }
  const el = $('inst'); if (el) el.hidden = false;
}

const NARRW = new Set(['قال','فقال','قالت','فقالت','قالا','فقالا','قالوا','فقالوا','قلت','فقلت','قلنا','فقلنا','يقول','فيقول','تقول','فتقول','قيل','فقيل','قال لي','فقال لي','قال له','فقال له','ذكر','فذكر','قالا','قالتا']);
const NARR_RE = /([\u0621-\u064A\u064B-\u0652\u0670\u0640]+)\s*:/g;
const stripH = (s) => s.replace(/[\u064B-\u0652\u0670\u0640]/g, '');
function rawiMark(h) {
  return h.replace(NARR_RE, (m, w) => (NARRW.has(stripH(w)) ? '<span class="rawi">' + m + '</span>' : m));
}
function renderMatn(matn, book, allowParen) {
  const re = allowParen === false ? TOKEN_NOPAREN : TOKEN;
  const parts = matn.split(re), marks = matn.match(re) || [];
  let out = '';
  for (let i = 0; i < parts.length; i++) {
    out += rawiMark(esc(parts[i]).replace(VREF, '<span class="vref">$&</span>'));
    if (i < marks.length) {
      const m = marks[i];
      if (m[0] === '{' || m[0] === '\uFD3F' || (m[0] === '(' && parenIsVerse(m.slice(1, -1), book))) out += '<span class="aya">' + esc(m) + '</span>';
      else if (m[0] === '(') out += renderMatn(m, book, false);
      else out += '<span class="sal">\uFDFA</span>';
    }
  }
  return out;
}

let WEAK = {};
// السند لا يُكتب في التطبيق: البطاقة تبدأ من أول المتن. lo = موضع بداية العرض داخل نص الصف.

// سطر حكم الإمام (قال أبو عيسى/أبو داود/ابن ماجه … هذا حديث…) ما يتعرضش في البطاقة.
// البيانات كما هي في data.gz؛ الحجب في العرض فقط، والبحث بيفضل على النص الكامل.
const IMAM_RE = /\u0642\u0627\u0644\s*(?:\u0627|\u0623)\u0628\u0648\s*(?:\u0639\u064A\u0633\u064A|\u062F\u0627\u0648\u062F|\u0627\u0628\u0646\s*\u0645\u0627\u062C\u0647)/g;
const GRADE_RE = /(\u0647\u0630\u0627 \u062D\u062F\u064A\u062B|\u062D\u062F\u064A\u062B \u062D\u0633\u0646|\u062D\u062F\u064A\u062B \u0635\u062D\u064A\u062D|\u062D\u062F\u064A\u062B \u063A\u0631\u064A\u0628|\u062D\u062F\u064A\u062B \u0636\u0639\u064A\u0641|\u062D\u062F\u064A\u062B \u0645\u0646\u0643\u0631|\u062D\u062F\u064A\u062B \u0645\u062E\u062A\u0635\u0631|\u062D\u062F\u064A\u062B \u0645\u0646\u0633\u0648\u062E|\u062D\u062F\u064A\u062B \u0646\u0628\u064A\u0644)/;
const IMAM_STOP = '.\u06D4\u061F!';
const IMAM_BREAK = ['\u0648\u0641\u064A \u0627\u0644\u0628\u0627\u0628', '\u0648\u0641\u064A \u0647\u0630\u0627 \u0627\u0644\u0628\u0627\u0628', '\u0648\u0642\u062F \u0631\u0648\u0649', '\u0648\u0642\u062F \u0631\u0648\u064A', '\u0648\u0631\u0648\u0649', '\u0648\u0631\u0648\u064A', '\u0648\u0631\u0648\u0627\u0647', '\u0631\u0648\u0627\u0647', '\u0631\u0648\u0627\u064A\u0629', '\u0648\u062D\u062F\u064A\u062B', '\u0642\u0627\u0644 ', '\u0648\u0642\u0627\u0644 ', '\u0648\u0647\u0630\u0627', '\u0648\u0633\u0623\u0644\u062A', '\u0633\u0623\u0644\u062A', '\u0648\u0633\u0645\u0639\u062A', '\u0633\u0645\u0639\u062A', '\u0648\u0639\u0646 ', '\u0639\u0646 \u0627\u0628\u0646'];
const IMAM_KEEP = ['\u0648\u0633\u0623\u0644\u062A', '\u0633\u0623\u0644\u062A', '\u0648\u0633\u0645\u0639\u062A', '\u0633\u0645\u0639\u062A', '\u0642\u0627\u0644 \u0639\u0644\u064A', '\u0642\u0627\u0644 \u0645\u062D\u0645\u062F', '\u0642\u0627\u0644 \u064A\u062D\u064A\u064A', '\u0642\u0627\u0644 \u0623\u062D\u0645\u062F', '\u0642\u0627\u0644 \u0625\u0633\u062D\u0642', '\u0642\u0627\u0644 \u0627\u0628\u0648 \u0639\u0628\u062F \u0627\u0644\u0644\u0647'];
function imamNorm(t) {
  const out = [], mp = [];
  for (let i = 0; i < t.length; i++) {
    let c = t.charCodeAt(i);
    if ((c >= 0x610 && c <= 0x61A) || (c >= 0x64B && c <= 0x655) || c === 0x670 || (c >= 0x6D6 && c <= 0x6ED) || c === 0x640 || (c >= 0x200B && c <= 0x200F) || c === 0x61C || c === 0xFEFF) continue;
    if (c === 0x623 || c === 0x625 || c === 0x622) c = 0x627; else if (c === 0x649) c = 0x64A; else if (c === 0x629) c = 0x647;
    out.push(String.fromCharCode(c)); mp.push(i);
  }
  return [out.join(''), mp];
}
function imamRanges(t) {
  const nm = imamNorm(t), n = nm[0], mp = nm[1], rs = [];
  const GR = new RegExp(GRADE_RE.source, 'g');
  let g;
  while ((g = GR.exec(n))) {
    // جملة الحكم بس: من آخر «قال أبو عيسى/داود/ابن ماجه» قبل العبارة، لنهاية عبارة الحكم
    let st = -1, m;
    IMAM_RE.lastIndex = 0;
    while ((m = IMAM_RE.exec(n)) && m.index < g.index) st = m.index;
    if (st < 0) continue;
    const between = n.slice(st, g.index);
    if (IMAM_STOP.indexOf('.') >= 0 && between.indexOf('.') >= 0) continue;
    let e = g.index + g[0].length;
    // بنكمّل شوية مؤهلات حكم وبنسيب أي محتوى جديد (وفي الباب، رواية تانية، قال فلان…)
    const tail = n.slice(e, e + 120);
    let cut = tail.length;
    IMAM_BREAK.forEach((w) => { const k = tail.indexOf(w); if (k >= 0 && k < cut) cut = k; });
    for (let k = 0; k < tail.length; k++) if (IMAM_STOP.indexOf(tail[k]) !== -1) { if (k < cut) cut = k + 1; break; }
    e += cut;
    const a = mp[st], b = e - 1 < mp.length ? mp[e - 1] + 1 : t.length;
    if (b > a) rs.push([a, b]);
  }
  rs.sort((x, y) => x[0] - y[0]);
  const out = [];
  rs.forEach(([a, b]) => { const last = out[out.length - 1]; if (last && a <= last[1]) last[1] = Math.max(last[1], b); else out.push([a, b]); });
  return out;
}
// بيرجّع [النص المنضّف, خريطة المواضع] — المسافات بتتلم بعد الحجب ومفيش سطر فاضي.
function imamStrip(t) {
  const rs = imamRanges(t);
  if (!rs.length) return [t, null];
  const keep = new Uint8Array(t.length).fill(1);
  rs.forEach(([a, b]) => { for (let k = a; k < b; k++) keep[k] = 0; });
  const PUNC = '.\u060C\u061B:\u061F!\u00BB';
  let out = '', sp = false;
  const map = new Int32Array(t.length + 1);
  for (let k = 0; k < t.length; k++) {
    if (!keep[k]) { map[k] = out.length; continue; }
    const ch = t[k];
    if (ch === ' ' || ch === '\u00A0' || ch === '\t') {
      let j = k + 1, nxt = '';
      while (j < t.length) { if (keep[j]) { nxt = t[j]; break; } j++; }
      if (sp || !out.length || (nxt && PUNC.indexOf(nxt) !== -1)) { map[k] = out.length; continue; }
      sp = true; map[k] = out.length; out += ' '; continue;
    }
    sp = false; map[k] = out.length; out += ch;
  }
  map[t.length] = out.length;
  let end = out.length;
  while (end > 0 && (out[end - 1] === ' ' || out[end - 1] === '\u00A0')) end--;
  let txt = out.slice(0, end);
  // لو الحجب خلّى آخر النص من غير نقطة، نضيفها عشان السطر يفضل طبيعي
  const last = rs[rs.length - 1];
  if (txt && last[1] >= t.replace(/\s+$/, '').length && '.\u060C\u061B!\u061F\u00BB'.indexOf(txt[txt.length - 1]) === -1) txt += '.';
  return [txt, map];
}
// v561: سطر الإسناد الباهت يُحذف من العرض (البيانات لا تُلمس) ويُبقى حكم الإمام وحده
const TAIL_AT = { 20030: 386 };
const CHAIN_W = ['\u062D\u062F\u062B\u0646\u0627', '\u062D\u062F\u062B\u0646\u064A', '\u0623\u062E\u0628\u0631\u0646\u0627', '\u0623\u062E\u0628\u0631\u0646\u064A', '\u0623\u0646\u0628\u0623\u0646\u0627'];
const DIAC_RE = /[\u0610-\u061A\u064B-\u0655\u0670\u06D6-\u06ED\u0640]/;
function stripMap(t) {
  let s = '', map = [];
  for (let i = 0; i < t.length; i++) { const ch = t[i]; if (DIAC_RE.test(ch)) continue; s += ch; map.push(i); }
  return [s, map];
}
// موضع بداية سطر إسناد باهت في آخر الصف: متن مكتمل ينتهي بنقطة ثم سلسلة «حدثنا/أخبرنا»
function chainCut(t) {
  const sm = stripMap(t), s = sm[0], map = sm[1];
  const ks = [];
  CHAIN_W.forEach((w) => { let p = 0; for (;;) { const q = s.indexOf(w, p); if (q < 0) break; ks.push(map[q]); p = q + 1; } });
  const cand = ks.filter((k) => k > 40).sort((a, b) => a - b);
  if (!cand.length) return -1;
  const k = cand[0];
  const p = map.indexOf(k);
  const st = s.slice(p), pre = s.slice(0, p);
  if (st.indexOf('\uFDFA') >= 0) return -1;
  if (st.indexOf('\u064A\u0627 \u0631\u0633\u0648\u0644') >= 0) return -1;
  if (st.indexOf('\u061F') >= 0) return -1;
  let cnt = 0; CHAIN_W.forEach((w) => { let q = 0; for (;;) { const z = st.indexOf(w, q); if (z < 0) break; cnt++; q = z + 1; } });
  if (cnt < 2) return -1;
  if (st.indexOf('\u0639\u0646') < 0) return -1;
  if ((pre.match(/[\u0621-\u064A]/g) || []).length < 150) return -1;
  if (!/[.\u00BB!\u061F]\s*$/.test(pre)) return -1;
  return k;
}
function rowCut(i, full) {
  const at = TAIL_AT[i];
  if (at && at < full.length) return at;
  return chainCut(full);
}
function imamRuling(seg) {
  const sm = stripMap(seg), st = sm[0], map = sm[1];
  const m = st.match(/\u0648\u0647\u0630\u0627 \u062D\u062F\u064A\u062B (?:\u0635\u062D\u064A\u062D|\u062D\u0633\u0646 \u0635\u062D\u064A\u062D|\u062D\u0633\u0646|\u0636\u0639\u064A\u0641|\u063A\u0631\u064A\u0628|\u0645\u0646\u0643\u0631)/);
  if (!m) return '';
  const a = map[m.index], b = m.index + m[0].length < map.length ? map[m.index + m[0].length - 1] + 1 : seg.length;
  return seg.slice(a, b).trim();
}
// v563: البادئة «وإني سمعت رسول الله ﷺ يقول» تبقى سودة؛ الأزرق يبدأ من أول كلمة في كلام النبي
function introEnd(t, a, b) {
  const seg = t.slice(a, b), sm = stripMap(seg), st = sm[0], map = sm[1];
  const re = /(?:[\u0648\u0641]?(?:[\u0623\u0625]?[\u0646\u064A]?|[\u0623\u0625]?[\u0646\u0647])\s*)*(?:\u0633\u0645\u0639\u062A|\u0633\u0645\u0639|\u0642\u0627\u0644|\u064A\u0642\u0648\u0644|\u0639\u0646|\u0623\u0646|\u0623\u0646\u0647)\s+(?:\u0631\u0633\u0648\u0644\s*\u0627\u0644\u0644\u0647|\u0627\u0644\u0646\u0628\u064A|\u0646\u0628\u064A\s*\u0627\u0644\u0644\u0647)\s*\uFDFA\s*(?:\u064A\u0642\u0648\u0644|\u0642\u0627\u0644|\u0623\u0646\u0647 \u0642\u0627\u0644)?/;
  const m = st.match(re);
  if (!m || m.index > 60) return a;
  const e = m.index + m[0].length;
  return e < map.length ? a + map[e] : b;
}
// كلام النبي ﷺ بعد «قال رسول الله ﷺ» أو «أن النبي ﷺ قال» … حتى أول انتقال لكلام راوٍ أو إمام
function prophetTail(t) {
  if (PZ_ON) return null;
  const sm = stripMap(t), st = sm[0], map = sm[1];
  const re = /(?:[\u0648\u0641]?(?:[\u0623\u0625]?[\u0646\u064A]?|[\u0623\u0625]?[\u0646\u0647])\s*)*(?:\u0633\u0645\u0639\u062A|\u0633\u0645\u0639|\u0642\u0627\u0644|\u064A\u0642\u0648\u0644|\u0639\u0646|\u0623\u0646|\u0623\u0646\u0647)\s+(?:\u0631\u0633\u0648\u0644\s*\u0627\u0644\u0644\u0647|\u0627\u0644\u0646\u0628\u064A|\u0646\u0628\u064A\s*\u0627\u0644\u0644\u0647)\s*\uFDFA\s*(?:\u064A\u0642\u0648\u0644|\u0642\u0627\u0644|\u0623\u0646\u0647 \u0642\u0627\u0644)?/g;
  let m, last = null;
  while ((m = re.exec(st))) last = m;
  if (!last) return null;
  const e = last.index + last[0].length;
  const a = e < map.length ? map[e] : t.length;
  if (a >= t.length) return null;
  // v565: الأزرق يقف عند أول انتقال من كلام النبي إلى راوٍ أو إمام
  const sm2 = stripMap(t.slice(a)), s2 = sm2[0], map2 = sm2[1];
  let end = t.length;
  const stop = (q) => { if (q >= 0) { const o = a + map2[q]; if (o < end) end = o; } };
  CHAIN_W.forEach((w) => stop(s2.indexOf(w)));
  ['\u0648\u0631\u0648\u0627\u0647', '\u0648\u0631\u0648\u0649', '\u0631\u0648\u0627\u0647', '\u0648\u0641\u064A \u0627\u0644\u0628\u0627\u0628', '\u0642\u0627\u0644 \u0623\u0628\u0648', '\u0642\u0627\u0644 \u0627\u0628\u0646', '\u0642\u0627\u0644 \u0627\u0644\u062a\u0631\u0645\u0630\u064A', '\u0642\u0627\u0644 \u0627\u0644\u0646\u0633\u0627\u0626\u064A', '\u0642\u0627\u0644 \u0627\u0628\u0646 \u0645\u0627\u062C\u0647', '\u0642\u0644\u062A', '\u0642\u0644\u0646\u0627', '\u0642\u0627\u0644\u062A', '\u0642\u0627\u0644\u0648\u0627'].forEach((w) => stop(s2.indexOf(w)));
  // «عن فلان» بعد نهاية جملة = انتقال لسند
  const re2 = /(?:[.\u00BB!]\s*|^)\u0639\u0646\s+[\u0621-\u064A]{3,}/g;
  let m2;
  while ((m2 = re2.exec(s2))) { stop(m2.index + (m2[0].length - m2[0].replace(/^[.\u00BB!\s]+/, '').length)); break; }
  return end > a ? [a, end] : null;
}
// v566: طبقة حدود كلام النبي ﷺ (pbounds.js) — عرض فقط، النص الأصلي ما يتلمسش
function pSegs(i) { const b = (typeof PBOUNDS !== 'undefined' && PBOUNDS) ? PBOUNDS[i] : null; return (b && b.length) ? b : null; }
function wrapPz(html, raw) {
  const t = raw.trim();
  const m = t.match(/[.\u061F!\u060C\s]*$/);
  const tail = m ? m[0] : '';
  const core = t.slice(0, t.length - tail.length);
  let h = html, ht = h.replace(/\s+$/, '');
  const cut = h.length - ht.length + tail.length;
  if (cut > 0) h = h.slice(0, h.length - cut);
  const q1 = core.charAt(0) === '\u00AB' || core.charAt(0) === '"';
  const q2 = core.charAt(core.length - 1) === '\u00BB' || core.charAt(core.length - 1) === '"';
  const open = q1 ? '' : '\u00AB', close = q2 ? '' : '\u00BB';
  return '<span class="pq pz">' + open + h + close + '</span>' + tail;
}
let PZ_ON = false;
function matnHTML(i, from, to) {
  const segs = pSegs(i);
  if (!segs) return renderRow(i, from, to);
  const full = rows[i][0];
  let lo = from === undefined ? 0 : from;
  // v682: نفس الحكاية لبداية المتن — ISNAD كان بيتخطى للصفوف اللي ليها حدود كلام النبي ﷺ
  if (from === undefined && typeof ISNAD !== 'undefined' && ISNAD[i] > lo) lo = ISNAD[i];
  // v678: الصفوف اللي ليها حدود كلام النبي ﷺ كانت بتتخطى ISNADEND، فتعليق الإمام كان بيفضل ظاهر
  let hi = to === undefined ? full.length : to;
  if (to === undefined && typeof ISNADEND !== 'undefined' && ISNADEND[i] && ISNADEND[i] < hi) hi = ISNADEND[i];
  // v596: حدود كلام النبي ﷺ تتقص على المدى المعروض بدل ما تتشال بالكامل،
  // عشان صفوف المتن اللي كله في قوس واحد يبان فيها الأزرق زي باقي الأحاديث.
  const use = segs.map(([a, b]) => [Math.max(a, lo), Math.min(b, hi)]).filter(([a, b]) => b - a > 2);
  if (!use.length) return renderRow(i, from, to);
  let out = '', prev = lo;
  const was = PZ_ON;
  PZ_ON = true;
  try {
    for (const [a, b] of use) {
      if (a > prev) out += renderRow(i, prev, a);
      out += wrapPz(renderRow(i, a, b), full.slice(a, b));
      prev = b;
    }
    if (prev < hi) out += renderRow(i, prev, hi);
  } finally { PZ_ON = was; }
  return out;
}
function renderRow(i, from, to) {
  const full = rows[i][0], b = rows[i][1];
  let lo = from === undefined ? safeCut(full) : from;
  if (from === undefined && typeof ISNAD !== 'undefined' && ISNAD[i] > lo) lo = ISNAD[i];
  let hi = to === undefined ? full.length : to;
  if (to === undefined && typeof ISNADEND !== 'undefined' && ISNADEND[i] && ISNADEND[i] < hi) hi = ISNADEND[i];
  let ruling = '';
  if (to === undefined) { const cut = rowCut(i, full); if (cut > lo && cut < hi) { ruling = imamRuling(full.slice(cut, hi)); hi = cut; } }
  const raw = (lo > 0 || hi < full.length) ? full.slice(lo, hi) : full;
  const st = imamStrip(raw);
  const t = st[0].trim() ? st[0] : raw, mp = st[0].trim() ? st[1] : null;
  const RL = ruling ? ' <span class="takh">' + esc(ruling) + '</span>' : '';
  const w = [];
  (WEAK[i] || []).forEach(([x, y]) => {
    const a = Math.max(0, x - lo), z = Math.min(raw.length, y - lo);
    if (z <= a) return;
    if (!mp) { w.push([a, z]); return; }
    const a2 = mp[a], z2 = z - 1 < raw.length ? mp[z - 1] + 1 : t.length;
    if (z2 > a2) w.push([a2, z2]);
  });
  // q = كلام النبي ﷺ بين «» أو "" (من غير العلامتين نفسهم)، qp = الأقواس
  const q = [], qp = [];
  { const re = /"[^"]*"/g; let m; while ((m = re.exec(t))) { if (m[0].length > 2) q.push([m.index + 1, m.index + m[0].length - 1]); } }
  { const re3 = /\u00AB[^\u00AB\u00BB]*\u00BB/g; let m3; while ((m3 = re3.exec(t))) { if (m3[0].length > 2 && !narrQuote(m3[0].slice(1, -1))) q.push([m3.index + 1, m3.index + m3[0].length - 1]); } }
  { const re2 = /\([^()]*\)/g; let m2; while ((m2 = re2.exec(t))) qp.push([m2.index, m2.index + m2[0].length]); }
  for (let k = 0; k < q.length; k++) { const s0 = introEnd(t, q[k][0], q[k][1]); if (s0 > q[k][0]) q[k] = [s0, q[k][1]]; }
  const pt = prophetTail(t); if (pt) q.push(pt);
  const allq = q.concat(qp);
  if (!w.length && !allq.length) return renderMatn(t, b) + RL;
  const cuts = new Set([0, t.length]);
  w.forEach(([x, y]) => { cuts.add(x); cuts.add(y); }); allq.forEach(([x, y]) => { cuts.add(x); cuts.add(y); });
  const c = Array.from(cuts).filter((x) => x >= 0 && x <= t.length).sort((x, y) => x - y);
  let out = '';
  for (let k = 0; k < c.length - 1; k++) {
    const x = c[k], y = c[k + 1];
    let h = renderMatn(t.slice(x, y), b);
    if (w.some(([a1, b1]) => x >= a1 && y <= b1)) h = '<span class="weak">' + h + '</span>';
    if (q.some(([a1, b1]) => x >= a1 && y <= b1)) h = '<span class="pq">' + h + '</span>';
    else if (qp.some(([a1, b1]) => x >= a1 && y <= b1)) h = '<b class="par">' + h + '</b>';
    out += h;
  }
  return out + RL;
}
let INDEX = [], bk = -1, sc = -1, pg = 0;
const PAGE = 30;
let rows = [], idx = [], sidx = [], bits = null, nbytes = 0, HID = new Set(), ALIAS = {}, ALT = new Set(), RB = null;
let JSTR = '', JOFF = null; // v675: نص البحث كله في سلسلة واحدة — البحث بمسحة أصلية بدل ٣١٬٧٨٤ لفة JS
let STORE_OK = false, bitsDirty = false; // لا كتابة على التخزين قبل اكتمال كل البيانات
let GRP = [], gOf = [];
let sel = new Set(), persisted = false;
const isBit = (i) => (bits[i >> 3] & (1 << (i & 7))) !== 0;
function encode() { let b = ''; for (let i = 0; i < bits.length; i++) b += String.fromCharCode(bits[i]); return btoa(b); }
function decode(code) {
  const o = new Uint8Array(nbytes);
  try { const b = atob(code); for (let i = 0; i < Math.min(b.length, nbytes); i++) o[i] = b.charCodeAt(i); } catch (e) {}
  return o;
}
// Returns the progress bytes only for a complete, well-formed code; null otherwise.
function readCode(code) {
  code = String(code || '').replace(/\s+/g, '');
  if (code.slice(0, 4) !== 'HR1:') return null;
  const s = code.slice(4);
  if (!s || !/^[A-Za-z0-9+/]+={0,2}$/.test(s)) return null;
  let b;
  try { b = atob(s); } catch (e) { return null; }
  if (b.length < nbytes) return null;
  const o = new Uint8Array(nbytes);
  for (let i = 0; i < nbytes; i++) o[i] = b.charCodeAt(i);
  return o;
}
function save() {
  if (!STORE_OK) return;
  try { localStorage.setItem(KEY, encode()); $('psave').textContent = 'محفوظ على الجهاز.'; }
  catch (e) { $('psave').textContent = 'تعذّر الحفظ على الجهاز: ' + e.message; }
}

// ---- data loading: network (with retries + mirrors) ----
// the old private IndexedDB copy was removed (the service worker cache already serves the files offline); drop any leftover database once
try { indexedDB.deleteDatabase('sahih-data'); } catch (e) {}
async function tryFetch(url, ms, opts, prog) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, Object.assign({ signal: c.signal }, opts || {}));
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const total = +(r.headers.get('content-length') || 0);
    if (!prog || !total || !r.body || !r.body.getReader) return await r.arrayBuffer();
    const rd = r.body.getReader(), chunks = []; let got = 0, last = 0;
    for (;;) {
      const s = await rd.read(); if (s.done) break;
      chunks.push(s.value); got += s.value.length;
      const now = Date.now();
      if (now - last > 300) { last = now; prog(got, total); }
    }
    const out = new Uint8Array(got); let o = 0;
    for (const ch of chunks) { out.set(ch, o); o += ch.length; }
    prog(got, total);
    return out.buffer;
  }
  finally { clearTimeout(t); }
}
// v965: تقدّم إجمالي على مستوى الأجزاء — النسبة كانت بترجع لصفر مع كل ملف (٨ مرات في الإقلاع)
let LOADN = 0, LOADED = 0, FULL = false, fullEnsure = null;
const loadPct = () => (LOADN ? Math.min(99, Math.round((LOADED * 100) / LOADN)) : 0);
function loadTick() { const el = document.getElementById('fact'); if (el && TOTAL) el.textContent = 'بيجهّز… ' + ar(loadPct()) + '٪'; }
function showLoad() { loadTick(); }
const MIRRORS = ['https://raw.githubusercontent.com/mostfamin/mostfamin.github.io/main/', 'https://cdn.jsdelivr.net/gh/mostfamin/mostfamin.github.io@main/'];
const isGz = (b) => { const u = new Uint8Array(b); if (u.length < 18 || u[0] !== 0x1f || u[1] !== 0x8b) throw new Error('bad file'); return b; };
const asJson = (b) => JSON.parse(new TextDecoder().decode(b));
let TOTAL = 0;
// conv(buffer) validates and converts (throws when the file is bad). Network first (the service worker answers from its cache when offline), then the mirrors.
async function getFile(name, conv) {
  const plan = [[name, {}], [name, { cache: 'reload' }], [MIRRORS[0] + name, {}], [MIRRORS[1] + name, {}]];
  const prog = name === 'data.gz' || /^d\d+\.gz$/.test(name) ? showLoad : null;
  let err = null;
  for (const [u, o] of plan) {
    try { return conv(await tryFetch(u, 45000, o, prog)); } catch (e) { err = e; }
  }
  throw err || new Error('load failed');
}
async function gunzipJson(buf) {
  if (typeof DecompressionStream === 'undefined') throw new Error('متصفحك قديم ولا يدعم فك ضغط البيانات. حدّث المتصفح أو افتح التطبيق من سفاري/كروم الحديث.');
  const s = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
  return JSON.parse(await new Response(s).text());
}
async function loadCore() {
  // v900: hidden.json بيتجاب دايمًا طازج — نسخة قديمة في الكاش كانت بتخلّي الأحاديث المخفية ترجع تظهر في الفهرس
  const hd = await getFile('hidden.json?t=' + Date.now(), asJson).catch(() => null);
  if (hd) {
    HID = new Set(hd);
    // v900: لو الفهرس الجماعي اتبنى قبل تحميل المخفي، نعيد بناءه بالمجموعة الجديدة
    if (typeof NARR !== 'undefined' && NARR && typeof buildNarr === 'function') { try { buildNarr(NARR); } catch (e) {} }
  }
}
async function loadExtra() {
  const [ix, wk, al, a2, rb] = await Promise.all([getFile('index.json', asJson).catch(() => null), getFile('weak.json', asJson).catch(() => null), getFile('alias.json', asJson).catch(() => null), getFile('alt.json', asJson).catch(() => null), getFile('rebuild1.json', asJson).catch(() => null)]);
  if (Array.isArray(a2)) ALT = new Set(a2);
  if (Array.isArray(rb)) RB = rb;
  if (ix) { INDEX = ix; INDEX.forEach((b) => b.secs.forEach((x) => { x[1] = x[1].filter((r) => !HID.has(r)); })); }
  if (wk) WEAK = wk;
  if (al) al.forEach((p) => { if (p && typeof p[0] === 'string' && Array.isArray(p[1])) ALIAS[p[0]] = p[1]; });
}
async function loadSmall() {
  await loadCore();
  await loadExtra();
}
// البيانات مقسّمة على أجزاء: نعرض الجزء الأول فورًا (مع الفهرس والملف المخفي فقط)، والباقي يُحمّل في الخلفية
async function loadParts(onPartial, onFull) {
  const manP = getFile('dman.json', asJson);
  const coreP = loadCore();
  const p0P = getFile('d0.gz', isGz);
  p0P.catch(() => {});
  const man = await manP;
  if (!man || !Array.isArray(man.parts) || !man.parts.length || !man.total) throw new Error('manifest');
  // v573: تحقق من مطابقة الأجزاء للمانيفست قبل العرض — جزء ناقص أو قديم كان بيدخل صفوف فاضية من غير ما حد ياخد باله
  if (man.parts.reduce((s, p) => s + (p.n || 0), 0) !== man.total) throw new Error('manifest-total');
  TOTAL = man.total; LOADN = man.parts.length; LOADED = 0;
  const all = new Array(TOTAL);
  const fill = async (p) => { const a = await gunzipJson(await getFile(p.f, isGz)); if (!Array.isArray(a) || a.length !== p.n) throw new Error('part'); for (let j = 0; j < a.length; j++) all[p.s + j] = a[j]; };
  const p0 = man.parts[0];
  const a0 = await gunzipJson(p0.f === 'd0.gz' ? await p0P : await getFile(p0.f, isGz));
  if (!Array.isArray(a0) || a0.length !== p0.n) throw new Error('part');
  for (let j = 0; j < a0.length; j++) all[p0.s + j] = a0[j];
  await coreP;
  onPartial(all.slice(0, p0.s + p0.n));
  LOADED = 1; loadTick();
  // v965: الشاشة الأولى بالجزء الأول بس. الباقي بيبدأ بعد ما الشاشة تظهر (١٫٢ ثانية) أو أول ما البحث يحتاجه،
  // وما بيمنعش الشاشة من إنها تكون جاهزة للاستخدام.
  const rest = async () => {
    const bufs = man.parts.slice(1).map((p) => getFile(p.f, isGz));
    bufs.forEach((b) => { b.catch(() => {}); });
    const ex = loadExtra();
    for (let k = 0; k < bufs.length; k++) {
      const p = man.parts[k + 1];
      const a = await gunzipJson(await bufs[k]);
      if (!Array.isArray(a) || a.length !== p.n) throw new Error('part');
      for (let j = 0; j < a.length; j++) all[p.s + j] = a[j];
      LOADED = k + 2; loadTick();
      await new Promise((r) => setTimeout(r, 0));
    }
    await ex;
    onFull(all.slice(0, TOTAL));
  };
  let started = false;
  const restP = new Promise((res, rej) => {
    fullEnsure = () => { if (!started) { started = true; rest().then(res, rej); } return restP; };
  });
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  setTimeout(() => { try { fullEnsure && fullEnsure(); } catch (e) {} }, 1200);
  await restP;
}
async function loadData() {
  const small = loadSmall();
  const buf = await getFile('data.gz', isGz);
  await small;
  const d = await gunzipJson(buf);
  TOTAL = 0;
  return d;
}

function stats() {
  const tot = BOOK_NAMES.map(() => 0), rd = BOOK_NAMES.map(() => 0);
  let all = 0;
  for (let i = 0; i < rows.length; i++) {
    if (HID.has(i)) continue;
    const r = isBit(i); if (r) all++;
    for (let b = 0; b < BOOK_NAMES.length; b++) if (rows[i][1].includes(BOOK_NAMES[b])) { tot[b]++; if (r) rd[b]++; }
  }
  return { tot, rd, all };
}
const COLORS = ['#e53935', '#1e88e5', '#43a047', '#fb8c00', '#8e24aa', '#00acc1'];
function arc(cx, cy, r, a0, a1) {
  const p = (a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const [x0, y0] = p(a0), [x1, y1] = p(a1);
  return 'M' + cx + ' ' + cy + 'L' + x0 + ' ' + y0 + 'A' + r + ' ' + r + ' 0 ' + (a1 - a0 > Math.PI ? 1 : 0) + ' 1 ' + x1 + ' ' + y1 + 'Z';
}
function renderCharts(s) {
  const total = rows.length - HID.size, pct = total ? s.all / total : 0;
  // 1. donut
  const R = 54, C = 2 * Math.PI * R;
  const donut = '<div class="chart"><h4>نسبة المقروء من الكل</h4><svg viewBox="0 0 160 160" class="donut" role="img" aria-label="نسبة المقروء"><circle cx="80" cy="80" r="' + R + '" fill="none" stroke="#e6dfda" stroke-width="22"/><circle cx="80" cy="80" r="' + R + '" fill="none" stroke="url(#g1)" stroke-width="22" stroke-dasharray="' + (C * pct) + ' ' + C + '" transform="rotate(-90 80 80)" stroke-linecap="butt"/><defs><linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#43a047"/><stop offset="1" stop-color="#00acc1"/></linearGradient></defs><text x="80" y="78" text-anchor="middle" font-size="26" font-weight="700" fill="#2b2220">' + ar(Math.round(pct * 1000) / 10) + '٪</text><text x="80" y="100" text-anchor="middle" font-size="11" fill="#5b4f4b">' + ar(s.all) + ' من ' + ar(total) + '</text></svg></div>';
  // 2. bars per book: hadiths read in each book
  const BW = 300, BH = 190, bw = 34, gap = (BW - 6 * bw) / 7, maxR = Math.max.apply(null, s.rd) || 1;
  let bars = '';
  BOOK_NAMES.forEach((n, b) => {
    const x = gap + b * (bw + gap), hr = 130 * s.rd[b] / maxR, y0 = 150;
    bars += '<rect x="' + (BW - x - bw) + '" y="' + (y0 - hr) + '" width="' + bw + '" height="' + hr + '" rx="4" fill="' + COLORS[b] + '"/>' +
      '<text x="' + (BW - x - bw / 2) + '" y="' + (y0 - hr - 4) + '" text-anchor="middle" font-size="9" fill="#5b4f4b">' + ar(s.rd[b]) + '</text>' +
      '<text x="' + (BW - x - bw / 2) + '" y="166" text-anchor="middle" font-size="9" fill="#2b2220">' + n.replace('صحيح ', '') + '</text>';
  });
  const barch = '<div class="chart"><h4>المقروء من كل كتاب (عدد الأحاديث)</h4><svg viewBox="0 0 ' + BW + ' ' + BH + '" class="bars" role="img" aria-label="أعمدة الكتب">' + bars + '</svg></div>';
  // 3. pie share of reads
  const sumRd = s.rd.reduce((a, v) => a + v, 0);
  let pie = '', a0 = -Math.PI / 2;
  if (sumRd) {
    s.rd.forEach((v, b) => { if (!v) return; const a1 = a0 + 2 * Math.PI * v / sumRd;
      pie += v === sumRd ? '<circle cx="80" cy="80" r="70" fill="' + COLORS[b] + '"/>' : '<path d="' + arc(80, 80, 70, a0, a1) + '" fill="' + COLORS[b] + '" stroke="#fff" stroke-width="1.5"/>'; a0 = a1; });
  } else pie = '<circle cx="80" cy="80" r="70" fill="#e6dfda"/>';
  const legend = BOOK_NAMES.map((n, b) => '<li><i style="background:' + COLORS[b] + '"></i>' + n + ' <b>' + ar(sumRd ? Math.round(1000 * s.rd[b] / sumRd) / 10 : 0) + '٪</b></li>').join('');
  const piech = '<div class="chart"><h4>توزيع قراءتك على الكتب</h4><svg viewBox="0 0 160 160" class="donut" role="img" aria-label="توزيع القراءة">' + pie + '</svg><div class="lrow"><ul class="legend">' + legend + '</ul><img class="lgc" src="logo.webp" alt="" width="104" height="116" loading="lazy" decoding="async"></div></div>';
  // 4. horizontal progress per book
  const hb = BOOK_NAMES.map((n, b) => { const p = s.tot[b] ? 100 * s.rd[b] / s.tot[b] : 0;
    return '<div class="hrow"><span class="hn">' + n + '</span><span class="htrack"><span style="width:' + p + '%;background:' + COLORS[b] + '"></span></span><span class="hp">' + ar(Math.round(p * 10) / 10) + '٪</span></div>'; }).join('');
  $('charts').innerHTML = donut + piech + barch + '<div class="chart"><h4>نسبة إنجاز كل كتاب</h4>' + hb + '</div>';
}
function renderProgress() {
  if ($('statsView').hidden) return;
  const s = stats();
  renderCharts(s);
  $('ph').textContent = 'تقدّم القراءة: ' + ar(s.all) + ' حديثًا مقروءًا';
  $('plist').innerHTML = BOOK_NAMES.map((n, b) =>
    '<li><span class="pname">' + n + '</span><span>قرأت ' + ar(s.rd[b]) + ' من ' + ar(s.tot[b]) + '، باقي ' + ar(s.tot[b] - s.rd[b]) +
    '</span><span class="pbar"><span style="width:' + (s.tot[b] ? 100 * s.rd[b] / s.tot[b] : 0) + '%"></span></span></li>').join('');
  $('code').value = 'HR1:' + encode();
}

// ---- ترتيب تشابه المتن: display order only (no merging). Similar matns come out next to each other. ----
const SIMSTOP = new Set('قال يقول رسول الله صلي عليه وسلم ان انه عن في ما كان علي او ثم لا هو هذا من بن ابن عند له به فيه الذي كل اذا بين قد يا'.split(' '));
const simTok = (i) => { const o = new Set(); idx[i].split(' ').forEach((w) => { w = w.replace(/^[وف]/, '').replace(/^[بلك](?=ال)/, '').replace(/^ال/, ''); if (w.length > 1 && !SIMSTOP.has(w)) o.add(w); }); return o; };
function simOrder(res) {
  const n = res.length; if (n < 2) return res;
  const T = res.map((i) => simTok(repOf(i))), post = new Map();
  T.forEach((st, k) => st.forEach((w) => { let l = post.get(w); if (!l) post.set(w, l = []); l.push(k); }));
  const used = new Array(n).fill(false), out = [];
  for (let k = 0; k < n; k++) {
    if (used[k]) continue;
    used[k] = true; out.push(res[k]);
    const sc = new Map();
    T[k].forEach((w) => { const l = post.get(w); if (l.length > 300) return; l.forEach((m) => { if (!used[m]) sc.set(m, (sc.get(m) || 0) + 1); }); });
    const near = [];
    sc.forEach((c, m) => { const sim = c / Math.sqrt(T[k].size * T[m].size); if (c >= 3 && sim >= 0.45) near.push([m, sim]); });
    near.sort((x, y) => y[1] - x[1] || x[0] - y[0]).forEach(([m]) => { used[m] = true; out.push(res[m]); });
  }
  return out;
}
// soft highlight of the searched word in the results list: DOM text nodes are split into <mark> pieces (never innerHTML), ranges map back to the original characters incl. diacritics
const HDIAC = /[\u0610-\u061A\u064B-\u0655\u0670\u06D6-\u06ED\u0640]/;
function hlApply(root, phrase, exact) {
  if (!phrase) return;
  root.querySelectorAll('.matn').forEach((p) => {
    const nodes = [], w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    let n, T = '';
    while ((n = w.nextNode())) { if (n.parentNode.closest('.num,.jb')) continue; nodes.push([n, T.length]); T += n.data; }
    let N = '', st = [], en = [];
    for (let k = 0; k < T.length; k++) {
      const ch = T[k];
      if (HDIAC.test(ch)) { if (en.length) en[en.length - 1] = k + 1; continue; }
      let c = ch.replace(/[\u0623\u0625\u0622]/, '\u0627').replace('\u0649', '\u064A').replace('\u0629', '\u0647').replace('\u0624', '\u0648').replace('\u0626', '\u064A');
      if (!/[\u0621-\u064A0-9]/.test(c)) { if (!N || N[N.length - 1] === ' ') continue; c = ' '; }
      N += c; st.push(k); en.push(k + 1);
    }
    const rs = []; let f = 0;
    while ((f = N.indexOf(phrase, f)) !== -1) {
      const e = f + phrase.length;
      if (!exact || ((f === 0 || N[f - 1] === ' ') && (e === N.length || N[e] === ' '))) { rs.push([st[f], en[e - 1]]); f = e; } else f++;
    }
    if (!rs.length) return;
    nodes.forEach(([nd, off]) => {
      const len = nd.data.length, segs = [];
      rs.forEach(([a, b]) => { const x = Math.max(a, off), y = Math.min(b, off + len); if (x < y) segs.push([x - off, y - off]); });
      if (!segs.length) return;
      const fr = document.createDocumentFragment(); let pos = 0;
      segs.forEach(([x, y]) => {
        if (x > pos) fr.appendChild(document.createTextNode(nd.data.slice(pos, x)));
        const m = document.createElement('mark'); m.className = 'hl'; m.textContent = nd.data.slice(x, y); fr.appendChild(m); pos = y;
      });
      if (pos < len) fr.appendChild(document.createTextNode(nd.data.slice(pos)));
      nd.parentNode.replaceChild(fr, nd);
    });
  });
}
let results = [];
let sortMode = 'def';
// v675: بناء سلسلة بحث واحدة (الصفوف مفصولة بـ U+0001) + مصفوفة بدايات الصفوف
function buildSearchStr() {
  const n = idx.length, off = new Int32Array(n + 1), parts = new Array(n);
  let pos = 0;
  for (let i = 0; i < n; i++) { off[i] = pos; const t = sidx[i] || ''; parts[i] = t; pos += t.length + 1; }
  off[n] = pos;
  JSTR = n ? parts.join('\u0001') + '\u0001' : '';
  JOFF = off;
}
function rowOfPos(p) {
  const off = JOFF; let lo = 0, hi = off.length - 2;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (off[mid] <= p) lo = mid; else hi = mid - 1; }
  return lo;
}
function hasW(t, p) { // p as whole word(s) inside t (both single-spaced)
  const L = p.length;
  for (let k = t.indexOf(p); k !== -1; k = t.indexOf(p, k + 1)) if ((k === 0 || t.charCodeAt(k - 1) === 32) && (k + L === t.length || t.charCodeAt(k + L) === 32)) return true;
  return false;
}
function search() {
  const words = snorm($('q').value).split(' ').filter(Boolean);
  // v965: البحث ما بيرجعش نتيجة ناقصة — لو لسه فيه أجزاء ما نزلتش، نستنى ونعرض التقدّم
  if (words.length && !FULL) {
    $('count').textContent = '';
    loadTick();
    if (fullEnsure) { try { fullEnsure().catch(() => {}); } catch (e) {} }
    return;
  }
  const phrase = words.join(' '), exact = $('exact').checked;
  results = []; spg = 0;
  if (phrase) {
    if (JSTR && JOFF) {
      // v675: مسحة واحدة على السلسلة الكبيرة بدل لفة على ٣١٬٧٨٤ صف
      const hay = JSTR, L = phrase.length, sp = 32, sep = 1;
      let cur = 0;
      for (let p = hay.indexOf(phrase); p !== -1; p = hay.indexOf(phrase, p + 1)) {
        if (exact) {
          const c1 = p === 0 ? sp : hay.charCodeAt(p - 1);
          if (c1 !== sp && c1 !== sep) continue;
          const c2 = p + L >= hay.length ? sp : hay.charCodeAt(p + L);
          if (c2 !== sp && c2 !== sep) continue;
        }
        while (cur + 1 < JOFF.length - 1 && JOFF[cur + 1] <= p) cur++;
        const i = cur;
        if (results.length && results[results.length - 1] === i) continue;
        if (HID.has(i)) continue;
        if (sel.size && !BOOK_NAMES.some((n) => sel.has(n) && rows[i][1].includes(n))) continue;
        results.push(i);
      }
    } else {
      for (let i = 0; i < idx.length; i++) {
        if (HID.has(i)) continue;
        if (sel.size && !BOOK_NAMES.some((n) => sel.has(n) && rows[i][1].includes(n))) continue;
        const t = sidx[i];
        if (t === undefined) continue;
        const ok = exact ? hasW(t, phrase) : t.indexOf(phrase) !== -1;
        if (ok) results.push(i);
      }
    }
    const seenG = new Set();
    results = results.filter((i) => { const g = gOf[i]; if (seenG.has(g)) return false; seenG.add(g); return true; });
    if (sortMode === 'sim') results = simOrder(results);
  }
  $('hint').hidden = !!phrase;
  $('count').textContent = !phrase ? '' : results.length === 0 ? 'لا يوجد نتيجة مطابقة' : ar(results.length) + ' نتيجة' + (sel.size ? ' في ' + Array.from(sel).join(' و') : '');
  renderResults();
}
function renderResults() {
  const SVG = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1z"/></svg>';
  let hh = '';
  results.slice(spg * LIMIT, (spg + 1) * LIMIT).forEach((i, n) => { hh += cardHTML(i, ar(spg * LIMIT + n + 1), '', !!locateIdx(i)); });
  $('list').innerHTML = hh;
  if (!NARR && !narrFailed && results.length) ensureNarr().then((ok) => { if (ok && !$('searchView').hidden) renderResults(); });
  const np = Math.ceil(results.length / LIMIT);
  decorNotes($('list'));
  hlApply($('list'), snorm($('q').value), $('exact').checked);
  $('more').textContent = np > 1 ? 'الصفحة ' + ar(spg + 1) + ' من ' + ar(np) + ' · ' + ar(results.length) + ' نتيجة' : '';
  $('spager').innerHTML = np > 1 ? (spg > 0 ? '<button type="button" class="chip" data-act="sprev">‹ السابق</button>' : '<span></span>') +
    (spg < np - 1 ? '<button type="button" class="chip on" data-act="snext">التالي ›</button>' : '<span></span>') : '';
}

const SVG2 = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1z"/></svg>';
function bookLocs(rep) {
  const want = repOf(rep), out = [];
  for (let b = 0; b < INDEX.length; b++) {
    const secs = INDEX[b].secs;
    for (let j = 0; j < secs.length; j++) {
      const arr = secs[j][1];
      if (arr.indexOf(want) < 0 && arr.indexOf(rep) < 0) continue;
      const seen = new Set(); let pos = -1, n = 0;
      for (let k = 0; k < arr.length; k++) {
        const i = arr[k], g = gOf[i];
        if (g < 0 || seen.has(g)) continue;
        seen.add(g);
        if (i === want || repOf(i) === want) { pos = n; break; }
        n++;
      }
      out.push({ b: b, j: j, pg: pos < 0 ? 0 : Math.floor(pos / PAGE), pos: pos });
      break;
    }
  }
  return out;
}
let JMP = null;
function renderBrowse() {
  const v = $('browseView'); let h = '';
  if (bk === 99) { openNarr(); return; }
  if (bk < 0) {
    h = '<ul class="blist">' + INDEX.map((b, i) => {
      const u = new Set(); b.secs.forEach((x) => x[1].forEach((r) => { if (gOf[r] >= 0) u.add(gOf[r]); }));
      let rd = 0; u.forEach((g) => { if (gRead(GRP[g].rep)) rd++; });
      return '<li><button type="button" class="bitem" data-bk="' + i + '"><span class="bname">' + BOOK_NAMES[i] + '</span><span class="bsub">' + ar(b.secs.length) + ' كتابًا (بابًا رئيسيًا) · قرأت ' + ar(rd) + ' من ' + ar(u.size) + '</span></button></li>';
    }).join('') + '<li><button type="button" class="bitem bl" data-bk="99"><img class="lgi" src="logo.webp" alt="" width="56" height="62" loading="lazy" decoding="async"><span class="bt"><span class="bname">صحيح الكتب الستة</span><span class="bsub">كل الأحاديث بكل رواياتها من الكتب الستة</span></span></button></li></ul>';
  } else if (sc < 0) {
    h = '<button type="button" class="back" data-act="books">› كل الكتب</button><h2 class="bh">' + BOOK_NAMES[bk] + '</h2><ol class="slist">' +
      INDEX[bk].secs.map((x, j) => { const u = new Set(); x[1].forEach((r) => { if (gOf[r] >= 0) u.add(gOf[r]); }); let rd = 0; u.forEach((g) => { if (gRead(GRP[g].rep)) rd++; });
        return '<li><button type="button" class="sitem" data-sc="' + j + '"><span class="sn">' + ar(j + 1) + '</span><span class="sname">كتاب ' + x[0] + '</span><span class="ssub">' + ar(rd) + '/' + ar(u.size) + '</span></button></li>'; }).join('') + '</ol>';
  } else {
    const secs = INDEX[bk].secs, seenG = new Set(), list = secs[sc][1].filter((i) => { const g = gOf[i]; if (g < 0 || seenG.has(g)) return false; seenG.add(g); return true; }), pages = Math.ceil(list.length / PAGE);
    if (pg >= pages) pg = Math.max(0, pages - 1);
    const jch = (JMP && JMP.locs.length > 1) ? '<div class="jchips"><span class="jlab">موجود في:</span>' + JMP.locs.map((L, k) => '<button type="button" class="chip' + (k === JMP.at ? ' on' : '') + '" data-jmpb="' + k + '">' + BOOK_NAMES[L.b] + '</button>').join('') + '</div>' : '';
    h = '<button type="button" class="back" data-act="secs">› ' + BOOK_NAMES[bk] + '</button><h2 class="bh">كتاب ' + secs[sc][0] + '</h2>' + jch + '<p class="muted">' + ar(list.length) + ' بطاقة · الصفحة ' + ar(pg + 1) + ' من ' + ar(pages) + '</p><div>' +
      list.slice(pg * PAGE, (pg + 1) * PAGE).map((i, n) => cardHTML(i, ar(pg * PAGE + n + 1))).join('') + '</div><div class="pager">' +
      (pg > 0 ? '<button type="button" class="chip" data-act="prev">‹ السابق</button>' : sc > 0 ? '<button type="button" class="chip" data-act="prevsec">‹ الكتاب السابق</button>' : '<span></span>') +
      (pg < pages - 1 ? '<button type="button" class="chip on" data-act="next">التالي ›</button>' : sc < secs.length - 1 ? '<button type="button" class="chip on" data-act="nextsec">الكتاب التالي ›</button>' : '<span></span>') + '</div>';
  }
  v.innerHTML = h; decorNotes(v);
}
function setMode(m) {
  NAVMODE = m;
  $('browseView').hidden = m !== 'b'; $('statsView').hidden = m !== 't'; $('listsView').hidden = m !== 'l';
  $('searchView').hidden = m === 'b' || m === 't' || m === 'l';
  const tabs = { tabS: !(m === 'b' || m === 't' || m === 'l'), tabB: m === 'b', tabT: m === 't', tabL: m === 'l' };
  Object.keys(tabs).forEach((k) => { const el = $(k); el.classList.toggle('on', tabs[k]); el.setAttribute('aria-selected', tabs[k] ? 'true' : 'false'); });
  if (m !== 'l') { const os0 = document.getElementById('ordSlot'); if (os0) { os0.hidden = true; os0.innerHTML = ''; } }
  if (m === 'b') renderBrowse();
  if (m === 't') renderProgress();
  if (m === 'l') { lv = ''; lpg = 0; renderLists(); }
}

// ---------- سجل تنقّل داخلي: pushState/popstate + زرار رجوع ----------
let NAVMODE = 's', navLast = '', NAV_LOCK = false;
function navSnap() {
  return { m: NAVMODE, bk: bk, sc: sc, pg: pg, nch: nch, npg: npg,
    q: ($('q') ? $('q').value : ''), spg: spg, lv: lv, lpg: lpg,
    y: Math.round(window.scrollY || 0) };
}
const navKey = (s) => [s.m, s.bk, s.sc, s.pg, s.nch, s.npg, s.q, s.spg, s.lv, s.lpg].join('|');
function navDepth() { return (history.state && typeof history.state.d === 'number') ? history.state.d : 0; }
function navReplace(s) {
  if (!history.replaceState) return;
  s = s || navSnap(); navLast = navKey(s);
  try { history.replaceState({ nav: s, d: navDepth() }, '', location.href); } catch (e) {}
}
function navPush(s) {
  if (!history.pushState) return;
  s = s || navSnap(); navLast = navKey(s);
  try { history.pushState({ nav: s, d: navDepth() + 1 }, '', location.href); } catch (e) {}
}
function navLeave() { navReplace(Object.assign(navSnap(), { y: Math.round(window.scrollY || 0) })); }
function navCommit() { if (NAV_LOCK) return; const s = navSnap(); if (navKey(s) !== navLast) navPush(s); }
function navApply(s) {
  if (!s) return;
  NAV_LOCK = true;
  try {
    NAVMODE = s.m || 's';
    bk = (s.bk === undefined ? -1 : s.bk); sc = (s.sc === undefined ? -1 : s.sc); pg = s.pg || 0;
    nch = (s.nch === undefined ? -1 : s.nch); npg = s.npg || 0; spg = s.spg || 0;
    const q = $('q'); if (q && typeof s.q === 'string' && q.value !== s.q) q.value = s.q;
    lv = s.lv || ''; lpg = s.lpg || 0;
    setMode(NAVMODE);
    if (NAVMODE === 's') { search(); spg = s.spg || 0; renderResults(); }
    if (NAVMODE === 'l') { lv = s.lv || ''; lpg = s.lpg || 0; renderLists(); }
    navLast = navKey(navSnap());
    setTimeout(() => window.scrollTo(0, s.y || 0), 40);
  } finally { NAV_LOCK = false; }
}
window.addEventListener('popstate', (e) => navApply(e.state && e.state.nav));
// ---- صحيح الكتب الستة (inside الفهرس): whole library grouped by narration (narr.json), ordered by Sahih Muslim hadith order; the rest of the books follow ----
let NARR = null, NG = [], npg = 0, nch = -1, NCH = [], NSEL = -1;
let ROWGI = new Map();
const OK_ORDER = 'sahih.narr.order.v2';   // v2: الترتيب بقى بترتيب أحاديث صحيح مسلم، فالترتيب اليدوي القديم (v1) ما يتطبقش تلقائيًا
let UORD = {};
try { UORD = JSON.parse(localStorage.getItem(OK_ORDER) || '{}') || {}; } catch (e) { UORD = {}; }
const ordSave = () => { try { localStorage.setItem(OK_ORDER, JSON.stringify(UORD)); } catch (e) {} };
function chIds(k) {
  const c = NCH[k]; if (!c) return [];
  const a = c.i, z = c.i + c.n, o = UORD[k];
  if (o && o.length === z - a && o.every((x) => x >= a && x < z)) return o.slice();
  const r = []; for (let i = a; i < z; i++) r.push(i); return r;
}
function ordAll() { const out = []; for (let k = 0; k < NCH.length; k++) out.push.apply(out, chIds(k)); return out; }
const NPAGE = 50;
const PARTSIZE = 1000;
const NFILL = new Set('ان انه انها قال قالت يقول يقولون سمعت سمع و ثم فقال لنا'.split(' '));
const NSAL = new Set('صلي الله عليه وسلم'.split(' '));
// display-only trim of the opening "عن فلان قال / سمعت فلانا يقول / قال رسول الله ﷺ" so the matn starts directly. Returns [from, to].
function narrRange(t) {
  const toks = []; const re = /\S+/g; let m;
  while ((m = re.exec(t)) && toks.length < 24) toks.push([m.index, m[0], norm(m[0])]);
  const n = toks.length, hasQ = (x) => x[1].indexOf('"') >= 0, empty = (x) => !x[2] && !hasQ(x);
  const verb = (x) => x[2] === 'قال' || x[2] === 'يقول' || x[2] === 'قالت';
  function tail(p) { // p at رسول|النبي
    let last = -1;
    if (toks[p] && toks[p][2] === 'رسول' && toks[p + 1] && toks[p + 1][2] === 'الله') p += 2; else if (toks[p] && toks[p][2] === 'النبي') p += 1; else return null;
    for (let k = 0; k < 12 && p < n; k++) {
      const x = toks[p];
      if (hasQ(x)) return [p, true];
      if (empty(x) || NSAL.has(x[2])) { p++; continue; }
      if (verb(x)) { last = p; p++; continue; }
      if (NFILL.has(x[2])) { p++; continue; }
      break;
    }
    return last >= 0 && !(toks[last + 1] && /^ل/.test(toks[last + 1][2])) ? [last + 1, false] : null;
  }
  function start(p) { // skip fillers / one name segment, find رسول|النبي
    for (let k = 0; k < 9 && p < n; k++) {
      const x = toks[p];
      if (x[2] === 'رسول' || x[2] === 'النبي') return tail(p);
      if (empty(x) || NFILL.has(x[2]) || x[2] === 'عن' || verb(x)) { p++; continue; }
      return null;
    }
    return null;
  }
  let res = toks[1] && toks[0][2] === 'انه' && toks[1][2] === 'رسول' ? null : start(0);
  if (!res) return [0, t.length];
  let from, p = res[0];
  if (res[1]) { const x = toks[p]; from = x[0] + x[1].lastIndexOf('"') + 1; }
  else from = p < n ? toks[p][0] : t.length;
  let to = t.length;
  const quotes = (t.match(/"/g) || []).length;
  if (res[1] && quotes === 2) { const cq = t.lastIndexOf('"'); if (/^[\s\u200f\u200e.،:ـ]*$/.test(t.slice(cq + 1))) to = cq; }
  while (from < to && /[\s\u200f\u200e:ـ]/.test(t[from])) from++;
  while (to > from && /[\s\u200f\u200e]/.test(t[to - 1])) to--;
  return to - from < 8 ? [0, t.length] : [from, to];
}
// ---- إخفاء السند في العرض فقط (بلا أي تغيير في البيانات): يرجع موضع أول حرف من المتن، أو 0 ----
const ISN_START = new Set('حدثنا حدثني حدثناه حدثنيه حدثتنا حدثتني وحدثنا وحدثني وحدثناه وحدثنيه اخبرنا اخبرني اخبرناه اخبرتنا اخبرتني انبانا انباني انباتنا انباتني'.split(' '));
const ISN_HEAR = new Set('سمعت سمعنا سمع سمعته سمعتها'.split(' '));
const ISN_LINK = new Set([...ISN_START, ...ISN_HEAR, 'عن', 'اخبره', 'اخبرهم', 'اخبرهما', 'حدثه', 'حدثهم', 'حدثهما']);
const ISN_CONT = new Set([...ISN_START, ...ISN_HEAR, 'اخبره', 'اخبرهم', 'اخبرهما', 'حدثه', 'حدثهم', 'حدثهما']);
const ISN_SPEECH = new Set('قال قالت قالا قالوا يقول تقول فقال وقال فقالت وقالت'.split(' '));
const ISN_PROPHET = new Set(['رسول', 'النبي']);
const ISN_ANNA = new Set('ان انه انها انهم انهما'.split(' '));
const ISN_FILL = new Set('ابن بن ابي ابيه ابو بنت رضي الله عنه عنها عنهما عنهم تعالي صلي عليه وسلم عبد حديث ذكر'.split(' '));
const ISN_PW = new Set('رسول النبي الله صلي عليه وسلم تعالي'.split(' '));
const ISN_CONTENT = new Set('في من الي ما لا لم لن قد كان كانت كانوا هذا هذه ذلك التي الذي كل بعض عند بعد قبل يوم اذا ثم او هو هي هم لكن حتي بين غير الا ولا فلا وما ومن اي نعم كيف لماذا انما اما فان وان'.split(' '));
const ISN_NOTE = new Set('اسقطتهن اسقطت تابعه نحوه مثله'.split(' '));
const ISN_REJECT = new Set('بذلك بذا فيه منه به له لها بهذا'.split(' '));
const ISN_PRE = new Set([...ISN_SPEECH, 'ان', 'انه', 'انها', 'عن']);
const ISN_PSEUDO = new Set([...ISN_SPEECH, ...ISN_ANNA, ...ISN_FILL, ...ISN_PW]);
function isnadCut0(t) {
  const toks = []; const re = /\S+/g; let m;
  while ((m = re.exec(t)) && toks.length < 40) toks.push([m.index, m[0], norm(m[0])]);
  const n = toks.length;
  if (!n) return 0;
  const nz = toks.map((x) => x[2]);
  if (!(ISN_START.has(nz[0]) || ISN_HEAR.has(nz[0]) || nz[0] === 'عن')) return 0;
  function ok(pos) {
    const pre = t.slice(0, pos);
    if (/["«»(){}]/.test(pre)) return 0;
    const pz = pre.trim().split(/\s+/).map(norm);
    if (pz.length > 14) return 0;
    if (pz.indexOf('عن') < 0 && !pz.some((x) => !ISN_LINK.has(x) && !ISN_PSEUDO.has(x))) return 0;
    const rest = t.length - pos;
    return rest >= 15 && rest >= 0.25 * t.length ? pos : 0;
  }
  let i = 0;
  while (i < n) {
    const w = nz[i];
    if (ISN_HEAR.has(w)) { // «سمعت رسول الله ﷺ يقول» بداية المتن وليست سندا يُحذف
      let j = i + 1, seen = false;
      while (j < n && j <= i + 4) {
        if (ISN_PROPHET.has(nz[j])) { seen = true; j++; continue; }
        if (seen && (nz[j] === 'صلي' || nz[j] === 'الله' || nz[j] === 'عليه' || nz[j] === 'وسلم' || !nz[j])) { j++; continue; }
        break;
      }
      if (seen) return ok(toks[i][0]);
      i++; continue;
    }
    if (ISN_SPEECH.has(w)) {
      const nxt = i + 1 < n ? nz[i + 1] : '';
      if (ISN_PROPHET.has(nxt)) return ok(toks[i][0]);
      let k = i + 1;
      while (k < n && k <= i + 3 && !ISN_LINK.has(nz[k]) && !ISN_SPEECH.has(nz[k]) && !ISN_CONTENT.has(nz[k])) k++;
      if (k < n && (ISN_CONT.has(nz[k]) || ISN_SPEECH.has(nz[k]))) { i = k; continue; }
      if (ISN_NOTE.has(nxt)) return 0;
      return ok(toks[i][0]);
    }
    if (ISN_PROPHET.has(w)) {
      let j = i + 1, verb = -1;
      while (j < n && j <= i + 7) {
        if (ISN_SPEECH.has(nz[j])) { verb = j; break; }
        if (nz[j] === 'صلي' || nz[j] === 'الله' || nz[j] === 'عليه' || nz[j] === 'وسلم' || !nz[j]) { j++; continue; }
        break;
      }
      if (verb >= 0) return ok(toks[verb][0]);
      const prev = i > 0 ? nz[i - 1] : '';
      if (!ISN_PRE.has(prev)) return 0;
      if (j < n && ISN_REJECT.has(nz[j])) return 0;
      if (prev === 'ان' || prev === 'انه' || prev === 'انها') return ok(toks[i - 1][0]);
      return ok(toks[i][0]);
    }
    if (ISN_ANNA.has(w) && i > 0) {
      const nxt = i + 1 < n ? nz[i + 1] : '';
      if (ISN_PROPHET.has(nxt)) { i++; continue; }
      let k = i + 1;
      while (k < n && k <= i + 3 && !ISN_LINK.has(nz[k]) && !ISN_SPEECH.has(nz[k]) && !ISN_CONTENT.has(nz[k])) k++;
      if (k < n && (ISN_CONT.has(nz[k]) || ISN_SPEECH.has(nz[k]))) { i = k; continue; }
      return ok(toks[i][0]);
    }
    if (ISN_LINK.has(w) || ISN_FILL.has(w)) { i++; continue; }
    if (ISN_CONTENT.has(w)) return 0;
    i++;
  }
  return 0;
}
// ---- طبقة ثانية: لو القص الأصلي فشل أو ساب سندًا في أول النص، نجد أول بداية متن حقيقية ----
function isnadBack(t, pos) {
  for (let k = pos - 1; k >= 0 && k > pos - 8; k--) {
    const c = t[k];
    if (c === '"' || c === '\u00AB' || c === '(') return k;
    if (!/\s/.test(c)) break;
  }
  if (pos < 2) return 0;
  const rest = t.slice(pos);
  if (rest.length < 15) return 0;
  const fw = norm((rest.trim().split(/\s+/)[0] || ''));
  if (ISN_START.has(fw) || ISN_HEAR.has(fw) || fw === '\u0639\u0646' || ISN_LINK.has(fw)) return 0;
  return pos;
}
function isnadFallback(t) {
  const T = []; const re = /\S+/g; let m;
  while ((m = re.exec(t)) && T.length < 80) T.push([m.index, norm(m[0])]);
  const n = T.length;
  if (!n) return 0;
  const nz = T.map((x) => x[1]);
  const st0 = (w) => ISN_START.has(w) || ISN_HEAR.has(w) || w === '\u0639\u0646';
  if (!st0(nz[0])) return 0;
  const link = (w) => ISN_LINK.has(w) || ISN_HEAR.has(w);
  const isFill = (w) => ISN_FILL.has(w) || ISN_PW.has(w) || !w;
  // صف إحالة: العرض يبدأ من كلمة الإحالة نفسها
  for (let i = 2; i < n && i < 40; i++) {
    const w = nz[i];
    if (w === '\u0628\u0647\u0630\u0627' || w === '\u0628\u0645\u062b\u0644\u0647' || w === '\u0646\u062d\u0648\u0647' || w === '\u0645\u062b\u0644\u0647' || w === '\u0628\u0645\u0639\u0646\u0627\u0647' || w === '\u0628\u0645\u062b\u0644') {
      const rest = t.slice(T[i][0]);
      if (rest.length >= 8) return T[i][0];
    }
  }
  // كلام منقول: القص عند أول علامة تنصيص بعد السند
  const q = t.search(/["\u00AB]/);
  if (q > 10) {
    const before = t.slice(0, q).trim();
    const lastw = norm((before.split(/\s+/).pop() || ''));
    if (ISN_LINK.has(lastw) || ISN_HEAR.has(lastw) || /\u0639\u0646|\u062d\u062f\u062b\u0646\u0627|\u0623\u062e\u0628\u0631\u0646\u0627|\u0623\u0646\u0628\u0623\u0646\u0627/.test(before)) {
      const rest = t.slice(q);
      const fw = norm((rest.trim().split(/\s+/)[0] || ''));
      if (rest.length >= 15 && !(st0(fw) || link(fw))) return q;
    }
  }
  // مشي على السلسلة: أول بداية متن حقيقية
  let i = 0, g = 0;
  while (i < n && g++ < 60) {
    const w = nz[i];
    if (ISN_SPEECH.has(w)) {
      let j = i + 1;
      while (j < n && (ISN_PROPHET.has(nz[j]) || isFill(nz[j]))) j++;
      if (j < n && link(nz[j])) { i = j; continue; }
      return j < n ? isnadBack(t, T[j][0]) : 0;
    }
    if (link(w) || ISN_PROPHET.has(w) || isFill(w)) { i++; continue; }
    if (ISN_ANNA.has(w) && i >= 2) {
      let j = i + 1;
      while (j < n && isFill(nz[j])) j++;
      if (j < n && ISN_PROPHET.has(nz[j])) { i++; continue; }
      return isnadBack(t, T[i][0]);
    }
    if (ISN_CONTENT.has(w) && i >= 2) return isnadBack(t, T[i][0]);
    let j = i + 1, hops = 0;
    while (j < n && hops < 4 && (isFill(nz[j]) || (!ISN_LINK.has(nz[j]) && !ISN_HEAR.has(nz[j]) && !ISN_SPEECH.has(nz[j]) && !ISN_CONTENT.has(nz[j]) && !ISN_PROPHET.has(nz[j])))) { j++; hops++; }
    if (j < n && (link(nz[j]) || ISN_SPEECH.has(nz[j]))) { i = j; continue; }
    return isnadBack(t, T[i][0]);
  }
  return 0;
}
// عرض آمن: لو قصّ الإسناد هيسيب جزء صغير (سطر أخير بدل الحديث) نعرض الصف كامل
function safeFrom(t, cut) {
  if (!(cut > 0)) return 0;
  const rest = t.length - cut;
  return (rest >= 40 && rest >= 0.6 * t.length) ? cut : 0;
}
function safeCut(full) { return safeFrom(full, isnadCut(full)); }
function isnadCut(t) {
  const p = isnadCut0(t);
  const shown = p > 0 ? t.slice(p) : t;
  const fw = norm((shown.trim().split(/\s+/)[0] || ''));
  const bad = ISN_START.has(fw) || ISN_HEAR.has(fw) || fw === '\u0639\u0646' || ISN_LINK.has(fw);
  return bad ? isnadFallback(t) : p;
}
const LABEL_OVR = { 1351: 'البخاري ومسلم وأبي داود' };
const shortBook = (n) => n.replace(/^صحيح /, '');
function bookLabel(names) { return names.length < 3 ? names.join(' و') : names.slice(0, -1).join('، ') + ' و' + names[names.length - 1]; }
// صيغة النسبة المجردة في أول المتن: تُحذف فقط لو النص قبل النقطتين/القوس كله صيغة نسبة محضة
const OPENER = new Set(['من', 'ما', 'ان', 'انه', 'اني', 'انك', 'اذا', 'لا', 'هل', 'كل', 'اي', 'كيف', 'اما', 'نحن', 'انا', 'مثل', 'خير', 'خياركم', 'افضل', 'افضلكم', 'ثلاثه', 'اثنان', 'اربع', 'جنتان', 'يمين', 'ابو', 'ابي', 'ايها', 'يا']);
function isOpener(tok) {
  const w = norm(tok);
  if (/^ال/.test(w)) return true;
  if (OPENER.has(w)) return true;
  if (/\u062A$/.test(tok)) return true;
  return false;
}
const PARTICLES = new Set(['ان', 'انه', 'انها', 'انهم', 'لقد', 'قد', 'ثم', 'بل', 'لا', 'ما', 'من', 'عن', 'في', 'هل', 'الا', 'اما', 'اذ', 'اذا', 'كل', 'بعد', 'قبل', 'حتي', 'لو', 'لما', 'رب', 'كم', 'اي', 'كيف', 'متي', 'اين', 'الذي', 'التي', 'هذا', 'هذه', 'ذلك', 'تلك', 'يا', 'ايها', 'نعم', 'بلي', 'و', 'ف']);
function isPastVerb(tok) {
  const w = norm(tok);
  if (w.length < 3) return false;
  if (PARTICLES.has(w)) return false;
  if (/[\u064B\u064C\u064D]$/.test(tok)) return false;
  if (/[\u064F\u0650]$/.test(tok)) return false;
  if (/\u062A$/.test(tok)) return false;
  if (/[\u0649]$|[\u0627]$|[\u0623]$/.test(tok)) return true;
  if (/^ال/.test(w)) return false;
  return /[\u0651]?\u064E$|[\u0651]$/.test(tok);
}
const EXCLW = new Set(['يوم', 'يوما', 'ذات', 'عشيه', 'غداه', 'ليله', 'ساعه', 'حين', 'عند', 'في', 'عن', 'بين', 'لما', 'بعد', 'قبل', 'ثم', 'قد', 'لنا', 'لي', 'له', 'لها', 'لهم', 'لكم', 'يومئذ', 'حينئذ', 'فذكر', 'فقال', 'فقالت', 'فقام', 'فحدث', 'فانطلق', 'فبينما', 'بينما', 'كان', 'كانت', 'كنت', 'كنا', 'حديثا', 'حديث', 'قولا', 'كلاما', 'ذكرا', 'خطبه', 'موعظه', 'جوابا']);
const ATTRIB = new Set(['ان', 'انه', 'انها', 'انهم', 'قال', 'قالت', 'قالا', 'قالوا', 'يقول', 'تقول', 'يقولون', 'رسول', 'الله', 'النبي', 'نبي', 'صلي', 'عليه', 'وسلم', 'عن']);
function attribSkip(t, from) {
  let p = from || 0;
  while (p < t.length && /[\s\u200f\u200e]/.test(t[p])) p++;
  let hasProphet = false, sawColon = false, lastEnd = p, k = 0, said = 0, sawKan = false;
  while (p < t.length && k < 12) {
    const c = t[p];
    if (c === '\u00AB' || c === '"') {
      if (!hasProphet || !(sawColon || lastEnd === p || t.slice(lastEnd, p).replace(/[\s\u200f\u200e\u200b]/g, '') === '')) return from;
      if (t.length - p < 8) return from;
      // لو اللي بعدها كلام الله مباشرة، نسبة الحديث لله مش للنبي: ما تحذفش
      const nx = t.slice(p + 1, p + 40).replace(/[\s\u200f\u200e\u00AB"]/g, '');
      if (/^(قال|يقول|قالت)الله/.test(nx) || /^(قال|يقول)رب/.test(nx)) return from;
      return p;
    }
    if (c === ':' || c === '\u060C') {
      sawColon = true; p++; lastEnd = p;
      let z = p;
      while (z < t.length && /[\s\u200f\u200e]/.test(t[z])) z++;
      if (z < t.length && (t[z] === '\u00AB' || t[z] === '"')) continue;
      if (!hasProphet) {
        // بصّة قدام ضيقة: «قال: كان رسول الله ﷺ «…»»
        const seg = t.slice(z);
        let txt = '', map = [];
        for (let i = 0; i < seg.length; i++) {
          const ch = seg[i], cc = ch.charCodeAt(0);
          if ((cc >= 0x64B && cc <= 0x652) || cc === 0x670 || cc === 0x640 || cc === 0x200f || cc === 0x200e || cc === 0x200b) continue;
          txt += ch; map.push(i);
        }
        map.push(seg.length);
        const mh = /^(?:كان|قال|قالت|[\u0627\u0625\u0623]ن(?:ه|ها)?)?\s*(?:رسول|النبي|نبي)\s*(?:الله)?\s*(?:صلى\s*الله\s*عليه\s*وسلم|\uFDFA)?\s*(?:قال|يقول|قالت)?\s*:?\s*[\u00AB"]/.exec(txt);
        if (!mh) return from;
        const pos = z + map[mh[0].length - 1];
        if (t.length - pos < 8) return from;
        const nx3 = t.slice(pos + 1, pos + 40).replace(/[\s\u200f\u200e\u00AB"]/g, '');
        if (/^(قال|يقول|قالت)الله/.test(nx3) || /^(قال|يقول)رب/.test(nx3)) return from;
        return pos;
      }
      if (t.length - z < 12) return from;
      const nx2 = t.slice(z, z + 40).replace(/[\s\u200f\u200e\u00AB"]/g, '');
      if (/^(قال|يقول|قالت)الله/.test(nx2) || /^(قال|يقول)رب/.test(nx2)) return from;
      return z;
    }
    if (/[\s\u200f\u200e]/.test(c)) { p++; continue; }
    let q = p;
    while (q < t.length && !/[\s\u200f\u200e:,\u00AB"]/.test(t[q])) q++;
    const tok = t.slice(p, q).replace(/[\u200f\u200e\u061c]/g, '');
    if (tok.indexOf('\uFDFA') >= 0) { hasProphet = true; p = q; lastEnd = q; k++; continue; }
    const w = norm(tok);
    if (!w) { p = q; lastEnd = q; k++; continue; }
    if (w === 'كان') {
      const nxw = norm((t.slice(q).replace(/^[\s\u200f\u200e]+/, '').split(/\s+/)[0] || ''));
      if (nxw === 'يقول' || nxw === 'تقول') { hasProphet = true; p = q; lastEnd = q; k++; continue; }
      return from;
    }
    if (w === 'رسول' || w === 'النبي' || w === 'نبي') hasProphet = true;
    if (w === 'قال' || w === 'قالت' || w === 'يقول' || w === 'تقول') said++;
    if (!ATTRIB.has(w)) {
      if (!hasProphet) return from;
      if (said >= 2) return from;
      if (t.length - p < 12) return from;
      if (/^[لبكفو]/.test(tok) || EXCLW.has(w) || /^وقد|^فقد|^ولقد/.test(w)) return from;
      if (isPastVerb(tok)) return from;   // فعل فاعله النبي ﷺ: الصيغة لازم تفضل
      if (!isOpener(tok)) return from;    // ما بنحذفش غير لو البداية جملة قايمة لوحدها
      if (/^(حدثنا|أخبرنا|أنبأنا|حدثني|أخبرني)$/.test(w)) return from;
      const rest = norm(t.slice(p, p + 120));
      if (/حدثنا|اخبرنا|انبانا|حدثني|اخبرني/.test(rest)) return from;
      return p;
    }
    p = q; lastEnd = q; k++;
  }
  return from;
}
// حالة واحدة ضيقة: «قال/يقول + (كان) + رسول|النبي|نبي + ﷺ + «…»» — يُحذف الحدث كله
const ATTR_SHAPE = /^(?:قال|قالت|يقول|تقول)\s*:?\s*(?:ثم\s*)?(?:قال|قالت|يقول|تقول)?\s*(?:كان\s+)?(?:رسول|النبي|نبي)\s*(?:الله)?\s*(?:صلى\s*الله\s*عليه\s*وسلم|\uFDFA)?\s*(?:قال|يقول|قالت)?\s*:?\s*[\u00AB]/;
const ATTR_ROWS = new Set([17484, 25226, 3186]);
function attribShape(t, from) {
  if (from === undefined || from < 0) return from;
  const seg = t.slice(from);
  let txt = '', map = [];
  for (let i = 0; i < seg.length && txt.length < 80; i++) {
    const ch = seg[i], cc = ch.charCodeAt(0);
    if ((cc >= 0x64B && cc <= 0x652) || cc === 0x670 || cc === 0x640 || cc === 0x200f || cc === 0x200e || cc === 0x200b) continue;
    txt += ch; map.push(i);
  }
  const m = ATTR_SHAPE.exec(txt);
  if (!m) return from;
  const pos = from + map[m[0].length - 1];
  if (t.length - pos < 12) return from;
  return pos;
}
// لو المتن بعد القص بيبدأ باسم النبي ﷺ («عن النبي ﷺ …»)، نعدّي الصيغة ونبدأ من الكلام
const PROP = /^(?:عن\s+)?(?:رسول|النبي|نبي)(?:\s+الله)?\s*(?:صلى\s*الله\s*عليه\s*وسلم|\uFDFA)[\s.:\u060C\u061B\u0640\u2013\u2014-]*/;
function propSkip(t, from) {
  if (from >= t.length) return from;
  const seg = t.slice(from);
  let txt = '', map = [];
  for (let i = 0; i < seg.length && txt.length < 90; i++) {
    const ch = seg[i], cc = ch.charCodeAt(0);
    if ((cc >= 0x64B && cc <= 0x652) || cc === 0x670 || cc === 0x640 || cc === 0x200f || cc === 0x200e || cc === 0x200b) continue;
    txt += ch; map.push(i);
  }
  map.push(seg.length);
  const m = PROP.exec(txt);
  if (!m) return from;
  const pos = from + map[m[0].length];
  if (t.length - pos < 3) return from;
  // القائمة الضيقة بس: بعد الاسم حديثًا/حديث/نحو/مثل/بمعناه. غير كده (أنه/في/كما/قال…) ما نلمسش
  const after = txt.slice(m[0].length).replace(/^[\s.:\u060C\u061B\u0640-]+/, '').split(/\s+/)[0] || '';
  if (!AFTER.has(norm(after))) return from;
  return pos;
}
const AFTER = new Set(['حديثا', 'حديث', 'نحو', 'نحوه', 'مثل', 'مثله', 'بمعناه']);
// قطع كلام الأئمة من آخر البطاقة (عرض بس): «قال أبو عيسى/داود/ابن ماجه»، «وفي الباب…»
const TAIL_RE = /(?:قال\s+أبو\s+عيسى|قال\s+أبو\s+داود|قال\s+ابن\s+ماجه|وفي\s+الباب\s+عن|وفي\s+الباب)/;
function narrEnd(rep, from) {
  const ov = NARR && NARR.ov && NARR.ov[rep];
  if (ov && ov.length > 1 && ov[1] != null) return ov[1];
  const t = rows[rep][0];
  let at = t.length;
  for (let iter = 0; iter < 4; iter++) {
    const seg = t.slice(from, at);
    let txt = '', map = [];
    for (let i = 0; i < seg.length; i++) {
      const ch = seg[i], cc = ch.charCodeAt(0);
      if ((cc >= 0x64B && cc <= 0x652) || cc === 0x670 || cc === 0x640 || cc === 0x200f || cc === 0x200e || cc === 0x200b) continue;
      txt += ch; map.push(from + i);
    }
    const m = TAIL_RE.exec(txt);
    if (!m) break;
    at = map[m.index];
    const before = t.slice(from, at).replace(/[\s\u200f\u200e\u060C:.,\u060C]+$/, '');
    const word = before.slice(before.lastIndexOf(' ') + 1);
    const nw = norm(word);
    if (nw === 'قال' || nw === 'قالت' || nw === 'قالا' || nw === 'قالوا' || nw === 'يقول' || nw === 'تقول') at = from + before.length;
  }
  let body = t.slice(from, at).replace(/[\s\u200f\u200e\u060C:,\u060C]+$/, '');
  let end = from + body.length;
  if (body.length < 3 || body.split('\u00AB').length !== body.split('\u00BB').length) end = t.length;
  return tailHang(t, from, end);
}
// كلمة معلقة في آخر البطاقة: «قال/قالت/…» أو «و» وحدها، ومعاها علامة ترقيم زايدة
const HANG = new Set(['قال', 'قالت', 'قالا', 'قالوا', 'يقول', 'تقول', 'و']);
const TRIMEND = /[\s\u200f\u200e\u060C:,\u061B\u0640\u2013\u2014\-]+$/;
function tailHang(t, from, end) {
  let body = t.slice(from, end).replace(TRIMEND, '');
  if (body.length < 40) return from + body.length;
  for (let k = 0; k < 6; k++) {
    const c2 = body.lastIndexOf(' ');
    const w = c2 >= 0 ? body.slice(c2 + 1) : body;
    const nw = norm(w).replace(/[^\u0621-\u064A\u0670\u0671]+/g, '');
    const hasQ = /[«»"]/.test(w);   // الكلمة جوه «» متن، ما تتشالش
    if (!(nw === 'و' || (!hasQ && HANG.has(nw)))) break;
    body = (c2 >= 0 ? body.slice(0, c2) : '').replace(TRIMEND, '');
  }
  if (body.length < 6) return t.length;   // مايفضلش في البطاقة كلمة معلقة لوحدها
  return from + body.length;
}
function dotEnd(html) {
  const mm = /((?:<\/[a-zA-Z]+>\s*)+)$/.exec(html);
  const tail = mm ? mm[1] : '';
  const body = mm ? html.slice(0, html.length - tail.length) : html;
  const vis = body.replace(/<[^>]*>/g, '').replace(/[\s\u200f\u200e]/g, '');
  const last = vis.slice(-1);
  if (!last) return html;
  if ('.!?\u061F'.indexOf(last) >= 0) return html;   // «» بتاخد نقطة بعدها
  return body + '.' + tail;
}
function narrStart(rep) {
  const t = rows[rep][0];
  const ov = NARR && NARR.ov && NARR.ov[rep];
  if (ov) return safeFrom(t, ov[0]);
  let nf = attribShape(t, attribSkip(t, isnadCut(t)));
  if (ATTR_ROWS.has(rep)) {
    const q = t.indexOf('\u00AB', nf);
    if (q > nf && t.length - q > 12) nf = q;
  }
  return safeFrom(t, propSkip(t, nf));
}
function wbooks(rs) {
  const order = BOOK_NAMES, names = [];
  rs.forEach((r) => {
    String(rows[r][1] || '').split('\u060C').forEach((x) => {
      x = String(x || '').replace(/^\s*صحيح\s+/, '').trim();   // الأسماء بعد الفاصلة بتبدأ بمسافة، فالتنضيف قبل trim
      if (x && names.indexOf(x) < 0) names.push(x);
    });
  });
  const ord = (a) => { const i = order.findIndex((n) => a.indexOf(n.replace(/^\s*صحيح\s+/, '')) >= 0); return i < 0 ? 9 : i; };
  names.sort((a, b) => ord(a) - ord(b));
  return names.join('\u060C ');
}
function trimQuote(t, a, b) {
  let i = a, j = b;
  while (i < j && /[\s\u200f\u200e]/.test(t[i])) i++;
  while (j > i && /[\s\u200f\u200e]/.test(t[j - 1])) j--;
  if (t[i] === '\u00AB' && t[j - 1] === '\u00BB') { i++; j--; }
  return [i, j];
}
function narrCard(c, n, gi) {
  const on = c.all.some((r) => gRead(r));
  let body = '';
  c.wl.forEach((w, j) => {
    const rep = w[0], f = narrStart(rep), e = narrEnd(rep, f), q = trimQuote(rows[rep][0], f, e);
    const seg = rows[rep][0].slice(f, e), whole = wholeQuoted(seg);
    const num = j === 0 ? '<span class="num">' + ar(n) + '.\u00A0</span>'
      : (c.wl.length > 1 ? '<span class="num">' + ar(j + 1) + '-\u00A0</span>' : '');
    const iE = whole ? introEnd(rows[rep][0], q[0], q[1]) : q[0];
    body += '<p class="matn">' + num + (whole && iE > q[0] ? matnHTML(rep, q[0], iE) : '') + (whole ? '<span class="pq">' : '') + matnHTML(rep, iE, q[1]) + (whole ? '</span>' : '') + ' <span class="takh">' + esc(wbooks(w)) + '</span></p>';
  });
  return '<div class="card nrw' + (on ? ' read' : '') + '">' + body + '<div class="foot2"><div class="acts">' + lbBtn(c.r) +
    '<button type="button" class="rd' + (on ? ' on' : '') + '" data-i="' + c.r + '"' + (c.all.length > 1 ? ' data-x="' + c.all.join(',') + '"' : '') + ' aria-pressed="' + on + '" aria-label="\u0639\u0644\u0651\u0645 \u0627\u0644\u062D\u062F\u064A\u062B \u0643\u0645\u0642\u0631\u0648\u0621">' + SVG2 + '</button>' +
    '</div></div></div>';
}
function gSetMany(list) {
  const on = !list.some((r) => gRead(r));
  list.forEach((i) => { const g = gOf[i], rs = g >= 0 ? GRP[g].rows : [i]; rs.forEach((r) => { if (on) bits[r >> 3] |= 1 << (r & 7); else bits[r >> 3] &= ~(1 << (r & 7)); }); });
  return on;
}
// مفتاح تطبيع للمتن: تشكيل وعلامات تنصيص ومسافات وأرقام عربية و«صلى الله عليه وسلم»/ﷺ
function mkey(t) {
  return t.replace(/[\u0610-\u061A\u064B-\u0655\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/صلى الله عليه وسلم/g, '\uFDFA')
    .replace(/[إأآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
    .replace(/[^\u0621-\u064A\u0671\uFDFA0-9]+/g, ' ')
    .replace(/\s+/g, ' ').trim();
}
// المتن المقارن: أطول نص بين «» أو "..." لو كان بيغطي نص الكلام، وإلا النص كله
function qmatn(t) {
  const sp = [], re1 = /\u00ab([^\u00bb]{12,})\u00bb/g, re2 = /"([^"]{12,})"/g;
  let m;
  while ((m = re1.exec(t))) sp.push(m[1]);
  while ((m = re2.exec(t))) sp.push(m[1]);
  if (!sp.length) return t;
  let best = sp[0], bl = mkey(best).length;
  for (const x of sp) { const l = mkey(x).length; if (l > bl) { best = x; bl = l; } }
  const whole = mkey(t).length || 1;
  return bl >= 0.5 * whole ? best : t;
}
const keyOf = (t) => mkey(qmatn(t));
let NGSTAT = { cards: 0, absorbed: 0, groups: 0 };
let NARMAX = 0;
function buildNarr(n) {
  NARR = n; NG = []; NCH = [];
  NARMAX = 0;
  NARR.g.forEach(([ch, cs]) => cs.forEach((ws) => ws.forEach((rs) => rs.forEach((r) => { if (r > NARMAX) NARMAX = r; }))));
  NARMAX += 1;
  ROWGI = new Map();
  NARR.g.forEach(([ch, cs]) => {
    cs.forEach((ws) => {
      const wl = [];
      ws.forEach((rs) => { const vis = rs.filter((r) => r < rows.length && !HID.has(r)); if (vis.length) wl.push(vis); });
      if (!wl.length) return;
      const all = [].concat.apply([], wl);
      NG.push([ch, [{ wl: wl, all: all, r: wl[0][0] }]]);
    });
  });
  NG.forEach((cs, gi) => { cs[1][0].all.forEach((r) => { if (!ROWGI.has(r)) ROWGI.set(r, gi); }); });
  let cards = 0;
  NG.forEach(([ch, cs]) => { cards += cs.length; });
  NCH = [{ ch: 0, i: 0, n: NG.length }];
  NGSTAT = { cards: cards, absorbed: 0, groups: NG.length };
}
// v573: narr.json كان بيتحمّل بس لما تفتح «صحيح الكتب الستة»، فزر ℹ️ في نتائج البحث مكانش بيظهر قبلها
let narrP = null, narrFailed = false;
function ensureNarr() {
  if (NARR) return Promise.resolve(true);
  if (narrP) return narrP;
  narrP = getFile('narr.json', asJson).then((n) => { buildNarr(n); return true; }).catch(() => { narrP = null; narrFailed = true; return false; });
  return narrP;
}
async function openNarr() {
  const v = $('browseView');
  if (NARR && rows.length < NARMAX) {
    v.innerHTML = '<p class="muted">بيجهّز الأحاديث…</p>';
    setTimeout(() => { if (bk === 99) openNarr(); }, 700);
    return;
  }
  if (!NARR) {
    v.innerHTML = '<p class="muted">بيجهّز الأحاديث…</p>';
    try { buildNarr(await getFile('narr.json', asJson)); } catch (e) { v.innerHTML = '<button type="button" class="back" data-act="books">› كل الكتب</button><p class="muted">تعذر تحميل الأحاديث.</p>'; return; }
  }
  if (bk === 99) { renderNarr(); }
}
const digits = (s) => s.replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 1632).replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 1776);
function nrange(k) {
  const c = NCH[k];
  return [c.i, c.i + c.n];
}
// ---- وضع الترتيب: تحديد حديث + تبديل حديثين متجاورين بدون قفز الصفحة ----
function ordArts() { return Array.from($('browseView').querySelectorAll('article.ngrp')); }
function selectG(gi) {
  NSEL = (gi === NSEL ? -1 : gi);
  ordArts().forEach((a) => a.classList.toggle('sel', +a.dataset.gi === NSEL));
  updBar();
}
function updBar() {
  const bar = $('browseView').querySelector('#ordbar');
  if (!bar) return;
  const ids = chIds(nch), pos = NSEL >= 0 ? ids.indexOf(NSEL) + 1 : 0;
  const nm = bar.querySelector('.onum');
  if (nm) nm.textContent = pos ? 'الحديث ' + pos.toLocaleString('ar-EG', { useGrouping: false }) + ' من ' + ar(ids.length) : 'اضغط حديثًا لتحديده';
  bar.querySelectorAll('.ob').forEach((b) => { b.disabled = !pos; });
}
function syncPageOrd() {
  const ids = chIds(nch), start = npg * NPAGE;
  ordArts().forEach((a, i) => {
    ids[start + i] = +a.dataset.gi;
    const nm = a.querySelector('.ngn');
    if (nm) nm.textContent = (start + i + 1).toLocaleString('ar-EG', { useGrouping: false }) + '.';
  });
  UORD[nch] = ids; ordSave(); updBar();
}
function flipY(el, dy) {
  if (!dy) return;
  el.style.transition = 'none'; el.style.transform = 'translateY(' + dy + 'px)';
  requestAnimationFrame(() => {
    el.style.transition = 'transform .2s cubic-bezier(.2,.7,.3,1)';
    el.style.transform = '';
    el.addEventListener('transitionend', () => { el.style.transition = ''; }, { once: true });
  });
}
function sepBetween(a, b) {
  const nx = a.nextElementSibling;
  if (nx && nx.classList && nx.classList.contains('mvsep') && nx.nextElementSibling === b) return nx;
  return null;
}
function swapPair(a, b) {
  if (!a || !b || !a.parentNode || a.parentNode !== b.parentNode) return;
  const p = a.parentNode, sep = sepBetween(a, b);
  const rA = a.getBoundingClientRect(), rB = b.getBoundingClientRect();
  const ref = b.nextElementSibling, refTop = ref ? ref.getBoundingClientRect().top : null;
  p.insertBefore(b, a);
  if (sep && sep.parentNode === p) p.insertBefore(sep, a);
  const nA = a.getBoundingClientRect(), nB = b.getBoundingClientRect();
  flipY(a, rA.top - nA.top); flipY(b, rB.top - nB.top);
  if (rA.top < 0 && ref && refTop !== null) {
    const d = ref.getBoundingClientRect().top - refTop;
    if (Math.abs(d) > 0.5) window.scrollBy(0, d);
  }
}
function swapNeighbours(btn) {
  const sep = btn.closest('.mvsep'); if (!sep) return;
  const a = sep.previousElementSibling, b = sep.nextElementSibling;
  if (!a || !b || !a.classList.contains('ngrp') || !b.classList.contains('ngrp')) return;
  swapPair(a, b); syncPageOrd();
}
function moveSel(dir) {
  if (NSEL < 0 || nch < 0) return;
  const ids = chIds(nch), at = ids.indexOf(NSEL), to = at + dir;
  if (at < 0 || to < 0 || to >= ids.length) return;
  const page = Math.floor(to / NPAGE);
  if (page !== npg) {
    npg = page; renderNarr();
    const el = ordArts().find((a) => +a.dataset.gi === NSEL);
    if (el) el.scrollIntoView({ block: 'center' });
    return;
  }
  const arts = ordArts();
  const a = arts.find((x) => +x.dataset.gi === NSEL), b = arts.find((x) => +x.dataset.gi === ids[to]);
  if (!a || !b) return;
  swapPair(dir < 0 ? b : a, dir < 0 ? a : b); syncPageOrd();
}
function renderNarr() {
  const v = $('browseView');
  const total = NG.length, np = Math.max(1, Math.ceil(total / NPAGE));
  if (npg >= np) npg = np - 1;
  if (npg < 0) npg = 0;
  let h = '<div class="nbar"><button type="button" class="chip on" data-act="pall">\u0637\u0628\u0627\u0639\u0629 \u0627\u0644\u0643\u062A\u0627\u0628 PDF</button></div>';
  h += '<p class="muted">' + ar(total) + ' \u062D\u062F\u064A\u062B\u064B\u0627 \u00B7 \u0627\u0644\u0635\u0641\u062D\u0629 ' + ar(npg + 1) + ' \u0645\u0646 ' + ar(np) + '</p>';
  for (let i = npg * NPAGE; i < Math.min(total, (npg + 1) * NPAGE); i++) {
    const cs = NG[i];
    h += '<article class="ngrp" data-gi="' + i + '">' + cs[1].map((cc) => narrCard(cc, i + 1, i)).join('') + '</article>';
  }
  h += '<div class="pager pjump">' + (npg > 0 ? '<button type="button" class="chip" data-act="nprev">\u2039 \u0627\u0644\u0633\u0627\u0628\u0642</button>' : '<span></span>') +
    '<label class="pj"><span class="muted">\u0635\u0641\u062D\u0629</span><input id="pgIn" class="pgin" type="text" inputmode="numeric" enterkeyhint="go" autocomplete="off" aria-label="\u0631\u0642\u0645 \u0627\u0644\u0635\u0641\u062D\u0629" value="' + (npg + 1) + '"><span class="muted">\u0645\u0646 ' + ar(np) + '</span></label>' +
    (npg < np - 1 ? '<button type="button" class="chip on" data-act="nnext">\u0627\u0644\u062A\u0627\u0644\u064A \u203A</button>' : '<span></span>') + '</div>';
  v.innerHTML = h; decorNotes(v);
}
// عدد صفحات العرض الحالي: القسم الموحد بيحسب من NG، والكتاب من عدد بطاقات الباب
function pgTotal() {
  if (bk === 99) return NG.length;
  const c = NCH[nch];
  return c ? c.n : 0;
}
// الانتقال لصفحة مكتوبة: يقبل ١..آخر صفحة، وأي حاجة تانية بترجّع الحقل لقيمته
function pgJump(el) {
  const total = pgTotal();
  if (!total) { el.value = npg + 1; return; }
  const np = Math.max(1, Math.ceil(total / NPAGE)), n = parseInt(digits(el.value), 10);
  if (!(n >= 1) || n > np) { el.value = npg + 1; return; }
  if (n - 1 === npg) { el.value = npg + 1; return; }
  npg = n - 1; renderNarr(); window.scrollTo(0, 0);
}
$('browseView').addEventListener('keydown', (e) => {
  if (e.target.id !== 'pgIn') return;
  if (e.key !== 'Enter') return;
  e.preventDefault();
  pgJump(e.target);
});
$('browseView').addEventListener('focusout', (e) => {
  if (e.target.id !== 'pgIn') return;
  pgJump(e.target);
});
$('browseView').addEventListener('focusin', (e) => { if (e.target.id === 'pgIn') e.target.select(); });
$('tabS').addEventListener('click', () => setMode('s'));
$('tabB').addEventListener('click', () => setMode('b'));
$('tabT').addEventListener('click', () => setMode('t'));
$('tabL').addEventListener('click', () => setMode('l'));
$('browseView').addEventListener('click', (e) => {
  const t = e.target.closest('button');
  if (!t) { const a = e.target.closest('article.ngrp'); if (a && nch >= 0) { selectG(+a.dataset.gi); return; } return; }
  if (t.classList.contains('nb') || t.classList.contains('lb') || t.classList.contains('rb') || t.classList.contains('hb') || t.classList.contains('cb') || t.classList.contains('sb')) return;
  if (t.classList.contains('rd')) {
    const on = t.dataset.x ? gSetMany(t.dataset.x.split(',').map(Number)) : gToggle(+t.dataset.i); t.classList.toggle('on', on); t.setAttribute('aria-pressed', on);
    t.closest('.card').classList.toggle('read', on); save(); renderProgress(); return;
  }
  if (t.classList.contains('hb') || t.classList.contains('cb') || t.classList.contains('sb')) return;
  if (t.classList.contains('mvsw')) { swapNeighbours(t); return; }
  if (t.dataset.ord) { moveSel(t.dataset.ord === 'up' ? -1 : 1); return; }
  if (t.dataset.act === 'ordsave') { ordSave(); prToast('اتحفظ ترتيب الباب'); setTimeout(prHide, 1800); return; }
  if (t.dataset.act === 'resord') { delete UORD[nch]; ordSave(); renderNarr(); return; }
  if (t.dataset.nch) { nch = +t.dataset.nch; npg = 0; NSEL = -1; renderNarr(); window.scrollTo(0, 0); return; }
  if (t.dataset.part) {
    const pi = +t.dataset.part;
    if (prIdxLoad()) { printPart(pi, true); return; }
    if (t.dataset.busy) return;
    t.dataset.busy = '1';
    const label = t.innerHTML;
    t.disabled = true;
    const nm = t.querySelector('.sname');
    if (nm) nm.textContent = 'بيجهز الفهرس…'; else t.textContent = 'بيجهز الفهرس…';
    prToast('بيجهز فهرس الكتاب… ثواني ويبدأ الطباعة');
    prIdxEnsure().then((ok) => {
      t.disabled = false; t.dataset.busy = '';
      t.innerHTML = label;
      printPart(pi, ok);
    });
    return;
  }
  if (t.dataset.jmpb !== undefined && JMP && JMP.locs[+t.dataset.jmpb]) {
    const L = JMP.locs[+t.dataset.jmpb];
    JMP.at = +t.dataset.jmpb; bk = L.b; sc = L.j; pg = L.pg;
    renderBrowse(); window.scrollTo(0, 0); jumpFlash(); return;
  }
  if (t.dataset.bk) { JMP = null; bk = +t.dataset.bk; sc = -1; if (bk === 99) { npg = 0; nch = -1; } }
  else if (t.dataset.sc) { JMP = null; sc = +t.dataset.sc; pg = 0; }
  else {
    const a = t.dataset.act;
    if (a === 'nprev') npg--; else if (a === 'nnext') npg++;
    else if (a === 'nlist') { nch = -1; npg = 0; }
    else if (a === 'pall') { nch = -2; npg = 0; }
    else if (a === 'books') bk = -1; else if (a === 'secs') sc = -1;
    else if (a === 'prev') pg--; else if (a === 'next') pg++;
    else if (a === 'prevsec') { sc--; pg = 0; } else if (a === 'nextsec') { sc++; pg = 0; }
  }
  renderBrowse(); window.scrollTo(0, 0);
});

// ---- قوائمي: user-named lists (localStorage, items = [rowIndex, text fingerprint]) ----
const LKEY = 'sahih.lists.v1';
const OKEY = 'sahih.orphans.v1'; // مدخلات مش لاقية صفها في البيانات الحالية: تتحفظ هنا بدل ما تتمسح
function keepOrphan(kind, item) {
  try {
    let o = null; try { o = JSON.parse(localStorage.getItem(OKEY) || 'null'); } catch (e) {}
    if (!o || typeof o !== 'object') o = { v: 1, lists: [], notes: [] };
    if (!Array.isArray(o.lists)) o.lists = [];
    if (!Array.isArray(o.notes)) o.notes = [];
    const arr = o[kind]; if (!arr || arr.length > 2000) return;
    arr.push(item);
    localStorage.setItem(OKEY, JSON.stringify(o));
  } catch (e) {}
}
let LISTS = [], lv = '', lpg = 0, curI = -1, LSEL = -1;
const fpr = (i) => idx[i].slice(0, 40);
// ---- merged cards: exact-wording duplicates (same normalized letters, ة kept distinct) collapse into one card ----
function mnorm(s) { return nz(s, true); }
let GMAP = null, GBUILT = 0;
function buildGroups() {
  if (!GMAP || GBUILT > rows.length) { GRP = []; gOf = new Array(rows.length).fill(-1); GMAP = new Map(); GBUILT = 0; }
  else if (gOf.length !== rows.length) gOf.length = rows.length;
  const gm = GMAP;
  for (let i = GBUILT; i < rows.length; i++) {
    if (HID.has(i)) continue;
    const k = (rows[i][0].indexOf('\u0629') < 0 ? idx[i] : mnorm(rows[i][0])) || ('#' + i);
    if (gm.has(k)) { const g = gm.get(k); GRP[g].rows.push(i); gOf[i] = g; }
    else { const g = GRP.length; GRP.push({ rows: [i], rep: i, books: rows[i][1] }); gm.set(k, g); gOf[i] = g; }
  }
  GBUILT = rows.length;
  GRP.forEach((g) => {
    g.rows.sort((a, b) => (BOOK_NAMES.findIndex((n) => rows[a][1].includes(n)) - BOOK_NAMES.findIndex((n) => rows[b][1].includes(n))) || a - b);
    g.rep = g.rows[0];
    g.books = BOOK_NAMES.filter((n) => g.rows.some((r) => rows[r][1].includes(n))).join('، ');
  });
}
// rows whose emphasis is not the usual "..." quotes: 'paren' bolds the (...) segment instead
const EMPH = { 20911: 'paren' };
const repOf = (i) => (gOf[i] >= 0 ? GRP[gOf[i]].rep : i);
const gRead = (i) => { const g = gOf[i]; return g >= 0 ? GRP[g].rows.some((r) => isBit(r)) : isBit(i); };
function gToggle(i) {
  const g = gOf[i], on = !gRead(i), rs = g >= 0 ? GRP[g].rows : [i];
  rs.forEach((r) => { if (on) bits[r >> 3] |= 1 << (r & 7); else bits[r >> 3] &= ~(1 << (r & 7)); });
  bitsDirty = true;
  return on;
}
const LOCI = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke-linecap="round"><circle cx="12" cy="12" r="9.5"/><path d="M12 11v6"/><circle cx="12" cy="7.4" r="0.6" fill="currentColor"/></svg>';
const GRIP = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><g fill="currentColor"><circle cx="9" cy="6.5" r="1.5"/><circle cx="15" cy="6.5" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="9" cy="17.5" r="1.5"/><circle cx="15" cy="17.5" r="1.5"/></g></svg>';
function cardHTML(i, num, extra, loc, mv, gi) {
  const g = gOf[i] >= 0 ? GRP[gOf[i]] : null, rep = g ? g.rep : i, on = gRead(i);
  return '<article class="card' + (on ? ' read' : '') + (gi !== undefined && gi === LSEL ? ' sel' : '') + '"' + (gi !== undefined ? ' data-gi="' + gi + '"' : '') + '>' + '<p class="matn">' + '<span class="num">' + num + '. </span>' + (ALT.has(rep) ? '<span class="altb">إسناد آخر</span>' : '') + matnHTML(rep) + (loc ? '<button type="button" class="jb" data-jump="' + rep + '" aria-label="افتح الحديث في الفهرس" title="موضع الحديث في الفهرس">' + LOCI + '</button>' : '') +
    '</p>' + '<div class="foot2"><p class="book">' + esc(g ? g.books : rows[i][1]) + '</p><div class="acts">' + (extra || '') + lbBtn(rep) +
    '<button type="button" class="rd' + (on ? ' on' : '') + '" data-i="' + rep + '" aria-pressed="' + on + '" aria-label="علّم الحديث كمقروء">' + SVG2 + '</button></div></div></article>';
}
function remapAll() {
  let changed = false;
  LISTS.forEach((l) => {
    const seen = new Set(), keep = [];
    l.items.forEach((it) => { const r = repOf(it[0]); if (r !== it[0] || seen.has(r)) changed = true; if (!seen.has(r)) { seen.add(r); keep.push([r, fpr(r)]); } });
    l.items = keep;
  });
  const byRep = new Map();
  NOTES.forEach((n) => {
    const r = repOf(n[0]);
    if (!byRep.has(r)) { byRep.set(r, [r, fpr(r), n[2]]); if (r !== n[0]) changed = true; }
    else { const cur = byRep.get(r); changed = true; if (!cur[2].includes(n[2].trim())) cur[2] += '\n— — —\n' + n[2]; }
  });
  NOTES = Array.from(byRep.values());
  return changed;
}
// rows whose opening text was edited: old fingerprint -> row index (keeps lists/notes attached)
// rows cut in later batches: old fingerprint -> row index, stored in alias.json (loaded at startup)
const aliasOf = (f, i) => { if (FALIAS[f] !== undefined) return FALIAS[f]; const v = ALIAS[f]; return v ? (v.indexOf(i) >= 0 ? i : v[0]) : undefined; };
const FALIAS = { 'قال رسول الله صلي الله عليه وسلم عليكم ا': 22377, 'ان رسول الله صلي الله عليه وسلم كان يقول': 10309, 'سمعت من رسول الله صلي الله عليه وسلم يقر': 535, 'سمعت رسول الله صلي الله عليه وسلم يقرا ب': 5656, 'ان رسول الله صلي ا له عليه وسلم دعا فاطم': 14746, 'ان النبي صلي الله ع يه وسلم لقيه وهو جنب': 14954, 'عن النبي صلي الله عليه وسلم وحدثنا ابو ا': 626, 'عن النبي صلي الله عليه وسلم حدثنا سليمان': 999, 'عن النبي صلي الله عليه وسلم وحدثني مسدد ': 1324, 'سمعت النبي صلي الله عليه وسلم حدثنا علي ': 1427, 'عن النبي صلي الله عليه وسلم وحدثني محمد ': 2052, 'عن النبي صلي الله عليه وسلم حدثنا ابو نع': 2076, 'عن النبي صلي الله عليه وسلم حدثني سليمان': 2279, 'انه سمع النبي صلي الله عليه وسلم ح وحدثن': 2420, 'سمعت رسول الله صلي الله عليه وسلم يقول ح': 2634, 'عن النبي صلي الله عليه وسلم حدثني محمد ب': 3372, 'انه سمع النبي صلي الله عليه وسلم حدثنا ا': 3376, 'عن النبي صلي الله عليه وسلم ح وحدثنا يحي': 5145, 'عن النبي صلي الله عليه وسلم ح وحدثنا هار': 5604, 'انه سمع رسول الله صلي الله عليه وسلم يقو': 6403, 'سمعت النبي صلي الله عليه وسلم يقول ح وحد': 7885, 'عن النبي صلي الله عليه وسلم ح وحدثنا اسح': 8454, 'ان رسول الله صلي الله عليه وسلم ح وحدثني': 9121, 'ان رسول الله صلي الله عليه وسلم ح وحدثنا': 9633, 'ان النبي صلي الله عليه وسلم ح وحدثنا محم': 11226, 'ان النبي صلي الله عليه وسلم ح وحدثنا زهي': 12021, 'عن النبي صلي الله عليه وسلم حدثنا قتيبه ': 13092, 'عن النبي صلي الله عليه وسلم ح واخبرنا اس': 16310, 'عن النبي صلي الله عليه وسلم ح وانبانا اس': 17176, 'قال رسول الله صلي الله عليه وسلم ح واخبر': 17671, 'قال ان رسول الله صلي الله عليه وسلم ح وا': 17767, 'قال النبي صلي الله عليه وسلم حدثني عبد ا': 3007, 'عن النبي صلي الله عليه وسلم وعن حسين الم': 9, 'عن النبي صلي الله عليه وسلم ح وحدثنا ادم': 11, 'عن النبي صلي الله عليه وسلم ح وحدثنا الح': 19082, 'عنا النبي صلي الله عليه وسلم في سفره ساف': 51, 'عندنا من شعر النبي صلي الله عليه وسلم اص': 138, 'عند النبي صلي الله عليه وسلم فنظر الي ال': 388, 'عند ميمونه والنبي صلي الله عليه وسلم عند': 489, 'عند خالتي فقام النبي صلي الله عليه وسلم ': 490, 'عنها زوج النبي صلي الله عليه وسلم حين خس': 711, 'عند النبي صلي الله عليه وسلم رجل فقيل ما': 781, 'عنه والنبي صلي الله عليه وسلم لا ينهاني ': 853, 'عنا علي عهد رسول الله صلي الله عليه وسلم': 1085, 'عنها زوج النبي صلي الله عليه وسلم وانا ي': 1232, 'عند النبي صلي الله عليه وسلم اذ جاءه رجل': 1340, 'عنه النبي صلي الله عليه وسلم فهو الطعام ': 1489, 'عند النبي صلي الله عليه وسلم وهو ياكل جم': 1546, 'عند النبي صلي الله عليه وسلم اذ اتي بجنا': 1605, 'عند النبي صلي الله عليه وسلم فقال لنا ان': 1969, 'عند النبي صلي الله عليه وسلم بحرابهم دخل': 2010, 'عنقي فاتيت به النبي صلي الله عليه وسلم و': 2152, 'عند النبي صلي الله عليه وسلم رجل نام ليل': 2261, 'عند النبي صلي الله عليه وسلم اذ اتاه رجل': 2510, 'عند النبي صلي الله عليه وسلم اذ اقبل ابو': 2554, 'عنه رسول الله صلي الله عليه وسلم من اجل ': 2830, 'عند النبي صلي الله عليه وسلم حقا فقال صل': 2877, 'عنا رسول الله صلي الله عليه وسلم فقرا عل': 3166, 'عند النبي صلي الله عليه وسلم فقال اتبايع': 3167, 'عند النبي صلي الله عليه وسلم فانزلت عليه': 3169, 'عند النبي صلي الله عليه وسلم فقال ما منك': 3203, 'عند النبي صلي الله عليه وسلم فقال النبي ': 3298, 'عند النبي صلي الله عليه وسلم جلوسا فجاءت': 3316, 'عند رسول الله صلي الله عليه وسلم اذ قامت': 3325, 'عند النبي صلي الله عليه وسلم فقال لرجل ع': 3472, 'عند النبي صلي الله عليه وسلم فقام يجر ثو': 3738, 'عند النبي صلي الله عليه وسلم فاثني عليه ': 3952, 'عند النبي صلي الله عليه وسلم ونحن عنده ج': 3989, 'عند النبي صلي الله عليه وسلم وكان لي صوا': 4000, 'عند النبي صلي الله عليه وسلم فجاءه رجل ف': 4504, 'عند النبي صلي الله عليه وسلم فقام رجل فق': 4506, 'عنا النبي صلي الله عليه وسلم تحت الشجره ': 4750, 'عند رسول الله صلي الله عليه وسلم اذ قام ': 4788, 'عند النبي صلي الله عليه وسلم فقال ان الل': 4879, 'عنا مع رسول الله صلي الله عليه وسلم من م': 5353, 'عنا النبي صلي الله عليه وسلم في سفر سافر': 5354, 'عند النبي صلي الله عليه وسلم ذات ليله فق': 5373, 'عند رسول الله صلي الله عليه وسلم وقال زا': 5454, 'عند النبي صلي الله عليه وسلم فجاء من الغ': 5524, 'عند رسول الله صلي الله عليه وسلم اذ نظر ': 5925, 'عند رسول الله صلي الله عليه وسلم فاستيقظ': 6166, 'عند النبي صلي الله عليه وسلم سمع نقيضا م': 6222, 'عني النبي صلي الله عليه وسلم ان نخرج في ': 6318, 'عند رسول الله صلي الله عليه وسلم بحرابهم': 6323, 'عند النبي صلي الله عليه وسلم فارسلت اليه': 6349, 'عند النبي صلي الله عليه وسلم فقال وما ذا': 7243, 'عند رسول الله صلي الله عليه وسلم فقال ول': 7245, 'عند رسول الله صلي الله عليه وسلم بمثل حد': 7323, 'عند النبي صلي الله عليه وسلم ثم رجع الي ': 7649, 'عند منبر رسول الله صلي الله عليه وسلم فق': 7985, 'عند رسول الله صلي الله عليه وسلم بشماله ': 8252, 'عند النبي صلي الله عليه وسلم اذ نزلت علي': 9029, 'عند رسول الله صلي الله عليه وسلم فوعظنا ': 9348, 'عنا منادي رسول الله صلي الله عليه وسلم و': 9389, 'عند رسول الله صلي الله عليه وسلم فضحك فق': 9660, 'عند النبي صلي الله عليه وسلم رجلان فشمت ': 9677, 'عند النبي صلي الله عليه وسلم قال فقال وي': 9690, 'عند النبي صلي الله عليه وسلم فلما استيقظ': 9731, 'عند رسول الله صلي الله عليه وسلم فقال يا': 9873, 'عند رسول الله صلي الله عليه وسلم ثلاث حي': 9884, 'عند رسول الله صلي الله عليه وسلم سبعه او': 10568, 'عني النبي صلي الله عليه وسلم ووقف علي قز': 10733, 'عنه رسول الله صلي الله عليه وسلم': 10816, 'عند النبي صلي الله عليه وسلم يعني العزل ': 10866, 'عند النبي صلي الله عليه وسلم وانا ابن خم': 10894, 'عند رسول الله صلي الله عليه وسلم فانفذه ': 10896, 'عند النبي صلي الله عليه وسلم فجاء رجل من': 10905, 'عني النبي صلي الله عليه وسلم بسبسه عينا ': 11100, 'عني بعيره من النبي صلي الله عليه وسلم وا': 11555, 'عند رسول الله صلي الله عليه وسلم فاتينا ': 11764, 'عند النبي صلي الله عليه وسلم فذكر فتنه ف': 11948, 'عند النبي صلي الله عليه وسلم اذ جيء برجل': 12050, 'عند النبي صلي الله عليه وسلم فقال له يرح': 12352, 'عند النبي صلي الله عليه وسلم رجاء ان يقو': 12353, 'عند النبي صلي الله عليه وسلم فمر به رجل ': 12401, 'عند النبي صلي الله عليه وسلم اذ اتته امر': 12862, 'عند النبي صلي الله عليه وسلم فاتي بشراب ': 12902, 'عند رسول الله صلي الله عليه وسلم فقال لم': 13156, 'عند النبي صلي الله عليه وسلم فاتاه رجلان': 13343, 'عنا رسول الله صلي الله عليه وسلم علي ان ': 13431, 'عند النبي صلي الله عليه وسلم فقال كف عنا': 13996, 'عند النبي صلي الله عليه وسلم يرجون ان يق': 14147, 'عند رسول الله صلي الله عليه وسلم وانا شا': 14150, 'عند النبي صلي الله عليه وسلم فاتي باب ام': 14393, 'عند باب النبي صلي الله عليه وسلم فاعطيه ': 14497, 'عند النبي صلي الله عليه وسلم حتي عرف الغ': 14525, 'عند رسول الله صلي الله عليه وسلم نؤلف ال': 14781, 'عند النبي صلي الله عليه وسلم فانكسفت الش': 15688, 'عند حجره النبي صلي الله عليه وسلم فكنت ا': 15762, 'عند النبي صلي الله عليه وسلم فقام فتوضا ': 15814, 'عند رسول الله صلي الله عليه وسلم اذ طلعت': 15954, 'عند النبي صلي الله عليه وسلم هالك بسوء ف': 15957, 'عند رسول الله صلي الله عليه وسلم جلوس في': 16057, 'عنا مع رسول الله صلي الله عليه وسلم': 16461, 'عند النبي صلي الله عليه وسلم فقال احدهما': 16806, 'عند النبي صلي الله عليه وسلم فقامت امراه': 16807, 'عند رسول الله صلي الله عليه وسلم قام رجل': 16912, 'عند رسول الله صلي الله عليه وسلم اذ جاءه': 16917, 'عند النبي صلي الله عليه وسلم وعلي رضي ال': 16918, 'عند رسول الله صلي الله عليه وسلم فقال رج': 16946, 'عنا رسول الله صلي الله عليه وسلم في نسوه': 17261, 'عني النبي صلي الله عليه وسلم يذبحهما بيد': 17419, 'عنه رسول الله صلي الله عليه وسلم ان يباع': 17553, 'عند رسول الله صلي الله عليه وسلم فرفع را': 17603, 'عند رسول الله صلي الله عليه وسلم اذ جاء ': 17623, 'عند رسول الله صلي الله عليه وسلم فراني ر': 17858, 'عند النبي صلي الله عليه وسلم فقام اليه ر': 17982, 'عند النبي صلي الله عليه وسلم فخط خطا وخط': 18162, 'عند النبي صلي الله عليه وسلم فجاء رجل شد': 18199, 'عند النبي صلي الله عليه وسلم وبيده عود ف': 18208, 'عند النبي صلي الله عليه وسلم فاستاذن عما': 18254, 'عند رسول الله صلي الله عليه وسلم فنظر ال': 18276, 'عند النبي صلي الله عليه وسلم فقال اعرابي': 19600, 'عند النبي صلي الله عليه وسلم فساله رجل ع': 19765, 'عني رسول الله صلي الله عليه وسلم فقال اس': 19911, 'عند النبي صلي الله عليه وسلم سبعه او ثما': 19938, 'عند النبي صلي الله عليه وسلم بعرفه فقال ': 20110, 'عند النبي صلي الله عليه وسلم فقال كف جشا': 20243, 'عند رسول الله صلي الله عليه وسلم فسبها ر': 20318, 'عند رسول الله صلي الله عليه وسلم فقال رس': 20492, 'عند باب رسول الله صلي الله عليه وسلم وكا': 20592, 'عند النبي صلي الله عليه وسلم وهو يقص علي': 20631, 'عند رسول الله صلي الله عليه وسلم فذكرنا ': 20832, 'عند النبي صلي الله عليه وسلم قال يا رسول': 1562, 'عند النبي صلي الله عليه وسلم في شراج الح': 1644, 'عند النبي صلي الله عليه وسلم في ليله مظل': 2627, 'عند رسول الله حتي ينفضوا وقال ايضا لئن ر': 3172, 'عند رسول الله حتي ينفضوا ولئن رجعنا الي ': 3175, 'عني النبي صلي الله عليه وسلم يامرنا بالص': 3885, 'عند النبي صلي الله عليه وسلم جاء رجل من ': 4355, 'عنا النبي صلي الله عليه وسلم اسمعناكم وم': 5557, 'عنا اصحاب رسول الله صلي الله عليه وسلم ف': 5811, 'عنا مع رسول الله صلي الله عليه وسلم فقال': 6880, 'عند رسول الله صلي الله عليه وسلم قال ويق': 7212, 'عنه رسول الله صلي الله عليه وسلم فلما كا': 7320, 'عنه رسول الله صلي الله عليه وسلم ان ينتب': 8181, 'عند رسول الله صلي الله عليه وسلم قالت وك': 8892, 'عني بزوجي رسول الله صلي الله عليه وسلم و': 9208, 'عند رسول الله صلي الله عليه وسلم فلا نقض': 9853, 'عني النبي صلي الله عليه وسلم الفداء انزل': 11144, 'عند رسول الله صلي الله عليه وسلم بالليل ': 11426, 'عند النبي صلي الله عليه وسلم قال رسول ال': 11480, 'عند رسول الله صلي الله عليه وسلم فلم ينك': 11981, 'عند النبي صلي الله عليه وسلم فقال له قطع': 12208, 'عند النبي صلي الله عليه وسلم بالزنا فقال': 13345, 'عند النبي صلي الله عليه وسلم فقال لا تلع': 13672, 'عند رسول الله حتي ينفضوا و لئن رجعنا الي': 14435, 'عند النبي صلي الله عليه وسلم قالوا انه ق': 15248, 'عندي رسول الله صلي الله عليه وسلم فامرت ': 16344, 'عني النبي صلي الله عليه وسلم يوم النحر ا': 17400, 'عند النبي صلي الله عليه وسلم ثم نطهر ولم': 18562, 'عند النبي صلي الله عليه وسلم ونحن نختضب ': 18577, 'عني النبي صلي الله عليه وسلم قد اعطيتها ': 20410, 'عنا رسول الله صلي الله عليه وسلم يقول ان': 20683, 'عند النبي صلي الله عليه وسلم فاتاه قوم م': 6486, 'عنهما رخص النبي صلي الله عليه وسلم': 1205, 'عنه وتبسم النبي صلي الله عليه وسلم قال ك': 1428, 'عنها ما كان النبي صلي الله عليه وسلم يصن': 3448, 'عني منحر النبي صلي الله عليه وسلم': 3576, 'عنه رسول الله صلي الله عليه وسلم وهو في ': 3858, 'عنها هل كان النبي صلي الله عليه وسلم يصو': 6715, 'عنها يا رسول الله ايرجع الناس باجرين وار': 6860, 'عنا مع رسول الله صلي الله عليه وسلم فلما': 6870, 'عني نسوه النبي صلي الله عليه وسلم وساق ا': 8870, 'عني رسول الله صلي الله عليه وسلم استودع ': 11086, 'عنه سال رسول الله صلي الله عليه وسلم فقا': 1, 'عنه وكان رسول الله صلي الله عليه وسلم حي': 558, 'عنه اكان النبي صلي الله عليه وسلم يصلي ا': 808, 'عنهما مر النبي صلي الله عليه وسلم علي قب': 938, 'عنه خرج رسول الله صلي الله عليه وسلم في ': 997, 'عنهما نهي النبي صلي الله عليه وسلم عن بي': 1018, 'عنه ارني النبي صلي الله عليه وسلم حين يو': 1058, 'عنه كان ردف النبي صلي الله عليه وسلم من ': 1063, 'عنه امر النبي صلي الله عليه وسلم عليا رض': 1074, 'عنها خرجنا مع النبي صلي الله عليه وسلم و': 1078, 'عنها خرجنا مع رسول الله صلي الله عليه وس': 1141, 'عنهما كان ردف النبي صلي الله عليه وسلم م': 1166, 'عنه استاذن النبي صلي الله عليه وسلم ليبي': 1207, 'عنه كم اعتمر النبي صلي الله عليه وسلم قا': 1221, 'عنها يا رسول الله يصدر الناس بنسكين واصد': 1229, 'عنهما قد احصر رسول الله صلي الله عليه وس': 1246, 'عنه سئل رسول الله صلي الله عليه وسلم ما ': 1271, 'عنه اعتمر النبي صلي الله عليه وسلم في ذي': 1273, 'عنه لازواج النبي صلي الله عليه وسلم في ا': 1279, 'عنه اقبلنا مع النبي صلي الله عليه وسلم م': 1290, 'عنها كان النبي صلي الله عليه وسلم يدركه ': 1336, 'عنهما بلغ النبي صلي الله عليه وسلم اني ا': 1374, 'عنه دخل النبي صلي الله عليه وسلم علي ام ': 1378, 'عنه نهي النبي صلي الله عليه وسلم عن صوم ': 1380, 'عنها هل كان رسول الله صلي الله عليه وسلم': 1383, 'عنه كان رسول الله صلي الله عليه وسلم يجا': 1398, 'عنها اتت النبي صلي الله عليه وسلم وهو مع': 1418, 'عنها دخل علي رسول الله صلي الله عليه وسل': 1503, 'عنه بايعت رسول الله صلي الله عليه وسلم ع': 1505, 'عنه جعل رسول الله صلي الله عليه وسلم الش': 1548, 'عنها قلت يا رسول الله ان لي جارين فالي ا': 1581, 'عنها واستاجر النبي صلي الله عليه وسلم وا': 1585, 'عنهما نهي رسول الله صلي الله عليه وسلم ا': 1595, 'عنهما ان النبي صلي الله عليه وسلم لم ينه': 1635, 'عنه دعا النبي صلي الله عليه وسلم الانصار': 1659, 'عنهما نهي النبي صلي الله عليه وسلم عن ال': 1663, 'عنه اتي النبي صلي الله عليه وسلم رجل يتق': 1677, 'عنها لما ثقل النبي صلي الله عليه وسلم فا': 1806, 'عنه اتيت النبي صلي الله عليه وسلم في الم': 1816, 'عنها تقول سمع رسول الله صلي الله عليه وس': 1881, 'عنهما هل كان النبي صلي الله عليه وسلم او': 1898, 'عنه قلت يا رسول الله ان من توبتي ان انخل': 1910, 'عنه استفتي رسول الله صلي الله عليه وسلم ': 1911, 'عنه سالت رسول الله صلي الله عليه وسلم قل': 1920, 'عنه كان النبي صلي الله عليه وسلم ينقل وي': 1959, 'عنه استقبلهم النبي صلي الله عليه وسلم عل': 1984, 'عنها تقول كان النبي صلي الله عليه وسلم س': 1996, 'عنه سمع النبي صلي الله عليه وسلم يقول يو': 2040, 'عنها توفي النبي صلي الله عليه وسلم في بي': 2142, 'عنها سالت النبي صلي الله عليه وسلم عن ال': 2278, 'عنهما قام رسول الله صلي الله عليه وسلم ف': 2315, 'عنه قيل يا رسول الله من اكرم الناس قال ا': 2330, 'عنه سئل رسول الله صلي الله عليه وسلم من ': 2354, 'عنها فرجع النبي صلي الله عليه وسلم الي خ': 2362, 'عنهما كان النبي صلي الله عليه وسلم يخطب ': 2502, 'عنه اخرج النبي صلي الله عليه وسلم ذات يو': 2533, 'عنهما بشر النبي صلي الله عليه وسلم خديجه': 2636, 'عنه ما حجبني رسول الله صلي الله عليه وسل': 2638, 'عنهم لما توفي النبي صلي الله عليه وسلم ق': 2713, 'عنه اتي النبي صلي الله عليه وسلم فساله ق': 2835, 'عنهم جلس رسول الله صلي الله عليه وسلم يع': 2850, 'عنها دخل علي النبي صلي الله عليه وسلم وع': 2888, 'عنه بعثنا رسول الله صلي الله عليه وسلم م': 2905, 'عنها كان النبي صلي الله عليه وسلم يقول ف': 2953, 'عنه قبل النبي صلي الله عليه وسلم بعد موت': 2972, 'عنهما اوصي النبي صلي الله عليه وسلم فقال': 2974, 'عنه قلت يا رسول الله يدخل عليك البر والف': 3111, 'عنه سئل النبي صلي الله عليه وسلم عن الحم': 3215, 'عنهما تزوج النبي صلي الله عليه وسلم وهو ': 3311, 'عنها تزوجني النبي صلي الله عليه وسلم فات': 3331, 'عنها كان رسول الله صلي الله عليه وسلم اذ': 3370, 'عنها توفي النبي صلي الله عليه وسلم حين ش': 3460, 'عنه قسم النبي صلي الله عليه وسلم بيننا ت': 3501, 'عنهما نهي النبي صلي الله عليه وسلم عن لح': 3553, 'عنه نهي النبي صلي الله عليه وسلم عن الدب': 3603, 'عنه نهي النبي صلي الله عليه وسلم ان يشرب': 3626, 'عنه اتيت النبي صلي الله عليه وسلم في مرض': 3638, 'عنه مر بي النبي صلي الله عليه وسلم وانا ': 3650, 'عنه قبل النبي صلي الله عليه وسلم وهو ميت': 3683, 'عنها قدم رسول الله صلي الله عليه وسلم من': 3867, 'عنه قدم علي النبي صلي الله عليه وسلم سبي': 3901, 'عنهما كان رسول الله صلي الله عليه وسلم ي': 3905, 'عنها كان النبي صلي الله عليه وسلم يصلي م': 4124, 'عنهما كان النبي صلي الله عليه وسلم اذا ا': 4141, 'عنه سالوا رسول الله صلي الله عليه وسلم ح': 4162, 'عنه اتي النبي صلي الله عليه وسلم برجل قد': 4473, 'عنه ورسول الله صلي الله عليه وسلم واضع ر': 4513, 'عنه خرج النبي صلي الله عليه وسلم في غداه': 4747, 'عنها كم كان رسول الله صلي الله عليه وسلم': 6078, 'عنه قسم رسول الله صلي الله عليه وسلم قسم': 6539, 'عنها اكان رسول الله صلي الله عليه وسلم ي': 6716, 'عنها كان رسول الله صلي الله عليه وسلم يج': 6763, 'عنها اتت رسول الله صلي الله عليه وسلم فق': 6838, 'عنه قلت لرسول الله صلي الله عليه وسلم لو': 14293, 'عنها كان النبي صلي الله عليه وسلم لا ينا': 14491, 'عنها فقدت رسول الله صلي الله عليه وسلم م': 15474, 'عنها فقلت يا رسول الله ابن بي قال اعطها ': 16859, 'عنها قطع رسول الله صلي الله عليه وسلم في': 17683, 'عنه ان رسول الله صلي الله عليه وسلم خرج ': 17990, 'عندهم ورسول الله صلي الله عليه وسلم جالس': 1512, 'قال النبي صلي الله عليه وسلم يا عائشه لو': 102, 'قال كان رسول الله صلي الله عليه وسلم يقر': 10437, 'ان رسول الله صلي الله عليه وسلم اعتمر ار': 10768, 'ان النبي صلي الله عليه وسلم استعمل رجلا ': 11282, 'انه وفد الي رسول الله صلي الله عليه وسلم': 11324, 'قالت كان وساده رسول الله صلي الله عليه و': 11882, 'انظر الي رسول الله صلي الله عليه وسلم ال': 12043, 'عنه رسول الله صلي الله عليه وسلم ان يبيت': 1137, 'عنه علي النبي صلي الله عليه وسلم من اليم': 1075, 'عنه علي منبر النبي صلي الله عليه وسلم يق': 3035, 'عنه علي رسول الله صلي الله عليه وسلم وعن': 3968, 'عنه الي النبي صلي الله عليه وسلم بذهيبه ': 2321, 'عنه الي رسول الله صلي الله عليه وسلم من ': 2907, 'عنه في حجر رسول الله صلي الله عليه وسلم ': 9889, 'عنا مع رسول الله صلي الله عليه وسلم فاهل': 1244, 'عنا مع رسول الله صلي الله عليه وسلم فخرج': 6892, 'عنها جهر النبي صلي الله عليه وسلم في صلا': 717, 'عنها كيف صلاه النبي صلي الله عليه وسلم ب': 783, 'عنها شكوت الي رسول الله صلي الله عليه وس': 1131, 'عنه قدم النبي صلي الله عليه وسلم المدينه': 1286, 'عنه يبلغ به النبي صلي الله عليه وسلم قال': 1860, 'عنه لما قدم رسول الله صلي الله عليه وسلم': 1916, 'عنهما خرج النبي صلي الله عليه وسلم عام ا': 2860, 'عنه قيل يا رسول الله اما السلام عليك فقد': 3115, 'عنهما امرنا النبي صلي الله عليه وسلم بسب': 3347, 'عنه اصبح رسول الله صلي الله عليه وسلم عر': 3519, 'عنه ان النبي صلي الله عليه وسلم قال لا ي': 3597, 'عنهما مر النبي صلي الله عليه وسلم علي رج': 3991, 'عنها صنع النبي صلي الله عليه وسلم شيئا ت': 4814, 'عنه بعد وفاه رسول الله صلي الله عليه وسل': 8913, 'عنهما علمني رسول الله صلي الله عليه وسلم': 10444, 'عنه زمن النبي صلي الله عليه وسلم فكان شع': 11082, 'عني كتاب قطيعه النبي صلي الله عليه وسلم': 11323, 'عني الا رسول الله صلي الله عليه وسلم ضحي': 12289, 'عني ولقد رايت رسول الله صلي الله عليه وس': 12486, 'عني وقد رايت رسول الله صلي الله عليه وسل': 12529, 'عنه يا رسول الله قد شبت قال شيبتني هود و': 14429, 'عني بالنبي صلي الله عليه وسلم فقلت ما لي': 14695, 'عنه انما نهي رسول الله صلي الله عليه وسل': 15131, 'عنهما ان النبي صلي الله عليه وسلم نهي عن': 17370, 'عند رسول الله صلي الله عليه وسلم قال وما': 16833, 'عنه رسول الله صلي الله عليه وسلم فقال ال': 12576, 'عن رسول الله صلي الله عليه وسلم عشر ركعا': 12737, 'قال يا رسول الله ان امي توفيت افينفعها ا': 12864, 'قالت يا رسول الله ان ابي ادركته فريضه ال': 13018, 'قال النبي صلي الله عليه وسلم اصنعوا لاهل': 13063, 'قال يا رسول الله انا بارض اهل الكتاب فنط': 13558, 'قال يا رسول الله استعملت فلانا ولم تستعم': 13802, 'قال يا رسول الله من خير الناس قال من طال': 13904, 'قال يا رسول الله اي الناس خير قال من طال': 13905, 'سمعت رسول الله صلي الله عليه وسلم يقول ل': 13998, 'سمعت رسول الله صلي الله عليه وسلم ينهي ع': 14178, 'سمعت النبي صلي الله عليه وسلم جمع ابويه ': 14215, 'قال يا رسول الله لو صلينا خلف المقام فنز': 14292, 'سمعت رسول الله صلي الله عليه وسلم يقول ط': 14389, 'قال يا رسول الله ان شرائع الاسلام قد كثر': 14467, 'عند النبي صلي الله عليه وسلم فقال اني لا': 14638, 'سمعت النبي صلي الله عليه وسلم يفدي احدا ': 14681, 'قال لي النبي صلي الله عليه وسلم يا ذا ال': 14718, 'قالت يا رسول الله انس خادمك ادع الله له ': 14719, 'انس من النبي صلي الله عليه وسلم قال خدمه': 14720, 'عن رسول الله صلي الله عليه وسلم مني الا ': 14722, 'انظرن الي صلاه رسول الله صلي الله عليه و': 12642, 'قال النبي صلي الله عليه وسلم انظر اليها ': 13123, 'عن رسول الله صلي الله عليه وسلم المحل وا': 13144, 'عن رسول الله صلي الله عليه وسلم اكل الرب': 13187, 'عن رسول الله صلي الله عليه وسلم الراشي و': 13280, 'قال رسول الله صلي الله عليه وسلم لاهلها ': 13518, 'انصار سالوا النبي صلي الله عليه وسلم فاع': 13700, 'عن رسول الله صلي الله عليه وسلم المتشبها': 14181, 'عن رسول الله صلي الله عليه وسلم المخنثين': 14182, 'قال النبي صلي الله عليه وسلم اني لاستغفر': 14414, 'قال النبي صلي الله عليه وسلم هذا خالي فل': 14679, 'ان يسال له رسول الله صلي الله عليه وسلم ': 9823, 'انا اسير مع رسول الله صلي الله عليه وسلم': 10469, 'عن خضاب النبي صلي الله عليه وسلم فذكر ان': 11914, 'ان افرق راس رسول الله صلي الله عليه وسلم': 11903, 'ان استفتي لها رسول الله صلي الله عليه وس': 11438, 'ان تخدم رسول الله صلي الله عليه وسلم ما ': 11782, 'عن يسار رسول الله صلي الله عليه وسلم وام': 10994, 'عن رايه رسول الله صلي الله عليه وسلم ما ': 11080, 'انا ورسول الله صلي الله عليه وسلم فاغتسل': 12540, 'قال علي قام رسول الله صلي الله عليه وسلم': 13094, 'قال النبي صلي الله عليه وسلم اشتريها فان': 13224, 'قالت قبض روح رسول الله صلي الله عليه وسل': 13524, 'قال النبي صلي الله عليه وسلم الولاء لمن ': 13757, 'ذكروا ذلك لرسول الله صلي الله عليه وسلم ': 13152, 'ان اهله اتوا النبي صلي الله عليه وسلم فق': 13219, 'قال رايت رسول الله صلي الله عليه وسلم يت': 13532, 'قالت يا رسول الله فاين يكون الناس قال عل': 14359, 'قال الناس يا رسول الله عن اي النعيم نسال': 14456, 'قال رايت رسول الله صلي الله عليه وسلم فع': 12996, 'قال كان رسول الله صلي الله عليه وسلم يصن': 6310, 'عن رسول الله صلي الله عليه وسلم عن الله ': 12759, 'ان النبي صلي الله عليه وسلم مر به وهو با': 13034, 'قال رسول الله صلي الله عليه وسلم اذا فسا': 13169, 'ان رسول الله صلي الله عليه وسلم قال لا ن': 13441, 'اخبرنا رسول الله صلي الله عليه وسلم ان ا': 14198};
function loadLists() {
  let o = null;
  try { o = JSON.parse(localStorage.getItem(LKEY) || 'null'); } catch (e) {}
  LISTS = o && Array.isArray(o.lists) ? o.lists.filter((l) => l && typeof l.name === 'string' && Array.isArray(l.items)) : [];
  let first = null, changed = false;
  LISTS.forEach((l) => {
    const out = [];
    l.items.forEach((it) => {
      const i = it[0], f = it[1];
      const okRow = (typeof i === 'number' && i >= 0 && i < rows.length);
      if (okRow && idx[i] !== undefined && fpr(i) === f) { out.push(it); return; }
      if (!first) { first = new Map(); idx.forEach((t, k) => { const q = (t || '').slice(0, 40); if (!first.has(q)) first.set(q, k); }); }
      const ai = aliasOf(f, i);
      if (ai !== undefined && idx[ai] !== undefined) { out.push([ai, fpr(ai)]); changed = true; }
      else if (first.has(f)) { out.push([first.get(f), f]); changed = true; }
      else if (okRow && idx[i] !== undefined) { out.push([i, fpr(i)]); changed = true; }
      else if (okRow) { out.push([i, f]); changed = true; }
      else { changed = true; keepOrphan('lists', it); }
    });
    l.items = out;
  });
  const rcL = remapAll();
  favList();
  const restored = restoreOrphans();
  if (changed || rcL || restored) saveLists();
}
function restoreOrphans() {
  let o = null;
  try { o = JSON.parse(localStorage.getItem(OKEY) || 'null'); } catch (e) { return 0; }
  if (!o || !Array.isArray(o.lists) || !o.lists.length) return 0;
  let n = 0;
  let l = LISTS.find((x) => x.name === 'مسترجعة');
  o.lists.forEach((it) => {
    if (!Array.isArray(it)) return;
    const i = it[0], f = it[1];
    let row = (typeof i === 'number' && i >= 0 && i < rows.length && idx[i] !== undefined) ? i : -1;
    if (row < 0 && typeof f === 'string') { for (let k = 0; k < idx.length; k++) { if (idx[k] && idx[k].slice(0, 40) === f) { row = k; break; } } }
    if (row < 0) return;
    if (!l) { l = { id: newId(), name: 'مسترجعة', items: [] }; LISTS.push(l); }
    if (!l.items.some((x) => x[0] === row)) { l.items.push([row, fpr(row)]); n++; }
  });
  try { o.lists = []; localStorage.setItem(OKEY, JSON.stringify(o)); } catch (e) {}
  return n;
}
function saveLists() {
  if (!STORE_OK) return false;
  try { localStorage.setItem(LKEY, JSON.stringify({ v: 1, lists: LISTS })); return true; }
  catch (e) { alert('تعذّر حفظ القوائم على الجهاز: ' + e.message); return false; }
}
const findList = (id) => LISTS.find((l) => l.id === id);
const inList = (l, i) => l.items.some((it) => it[0] === i);
const visItems = (l) => l.items.filter((it) => it[0] >= 0 && it[0] < rows.length);   // v707: القوائم بتعرض المحفوظ حتى لو الصف مخفي من الفهرس
const FAVN = 'المفضلة';
const isFav = (l) => l.name === FAVN;
const favList = () => { let l = LISTS.find(isFav); if (!l) { l = { id: 'fav', name: FAVN, items: [] }; LISTS.unshift(l); } return l; };
const inFav = (i) => { const l = LISTS.find(isFav), r = repOf(i); return !!l && l.items.some((it) => repOf(it[0]) === r); };
const inAny = (i) => LISTS.some((l) => !isFav(l) && inList(l, i));
const newId = () => 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// ---- ترتيب القوائم يدويًا: سحب من المقبض، أو كتابة رقم الموضع، مع تراجع ----
let undoOrd = null, drg = null;
function visOrder(l) {
  const seen = new Set(), out = [];
  visItems(l).forEach((it) => { const r = repOf(it[0]); if (!seen.has(r)) { seen.add(r); out.push([r, it[1]]); } });
  return out;
}
function setVisOrder(l, order) {
  const keep = new Set(order.map((it) => it[0]));
  l.items = order.concat(l.items.filter((it) => !keep.has(repOf(it[0]))));
}
const snapOrder = (l) => ({ id: l.id, items: l.items.map((it) => [it[0], it[1]]), lpg: lpg });
const ARD = '٠١٢٣٤٥٦٧٨٩', ARD2 = '۰۱۲۳۴۵۶۷۸۹';
function numOf(s) {
  const d = String(s || '').replace(/[٠-٩]/g, (c) => String(ARD.indexOf(c))).replace(/[۰-۹]/g, (c) => String(ARD2.indexOf(c))).replace(/[^0-9]/g, '');
  return d ? parseInt(d, 10) : NaN;
}
function moveTo(pos, target) {
  const l = findList(lv); if (!l) return;
  const order = visOrder(l), n = order.length;
  if (n < 2) return;
  if (!(target >= 1 && target <= n)) { toast('الرقم لازم يكون من ١ إلى ' + ar(n)); return; }
  if (target === pos) { toast('هو أصلًا في الموضع ده'); return; }
  undoOrd = snapOrder(l);
  order.splice(target - 1, 0, order.splice(pos - 1, 1)[0]);
  setVisOrder(l, order); saveLists();
  lpg = Math.floor((target - 1) / PAGE);
  renderLists(); window.scrollTo(0, 0);
  toast('بقى رقم ' + ar(target) + ' في القائمة');
}
function mvPrompt(btn) {
  const card = btn.closest('.card'), wrap = card && card.parentElement;
  const k = wrap ? Array.prototype.indexOf.call(wrap.children, card) : -1;
  if (k < 0) return;
  const l = findList(lv); if (!l) return;
  const pos = lpg * PAGE + k + 1, n = visOrder(l).length;
  const ans = prompt('اكتب رقم الموضع الجديد للحديث (من ١ إلى ' + ar(n) + '):', ar(pos));
  if (ans === null) return;
  const t = numOf(ans);
  if (!(t >= 1)) { toast('اكتب رقمًا صحيحًا'); return; }
  moveTo(pos, Math.min(t, n));
}
$('listsView').addEventListener('pointerdown', (e) => {
  const h = e.target.closest('[data-drag]'); if (!h) return;
  const card = h.closest('.card'); if (!card || !findList(lv)) return;
  e.preventDefault();
  try { h.setPointerCapture(e.pointerId); } catch (er) {}
  drg = { card: card, id: e.pointerId, y0: e.clientY, moved: false };
  card.classList.add('dragging');
});
$('listsView').addEventListener('pointermove', (e) => {
  if (!drg || e.pointerId !== drg.id) return;
  if (!drg.moved && Math.abs(e.clientY - drg.y0) < 8) return;
  drg.moved = true; e.preventDefault();
  const wrap = drg.card.parentElement; if (!wrap) return;
  const kids = Array.prototype.filter.call(wrap.children, (c) => c.classList.contains('card'));
  let ref = null;
  kids.forEach((c) => { if (c === drg.card) return; const r = c.getBoundingClientRect(); if (e.clientY > r.top + r.height / 2) ref = c; });
  if (ref) { if (drg.card.previousElementSibling !== ref) wrap.insertBefore(drg.card, ref.nextElementSibling); }
  else if (wrap.firstElementChild !== drg.card) wrap.insertBefore(drg.card, wrap.firstElementChild);
});
function endDrag(e) {
  if (!drg || (e && e.pointerId !== undefined && e.pointerId !== drg.id)) return;
  const d = drg; drg = null;
  d.card.classList.remove('dragging');
  if (!d.moved) return;
  const wrap = d.card.parentElement, l = findList(lv); if (!l || !wrap) return;
  const seen = new Set(), order = [];
  wrap.querySelectorAll('article.card').forEach((c) => { const rd = c.querySelector('.rd'); const r = rd ? +rd.dataset.i : -1; if (r >= 0 && !seen.has(r)) { seen.add(r); order.push(r); } });
  const full = visOrder(l), start = lpg * PAGE;
  const page = full.slice(start, start + PAGE);
  const byRep = new Map(page.map((it) => [it[0], it]));
  const nw = order.map((r) => byRep.get(r)).filter(Boolean);
  page.forEach((it) => { if (!nw.some((x) => x[0] === it[0])) nw.push(it); });
  if (nw.map((x) => x[0]).join(',') === page.map((x) => x[0]).join(',')) return;
  undoOrd = snapOrder(l);
  setVisOrder(l, full.slice(0, start).concat(nw, full.slice(start + PAGE)));
  saveLists(); renderLists();
  toast('اتحفظ الترتيب');
}
$('listsView').addEventListener('pointerup', endDrag);
$('listsView').addEventListener('pointercancel', endDrag);

// ---- خواطري: personal note per hadith (localStorage, [rowIndex, fingerprint, text]) ----
const NKEY = 'sahih.notes.v1';
let NOTES = [], curN = -1;
function loadNotes() {
  let o = null;
  try { o = JSON.parse(localStorage.getItem(NKEY) || 'null'); } catch (e) {}
  const raw = o && Array.isArray(o.notes) ? o.notes.filter((n) => Array.isArray(n) && typeof n[2] === 'string' && n[2].trim()) : [];
  let first = null, changed = false; NOTES = [];
  raw.forEach((n) => {
    const i = n[0], f = n[1];
    if (idx[i] !== undefined && fpr(i) === f) { NOTES.push([i, f, n[2]]); return; }
    changed = true;
    if (!first) { first = new Map(); idx.forEach((t, k) => { const q = t.slice(0, 40); if (!first.has(q)) first.set(q, k); }); }
    const ai = aliasOf(f, i);
    if (ai !== undefined && idx[ai] !== undefined) NOTES.push([ai, fpr(ai), n[2]]);
    else if (first.has(f)) NOTES.push([first.get(f), f, n[2]]);
    else keepOrphan('notes', n);
  });
  const rcN = remapAll();
  if (changed || rcN) saveNotes();
}
function saveNotes() {
  if (!STORE_OK) return false;
  try { localStorage.setItem(NKEY, JSON.stringify({ v: 1, notes: NOTES })); return true; }
  catch (e) { alert('تعذّر حفظ الخواطر على الجهاز: ' + e.message); return false; }
}
const noteOf = (i) => { const n = NOTES.find((x) => x[0] === i); return n ? n[2] : ''; };
function setNote(i, t) {
  t = t.trim().slice(0, 2000);
  NOTES = NOTES.filter((x) => x[0] !== i);
  if (t) NOTES.push([i, fpr(i), t]);
  return saveNotes();
}
function nbBtn(i) {
  return '<button type="button" class="nb' + (noteOf(i) ? ' on' : '') + '" data-i="' + i + '" aria-label="خاطرة على الحديث" title="خاطرتي"><svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h14a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-8l-5 4v-4H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z"/><path d="M8 9h8M8 12h5"/></svg></button>';
}
function noteBlk(i) { const t = noteOf(i); return t ? '<div class="nt" data-ni="' + i + '"><b>خاطرتي:</b> ' + esc(t).replace(/\n/g, '<br>') + '</div>' : ''; }
// كلمات القول بلون أسمر — على البطاقات الظاهرة بس، وجوه «» الكلام يفضل أزرق
const QW = ['\u064A\u0642\u0648\u0644\u0648\u0646','\u0641\u0642\u0627\u0644','\u0648\u0642\u0627\u0644','\u0648\u0642\u0648\u0644','\u0623\u0642\u0648\u0644','\u0627\u0642\u0648\u0644','\u0646\u0642\u0648\u0644','\u0642\u0627\u0644\u062A','\u0642\u0644\u0646\u0627','\u0642\u0644\u062A','\u064A\u0642\u0648\u0644','\u0642\u0627\u0644'];
const QD = '[\u0610-\u061A\u064B-\u0655\u0670\u06D6-\u06ED]*';
const QSEP = '[\\s\u060C\u061B\u061F.:;!?\u00AB\u00BB"()\\[\\]{}\u2013\u2014-]';
const QRE = new RegExp('(^|' + QSEP + ')(' + QW.map((w) => w.split('').map((ch) => ch + QD).join('')).join('|') + ')(?=$|' + QSEP + ')', 'g');
// هل النص كله كلام مباشر جوه «»؟ لو بيبدأ بصيغة رواية (أن/عن/أنه) وفيه «قال» يبقى رواية مش كلام
const QTESTSRC = '(' + QW.map((w) => w.split('').map((ch) => ch + QD).join('')).join('|') + ')';
const QTEST = new RegExp('(^|' + QSEP + ')' + QTESTSRC + '(?=$|' + QSEP + ')');
function plainTxt(t) {
  return t.replace(/[\u0610-\u061A\u064B-\u0655\u0670\u06D6-\u06ED\u200B-\u200F\u061C\uFEFF]/g, '');
}
// بلوك «» يبقى أزرق بس لو مش رواية:
// مش بيبدأ بصيغة رواية، ومفيش فيه ذكر النبي ﷺ في أول ٤٠ حرف
const BLOCK_START = /^(?:أ|ا)ن(?:\s|ه|ها)|^عن(?:\s|ه)|^قال|^قالت|^حدثنا|^أخبرنا|^اخبرنا|^ذكر|^روى|^بينا|^بينما|^كنت|^كنا|^رأيت|^سمعت|^لما|^كان|^كانت|^قدم|^قدمنا|^دخلت|^دخل/;
const PROPHET_RE = /رسول\s*الل|النبي|\uFDFA/;
// v816: بلوك يبدأ بكلام صحابي (قلت/قلنا/سألت/سألنا/حدثني/أخبرني) رواية مش كلام نبي، إلا لو فيه ذكر للنبي جواه
const COMPANION_START = /^(?:و?ف?قلت|و?ف?قلنا|و?ف?سألت|و?ف?سألنا|سألته|سألتها|أخبرني|اخبرني|حدثني|ذكرت)/;
function narrQuote(inner) {
  const p = plainTxt(inner).trim();
  if (COMPANION_START.test(p)) return true;
  if (BLOCK_START.test(p)) return true;
  if (PROPHET_RE.test(p.slice(0, 40))) return true;
  return false;
}
function wholeQuoted(seg) {
  if (!/^[\s\u200B-\u200F]*[\u00AB"]/.test(seg) || /[\u00BB"][\s\u200B-\u200F]*$/.test(seg) === false) return false;
  return !narrQuote(seg.replace(/^[\s\u200B-\u200F]*[\u00AB"]/, '').replace(/[\u00BB"][\s\u200B-\u200F]*$/, ''));
}
function colorQala(root) {
  if (!root || !root.querySelectorAll) return;
  const blocks = root.querySelectorAll('.matn');
  for (let i = 0; i < blocks.length; i++) {
    const card = blocks[i];
    const walk = document.createTreeWalker(card, NodeFilter.SHOW_TEXT, null);
    const nodes = [];
    let n;
    while ((n = walk.nextNode())) {
      if (!n.data || n.data.length < 2) continue;
      if (n.parentElement && n.parentElement.closest('.pq,.par,.vref,.aya,.sal,.rawi,.takh,.num')) continue;
      nodes.push(n);
    }
    for (let k = 0; k < nodes.length; k++) {
      const node = nodes[k], t = node.data;
      QRE.lastIndex = 0;
      let m, out = '', last = 0, hit = false;
      while ((m = QRE.exec(t))) {
        const st = m.index + m[1].length, en = st + m[2].length;
        out += esc(t.slice(last, st)) + '<span class="qw">' + esc(t.slice(st, en)) + '</span>';
        last = en; hit = true;
      }
      if (!hit) continue;
      out += esc(t.slice(last));
      const holder = document.createElement('span');
      holder.innerHTML = out;
      node.replaceWith.apply(node, Array.prototype.slice.call(holder.childNodes));
    }
  }
}
function decorNotes(root) {
  colorQala(root || document);
  (root || document).querySelectorAll('article.card').forEach((c) => {
    const old = c.querySelector('.nt'); if (old) old.remove();
    const rd = c.querySelector('.rd'); if (!rd) return;
    const h = noteBlk(+rd.dataset.i); if (h) c.insertAdjacentHTML('beforeend', h);
  });
}
function refreshNb() {
  document.querySelectorAll('.nb').forEach((b) => b.classList.toggle('on', !!noteOf(+b.dataset.i)));
  decorNotes(document);
}
function openNote(i) {
  curN = i; $('nTxt').value = noteOf(i); $('nDel').hidden = !noteOf(i); $('nOv').hidden = false; $('nTxt').focus();
}
function closeNote() { $('nOv').hidden = true; curN = -1; if (!$('listsView').hidden && lv === '#n') renderLists(); }
document.addEventListener('click', (e) => {
  const b = e.target.closest('.nb'); if (!b) return;
  openNote(+b.dataset.i);
});
$('nOv').addEventListener('click', (e) => {
  if (e.target === $('nOv') || e.target.id === 'nClose') { closeNote(); return; }
  if (e.target.id === 'nSave') { if (setNote(curN, $('nTxt').value)) { refreshNb(); closeNote(); } return; }
  if (e.target.id === 'nDel') { if (confirm('هل تريد حذف الخاطرة؟')) { setNote(curN, ''); refreshNb(); closeNote(); } }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('nOv').hidden) closeNote(); });

// مؤقت (بطلب من مصطفى، ١٨ ديسمبر): زرار ⚠️ مخفي من شريط البطاقات لحد ما يخلص التعديلات.
// الفورم شغال على #report — رجّع الزرار بتغيير RB_SHOW لـ true بس.
const RB_SHOW = true;
function rbBtn(i) {
  if (!RB_SHOW) return '';
  return '<button type="button" class="rb" data-i="' + i + '" aria-label="الإبلاغ عن مشكلة في الحديث" title="إبلاغ عن مشكلة"><svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5L22 20.5H2z"/><path d="M12 10v5"/><path d="M12 17.8v.2"/></svg></button>';
}
// ---- report a problem: in-app form -> public ntfy topic (read by the maintainer); queued while offline ----
const RP_HOSTS = ['https://ntfy.adminforge.de/', 'https://ntfy.envs.net/'];
const RP_TOPIC = 'sahih-reports-ZeZe4rA2mFiijGBVUJ8xOfW2';
const RQKEY = 'sahih.reports.q';
const RSNT = 'sahih.reports.sent';
let DONESET = new Set();
async function rpLoadDone() { try { const r = await fetch('done.json?t=' + Date.now(), { cache: 'no-store' }); const arr = await r.json(); if (Array.isArray(arr)) DONESET = new Set(arr); } catch (e) {} }
const RTS = 'sahih.reports.ts';
let rpI = -1;
function rpQueue() { try { return JSON.parse(localStorage.getItem(RQKEY) || '[]'); } catch (e) { return []; } }
function rpSent() { try { return JSON.parse(localStorage.getItem(RSNT) || '[]'); } catch (e) { return []; } }
function rpMarkSent(i, nonce) { try { const s = rpSent(); s.push({ n: nonce, i: i, t: Date.now() }); localStorage.setItem(RSNT, JSON.stringify(s.slice(-200))); } catch (e) {} }
function rpDoneNote(i) { const s = rpSent().filter((x) => x.i === i); for (const x of s) if (DONESET.has(x.n)) return ' · تم تنفيذ بلاغك ✓'; return ''; }
function rpSave(q) { try { localStorage.setItem(RQKEY, JSON.stringify(q)); } catch (e) {} }
function rpNonce() { return 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
// v894: كل نداء شبكة للبلاغات له مهلة — fetch بدون مهلة كان ممكن يعلّق النافذة مفتوحة للأبد
function rpFetch(url, opts, ms) {
  const ctl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
  const t = setTimeout(() => { if (ctl) { try { ctl.abort(); } catch (e) {} } }, ms || 8000);
  const o = Object.assign({}, opts || {});
  if (ctl) o.signal = ctl.signal;
  return fetch(url, o).finally(() => clearTimeout(t));
}
async function rpPost(r) {
  const body = JSON.stringify({ topic: RP_TOPIC, title: 'بلاغ حديث ' + r.i + ' - ' + r.book, tags: ['warning'], message: r.msg + '\nمعرّف البلاغ: ' + r.nonce });
  const out = [];
  for (const host of RP_HOSTS) {
    try {
      const res = await rpFetch(host, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body }, 7000);
      const j = await res.json().catch(() => ({}));
      if (res.ok && j.id) { out.push({ host: host, id: j.id }); break; }
    } catch (e) {}
  }
  if (!out.length) throw new Error('no report endpoint accepted the report');
  return out;
}
// v571: التأكد بمعرّف البلاغ نفسه (nonce) — الخدمة ساعات بترد 200 بمعرّف رسالة وبعدين الرسالة مش بتتسجل
async function rpConfirm(nonce) {
  if (!nonce) return false;
  for (let round = 0; round < 2; round++) {
    for (const host of RP_HOSTS) {
      try {
        const res = await rpFetch(host + RP_TOPIC + '/json?poll=1&since=10m&limit=200', { cache: 'no-store' }, 6000);
        const txt = await res.text();
        if (txt && txt.indexOf(nonce) >= 0) return true;
      } catch (e) {}
    }
    if (round < 1) await new Promise((ok) => setTimeout(ok, 1000));
  }
  return false;
}
let rpBusy = false;
async function rpFlush() {
  if (rpBusy) return;
  let q = rpQueue(); if (!q.length || navigator.onLine === false) return;
  rpBusy = true;
  try {
    const left = [];
    let budget = 3;                                 // v894: ٣ بلاغات كحد أقصى في الدورة الواحدة
    for (const r of q) {
      if (!r.nonce) r.nonce = rpNonce();
      const tries = r.tries || 0;
      if (tries >= 20) continue;                    // v573: بدل إعادة لا نهائية كل ٤٥ ثانية
      if (r.next && Date.now() < r.next) { left.push(r); continue; }
      if (budget <= 0) { left.push(r); continue; }
      budget--;
      if (await rpConfirm(r.nonce)) continue;
      try { await rpPost(r); } catch (e) { r.tries = tries + 1; r.next = Date.now() + Math.min(1800000, 30000 * Math.pow(2, tries)); left.push(r); continue; }
      if (await rpConfirm(r.nonce)) continue;
      r.tries = tries + 1; r.next = Date.now() + Math.min(1800000, 30000 * Math.pow(2, tries));
      left.push(r);
    }
    rpSave(left.slice(-50));
  } finally { rpBusy = false; }
}
window.addEventListener('online', rpFlush);
setTimeout(rpFlush, 4000);
setInterval(rpFlush, 45000);
rpLoadDone(); setInterval(rpLoadDone, 300000);
document.addEventListener('click', (e) => {
  const b = e.target.closest('.rb'); if (!b) return;
  const i = +b.dataset.i; if (!rows[i]) return;
  rpI = i; $('rpInfo').textContent = 'رقم الحديث ' + i + ' · ' + rows[i][1] + ' · ' + rows[i][0].replace(/[\u200f\u200e]/g, '').slice(0, 120) + '…' + rpDoneNote(i);
  $('rpTxt').value = ''; $('rpMsg').textContent = ''; $('rpSend').disabled = false; $('rpOv').hidden = false; $('rpTxt').focus();
});
function openReport(i) {
  rpI = (rows[i] ? i : -1);
  $('rpInfo').textContent = rpI >= 0 ? ('رقم الحديث ' + i + ' · ' + rows[i][1] + ' · ' + rows[i][0].replace(/[\u200f\u200e]/g, '').slice(0, 120) + '…' + rpDoneNote(i)) : 'بلاغ عام';
  $('rpTxt').value = ''; $('rpMsg').textContent = ''; $('rpSend').disabled = false; $('rpOv').hidden = false; $('rpTxt').focus();
}
if (/(^|[#&])report(=|&|$)/.test(location.hash)) setTimeout(() => openReport(-1), 900);
window.addEventListener('hashchange', () => { if (/(^|[#&])report(=|&|$)/.test(location.hash)) openReport(-1); });
$('rpClose').addEventListener('click', () => { $('rpOv').hidden = true; rpI = -1; });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('rpOv').hidden) { $('rpOv').hidden = true; rpI = -1; } });
$('rpOv').addEventListener('click', (e) => { if (e.target === $('rpOv')) { $('rpOv').hidden = true; rpI = -1; } });
$('rpSend').addEventListener('click', async () => {
  const t = $('rpTxt').value.trim(); if (!t) { $('rpMsg').textContent = 'اكتب المشكلة أولًا.'; return; }
  if ($('rpBot').value) { $('rpOv').hidden = true; return; }
  const i = rpI; if (!rows[i]) return;
  let last = 0; try { last = +localStorage.getItem(RTS) || 0; } catch (e) {}
  if (Date.now() - last < 15000) { $('rpMsg').textContent = 'انتظر قليلًا قبل إرسال بلاغ آخر.'; return; }
  const r = { i: i, book: rows[i][1], msg: 'رقم الحديث: ' + i + '\nالكتاب: ' + rows[i][1] + '\nالنص: ' + rows[i][0].slice(0, 400) + '\nالمشكلة: ' + t, ts: Date.now(), nonce: rpNonce() };
  $('rpSend').disabled = true; $('rpMsg').textContent = 'جارٍ الإرسال…';
  let sent = false;
  try {
    await rpPost(r); sent = true;
    rpMarkSent(i, r.nonce);
    try { localStorage.setItem(RTS, String(Date.now())); } catch (e) {}
    $('rpMsg').textContent = 'تم الإرسال';
  } catch (er) {
    // v894: النافذة بتتقفل في كل الحالات — البلاغ بيتحفظ في الطابور وبيتبعت لوحده
    try { const q = rpQueue(); q.push(r); rpSave(q.slice(-50)); } catch (e) {}
    $('rpMsg').textContent = navigator.onLine === false
      ? 'لا يوجد اتصال — حُفظ البلاغ وسيُرسَل تلقائيًا.'
      : 'تعذّر الإرسال الآن — حُفظ البلاغ وسيُرسَل تلقائيًا.';
  } finally {
    $('rpSend').disabled = false;
    setTimeout(() => { $('rpOv').hidden = true; rpI = -1; }, sent ? 2200 : 3500);
  }
});
function lbBtn(i) {
  return rbBtn(i) + nbBtn(i) + '<button type="button" class="lb' + (inAny(i) ? ' on' : '') + '" data-i="' + i + '" aria-label="أضف الحديث إلى قائمة" title="أضف إلى قائمة"><svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h11M4 11h11M4 16h6"/><path d="M18 13v7M14.5 16.5h7"/></svg></button>' + actBtns(i);
}
const HEART = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20.5s-7.5-4.6-9.2-9.4C1.7 7.7 3.7 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.3 0 5.3 3.2 4.2 6.6-1.7 4.8-9.2 9.4-9.2 9.4z"/></svg>';
const COPYI = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/></svg>';
const SHAREI = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6"/></svg>';
function actBtns(i) {
  const on = inFav(i);
  return '<button type="button" class="hb' + (on ? ' on' : '') + '" data-i="' + i + '" aria-pressed="' + on + '" aria-label="أضف إلى المفضلة" title="المفضلة">' + HEART + '</button>' +
    '<button type="button" class="cb" data-i="' + i + '" aria-label="نسخ الحديث" title="نسخ">' + COPYI + '</button>' +
    '<button type="button" class="sb" data-i="' + i + '" aria-label="مشاركة الحديث" title="مشاركة">' + SHAREI + '</button>';
}
let toastT = 0;
function toast(msg) {
  const t = $('toast'); if (!t) return; t.textContent = msg; t.hidden = false; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => { t.classList.remove('show'); t.hidden = true; }, 1800);
}
function cardText(btn) {
  const c = btn.closest('.card'); if (!c) return '';
  const m = c.querySelector('.matn').cloneNode(true); const n = m.querySelector('.num'); if (n) n.remove();
  const body = m.textContent.replace(/[\u200f\u200e]/g, '').replace(/\s+/g, ' ').trim(), b = c.querySelector('.book');
  return body + (b ? '\n(' + b.textContent.trim() + ')' : '');
}
async function copyText(s) {
  try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(s); return true; } } catch (e) {}
  try { const ta = document.createElement('textarea'); ta.value = s; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch (e) { return false; }
}
function refreshHearts() { document.querySelectorAll('.hb').forEach((b) => { const on = inFav(+b.dataset.i); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); }
function jumpFlash() {
  setTimeout(() => {
    if (!JMP) return;
    let hit = null;
    document.querySelectorAll('#browseView article.card').forEach((c) => {
      if (hit) return;
      const b = c.querySelector('.rd');
      if (b && +b.dataset.i === JMP.rep) hit = c;
    });
    if (hit) { hit.classList.add('jmp'); hit.scrollIntoView({ block: 'center' }); }
    else window.scrollTo(0, 0);
  }, 120);
}
document.addEventListener('click', async (e) => {
  const jb = e.target.closest('.jb'); if (!jb) return;
  const rep = repOf(+jb.dataset.jump);
  const locs = bookLocs(rep);
  if (locs.length) {
    JMP = { rep: rep, locs: locs, at: 0 };
    setMode('b'); bk = locs[0].b; sc = locs[0].j; pg = locs[0].pg;
    renderBrowse(); window.scrollTo(0, 0); jumpFlash();
    return;
  }
  if (!NARR) await ensureNarr();
  const loc = rows[rep] ? locateIdx(rep) : null;
  if (!loc) { toast('مفيش موضع للحديث ده في الفهرس'); return; }
  JMP = null;
  setMode('b'); bk = 99; nch = -1; npg = Math.floor(loc[2] / NPAGE); NSEL = -1; openNarr();
  setTimeout(() => {
    let hit = null;
    ordArts().forEach((a) => { const cs = NG[+a.dataset.gi]; if (!hit && cs && cs[1][0].all.indexOf(repOf(rep)) >= 0) hit = a; });
    if (hit) { hit.classList.add('jmp'); hit.scrollIntoView({ block: 'center' }); } else window.scrollTo(0, 0);
  }, 150);
});
document.addEventListener('click', async (e) => {
  const b = e.target.closest('.hb, .cb, .sb'); if (!b) return;
  const i = +b.dataset.i;
  if (b.classList.contains('hb')) {
    const l = favList(), r = repOf(i);
    if (inFav(i)) { l.items = l.items.filter((it) => repOf(it[0]) !== r); toast('أُزيل من المفضلة'); } else { l.items.push([r, fpr(r)]); toast('أُضيف إلى المفضلة'); }
    saveLists(); refreshHearts();
    if (!$('listsView').hidden) renderLists();
  } else if (b.classList.contains('cb')) {
    toast((await copyText(cardText(b))) ? 'اتنسخ الحديث' : 'تعذّر النسخ');
  } else {
    const s = cardText(b);
    const full = s + '\nمن تطبيق صحيح الكتب الستة\nhttps://mostfamin.github.io/';
    if (navigator.share) { try { await navigator.share({ text: full }); } catch (er) {} }
    else toast((await copyText(full)) ? 'اتنسخ الحديث للمشاركة' : 'تعذّر النسخ');
  }
});
function refreshLb() {
  document.querySelectorAll('.lb').forEach((b) => b.classList.toggle('on', inAny(+b.dataset.i)));
}
function addList(name) {
  name = name.trim().replace(/\s+/g, ' ');
  if (!name) return null;
  let l = LISTS.find((x) => x.name === name);
  if (!l) { l = { id: newId(), name: name.slice(0, 60), items: [] }; LISTS.push(l); }
  return l;
}
function renderSheet() {
  const sh = $('lsBody');
  sh.innerHTML = (LISTS.length ? '<ul class="lsul">' + LISTS.map((l) =>
    '<li><label class="lsrow"><input type="checkbox" data-l="' + l.id + '"' + (inList(l, curI) ? ' checked' : '') + '><span class="lsn">' + esc(l.name) + '</span><span class="lsc">' + ar(visItems(l).length) + '</span></label></li>').join('') + '</ul>'
    : '<p class="muted">لا توجد قوائم بعد. اكتب اسم قائمة جديدة أدناه، مثلًا «الجنة».</p>') +
    '<div class="lsnew"><input id="lsName" type="text" maxlength="60" placeholder="اسم قائمة جديدة" aria-label="اسم قائمة جديدة" autocomplete="off"><button type="button" id="lsAdd" class="chip on">إنشاء وإضافة</button></div>';
}
function openSheet(i) { curI = i; renderSheet(); $('lsOv').hidden = false; }
function closeSheet() { $('lsOv').hidden = true; curI = -1; if (!$('listsView').hidden) renderLists(); }
$('lsOv').addEventListener('click', (e) => {
  if (e.target === $('lsOv') || e.target.id === 'lsClose') { closeSheet(); return; }
  if (e.target.id === 'lsAdd') {
    const l = addList($('lsName').value); if (!l) return;
    if (!inList(l, curI)) l.items.push([curI, fpr(curI)]);
    saveLists(); renderSheet(); refreshLb();
  }
});
$('lsOv').addEventListener('change', (e) => {
  const cb = e.target.closest('input[data-l]'); if (!cb) return;
  const l = findList(cb.dataset.l); if (!l) return;
  if (cb.checked) { if (!inList(l, curI)) l.items.push([curI, fpr(curI)]); }
  else l.items = l.items.filter((it) => it[0] !== curI);
  saveLists(); refreshLb(); renderSheet();
});
$('lsOv').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'lsName') { e.preventDefault(); $('lsAdd').click(); } });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('lsOv').hidden) closeSheet(); });
document.addEventListener('click', (e) => {
  const b = e.target.closest('.lb'); if (!b) return;
  openSheet(+b.dataset.i);
});

function b64e(s) { return btoa(unescape(encodeURIComponent(s))); }
function b64d(s) { return decodeURIComponent(escape(atob(s))); }
function lArts() { return Array.from($('listsView').querySelectorAll('article.card[data-gi]')); }
function lItems() {
  const l = findList(lv); if (!l) return [];
  const seen = new Set(), out = [];
  visItems(l).forEach((it) => { const r = repOf(it[0]); if (!seen.has(r)) { seen.add(r); out.push([r, it[1]]); } });
  return out;
}
function lUpdBar() {
  const bar = document.getElementById('ordSlot'); if (!bar || bar.hidden) return;
  const items = lItems(), pos = LSEL >= 0 ? items.findIndex((x) => x[0] === LSEL) + 1 : 0;
  const nm = bar.querySelector('.onum');
  if (nm) nm.textContent = pos ? ar(pos) + '/' + ar(items.length) : '٠/' + ar(items.length);
  bar.querySelectorAll('.ob').forEach((b) => { b.disabled = !pos; });
}
function lSelect(gi) {
  LSEL = (gi === LSEL ? -1 : gi);
  lArts().forEach((a) => a.classList.toggle('sel', +a.dataset.gi === LSEL));
  lUpdBar();
}
function lSaveOrder() {
  const l = findList(lv); if (!l) return;
  const full = visOrder(l), start = lpg * PAGE, page = full.slice(start, start + PAGE);
  const byRep = new Map(page.map((it) => [it[0], it]));
  const seen = new Set(), ord = [];
  lArts().forEach((a) => { const g = +a.dataset.gi; if (!seen.has(g)) { seen.add(g); ord.push(g); } });
  const nw = ord.map((r) => byRep.get(r)).filter(Boolean);
  page.forEach((it) => { if (!nw.some((x) => x[0] === it[0])) nw.push(it); });
  if (nw.map((x) => x[0]).join(',') === page.map((x) => x[0]).join(',')) { lUpdBar(); return; }
  undoOrd = snapOrder(l);
  setVisOrder(l, full.slice(0, start).concat(nw, full.slice(start + PAGE)));
  saveLists();
  lArts().forEach((a, i) => { const nm = a.querySelector('.num'); if (nm) nm.textContent = ar(start + i + 1) + '.'; });
  lUpdBar();
}
function lSwap(btn) {
  const sep = btn.closest('.mvsep'); if (!sep) return;
  const a = sep.previousElementSibling, b = sep.nextElementSibling;
  if (!a || !b || !a.classList.contains('card') || !b.classList.contains('card')) return;
  swapPair(a, b); lSaveOrder();
}
function lMove(dir) {
  if (LSEL < 0) return;
  const items = lItems(), at = items.findIndex((x) => x[0] === LSEL), to = at + dir;
  if (at < 0 || to < 0 || to >= items.length) return;
  const pg = Math.floor(to / PAGE);
  if (pg !== lpg) { lpg = pg; renderLists(); const el = lArts().find((a) => +a.dataset.gi === LSEL); if (el) el.scrollIntoView({ block: 'center' }); return; }
  const arts = lArts();
  const a = arts.find((x) => +x.dataset.gi === LSEL), b = arts.find((x) => +x.dataset.gi === items[to][0]);
  if (!a || !b) return;
  swapPair(dir < 0 ? b : a, dir < 0 ? a : b); lSaveOrder();
}
function renderLists() {
  const v = $('listsView');
  document.body.classList.remove('ord'); let h = '';
  const l = lv && lv !== '#n' ? findList(lv) : null;
  if (lv === '#n') {
    const seenN = new Set(), ns = [];
    NOTES.filter((n) => rows[n[0]] !== undefined).sort((x, y) => x[0] - y[0]).forEach((n) => { const r = repOf(n[0]); if (!seenN.has(r)) { seenN.add(r); ns.push([r, n[1], n[2]]); } });
    const pages = Math.max(1, Math.ceil(ns.length / PAGE));
    if (lpg >= pages) lpg = pages - 1;
    h = '<button type="button" class="back" data-act="lback">› قوائمي</button><h2 class="bh">خواطري</h2><p class="muted">' + ar(ns.length) + ' خاطرة' + (ns.length > PAGE ? ' · الصفحة ' + ar(lpg + 1) + ' من ' + ar(pages) : '') + '</p><div>' +
      (ns.length ? ns.slice(lpg * PAGE, (lpg + 1) * PAGE).map((n, k) => cardHTML(n[0], ar(lpg * PAGE + k + 1))).join('')
        : '<p class="note">لا توجد خواطر بعد. اضغط أيقونة الخاطرة (💬) أسفل أي حديث واكتب خاطرتك.</p>') + '</div>' +
      (pages > 1 ? '<div class="pager">' + (lpg > 0 ? '<button type="button" class="chip" data-act="lprev">‹ السابق</button>' : '<span></span>') + (lpg < pages - 1 ? '<button type="button" class="chip on" data-act="lnext">التالي ›</button>' : '<span></span>') + '</div>' : '');
  } else if (!l) {
    lv = '';
    h = '<h2 class="bh">قوائم</h2><ul class="blist"><li><button type="button" class="bitem" data-open="#n"><span class="bname">خواطري</span><span class="bsub">' + ar(NOTES.filter((n) => rows[n[0]] !== undefined).length) + ' خاطرة</span></button></li></ul>' + (LISTS.length ? '<ul class="blist">' + LISTS.map((x) =>
      '<li><button type="button" class="bitem" data-open="' + x.id + '"><span class="bname">' + esc(x.name) + '</span><span class="bsub">' + ar(visItems(x).length) + ' حديثًا</span></button></li>').join('') + '</ul>'
      : '<p class="note">لا توجد قوائم بعد. من أي حديث اضغط زر القائمة (☰+) وأنشئ قائمة بالاسم الذي تحب، مثل «الجنة».</p>') +
      '<div class="lsnew"><input id="newName" type="text" maxlength="60" placeholder="اسم قائمة جديدة" aria-label="اسم قائمة جديدة" autocomplete="off"><button type="button" class="chip on" data-act="mk">إنشاء</button></div>' +
      '<details><summary>نسخة احتياطية للقوائم والخواطر</summary><p class="muted">انسخ هذا الكود واحفظه. إذا مُسحت بيانات التطبيق فالصقه هنا لاستعادة قوائمك وخواطرك.</p><textarea id="lcode" readonly rows="3">' + (LISTS.length || NOTES.length ? 'HL2:' + b64e(JSON.stringify({ l: LISTS, n: NOTES })) : '') + '</textarea>' +
      '<p class="muted">استرجاع من كود:</p><textarea id="lrestore" rows="3" placeholder="الصق الكود هنا (يبدأ بـ HL1: أو HL2:)"></textarea><button type="button" class="chip" data-act="lrestore">استرجاع</button> <span id="lmsg" class="muted"></span></details>';
  } else {
    document.body.classList.add('ord');
    const seenI = new Set(), items = [];
    visItems(l).forEach((it) => { const r = repOf(it[0]); if (!seenI.has(r)) { seenI.add(r); items.push([r, it[1]]); } });
    const pages = Math.max(1, Math.ceil(items.length / PAGE));
    if (lpg >= pages) lpg = pages - 1;
    const und = undoOrd && undoOrd.id === l.id;
    h = '<button type="button" class="back" data-act="lback">› كل القوائم</button><h2 class="bh">' + esc(l.name) + '</h2><p class="muted">' + ar(items.length) + 'بطاقة' + (items.length > PAGE ? ' · الصفحة ' + ar(lpg + 1) + ' من ' + ar(pages) : '') + '</p>' +
      (items.length > 1 ? '<p class="muted lhint">رتب: بالضغط علي الحديث ثم التحريك بالأسهم أسفل الشريط</p>' : '') +
      (isFav(l) ? '' : '<div class="lacts"><button type="button" class="chip" data-act="rename">تغيير الاسم</button><button type="button" class="chip" data-act="delist">حذف القائمة</button></div>') +
      (und ? '<div class="lacts"><button type="button" class="chip on" data-act="undo">↩ تراجع عن الترتيب</button></div>' : '') + '<div>' +
      (items.length ? items.slice(lpg * PAGE, (lpg + 1) * PAGE).map((it, n) => { const i = it[0];
        return cardHTML(i, ar(lpg * PAGE + n + 1), '<button type="button" class="chip rm" data-rm="' + i + '" aria-label="أزل من القائمة" title="أزل من القائمة"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="#e11d1d" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9.5"/><path d="M8.5 8.5l7 7M15.5 8.5l-7 7"/></svg></button>', false, true, i); }).join('')
        : '<p class="note">القائمة فارغة. افتح أي حديث واضغط زر القائمة لإضافته هنا.</p>') +
      '</div>' + (pages > 1 ? '<div class="pager">' + (lpg > 0 ? '<button type="button" class="chip" data-act="lprev">‹ السابق</button>' : '<span></span>') + (lpg < pages - 1 ? '<button type="button" class="chip on" data-act="lnext">التالي ›</button>' : '<span></span>') + '</div>' : '');
  }
  v.innerHTML = h; decorNotes(v);
  // v740: أزرار ترتيب القائمة في نفس سطر شريط الأدوات السفلي بدل شريط منفصل فوقه
  const oslot = document.getElementById('ordSlot');
  if (oslot) {
    if (lv && lv !== '#n' && findList(lv) && lItems().length > 1) {
      const tot = lItems().length, pos = LSEL >= 0 ? lItems().findIndex(function (x) { return x[0] === LSEL; }) + 1 : 0;
      oslot.hidden = false;
      oslot.innerHTML = '<button type="button" class="ob" data-ord="up" aria-label="حرّك الحديث المختار لأعلى"' + (pos ? '' : ' disabled') + '>▲</button><span class="onum">' + (pos ? ar(pos) + '/' + ar(tot) : '٠/' + ar(tot)) + '</span><button type="button" class="ob" data-ord="dn" aria-label="حرّك الحديث المختار لأسفل"' + (pos ? '' : ' disabled') + '>▼</button>';
    } else { oslot.hidden = true; oslot.innerHTML = ''; }
  }
}
// v743: أزرار الترتيب بقت في شريط الأدوات (خارج listsView) — ربط مباشر
(function () {
  const os = document.getElementById('ordSlot');
  if (!os) return;
  os.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-ord]');
    if (!b || b.disabled) return;
    lMove(b.dataset.ord === 'up' ? -1 : 1);
  });
})();
$('listsView').addEventListener('click', (e) => {
  const t = e.target.closest('button');
  if (!t) { const a = e.target.closest('article.card[data-gi]'); if (a && lv) lSelect(+a.dataset.gi); return; }
  if (t.classList.contains('mvsw')) { lSwap(t); return; }
  if (t.dataset.ord) { lMove(t.dataset.ord === 'up' ? -1 : 1); return; }
  if (t.classList.contains('lb') || t.classList.contains('nb') || t.classList.contains('rb') || t.classList.contains('hb') || t.classList.contains('cb') || t.classList.contains('sb')) return;
  if (t.classList.contains('rd')) {
    const on = gToggle(+t.dataset.i); t.classList.toggle('on', on); t.setAttribute('aria-pressed', on);
    t.closest('.card').classList.toggle('read', on); save(); return;
  }
  if (t.dataset.mv) { mvPrompt(t); return; }
  if (t.dataset.open) { lv = t.dataset.open; lpg = 0; LSEL = -1; renderLists(); window.scrollTo(0, 0); return; }
  if (t.dataset.rm) { const l = findList(lv); if (l) { l.items = l.items.filter((it) => repOf(it[0]) !== +t.dataset.rm); saveLists(); renderLists(); } return; }
  const a = t.dataset.act, l = findList(lv);
  if (a === 'lback') { lv = ''; renderLists(); window.scrollTo(0, 0); }
  else if (a === 'lprev') { lpg--; renderLists(); window.scrollTo(0, 0); }
  else if (a === 'lnext') { lpg++; renderLists(); window.scrollTo(0, 0); }
  else if (a === 'mk') { const x = addList($('newName').value); if (x) { saveLists(); lv = x.id; lpg = 0; renderLists(); } }
  else if (a === 'rename' && l && !isFav(l)) { const n = (prompt('الاسم الجديد للقائمة:', l.name) || '').trim().replace(/\s+/g, ' '); if (n && !LISTS.some((x) => x !== l && x.name === n)) { l.name = n.slice(0, 60); saveLists(); renderLists(); } }
  else if (a === 'delist' && l && !isFav(l)) { if (confirm('هل تريد حذف قائمة «' + l.name + '»؟ ستبقى الأحاديث نفسها في التطبيق.')) { LISTS = LISTS.filter((x) => x !== l); saveLists(); lv = ''; renderLists(); refreshLb(); } }
  else if (a === 'undo' && l && undoOrd && undoOrd.id === l.id) { l.items = undoOrd.items.map((it) => [it[0], it[1]]); lpg = undoOrd.lpg || 0; undoOrd = null; saveLists(); renderLists(); toast('رجع الترتيب زي ما كان'); }
  else if (a === 'lrestore') {
    const txt = $('lrestore').value.trim();
    try {
      if (!txt.startsWith('HL1:') && !txt.startsWith('HL2:')) throw 0;
      const pj = JSON.parse(b64d(txt.slice(4)));
      const inc = txt.startsWith('HL2:') ? pj.l : pj, inN = txt.startsWith('HL2:') ? pj.n : [];
      if (!Array.isArray(inc) || !Array.isArray(inN)) throw 0;
      inN.forEach((n) => { if (!Array.isArray(n) || typeof n[2] !== 'string' || !n[2].trim() || idx[n[0]] === undefined || fpr(n[0]) !== n[1]) return;
        const cur = noteOf(n[0]); if (!cur) setNote(n[0], n[2]); else if (cur.trim() !== n[2].trim() && !cur.includes(n[2].trim())) setNote(n[0], cur + '\n— — —\n' + n[2]); });
      refreshNb();
      inc.forEach((x) => { if (!x || typeof x.name !== 'string' || !Array.isArray(x.items)) return;
        const l2 = addList(x.name); if (!l2) return;
        x.items.forEach((it) => { if (Array.isArray(it) && idx[it[0]] !== undefined && fpr(it[0]) === it[1] && !inList(l2, it[0])) l2.items.push([it[0], it[1]]); }); });
      remapAll(); saveLists(); saveNotes(); renderLists(); $('lmsg').textContent = 'تم استرجاع القوائم';
    } catch (er) { $('lmsg').textContent = 'الكود غير صحيح'; }
  }
});
$('listsView').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'newName') { e.preventDefault(); const b = $('listsView').querySelector('[data-act="mk"]'); if (b) b.click(); } });

let TKM = null, tkReady = null;
async function loadTk() {
  try { TKM = await gunzipJson(await getFile('tashkeel.gz', isGz)); } catch (e) { TKM = null; }
  // v830: التشكيل بقى مخبوز جوه data.gz — مفيش استبدال نص في وقت التشغيل
  return TKM;
}
// v675: تطبيع النص على دفعات — كل دفعة ~٢٥٠٠ صف وبعدها نفسح للمتصفح
function normRange(from, to) {
  for (let i = from; i < to; i++) {
    const t = norm(rows[i][0]);
    idx[i] = t;
    sidx[i] = (t.indexOf('\u0624') < 0 && t.indexOf('\u0626') < 0 ? t : t.replace(/\u0624/g, '\u0648').replace(/\u0626/g, '\u064A'));
  }
}
function normRangeLater(from, to) {
  let i = from;
  const step = () => {
    const end = Math.min(i + 2500, to);
    normRange(i, end); i = end;
    if (i < to) { setTimeout(step, 0); return; }
    buildGroups(); buildSearchStr(); initTail();
  };
  // v677: أول دفعة بعد أول رسمة — الرسم بياخد الأولوية على أي شغل تقيل
  requestAnimationFrame(() => setTimeout(step, 0));
}
function init(data) {
  rows = data; nbytes = Math.ceil((TOTAL || rows.length) / 8);
  // v573: بناء تدريجي — init بيتنادى مرتين (جزء أول ثم الكل)، وكان بيعيد تطبيع ٣١٬٧٨٤ صف من الأول كل مرة
  const start = (idx.length && idx.length <= rows.length) ? idx.length : 0;
  if (!start) { idx = new Array(rows.length); sidx = new Array(rows.length); }
  // v675/v676: التطبيع على دفعات دايمًا — بنفسح للمتصفح يرسم أول حاجة قبل أي شغل تقيل
  normRangeLater(start, rows.length);
}
// ---- ترحيل إعادة كتابة المتون (السنن الأربعة): المعرّف ثابت، البصمة بتتغير ----
// المفضلة والملاحظات محفوظة كـ[rowIndex, أول ٤٠ حرف من المتن, ...]. بعد ما السند يتشال من أول المتن
// البصمة القديمة مش هتطابق، فبنجددها من المعرّف نفسه (المعرّف مش بيتغير)، وبنرجّع أي حاجة
// كانت اتحفظت في sahih.orphans.v1 بسبب عدم التطابق.
const RETEXT_KEY = 'sahih.retext.v13';
function migrateRetext() {
  try {
    if (localStorage.getItem(RETEXT_KEY) === '1') return;
    let touched = 0;
    const no = JSON.parse(localStorage.getItem(NKEY) || 'null');
    const notes = [];
    if (no && Array.isArray(no.notes)) {
      no.notes.forEach((n) => {
        if (!Array.isArray(n) || typeof n[2] !== 'string' || !n[2].trim()) return;
        const i = n[0];
        if (typeof i === 'number' && idx[i] !== undefined) { notes.push([i, fpr(i), n[2]]); if (n[1] !== fpr(i)) touched++; }
        else keepOrphan('notes', n);
      });
      localStorage.setItem(NKEY, JSON.stringify({ v: 1, notes }));
    }
    const lo = JSON.parse(localStorage.getItem(LKEY) || 'null');
    if (lo && Array.isArray(lo.lists)) {
      lo.lists.forEach((l) => {
        const items = [];
        (l.items || []).forEach((it) => {
          if (!Array.isArray(it)) return;
          const i = it[0];
          if (typeof i === 'number' && idx[i] !== undefined) { items.push([i, fpr(i)]); if (it[1] !== fpr(i)) touched++; }
          else keepOrphan('lists', it);
        });
        l.items = items;
      });
      localStorage.setItem(LKEY, JSON.stringify(lo));
    }
    // استرجاع اللي كان اتحفظ كـorphan بسبب عدم تطابق البصمة، ما دام المعرّف لسه موجود
    const oo = JSON.parse(localStorage.getItem(OKEY) || 'null');
    if (oo && (Array.isArray(oo.notes) || Array.isArray(oo.lists))) {
      const backNotes = [], backLists = [], stayNotes = [], stayLists = [];
      (oo.notes || []).forEach((n) => { if (Array.isArray(n) && typeof n[0] === 'number' && idx[n[0]] !== undefined && typeof n[2] === 'string') backNotes.push([n[0], fpr(n[0]), n[2]]); else stayNotes.push(n); });
      (oo.lists || []).forEach((it) => { if (Array.isArray(it) && typeof it[0] === 'number' && idx[it[0]] !== undefined) backLists.push([it[0], fpr(it[0])]); else stayLists.push(it); });
      if (backNotes.length || backLists.length) {
        const n2 = JSON.parse(localStorage.getItem(NKEY) || '{"v":1,"notes":[]}');
        const haveN = new Set((n2.notes || []).map((x) => x[0]));
        backNotes.forEach((n) => { if (!haveN.has(n[0])) { n2.notes.push(n); haveN.add(n[0]); } });
        localStorage.setItem(NKEY, JSON.stringify({ v: 1, notes: n2.notes }));
        const l2 = JSON.parse(localStorage.getItem(LKEY) || 'null');
        if (l2 && Array.isArray(l2.lists) && l2.lists.length) {
          const fav = l2.lists[0];
          const haveL = new Set((fav.items || []).map((x) => x[0]));
          backLists.forEach((it) => { if (!haveL.has(it[0])) { fav.items.push(it); haveL.add(it[0]); } });
          localStorage.setItem(LKEY, JSON.stringify(l2));
        }
        oo.notes = stayNotes; oo.lists = stayLists;
        localStorage.setItem(OKEY, JSON.stringify(oo));
      }
    }
    localStorage.setItem(RETEXT_KEY, '1');
  } catch (e) {}
}
// ---- ترحيل rebuild1: خريطة المعرّفات القديمة → الجديدة بعد إعادة بناء البخاري ومسلم ----
const RB_KEY = 'sahih.rebuild1.done';
function migrateRebuild1() {
  try {
    if (!RB || localStorage.getItem(RB_KEY) === '1') return;
    const map = RB;
    const saved = localStorage.getItem(KEY) || '';
    if (saved) {
      const ob = atob(saved), nb = new Uint8Array(Math.ceil(rows.length / 8));
      for (let i = 0; i < map.length; i++) {
        const j = map[i]; if (j == null || j >= rows.length) continue;
        const by = ob.charCodeAt(i >> 3);
        if (isNaN(by) || !((by >> (i & 7)) & 1)) continue;
        nb[j >> 3] |= 1 << (j & 7);
      }
      let b = ''; for (let i = 0; i < nb.length; i++) b += String.fromCharCode(nb[i]);
      localStorage.setItem(KEY, btoa(b));
    }
    const no = JSON.parse(localStorage.getItem(NKEY) || 'null');
    if (no && Array.isArray(no.notes)) {
      const keep = [];
      no.notes.forEach((n) => { const j = map[n[0]]; if (j != null && idx[j] !== undefined) keep.push([j, fpr(j), n[2]]); else keepOrphan('notes', n); });
      localStorage.setItem(NKEY, JSON.stringify({ v: 1, notes: keep }));
    }
    const lo = JSON.parse(localStorage.getItem(LKEY) || 'null');
    if (lo && Array.isArray(lo.lists)) {
      lo.lists.forEach((l) => {
        const items = [];
        (l.items || []).forEach((it) => { const j = map[it[0]]; if (j != null && idx[j] !== undefined) items.push([j, fpr(j)]); else keepOrphan('lists', it); });
        l.items = items;
      });
      localStorage.setItem(LKEY, JSON.stringify(lo));
    }
    localStorage.setItem(RB_KEY, '1');
  } catch (e) {}
}
// ---- ترحيل 347: حذف ٥ صفوف (12996، 6338، 16890، 16891، 13182) وإعادة ترقيم ----
const MIGR_KEY = 'sahih.migr.347';
const MIGR_DEL = [6337, 12995, 16889, 16890, 13181];
const MIGR_OLD_TOTAL = 30568;
function migrateStores() {
  try {
    if (localStorage.getItem(MIGR_KEY) === '1') return;
    if (rows.length < 30563) return;
    const saved = localStorage.getItem(KEY) || '';
    if (saved) {
      const ob = atob(saved);
      const nb = new Uint8Array(Math.ceil(rows.length / 8));
      for (let i = 0; i < MIGR_OLD_TOTAL; i++) {
        const by = ob.charCodeAt(i >> 3);
        if (isNaN(by) || !((by >> (i & 7)) & 1)) continue;
        if (MIGR_DEL.indexOf(i) >= 0) continue;
        let k = 0; for (const d of MIGR_DEL) { if (d < i) k++; }
        const j = i - k;
        if (j >= 0 && j < rows.length) nb[j >> 3] |= 1 << (j & 7);
      }
      let b = ''; for (let i = 0; i < nb.length; i++) b += String.fromCharCode(nb[i]);
      localStorage.setItem(KEY, btoa(b));
    }
    localStorage.removeItem('sahih.narr.order.v1');
    localStorage.setItem(MIGR_KEY, '1');
  } catch (e) {}
}
function initTail() {
  migrateStores();
  migrateRebuild1();
  migrateRetext();
  let saved = '';
  try { saved = localStorage.getItem(KEY) || ''; } catch (e) {}
  if (!bitsDirty && saved) {
    // v573: كود قراءة ناقص أو تالف كان بيرجع أصفارًا في صمت — ننبّه بدل ما التقدّم يختفي
    let bad = false;
    try { if (saved.length < Math.ceil(nbytes / 3) * 4) bad = true; } catch (e) {}
    if (bad) { try { $('psave').textContent = 'تعذّر قراءة سجل القراءة المحفوظ؛ يمكنك استعادته من كود النسخة الاحتياطية.'; } catch (e) {} }
  }
  bits = bitsDirty ? bits : decode(saved);
  const full = !TOTAL || rows.length >= TOTAL;
  FULL = full;
  if (full) { STORE_OK = true; loadLists(); loadNotes(); if (bitsDirty) save(); }
  const prg = TOTAL && rows.length < TOTAL ? ' · بيجهّز ' + ar(loadPct()) + '٪' : '';
  $('fact').textContent = ar(GRP.length) + ' بطاقة · ' + ar(rows.length - HID.size) + ' حديثًا' + prg;
  $('progress').hidden = false;
  $('psave').textContent = saved ? 'محفوظ على الجهاز.' : 'القراءة بتتحفظ على الجهاز تلقائيًا.';
  $('chips').innerHTML = BOOKS.map((b) => '<button type="button" class="chip' + ((b === 'الكل' ? !sel.size : sel.has(b)) ? ' on' : '') + '" data-b="' + b + '" aria-pressed="' + ((b === 'الكل' ? !sel.size : sel.has(b))) + '">' + b + '</button>').join('');
  renderProgress(); search();
}
$('chips').addEventListener('click', (e) => {
  const b = e.target.closest('.chip'); if (!b) return;
  const nm = b.dataset.b;
  if (nm === 'الكل') sel.clear(); else if (sel.has(nm)) sel.delete(nm); else sel.add(nm);
  if (sel.size === BOOK_NAMES.length) sel.clear();
  document.querySelectorAll('#chips .chip').forEach((c) => { const on = c.dataset.b === 'الكل' ? !sel.size : sel.has(c.dataset.b); c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); });
  search();
});
$('spager').addEventListener('click', (e) => {
  const t = e.target.closest('button'); if (!t) return;
  spg += t.dataset.act === 'snext' ? 1 : -1; renderResults(); $('count').scrollIntoView();
});
let qT = 0;
$('q').addEventListener('input', () => { clearTimeout(qT); qT = setTimeout(search, 120); });
$('q').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); this.blur(); } });
$('exact').addEventListener('change', search);
$('sort').addEventListener('change', () => { sortMode = $('sort').value; spg = 0; search(); });
// locate a hadith inside الفهرس: [book, section, position in that section's card list]
function locateIdx(rep) {
  const want = repOf(rep);
  let gi = ROWGI.get(want);
  if (gi === undefined) gi = ROWGI.get(rep);
  if (gi === undefined) return null;
  return ['n', 0, gi];
}
$('list').addEventListener('click', (e) => {
  if (e.target.closest('.jb')) return;
  const b = e.target.closest('.rd'); if (!b) return;
  const on = gToggle(+b.dataset.i);
  b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
  b.closest('.card').classList.toggle('read', on);
  save(); renderProgress();
});
$('restoreBtn').addEventListener('click', () => {
  const nb = readCode($('restoreText').value);
  if (!nb) { $('restoreMsg').textContent = 'الكود ناقص أو غير صحيح، والقراءة لم تتغير'; return; }
  bits = nb; bitsDirty = true; save(); renderProgress(); search();
  $('restoreMsg').textContent = 'تم استرجاع القراءة'; $('restoreText').value = '';
});
// v960: لا تحميل للتشكيل عند الإقلاع — التشكيل مخبوز في data.gz ومتغيّر TKM غير مستخدم (كان بينزّل ٢٦٨ كيلوبايت مع أول جزء)
loadParts(async (part) => { init(part); }, async (full) => { init(full); }).catch(() => loadData().then(async (d) => { init(d); })).catch((er) => {
  $('fact').innerHTML = 'تعذّر على المتصفح تحميل البيانات (' + esc(String(er && er.message || er)) + '). بياناتك (القوائم والخواطر والقراءة) محفوظة ولم تتأثر. <button type="button" class="chip" id="retryLoad">إعادة المحاولة</button> <button type="button" class="chip" id="resetLoad">تنظيف وإعادة التحميل</button>';
  const rb = $('retryLoad'); if (rb) rb.addEventListener('click', () => location.reload());
  const rs = $('resetLoad');
  if (rs) rs.addEventListener('click', async () => {
    rs.textContent = 'بينظّف…';
    try { if ('serviceWorker' in navigator) { const regs = await navigator.serviceWorker.getRegistrations(); await Promise.all(regs.map((x) => x.unregister())); } } catch (e) {}
    try { const ks = await caches.keys(); await Promise.all(ks.map((k) => caches.delete(k))); } catch (e) {}
    location.reload();
  });
});
rpFlush();
if ('serviceWorker' in navigator) {
  const hadCtl = !!navigator.serviceWorker.controller; let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadCtl || reloaded) return;
    // v965: إعادة تحميل واحدة كل دقيقة بالكتير — إعادة التحميل المتكررة كانت بتعيد الإقلاع من صفر
    let last = 0; try { last = +(sessionStorage.getItem('sahih.reloadAt') || 0); } catch (e) {}
    if (Date.now() - last < 60000) return;
    try { sessionStorage.setItem('sahih.reloadAt', String(Date.now())); } catch (e) {}
    reloaded = true; location.reload();
  });
  navigator.serviceWorker.register('sw.js').then((r) => { r.update().catch(() => {}); }).catch(() => {});
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

(function(){var b=document.getElementById('toTop');if(!b)return;
function u(){b.hidden=(window.pageYOffset||document.documentElement.scrollTop)<400}
window.addEventListener('scroll',u,{passive:true});u();
b.addEventListener('click',function(){window.scrollTo({top:0,behavior:'smooth'})});})();

(function(){
  var TKEY = 'sahih.theme.v1', FKEY = 'sahih.fs.v1';
  var dark = false;
  try { dark = localStorage.getItem(TKEY) === '1'; } catch (e) {}
  function applyTheme() {
    document.documentElement.classList.toggle('dark', dark);
    var b = $('darkBtn'); b.classList.toggle('on', dark); b.setAttribute('aria-pressed', dark);
    b.querySelector('svg').innerHTML = dark ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>' : '<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/>';
  }
  applyTheme();
  $('darkBtn').addEventListener('click', function () {
    dark = !dark;
    try { localStorage.setItem(TKEY, dark ? '1' : '0'); } catch (e) {}
    applyTheme();
  });
  var FKEY2 = 'sahih.fs.v2', SIZES = [16, 18, 20, 22, 24], OLDMAP = { s: 1, m: 2, l: 4 };
  var lvl = 2, migrated = false;
  try {
    var n = parseInt(localStorage.getItem(FKEY2) || '', 10);
    if (n >= 1 && n <= 5) lvl = n;
    else { var o = localStorage.getItem(FKEY); if (o && OLDMAP[o]) { lvl = OLDMAP[o]; migrated = true; } }
  } catch (e) {}
  var fsCtl = $('fsCtl'), fsUp = $('fsUp'), fsDn = $('fsDn'), fsA = $('fsA'), fsPop = $('fsPop');
  var ARD = ['٠', '١', '٢', '٣', '٤', '٥'];
  if (fsCtl) {
    var fsOpts = SIZES.map(function (px, i) {
      var b = document.createElement('button'), g = 11 + i * 3;
      b.type = 'button'; b.className = 'fsOpt'; b.dataset.lvl = String(i + 1);
      b.setAttribute('role', 'menuitemradio');
      b.setAttribute('aria-label', 'حجم ' + ARD[i + 1]);
      b.innerHTML = '<svg viewBox="0 0 24 24" width="' + g + '" height="' + g + '" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21L12 3l9 18M6.8 14.5h10.4"/></svg>';
      b.addEventListener('click', function (e) { e.stopPropagation(); setLvl(parseInt(b.dataset.lvl, 10)); closePop(); });
      return b;
    });
    fsOpts.forEach(function (b) { fsPop.appendChild(b); });
    var paintFs = function () {
      document.documentElement.style.setProperty('--matn-size', SIZES[lvl - 1] + 'px');
      fsUp.disabled = lvl >= 5; fsDn.disabled = lvl <= 1;
      var g = fsA.querySelector('svg'), w = 12 + lvl * 1.4;
      g.setAttribute('width', w.toFixed(1)); g.setAttribute('height', w.toFixed(1));
      fsA.setAttribute('aria-label', 'حجم الخط: ' + ARD[lvl] + ' من ٥');
      fsOpts.forEach(function (b) { var on = parseInt(b.dataset.lvl, 10) === lvl; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
    };
    var saveFs = function () {
      try {
        localStorage.setItem(FKEY2, String(lvl));
        localStorage.setItem(FKEY, lvl <= 1 ? 's' : (lvl <= 3 ? 'm' : 'l'));
      } catch (e) {}
    };
    var setLvl = function (n) { n = Math.max(1, Math.min(5, n)); if (n !== lvl) { lvl = n; saveFs(); } paintFs(); };
    var closePop = function () { fsPop.hidden = true; fsA.setAttribute('aria-expanded', 'false'); };
    var openPop = function () { fsPop.hidden = false; fsA.setAttribute('aria-expanded', 'true'); };
    fsUp.addEventListener('click', function (e) { e.stopPropagation(); setLvl(lvl + 1); });
    fsDn.addEventListener('click', function (e) { e.stopPropagation(); setLvl(lvl - 1); });
    fsA.addEventListener('click', function (e) { e.stopPropagation(); if (fsPop.hidden) openPop(); else closePop(); });
    document.addEventListener('click', function (e) { if (!fsPop.hidden && !fsCtl.contains(e.target)) closePop(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !fsPop.hidden) closePop(); });
    paintFs();
    if (migrated) saveFs();
  }
  $('shareBtn').addEventListener('click', function () {
    var url = 'https://mostfamin.github.io/';
    var text = 'تطبيق (صحيح الكتب الستة) كل أحاديث النبي ﷺ من صحيح البخاري وصحيح مسلم وصحيح أبي داود وصحيح الترمذي وصحيح النسائي وصحيح ابن ماجه', data = { text: text, url: url }, full = text + '\n' + url;
    if (navigator.share) { navigator.share(data).catch(function () {}); return; }
    var done = function () { $('shareMsg').textContent = 'تم نسخ النص والرابط'; setTimeout(function () { $('shareMsg').textContent = ''; }, 2500); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(full).then(done).catch(function () { window.prompt('انسخ النص:', full); });
    else window.prompt('انسخ النص:', full);
  });
})();

(function(){
  var bar = $('toolbar'), last = window.pageYOffset || 0;
  window.addEventListener('scroll', function () {
    var y = window.pageYOffset || 0, d = y - last;
    if (Math.abs(d) < 8) return;
    bar.classList.toggle('hide', d > 0 && y > 60);
    document.body.classList.toggle('barhide', d > 0 && y > 60);
    last = y;
  }, { passive: true });
})();

(function () {
  var ov = $('aboutOv');
  function show(v) { ov.hidden = !v; }
  $('aboutBtn').addEventListener('click', function () { show(true); });
  $('aboutClose').addEventListener('click', function () { show(false); });
  $('aboutInst').addEventListener('click', function () { show(false); instForce(); $('inst').scrollIntoView({ block: 'center' }); });
  ov.addEventListener('click', function (e) { if (e.target === ov) show(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') show(false); });
})();

// تثبيت التطبيق: الزر يشغّل التثبيت لو المتصفح بيدعمه، وإلا يوري الخطوات. والإغلاق يمنع ظهورها تاني.
(function () {
  $('instX').addEventListener('click', instDone);
  $('instGo').addEventListener('click', async function () {
    if (INST) {
      try {
        var pr = INST.prompt();
        if (pr && pr.catch) pr.catch(function (e) { if (!e || e.name !== 'NotAllowedError') console.error(e); });
        var r = await INST.userChoice;
        if (r && r.outcome === 'accepted') instDone();
      } catch (e) { if (!e || e.name !== 'NotAllowedError') console.error(e); }
      INST = null;
      return;
    }
    instForce();
  });
  instShow();
})();


// ---- طباعة PDF: صفحات بمقاس A4، من اليمين لليسار، بترقيم صفحات، من غير ترويسات المتصفح ----
function prRoot() {
  let el = document.getElementById('printRoot');
  if (!el) { el = document.createElement('div'); el.id = 'printRoot'; el.setAttribute('aria-hidden', 'true'); document.body.appendChild(el); }
  return el;
}
function prPage(head) {
  const p = document.createElement('section');
  p.className = 'pp';
  p.innerHTML = '<div class="phead">' + (head || '') + '</div><div class="pbody"></div><div class="pf"></div>';
  return p;
}
function prFits(body) {
  if (body.scrollHeight > body.clientHeight) return false;
  const b = body.getBoundingClientRect(), last = body.lastElementChild;
  if (last && last.getBoundingClientRect().bottom > b.bottom + 0.5) return false;
  return true;
}
// نقطة في النص عند إزاحة حرفية
function prTextPos(p, off) {
  const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT, null);
  let acc = 0, n;
  while ((n = w.nextNode())) {
    const l = n.data.length;
    if (acc + l >= off) return { node: n, off: off - acc };
    acc += l;
  }
  return null;
}
// أكبر بادئة من المتن بتدخل في الصفحة الحالية، وباقيها يروح لصفحة جديدة
function prSplitTail(node, body) {
  const p = node.querySelector('.pmatn');
  if (!p) return null;
  const br = body.getBoundingClientRect();
  const lh = parseFloat(getComputedStyle(p).lineHeight) || 30;
  const limit = br.bottom - lh;   // هامش أمان سطر كامل عشان ما يفضلش سطر مقطوع
  const total = p.textContent.length;
  if (!total) return null;
  // آخر ارتفاع للبادئة [0, off) — أكبرد بادئة بتدخل في الصفحة
  const bottomAt = (off) => {
    const pos = prTextPos(p, off); if (!pos) return 1e9;
    const r = document.createRange();
    r.setStart(p, 0); r.setEnd(pos.node, pos.off);
    const rects = r.getClientRects();
    return rects.length ? rects[rects.length - 1].bottom : 1e9;
  };
  let lo = 0, hi = total, best = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (bottomAt(mid) <= limit) { best = mid; lo = mid + 1; } else hi = mid - 1;
  }
  if (best <= 0) return null;
  // ما نقسمش في نص كلمة
  const txt = p.textContent;
  let cut = best;
  while (cut > 0 && !/\s/.test(txt[cut - 1])) cut--;
  if (cut < 1) cut = best;
  const pos = prTextPos(p, cut);
  if (!pos) return null;
  const rng = document.createRange();
  rng.setStart(pos.node, pos.off); rng.setEnd(p, p.childNodes.length);
  const frag = rng.extractContents();
  if (!frag.textContent.replace(/\s/g, '')) return null;
  const numEl = node.querySelector('.pnum');
  const numTxt = numEl ? numEl.textContent.replace(/\s*$/, '') : '';
  const cont = node.cloneNode(true);
  const cp = cont.querySelector('.pmatn');
  cp.innerHTML = '';
  if (numTxt) {
    const sp = document.createElement('span'); sp.className = 'pnum';
    sp.textContent = numTxt + ' (تابع)'; cp.appendChild(sp); cp.appendChild(document.createTextNode(' '));
  }
  cp.appendChild(frag);
  return cont;
}
// فهرس الكتاب كله: نحسب صفحة كل باب في كل جزء مرة واحدة في الخلفية ونحفظها
const PRIDX_KEY = 'prIdxMap';
let prIdxRunning = false;
function prIdxSig() {
  const seq = ordAll(); let h = 5381, last = -1;
  for (let i = 0; i < seq.length; i++) { const ch = NG[seq[i]][0]; if (ch !== last) { h = ((h * 33) ^ ch) >>> 0; last = ch; } }
  return seq.length + ':' + h + ':' + NARR.chaps.length;
}
function prIdxLoad() {
  try { const o = JSON.parse(localStorage.getItem(PRIDX_KEY) || 'null'); if (o && o.sig === prIdxSig() && o.done) return o.map; } catch (e) {}
  return null;
}
function prIdxSave(sig, map, done) { try { localStorage.setItem(PRIDX_KEY, JSON.stringify({ sig: sig, map: map, done: !!done })); } catch (e) {} }
async function prIdxBuild() {
  if (prIdxRunning || !NARR || !NG.length) return;
  if (prIdxLoad()) return;
  prIdxRunning = true;
  const sig = prIdxSig(), seq = ordAll(), total = seq.length, parts = Math.ceil(total / PARTSIZE);
  const map = {};
  const scratch = document.createElement('div');
  scratch.className = 'pridxscratch';
  prRoot().appendChild(scratch);
  for (let p = 0; p < parts; p++) {
    const a = p * PARTSIZE, z = Math.min(total, a + PARTSIZE), blocks = [];
    for (let i = a; i < z; i++) blocks.push(prCard(i + 1, NG[seq[i]][1][0], NARR.chaps[NG[seq[i]][0]]));
    const r = document.createElement('div'); scratch.appendChild(r);
    prFill(r, blocks, '<span>صحيح الكتب الستة</span><span></span>');
    r.querySelectorAll('.pp').forEach((pg, pi) => {
      pg.querySelectorAll('.pc[data-ch]').forEach((el) => { const n = el.dataset.ch; if (!(n in map)) map[n] = [p + 1, pi + 1]; });
    });
    r.innerHTML = '';
    prIdxSave(sig, map, false);
    await new Promise((res) => setTimeout(res, 60));
  }
  scratch.remove();
  prIdxSave(sig, map, true);
  prIdxRunning = false;
}
let prIdxP = null;
function prIdxEnsure() {
  if (prIdxLoad()) return Promise.resolve(true);
  if (prIdxP) return prIdxP;
  prIdxP = (async () => {
    try { await prIdxBuild(); } catch (e) {}
    return !!prIdxLoad();
  })();
  return prIdxP;
}
function prIdxStart() {
  if (!NARR || !NG.length || prIdxLoad() || prIdxRunning) return;
  const go = () => { setTimeout(() => { prIdxEnsure(); }, 800); };
  if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 4000 }); else setTimeout(go, 2000);
}
function prFill(root, blocks, head) {
  root.innerHTML = '';
  let page = prPage(head); root.appendChild(page);
  let body = page.querySelector('.pbody');
  const nextPage = () => { page = prPage(head); root.appendChild(page); body = page.querySelector('.pbody'); };
  blocks.forEach((html) => {
    const wrap = document.createElement('div'); wrap.innerHTML = html;
    let node = wrap.firstElementChild || wrap;
    body.appendChild(node);
    if (prFits(body)) return;
    body.removeChild(node);
    if (body.children.length) {
      nextPage(); body.appendChild(node);
      if (prFits(body)) return;
      body.removeChild(node);
    }
    // البطاقة أطول من صفحة كاملة: تتقسم على صفحتين أو أكتر
    for (let guard = 0; guard < 20 && node; guard++) {
      body.appendChild(node);
      if (prFits(body)) break;
      const tail = prSplitTail(node, body);
      if (!tail) break;
      nextPage(); node = tail;
    }
  });
  return root.querySelectorAll('.pp').length;
}
function prNumber(root, label) {
  const ps = root.querySelectorAll('.pp'), n = ps.length;
  ps.forEach((p, i) => { p.querySelector('.pf').innerHTML = '<span>' + esc(label) + '</span><span>' + ar(i + 1) + ' / ' + ar(n) + '</span>'; });
}
function prToast(msg) {
  let el = document.getElementById('prToast');
  if (!el) { el = document.createElement('div'); el.id = 'prToast'; document.body.appendChild(el); }
  el.textContent = msg; el.hidden = false;
}
function prHide() { const el = document.getElementById('prToast'); if (el) el.hidden = true; }
function prRun(root, label) {
  prNumber(root, label);
  prToast('بيجهّز الطباعة… لو ظهرت ترويسة المتصفح في المعاينة شيلها من إعدادات الطباعة.');
  setTimeout(() => {
    const done = () => { prHide(); document.removeEventListener('afterprint', done); };
    document.addEventListener('afterprint', done);
    window.print();
    setTimeout(() => { prHide(); }, 1500);
  }, 80);
}
function prCard(gi, c, chName) {
  let inner = '';
  c.wl.forEach((w, j) => {
    const rep = w[0], f1 = narrStart(rep), f2 = narrEnd(rep, f1), q = trimQuote(rows[rep][0], f1, f2);
    const seg = rows[rep][0].slice(f1, f2), whole = wholeQuoted(seg);
    const num = j === 0 ? ar(gi) + '.' : ar(j + 1) + '-';
    const iE = whole ? introEnd(rows[rep][0], q[0], q[1]) : q[0];
    inner += '<p class="pmatn"><span class="pnum">' + num + '</span> ' + (whole && iE > q[0] ? matnHTML(rep, q[0], iE) : '') + (whole ? '<span class="pq">' : '') + matnHTML(rep, iE, q[1]) + (whole ? '</span>' : '') + ' <span class="ptakh">' + esc(wbooks(w)) + '</span></p>';
  });
  return '<div class="pc" data-h="' + gi + '">' + inner + '</div>';
}
function prHeads(root, left, fixed) {
  root.querySelectorAll('.pp').forEach((pg) => {
    const h = pg.querySelector('.phead'); if (!h) return;
    const first = pg.querySelector('.pc[data-ch]');
    const name = fixed || (first ? first.dataset.ch : '');
    h.innerHTML = '<span>' + esc(left) + '</span><span>' + esc(name) + '</span>';
  });
}
function prCover(title, sub, mid, low, note) {
  return '<section class="pp pcover"><div class="pcv">' +
    '<img class="pcvlogo" src="logo.webp" alt="" width="96" height="106">' +
    '<p class="pcv1">' + esc(title) + '</p><p class="pcv2">' + esc(sub) + '</p>' +
    '<p class="pcv3">' + esc(mid) + '</p><p class="pcv4">' + esc(low) + '</p><p class="pcv5">' + esc(note) + '</p></div></section>';
}
function exportOrder() {
  const out = { v: 1, book: 'صحيح الكتب الستة', at: new Date().toISOString().slice(0, 19), chapters: [] };
  Object.keys(UORD).forEach((k) => {
    const c = NCH[+k]; if (!c) return;
    const ids = chIds(+k);
    out.chapters.push({ ch: c.ch, name: NARR.chaps[c.ch], rows: ids.map((gi) => NG[gi][1][0]) });
  });
  if (!out.chapters.length) { prToast('ما فيش ترتيب محفوظ لسه. حرّك حديثًا فوق أو تحت الأول.'); setTimeout(prHide, 2600); return; }
  const blob = new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' });
  const u = URL.createObjectURL(blob), a2 = document.createElement('a');
  a2.href = u; a2.download = 'narr-order.json'; document.body.appendChild(a2); a2.click(); a2.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
  prToast('اتصدّر ترتيب ' + ar(out.chapters.length) + ' بابًا في ملف narr-order.json');
  setTimeout(prHide, 2600);
}
function printPart(p, idxOk) {
  const seq = ordAll(), total = seq.length, a = p * PARTSIZE, z = Math.min(total, a + PARTSIZE), root = prRoot();
  const idx = []; let cur = -1, from = a;
  for (let i = a; i < z; i++) {
    const ch = NG[seq[i]][0];
    if (ch !== cur) { if (cur >= 0) idx.push([cur, from + 1, i]); cur = ch; from = i; }
  }
  if (cur >= 0) idx.push([cur, from + 1, z]);
  root.innerHTML = prCover('صحيح الكتب الستة', 'البخاري · مسلم · أبو داود · الترمذي · النسائي · ابن ماجه', 'الجزء ' + ar(p + 1), 'من الحديث ' + ar(a + 1) + ' إلى الحديث ' + ar(z), ar(total) + ' حديثًا بكل رواياتها، من غير أسانيد ولا تكرار');
  const iroot = document.createElement('div'); root.appendChild(iroot);
  const croot = document.createElement('div'); root.appendChild(croot);
  // أي صفحات حساب فهرس شغالة في الخلفية ما تخرجش في الطباعة
  Array.prototype.forEach.call(root.querySelectorAll('.pridxscratch'), (e) => e.remove());
  const blocks = [];
  for (let i = a; i < z; i++) blocks.push(prCard(i + 1, NG[seq[i]][1][0], NARR.chaps[NG[seq[i]][0]]));
  // الترويسة بتتحط وقت إنشاء الصفحة، عشان قياس الارتفاع يبقى هو هو وقت الطباعة
  prFill(croot, blocks, '<span>صحيح الكتب الستة</span><span></span>');
  prHeads(croot, 'صحيح الكتب الستة');
  const cpages = Array.from(croot.querySelectorAll('.pp'));
  const pageRanges = [];
  cpages.forEach((pg, i) => {
    const hs = Array.prototype.map.call(pg.querySelectorAll('.pc[data-h]'), (el) => +el.dataset.h).filter((x) => x > 0);
    if (hs.length) pageRanges.push([Math.min.apply(null, hs), Math.max.apply(null, hs), i + 1]);
  });
  const pageOfH = (h) => { for (const r of pageRanges) { if (h >= r[0] && h <= r[1]) return r[2]; } return 0; };
  // فهرس الكتاب كله: كل باب ورقمه في الجزء، والصفحة بالظبط للجزء اللي بنطبعه
  const blocks100 = [];
  for (let i = 0; i < total; i += 100) blocks100.push(i);
  const cmap = prIdxLoad();
  const idxMissing = !cmap;
  const mkIdx = (withPages, off) => blocks100.map((i) => {
    const nx = Math.min(total, i + 100);
    const part = Math.floor(i / PARTSIZE) + 1;
    const here = part === p + 1;
    const pg = withPages ? (here ? ar((off || 0) + pageOfH(i + 1)) : '') : '';
    return '<div class="pix"><span class="pixn">' + esc('الأحاديث ' + ar(i + 1) + '–' + ar(nx)) + '</span><span class="pixr">' + esc('الجزء ' + ar(part)) + (here ? ' · من ' + ar(i - p * PARTSIZE + 1) : '') + '</span><span class="pixp">' + pg + '</span></div>';
  });
  const idxNote = idxMissing ? '<div class="pixnote">أرقام صفحات باقي الأجزاء مش متاحة دلوقتي (حساب الفهرس ما خلصش). أرقام الأبواب في الجزء ده مظبوطة.</div>' : '';
  let nIdx = 0;
  try {
    nIdx = prFill(iroot, mkIdx(false, 0), '<span>صحيح الكتب الستة</span><span></span>');
    const offset = 1 + nIdx;
    prFill(iroot, mkIdx(true, offset), '<span>صحيح الكتب الستة</span><span></span>');
  } catch (e) { iroot.innerHTML = ''; nIdx = 0; }
  iroot.querySelectorAll('.pp').forEach((pg) => { const h = pg.querySelector('.phead'); if (h) h.innerHTML = '<span>صحيح الكتب الستة</span><span>' + esc('فهرس الجزء ' + ar(p + 1)) + '</span>'; });
  const all = root.querySelectorAll('.pp');
  all.forEach((pg, i) => { const f = pg.querySelector('.pf'); if (f) f.innerHTML = '<span>' + esc('الجزء ' + ar(p + 1)) + '</span><span>' + ar(i + 1) + ' / ' + ar(all.length) + '</span>'; });
  all.forEach((pg, i) => { if (i) { pg.style.pageBreakBefore = 'always'; pg.style.breakBefore = 'always'; } });
  prToast('بيجهّز الطباعة… ' + ar(all.length) + ' صفحة.');
  setTimeout(() => {
    const done = () => { prHide(); document.removeEventListener('afterprint', done); };
    document.addEventListener('afterprint', done);
    window.print();
    setTimeout(() => { prHide(); }, 1500);
  }, 80);
}

// ---------- ربط زرار الرجوع والسجل الداخلي ----------
(function () {
  const soon = (ms) => setTimeout(navCommit, ms || 0);
  navReplace();
  ['tabS', 'tabB', 'tabT', 'tabL'].forEach((id) => { const el = $(id); if (el) el.addEventListener('click', () => soon(20)); });
  ['browseView', 'listsView', 'spager', 'chips'].forEach((id) => { const el = $(id); if (el) el.addEventListener('click', () => { soon(30); }); });
  document.addEventListener('click', (e) => {
    const t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('#browseView') || t.closest('#listsView')) navLeave();
  }, true);
  const srt = $('sort'); if (srt) srt.addEventListener('change', () => soon(30));
  const ex = $('exact'); if (ex) ex.addEventListener('change', () => soon(30));
  const qi = $('q'); if (qi) qi.addEventListener('keydown', (e) => { if (e.key === 'Enter') soon(250); });
  document.addEventListener('click', (e) => {
    if (!e.target.closest || !e.target.closest('.jb')) return;
    navLeave(); soon(250); soon(900);
  }, true);
})();
