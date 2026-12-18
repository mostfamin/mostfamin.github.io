/* وضع تعديل المالك — لا يظهر إلا بالكود. التعديلات محلية فقط، والنص الأصلي لا يتغيّر. */
var OWN = (function () {
  var KEY = 'MSTF-1425';
  var LS = 'sahih.own.on', LS2 = 'sahih.owner.flag', LE = 'sahih.own.edits', LE2 = 'sahih.owner.edits';
  var on = false, edits = {}, sel = null;
  var COLORS = { blue: '#0d47a1', brown: '#8a6d3b', red: '#b3261e' };
  function load() {
    try { edits = JSON.parse(localStorage.getItem(LE) || localStorage.getItem(LE2) || '{}') || {}; } catch (e) { edits = {}; }
  }
  function save() {
    try { localStorage.setItem(LE, JSON.stringify(edits)); localStorage.setItem(LE2, JSON.stringify(edits)); } catch (e) {}
  }
  function flagOn() {
    try { return localStorage.getItem(LS) === '1' || localStorage.getItem(LS2) === '1'; } catch (e) { return false; }
  }
  function setFlag(v) {
    try { localStorage.setItem(LS, v); localStorage.setItem(LS2, v); } catch (e) {}
  }
  function taps() {
    var n = 0, t = 0;
    document.addEventListener('click', function (e) {
      var h = e.target.closest('.title, #aboutT'); if (!h) return;
      var now = Date.now();
      n = (now - t < 900) ? n + 1 : 1; t = now;
      if (n < 5) return;
      n = 0;
      var c = prompt('كود المالك:');
      if (c && c.trim() === KEY) { setFlag('1'); location.reload(); }
    }, true);
  }
  function count() { var n = 0; for (var k in edits) n += edits[k].length; return n; }
  function boot() {
    on = flagOn();
    load();
    if (!on && /(?:^|[#&])own=([^&]+)/.test(location.hash)) {
      var m = location.hash.match(/(?:^|[#&])own=([^&]+)/);
      if (decodeURIComponent(m[1]) === KEY) { on = true; setFlag('1'); }
    }
    if (on) enable(); else taps();
  }
  function enable() {
    document.documentElement.classList.add('ownon');
    var bar = document.createElement('div');
    bar.id = 'ownBar';
    bar.innerHTML = '<span id="ownHint">وضع التعديل: حدّد نصًا في الحديث</span>' +
      '<button data-o="blue">أزرق</button><button data-o="brown">أسمر</button><button data-o="red">أحمر</button>' +
      '<button data-o="color">لون…</button><button data-o="big">حجم+</button><button data-o="small">حجم−</button>' +
      '<button data-o="del">حذف</button><button data-o="undo">رجوع</button>' +
      '<button data-o="list">تعديلاتي</button><button data-o="exp">تصدير</button><button data-o="off">خروج</button>';
    document.body.appendChild(bar);
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return; act(b.dataset.o);
    });
    document.addEventListener('selectionchange', pick);
    document.addEventListener('click', function (e) {
      var b = e.target.closest('.ob'); if (!b) return;
      var card = b.closest('article.card'); if (!card) return;
      document.querySelectorAll('article.card.ownedit').forEach(function (c) { if (c !== card) c.classList.remove('ownedit'); });
      var on2 = card.classList.toggle('ownedit');
      var rd = card.querySelector('.rd');
      var h = document.getElementById('ownHint');
      if (h) h.textContent = on2 ? 'بتعدّل الحديث ده: حدّد نصًا جواه' : 'وضع التعديل: حدّد نصًا في الحديث';
      if (on2) card.scrollIntoView({ block: 'center' });
    }, true);
    document.addEventListener('click', function (e) {
      if (e.target.closest('#ownBar')) return;
      setTimeout(paint, 30);
    });
    paint();
    setInterval(paint, 1200);
  }
  function cardOf(node) { var el = node && (node.nodeType === 1 ? node : node.parentElement); return el ? el.closest('article.card') : null; }
  function offsets(matn, range) {
    var w = document.createTreeWalker(matn, NodeFilter.SHOW_TEXT), n, pos = 0, s = -1, e = -1;
    while ((n = w.nextNode())) {
      var len = n.nodeValue.length;
      if (n === range.startContainer) s = pos + range.startOffset;
      if (n === range.endContainer) e = pos + range.endOffset;
      pos += len;
    }
    return (s >= 0 && e > s) ? [s, e] : null;
  }
  // كل الإزاحات بتتحسب على النص الأصلي للصف (مش على المعروض بعد التعديلات)
  function arLetters(str) {
    var out = '', idx = [];
    for (var k = 0; k < str.length; k++) {
      var ch = str[k];
      if (/[\u0621-\u064A]/.test(ch)) { out += ch; idx.push(k); }
    }
    return { s: out, idx: idx };
  }
  function toOriginal(i, s0, e0, selText) {
    var src = rowText(i); if (!src) return null;
    var A = arLetters(src), B = arLetters(selText);
    if (!B.s.length) return null;
    var hits = [], at = A.s.indexOf(B.s);
    while (at >= 0 && hits.length < 40) { hits.push(at); at = A.s.indexOf(B.s, at + 1); }
    if (!hits.length) return null;
    var want = hits[0], best = 1e9;
    hits.forEach(function (h) { var d = Math.abs(h - s0); if (d < best) { best = d; want = h; } });
    var start = A.idx[want], end = A.idx[want + B.s.length - 1] + 1;
    if (start === undefined || end <= start) return null;
    return [start, end];
  }
  function pick() {
    var s = window.getSelection(); if (!s || !s.rangeCount || s.isCollapsed) return;
    var r = s.getRangeAt(0), card = cardOf(r.commonAncestorContainer); if (!card) return;
    var matn = card.querySelector('.matn'); if (!matn || !matn.contains(r.commonAncestorContainer)) return;
    var rd = card.querySelector('.rd'); if (!rd) return;
    var o = offsets(matn, r); if (!o) return;
    var i = +rd.dataset.i, txt = s.toString();
    var og = toOriginal(i, o[0], o[1], txt);
    var h = document.getElementById('ownHint');
    if (!og) { sel = null; if (h) h.textContent = 'مش قادر أحدد مكان النص ده في الأصل — جرّب تحديد تاني'; return; }
    var src = rowText(i);
    sel = { row: i, s: og[0], e: og[1], card: card, text: (src.slice(og[0], og[1]) || txt).slice(0, 200) };
    if (h) h.textContent = 'محدد: «' + sel.text.slice(0, 40) + '»';
  }
  function add(ed) {
    if (!sel) { toast('حدّد نصًا أولًا'); return; }
    var k = sel.row, src = rowText(k);
    var txt = sel.text || '';
    (edits[k] = edits[k] || []).push({ s: sel.s, e: sel.e, kind: ed.kind, val: ed.val || '', t: txt, h: src ? h32(src) : '' });
    save(); repaint(); toast('اتسجل التعديل');
  }
  function act(o) {
    if (o === 'blue') add({ kind: 'color', val: COLORS.blue });
    else if (o === 'brown') add({ kind: 'color', val: COLORS.brown });
    else if (o === 'red') add({ kind: 'color', val: COLORS.red });
    else if (o === 'color') { var v = prompt('لون (كود مثل #b3261e):', '#b3261e'); if (v) add({ kind: 'color', val: v }); }
    else if (o === 'big') add({ kind: 'size', val: '1.25em' });
    else if (o === 'small') add({ kind: 'size', val: '.82em' });
    else if (o === 'del') add({ kind: 'del' });
    else if (o === 'undo') {
      if (!sel) { toast('حدّد نصًا في الحديث المطلوب'); return; }
      var a = edits[sel.row] || []; if (!a.length) { toast('مفيش تعديلات على الحديث ده'); return; }
      a.pop(); if (!a.length) delete edits[sel.row]; save(); repaint(); toast('اتشال آخر تعديل');
    }
    else if (o === 'list') listEdits();
    else if (o === 'exp') exportEdits();
    else if (o === 'off') { setFlag('0'); location.reload(); }
  }
  function h32(str) {
    var h = 5381;
    for (var i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }
  function letters(s) { return String(s).replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, ''); }
  function rowText(i) {
    try { return (typeof rows !== 'undefined' && rows[i] && rows[i][0]) || ''; } catch (e) { return ''; }
  }
  function restore(card) {
    if (card.__ownHTML === undefined) return;
    card.innerHTML = card.__ownHTML;
  }
  function markReview(card, bad) {
    var m = card.querySelector('.ownbad');
    if (bad) {
      if (!m) {
        m = document.createElement('div');
        m.className = 'ownbad';
        m.textContent = 'تعديل محتاج مراجعة (النص اتغيّر)';
        card.appendChild(m);
      }
    } else if (m) m.remove();
  }
  function findIn(disp, txt, near) {
    var A = arLetters(disp), B = arLetters(txt);
    if (!B.s.length) return null;
    var hits = [], at = A.s.indexOf(B.s);
    while (at >= 0 && hits.length < 40) { hits.push(at); at = A.s.indexOf(B.s, at + 1); }
    if (!hits.length) return null;
    var want = hits[0], best = 1e9;
    hits.forEach(function (h) { var d = Math.abs(h - near); if (d < best) { best = d; want = h; } });
    var st = A.idx[want], en = A.idx[want + B.s.length - 1] + 1;
    return (st === undefined || en <= st) ? null : [st, en];
  }
  function apply(card) {
    var rd = card.querySelector('.rd'); if (!rd) return;
    var i = +rd.dataset.i;
    var eds = (edits[i] || []);
    if (card.__ownHTML === undefined) card.__ownHTML = card.innerHTML;
    if (!eds.length) { markReview(card, false); return; }
    var matn = card.querySelector('.matn'); if (!matn) return;
    var src = rowText(i);
    var srcH = src ? h32(src) : '';
    var bad = false;
    var list = eds.slice().sort(function (a, b) { return b.s - a.s; });
    list.forEach(function (ed) {
      if (!ed.t || !ed.h) { bad = true; return; }
      if (srcH && ed.h !== srcH) { bad = true; return; }
      var loc = findIn(matn.textContent, ed.t, ed.s);
      if (!loc) { bad = true; return; }
      var ds = loc[0], de = loc[1];
      var w = document.createTreeWalker(matn, NodeFilter.SHOW_TEXT), n, pos = 0, sn = null, so = 0, en = null, eo = 0;
      while ((n = w.nextNode())) {
        var len = n.nodeValue.length;
        if (!sn && pos + len > ds) { sn = n; so = ds - pos; }
        if (!en && pos + len >= de) { en = n; eo = de - pos; }
        pos += len;
      }
      if (!sn || !en) { bad = true; return; }
      var r = document.createRange(); r.setStart(sn, so); r.setEnd(en, eo);
      try {
        if (ed.kind === 'del') {
          var after = r.endContainer.nodeType === 3 ? r.endContainer.nodeValue.slice(r.endOffset) : '';
          var before = r.startContainer.nodeType === 3 ? r.startContainer.nodeValue.slice(0, r.startOffset) : '';
          r.deleteContents();
          if (/\s$/.test(before) && /^\s/.test(after) && r.startContainer.nodeType === 3) {
            var v = r.startContainer.nodeValue, k = r.startOffset;
            if (v.slice(k, k + 1) === ' ') r.startContainer.nodeValue = v.slice(0, k) + v.slice(k + 1);
          }
        } else {
          var frag = r.extractContents();
          var sp = document.createElement('span'); sp.className = 'oe';
          if (ed.kind === 'color') {
            var preset = { '#0d47a1': 'oec-blue', '#8a6d3b': 'oec-brown', '#b3261e': 'oec-red' }[String(ed.val).toLowerCase()];
            if (preset) sp.classList.add(preset); else sp.style.color = ed.val;
          }
          if (ed.kind === 'size') sp.style.fontSize = ed.val;
          sp.appendChild(frag);
          r.insertNode(sp);
        }
      } catch (e) { bad = true; }
    });
    markReview(card, bad);
    card.dataset.own = '1';
  }
  function repaint() {
    document.querySelectorAll('article.card').forEach(function (c) {
      restore(c);
      delete c.dataset.own;
    });
    paint();
  }
  function paint() {
    if (!on) return;
    document.querySelectorAll('article.card').forEach(function (c) {
      if (c.dataset.own === '1') return;
      restore(c);
      apply(c);
    });
  }
  function listEdits() {
    var rows = Object.keys(edits);
    if (!rows.length) { toast('مفيش تعديلات محلية'); return; }
    var txt = rows.map(function (r) { return 'صف ' + r + ': ' + edits[r].length + ' تعديل'; }).join('\n');
    if (confirm('تعديلاتي:\n' + txt + '\n\nامسح كل تعديلات صف واحد؟ اكتب رقمه في السؤال التالي.')) {
      var r = prompt('رقم الصف اللي عايز تمسح تعديلاته:', rows[0]);
      if (r && edits[r]) { delete edits[r]; save(); repaint(); toast('اتمسحت'); }
    }
  }
  function exportEdits() {
    var out = { v: 1, app: 'sahih-kutub', generated: new Date().toISOString(), count: count(), edits: edits };
    var s = JSON.stringify(out);
    var done = function () { toast('اتصدّرت ' + count() + ' تعديل'); };
    if (navigator.share) { navigator.share({ title: 'تعديلاتي', text: s }).then(done).catch(function () {}); }
    else if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(s).then(done).catch(function () { prompt('انسخ التعديلات:', s); }); }
    else prompt('انسخ التعديلات:', s);
    try {
      var b = new Blob([s], { type: 'application/json' }), u = URL.createObjectURL(b), a = document.createElement('a');
      a.href = u; a.download = 'sahih-edits.json'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 3000);
    } catch (e) {}
  }
  document.addEventListener('DOMContentLoaded', boot);
  if (document.readyState !== 'loading') boot();
  return { on: function () { return on; }, paint: paint, key: KEY };
})();
