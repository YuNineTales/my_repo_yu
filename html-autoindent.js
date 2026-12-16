/*!
 * html-autoindent v1.0.0
 * HTML 자동 줄맞춤(입력 중 들여쓰기 + 전체 포맷팅) 컴포넌트
 * - 외부 의존성 없음, 네트워크 요청 없음 (폐쇄망 사용 가능)
 * - 사용 형태: <script> 전역(HtmlAutoIndent) / CommonJS(require) / AMD
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.HtmlAutoIndent = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var VERSION = '1.0.0';
  var VOID = set('area base br col embed hr img input link meta param source track wbr');
  var RAW = set('script style pre textarea');
  var INLINE = set('a abbr b bdi bdo br cite code data dfn em i img input kbd label mark q s samp small span strong sub sup time u var button select option');
  var OPEN_TAG_END = /<([a-zA-Z][\w:-]*)(?:"[^"]*"|'[^']*'|[^'"<>])*>$/;

  var DEFAULTS = {
    indent: 2,              // 2 | 4 | 'tab' | '  ' (공백 문자열)
    maxLineLength: 80,      // 이 길이를 넘는 태그는 속성을 한 줄씩 나눔. 0 = 나누지 않음
    autoClose: true,        // '>' 입력 시 닫는 태그 자동 추가
    completeCloseTag: true, // '</' 입력 시 닫는 태그 이름 자동 완성 + 들여쓰기 정렬
    captureTab: true,       // Tab/Shift+Tab 을 들여쓰기에 사용
    formatShortcut: true    // Shift+Alt+F 로 전체 줄맞춤
  };

  function set(s) { var o = {}; s.split(' ').forEach(function (k) { o[k] = true; }); return o; }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function repeat(s, n) { return n > 0 ? new Array(n + 1).join(s) : ''; }

  function unitOf(indent) {
    if (indent === 'tab' || indent === '\t') return '\t';
    if (typeof indent === 'string' && /^ +$/.test(indent)) return indent;
    var n = parseInt(indent, 10);
    return repeat(' ', n > 0 && n <= 8 ? n : 2);
  }

  /** 옵션 정규화: 기본값 병합 + 내부용 unit/lim 계산 */
  function normalize(opts) {
    var o = {}, k;
    for (k in DEFAULTS) o[k] = DEFAULTS[k];
    if (opts) for (k in opts) if (opts[k] !== undefined) o[k] = opts[k];
    o.unit = unitOf(o.indent);
    o.lim = Math.max(0, parseInt(o.maxLineLength, 10) || 0);
    return o;
  }

  /* =========================================================
   * 1) 전체 줄맞춤 (format)
   * ======================================================= */

  /** 태그 내부 공백을 따옴표 밖에서만 한 칸으로 줄임 */
  function collapseTag(v) {
    var out = '', q = null, i, c;
    for (i = 0; i < v.length; i++) {
      c = v[i];
      if (q) { out += c; if (c === q) q = null; }
      else if (c === '"' || c === "'") { q = c; out += c; }
      else if (/\s/.test(c)) { if (out[out.length - 1] !== ' ') out += ' '; }
      else out += c;
    }
    return out.replace(/\s+(\/?>)$/, '$1').replace(/^<\s+/, '<');
  }

  /** HTML 문자열을 토큰 배열로 분해 */
  function tokenize(s) {
    var t = [], i = 0, tagStart = /<(?:[a-zA-Z!]|\/[a-zA-Z])/g;
    while (i < s.length) {
      if (s.substr(i, 4) === '<!--') {
        var ce = s.indexOf('-->', i); ce = ce < 0 ? s.length : ce + 3;
        t.push({ k: 'comment', v: s.slice(i, ce) }); i = ce; continue;
      }
      tagStart.lastIndex = i;
      var m = tagStart.exec(s);
      if (!m || m.index > i) {
        var te = m ? m.index : s.length;
        t.push({ k: 'text', v: s.slice(i, te) }); i = te; continue;
      }
      var j = i + 1, q = null, c;
      for (; j < s.length; j++) {
        c = s[j];
        if (q) { if (c === q) q = null; }
        else if (c === '"' || c === "'") q = c;
        else if (c === '>') break;
      }
      var v = collapseTag(s.slice(i, j + 1)); i = j + 1;
      if (v[1] === '!') { t.push({ k: 'doctype', v: v }); continue; }
      if (v[1] === '/') { t.push({ k: 'close', n: v.slice(2).match(/^[\w:-]*/)[0].toLowerCase(), v: v }); continue; }
      var n = v.slice(1).match(/^[\w:-]+/)[0].toLowerCase();
      var self = /\/>$/.test(v) || has(VOID, n);
      t.push({ k: self ? 'void' : 'open', n: n, v: v });
      if (has(RAW, n) && !self) {
        var r = new RegExp('</' + n + '\\s*>', 'i').exec(s.slice(i));
        var re = r ? i + r.index : s.length;
        t.push({ k: 'raw', v: s.slice(i, re) }); i = re;
      }
    }
    return t;
  }

  /** script/style 내용: 괄호 짝 기준으로 재들여쓰기 */
  function braceIndent(code, base, unit) {
    var lines = code.replace(/^\s*\n|\s+$/g, '').split('\n');
    if (!lines.join('').trim()) return null;
    var d = 0, out = [];
    lines.forEach(function (raw) {
      var l = raw.trim();
      if (!l) { out.push(''); return; }
      var strip = l.replace(/\/\/.*$|\/\*.*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g, '');
      var lead = (strip.match(/^[}\])]+/) || [''])[0].length;
      out.push(base + repeat(unit, Math.max(0, d - lead)) + l);
      d = Math.max(0, d + (strip.match(/[{[(]/g) || []).length - (strip.match(/[}\])]/g) || []).length);
    });
    return out;
  }

  function matchClose(T, i) {
    var d = 0;
    for (var j = i; j < T.length; j++) {
      if (T[j].k === 'open' && T[j].n === T[i].n) d++;
      else if (T[j].k === 'close' && T[j].n === T[i].n && --d === 0) return j;
    }
    return -1;
  }

  /** T[i..j] 를 한 줄로 직렬화. 블록 요소가 섞이면 null */
  function flat(T, i, j) {
    var s = '';
    for (var k = i; k <= j; k++) {
      var x = T[k];
      if (x.k === 'raw' || x.k === 'comment' || x.k === 'doctype') return null;
      if ((x.k === 'open' || x.k === 'void' || x.k === 'close') && k !== i && k !== j && !has(INLINE, x.n)) return null;
      s += x.k === 'text' ? x.v.replace(/\s+/g, ' ') : x.v;
    }
    return s.replace(/^(<[^>]+>) +/, '$1').replace(/ +(<\/[^>]+>)$/, '$1');
  }

  /** 줄 길이를 넘는 태그는 속성을 한 줄에 하나씩 나눔 */
  function wrapTag(pad, v, o) {
    if (!o.lim || (pad + v).length <= o.lim) return [pad + v];
    var m = v.match(/^<([\w:-]+)\s+([\s\S]*?)\s*(\/?>)$/);
    if (!m) return [pad + v];
    var at = m[2].match(/[^\s=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?/g) || [];
    if (at.length < 2) return [pad + v];
    var lines = [pad + '<' + m[1]];
    at.forEach(function (a) { lines.push(pad + o.unit + a.replace(/\s*=\s*/, '=')); });
    lines[lines.length - 1] += m[3] === '/>' ? ' />' : m[3];
    return lines;
  }

  /**
   * 문서 전체 줄맞춤
   * @param {string} src HTML 원문
   * @param {object} [opts] indent, maxLineLength
   * @returns {string} 정렬된 HTML (줄바꿈 \n, 끝에 \n 하나)
   */
  function format(src, opts) {
    var o = normalize(opts), unit = o.unit;
    var T = tokenize(String(src == null ? '' : src).replace(/\r\n?/g, '\n'));
    var out = [], d = 0;
    function pad() { return repeat(unit, d); }
    function push(arr) { for (var q = 0; q < arr.length; q++) out.push(arr[q]); }

    for (var i = 0; i < T.length; i++) {
      var x = T[i];
      if (x.k === 'text') {
        if (!x.v.trim()) continue;
        // 텍스트 + 인라인 요소는 한 줄로 이어 붙임 (줄 길이를 넘으면 텍스트만)
        var j = i, line = '';
        while (j < T.length && (T[j].k === 'text' || (T[j].k !== 'raw' && T[j].k !== 'close' && has(INLINE, T[j].n)))) {
          if (T[j].k === 'open') {
            var c0 = matchClose(T, j), f0 = c0 > 0 ? flat(T, j, c0) : null;
            if (f0 == null) break;
            line += f0; j = c0 + 1; continue;
          }
          line += T[j].k === 'text' ? T[j].v.replace(/\s+/g, ' ') : T[j].v; j++;
        }
        if (j === i || (o.lim && (pad() + line.trim()).length > o.lim && j > i + 1)) {
          j = i + 1; line = x.v.replace(/\s+/g, ' ');
        }
        line = line.trim();
        if (line) out.push(pad() + line);
        i = j - 1; continue;
      }
      if (x.k === 'open') {
        if (has(RAW, x.n) && T[i + 1] && T[i + 1].k === 'raw') {
          var raw = T[i + 1].v, hasClose = T[i + 2] && T[i + 2].k === 'close';
          var cl = hasClose ? T[i + 2].v : '</' + x.n + '>';
          var w = wrapTag(pad(), x.v, o);
          if (x.n === 'pre' || x.n === 'textarea') { w[w.length - 1] += raw + cl; push(w); }
          else {
            var body = braceIndent(raw, pad() + unit, unit);
            if (body) { push(w); push(body); out.push(pad() + cl); }
            else { w[w.length - 1] += cl; push(w); }
          }
          i += hasClose ? 2 : 1; continue;
        }
        var c = matchClose(T, i);
        if (c > 0) {
          var f = flat(T, i, c);
          if (f != null && (pad() + f).length <= (o.lim || 100)) { out.push(pad() + f); i = c; continue; }
        }
        push(wrapTag(pad(), x.v, o)); d++; continue;
      }
      if (x.k === 'close') { d = Math.max(0, d - 1); out.push(pad() + x.v); continue; }
      if (x.k === 'void') { push(wrapTag(pad(), x.v.trim(), o)); continue; }
      out.push(pad() + x.v.trim()); // comment, doctype
    }
    return out.length ? out.join('\n') + '\n' : '';
  }

  /* =========================================================
   * 2) 입력 중 자동 들여쓰기 (handleKey) — DOM 없이 동작하는 순수 함수
   * ======================================================= */

  function lineStart(v, p) { return v.lastIndexOf('\n', p - 1) + 1; }
  function indentOf(s) { return s.match(/^[ \t]*/)[0]; }
  function edit(from, to, text, start, end) {
    return { from: from, to: to, text: text, start: start, end: end == null ? start : end };
  }

  /** 커서 바로 앞에서 끝난 여는 태그(여러 줄 태그 포함) */
  function tagEnding(v, a) {
    var t = v.slice(0, a).replace(/\s*$/, '');
    if (t[t.length - 1] !== '>') return null;
    var i = t.lastIndexOf('<'); if (i < 0) return null;
    var seg = t.slice(i), m = seg.match(/^<([a-zA-Z][\w:-]*)(?:"[^"]*"|'[^']*'|[^'"<>])*>$/);
    if (!m || has(VOID, m[1].toLowerCase()) || /\/>$/.test(seg)) return null;
    return { n: m[1], start: i };
  }

  /** 커서가 아직 '>' 로 닫히지 않은 여는 태그 안(속성 입력 중)에 있는지 */
  function insideTag(v, a) {
    var i = v.lastIndexOf('<', a - 1); if (i < 0) return null;
    var seg = v.slice(i, a), m = seg.match(/^<([a-zA-Z][\w:-]*)(?:"[^"]*"|'[^']*'|[^'"<>])*$/);
    if (!m || /["']/.test(seg.replace(/"[^"]*"|'[^']*'/g, ''))) return null;
    return { n: m[1], start: i };
  }

  /** text 기준 아직 닫히지 않은 태그 스택 */
  function openStack(text) {
    var st = [], re = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/g, m;
    while ((m = re.exec(text))) {
      if (!m[2]) continue;
      var n = m[2].toLowerCase();
      if (m[1]) { for (var k = st.length - 1; k >= 0; k--) if (st[k].n === n) { st.length = k; break; } }
      else if (!has(VOID, n) && !/\/\s*$/.test(m[3])) {
        st.push({ n: m[2], pos: m.index });
        if (has(RAW, n)) {
          var e = text.slice(re.lastIndex).search(new RegExp('</' + n + '\\s*>', 'i'));
          if (e < 0) break;
          re.lastIndex += e;
        }
      }
    }
    return st;
  }

  /**
   * 키 입력 하나에 대한 편집 결과를 계산한다. (DOM 비의존)
   * @param {{value:string,start:number,end?:number}} state
   * @param {{key:string,code?:string,shiftKey?:boolean,altKey?:boolean,ctrlKey?:boolean,metaKey?:boolean,isComposing?:boolean,keyCode?:number}} ev
   * @param {object} [opts]
   * @returns {null | {from,to,text,start,end} | {action:'format'}}
   *   null 이면 기본 동작을 그대로 둔다.
   */
  function handleKey(state, ev, opts) {
    var o = normalize(opts), unit = o.unit;
    var v = state.value, a = state.start, b = state.end == null ? a : state.end;
    if (ev.isComposing || ev.keyCode === 229) return null; // 한글 등 IME 조합 중에는 관여하지 않음

    if (o.formatShortcut && ev.shiftKey && ev.altKey && !ev.ctrlKey && !ev.metaKey &&
        (ev.code === 'KeyF' || /^f$/i.test(ev.key))) return { action: 'format' };

    if (ev.key === 'Enter' && !ev.ctrlKey && !ev.metaKey && !ev.altKey && !ev.shiftKey) {
      var ls = lineStart(v, a), before = v.slice(ls, a), after = v.slice(b), ind = indentOf(before);
      var te = tagEnding(v, a), it = insideTag(v, a);
      if (te) ind = indentOf(v.slice(lineStart(v, te.start)));
      if (it) { var ta = '\n' + ind + (it.start >= ls ? unit : ''); return edit(a, b, ta, a + ta.length); }
      var opens = !!te || /[{[(]\s*$/.test(before);
      var closeNext = te ? new RegExp('^\\s*</' + te.n + '\\s*>', 'i').test(after) : /^\s*[}\])]/.test(after);
      if (opens && closeNext) return edit(a, b, '\n' + ind + unit + '\n' + ind, a + 1 + ind.length + unit.length);
      var tn = '\n' + ind + (opens ? unit : '');
      return edit(a, b, tn, a + tn.length);
    }

    if (ev.key === 'Tab' && o.captureTab && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      var tls = lineStart(v, a), multi = v.slice(a, b).indexOf('\n') >= 0;
      if (!multi && !ev.shiftKey) return edit(a, b, unit, a + unit.length);
      var le = b > a && v[b - 1] === '\n' ? b - 1 : b, block = v.slice(tls, le);
      var w = unit === '\t' ? 4 : unit.length;
      var dedent = new RegExp('^(\\t|' + repeat(' ', w) + '| {1,' + w + '})');
      var res = block.split('\n').map(function (l) {
        return ev.shiftKey ? l.replace(dedent, '') : (l.trim() ? unit + l : l);
      }).join('\n');
      return multi ? edit(tls, le, res, tls, tls + res.length)
                   : edit(tls, le, res, Math.max(tls, a + (res.length - block.length)));
    }

    if (ev.key === '>' && o.autoClose && a === b && !ev.ctrlKey && !ev.metaKey) {
      var ins = insideTag(v, a);
      if (ins && !has(VOID, ins.n.toLowerCase()) && v[a - 1] !== '/') {
        return edit(a, b, '></' + ins.n + '>', a + 1);
      }
      return null;
    }

    if (ev.key === '/' && o.completeCloseTag && a === b && v[a - 1] === '<' && !ev.ctrlKey && !ev.metaKey) {
      var st = openStack(v.slice(0, a - 1)), top = st[st.length - 1];
      if (!top) return null;
      var tail = v.slice(a), dup = tail.match(new RegExp('^\\s*</' + top.n + '\\s*>', 'i'));
      var closeTag = '</' + top.n + '>';
      var cls = lineStart(v, a), head = v.slice(cls, a - 1), blank = /^[ \t]*$/.test(head);
      var line = indentOf(v.slice(lineStart(v, top.pos))) + closeTag;
      if (dup && dup[0].indexOf('\n') < 0) return edit(a - 1, a + dup[0].length, closeTag, a - 1 + closeTag.length);
      // 닫는 태그가 이미 아랫줄에 있으면(> 자동 닫기로 생긴 경우) 그 태그를 이 자리로 끌어와 하나만 남김
      if (dup) return blank ? edit(cls, a + dup[0].length, line, cls + line.length)
                            : edit(a - 1, a + dup[0].length, '\n' + line, a + line.length);
      if (blank) return edit(cls, a, line, cls + line.length);
      return edit(a, a, closeTag.slice(1), a + closeTag.length - 1);
    }
    return null;
  }

  /* =========================================================
   * 3) 문법 강조 (highlight) — 결과는 이스케이프된 안전한 HTML
   * ======================================================= */
  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function highlight(s) {
    var re = /(<!--[\s\S]*?(?:-->|$))|(<!doctype[^>]*>?)|(<\/?)([\w:-]+)((?:"[^"]*"?|'[^']*'?|[^'">])*)(\/?>)?/gi;
    var o = '', i = 0, m;
    while ((m = re.exec(s))) {
      o += esc(s.slice(i, m.index)); i = re.lastIndex;
      if (m[1]) { o += '<span class="c">' + esc(m[1]) + '</span>'; continue; }
      if (m[2]) { o += '<span class="d">' + esc(m[2]) + '</span>'; continue; }
      o += '<span class="t">' + esc(m[3] + m[4]) + '</span>' +
        esc(m[5]).replace(/([^\s=]+)(\s*=\s*)?("[^"]*"?|'[^']*'?)?/g, function (x, n, eq, val) {
          return '<span class="a">' + n + '</span>' + (eq || '') + (val ? '<span class="v">' + val + '</span>' : '');
        }) + (m[6] ? '<span class="t">' + esc(m[6]) + '</span>' : '');
      if (m[3] === '<' && /^(script|style)$/i.test(m[4]) && m[6]) {
        var e = s.slice(i).search(new RegExp('</' + m[4] + '\\s*>', 'i'));
        var stop = e < 0 ? s.length : i + e;
        o += esc(s.slice(i, stop)); i = stop; re.lastIndex = stop;
      }
    }
    return o + esc(s.slice(i)) + '\n';
  }

  /* =========================================================
   * 4) DOM 연결 (attach) — 기존 <textarea> 에 기능만 붙임
   * ======================================================= */

  /** textarea 에 편집 적용. 가능하면 execCommand 로 실행취소(Ctrl+Z) 이력을 유지 */
  function applyEdit(ta, e) {
    ta.focus();
    ta.setSelectionRange(e.from, e.to);
    var ok = false;
    try { ok = ta.ownerDocument.execCommand('insertText', false, e.text); } catch (err) { ok = false; }
    if (!ok || ta.value.slice(e.from, e.from + e.text.length) !== e.text) {
      ta.setRangeText(e.text, e.from, e.to, 'end');
      ta.dispatchEvent(new Event('input', { bubbles: true }));
    }
    ta.setSelectionRange(e.start, e.end);
  }

  /**
   * @param {HTMLTextAreaElement} textarea
   * @param {object} [opts]
   * @returns {{format:function():boolean, setOptions:function(object):void, getOptions:function():object, destroy:function():void}}
   */
  function attach(textarea, opts) {
    if (!textarea || textarea.tagName !== 'TEXTAREA') throw new TypeError('HtmlAutoIndent.attach: <textarea> 요소가 필요합니다.');
    var options = normalize(opts);
    function doFormat() {
      var before = textarea.value, res = format(before, options);
      if (res === before) return false;
      var line = before.slice(0, textarea.selectionStart).split('\n').length;
      var lines = res.split('\n'), p = 0;
      for (var k = 0; k < Math.min(line - 1, lines.length - 1); k++) p += lines[k].length + 1;
      applyEdit(textarea, edit(0, before.length, res, p));
      return true;
    }
    function onKey(ev) {
      if (textarea.readOnly || textarea.disabled) return;
      var r = handleKey({ value: textarea.value, start: textarea.selectionStart, end: textarea.selectionEnd }, ev, options);
      if (!r) return;
      ev.preventDefault();
      if (r.action === 'format') doFormat(); else applyEdit(textarea, r);
    }
    textarea.addEventListener('keydown', onKey);
    return {
      format: doFormat,
      setOptions: function (o) { var m = {}, k; for (k in DEFAULTS) m[k] = options[k]; for (k in o) m[k] = o[k]; options = normalize(m); },
      getOptions: function () { var m = {}; for (var k in DEFAULTS) m[k] = options[k]; return m; },
      destroy: function () { textarea.removeEventListener('keydown', onKey); }
    };
  }

  /* =========================================================
   * 5) 웹 컴포넌트 <auto-indent-editor> (선택)
   *    구성 요소: 줄번호 1 + 강조 레이어 1 + textarea 1
   * ======================================================= */
  var CSS =
    ':host{display:block;position:relative;height:320px;border:1px solid var(--aie-border,#c4ccd3);border-radius:var(--aie-radius,6px);overflow:hidden;' +
    'background:var(--aie-bg,#fff);color:var(--aie-fg,#0b0d0f);font:var(--aie-font-size,14px)/var(--aie-line-height,22px) var(--aie-font,ui-monospace,Menlo,Consolas,"Liberation Mono","D2Coding",monospace)}' +
    '.w{display:flex;height:100%}' +
    '.g{flex:none;padding:12px 8px 60px 12px;text-align:right;color:var(--aie-gutter-fg,#7d8892);background:var(--aie-gutter-bg,#f1f3f5);border-right:1px solid var(--aie-border,#c4ccd3);overflow:hidden;user-select:none;white-space:pre}' +
    '.g b{font-weight:inherit;color:var(--aie-caret,#e8251a)}' +
    '.ed{position:relative;flex:1;min-width:0}' +
    'pre,textarea{position:absolute;inset:0;margin:0;padding:12px 14px;border:0;font:inherit;tab-size:4;white-space:pre;overflow:auto;box-sizing:border-box;width:100%;height:100%}' +
    'pre{pointer-events:none;color:inherit}' +
    'textarea{background:transparent;color:transparent;caret-color:var(--aie-caret,#e8251a);resize:none;outline:none}' +
    'textarea::selection{background:var(--aie-selection,rgba(232,37,26,.25));color:transparent}' +
    ':host([highlight=false]) textarea{color:inherit}:host([highlight=false]) pre{display:none}' +
    ':host([line-numbers=false]) .g{display:none}' +
    ':host(:focus-within){outline:2px solid var(--aie-focus,#e8251a);outline-offset:1px}' +
    '.t{color:var(--aie-tag,#b0170e)}pre .a{color:var(--aie-attr,#7a4a00)}.v{color:var(--aie-value,#0b6b3a)}.c{color:var(--aie-comment,#7d8892);font-style:italic}.d{color:var(--aie-comment,#7d8892)}';

  function defineElement(name) {
    name = name || 'auto-indent-editor';
    if (typeof customElements === 'undefined' || typeof HTMLElement === 'undefined') return null;
    if (customElements.get(name)) return customElements.get(name);

    var OPT_ATTRS = { 'indent': 'indent', 'max-line-length': 'maxLineLength', 'auto-close': 'autoClose',
      'complete-close-tag': 'completeCloseTag', 'capture-tab': 'captureTab', 'format-shortcut': 'formatShortcut' };

    function El() { return Reflect.construct(HTMLElement, [], new.target || El); }
    El.prototype = Object.create(HTMLElement.prototype);
    El.prototype.constructor = El;
    Object.setPrototypeOf(El, HTMLElement);
    Object.defineProperty(El, 'observedAttributes', {
      get: function () { return Object.keys(OPT_ATTRS).concat(['readonly', 'placeholder', 'aria-label']); }
    });

    El.prototype.connectedCallback = function () {
      if (this._ta) return;
      var root = this.attachShadow({ mode: 'open' });
      root.innerHTML = '<style>' + CSS + '</style><div class="w"><div class="g" part="gutter"></div>' +
        '<div class="ed"><pre part="highlight" aria-hidden="true"></pre>' +
        '<textarea part="textarea" spellcheck="false" wrap="off" autocapitalize="off" autocomplete="off"></textarea></div></div>';
      var ta = this._ta = root.querySelector('textarea');
      this._pre = root.querySelector('pre');
      this._gut = root.querySelector('.g');
      this._lines = 0;
      var self = this;
      // 초기값: <script type="text/html"> 자식 또는 value 속성
      var seed = this.querySelector('script[type="text/html"],script[type="text/plain"]');
      ta.value = this._pending != null ? this._pending : seed ? seed.textContent.replace(/^\n/, '').replace(/<\\\/script/gi, '</script') : (this.getAttribute('value') || '');
      this._pending = null;
      this._ctl = attach(ta, this._readOpts());
      ta.addEventListener('input', function () { self._render(); });
      ta.addEventListener('scroll', function () { self._sync(); });
      ['keyup', 'click', 'select'].forEach(function (t) { ta.addEventListener(t, function () { self._mark(); }); });
      ta.addEventListener('change', function () { self.dispatchEvent(new Event('change', { bubbles: true })); });
      this._applyAttrs();
      this._render();
    };
    El.prototype.disconnectedCallback = function () { /* shadow DOM 유지: 재연결 시 그대로 사용 */ };
    El.prototype.attributeChangedCallback = function () {
      if (!this._ta) return;
      this._ctl.setOptions(this._readOpts());
      this._applyAttrs();
    };
    El.prototype._readOpts = function () {
      var o = {}, self = this;
      Object.keys(OPT_ATTRS).forEach(function (attr) {
        if (!self.hasAttribute(attr)) return;
        var raw = self.getAttribute(attr), key = OPT_ATTRS[attr];
        o[key] = key === 'indent' ? raw : key === 'maxLineLength' ? parseInt(raw, 10) || 0 : raw !== 'false';
      });
      return o;
    };
    El.prototype._applyAttrs = function () {
      var ta = this._ta;
      ta.readOnly = this.hasAttribute('readonly');
      ta.placeholder = this.getAttribute('placeholder') || '';
      ta.setAttribute('aria-label', this.getAttribute('aria-label') || 'HTML 코드');
    };
    El.prototype._render = function () {
      var v = this._ta.value;
      if (this.getAttribute('highlight') !== 'false') this._pre.innerHTML = highlight(v);
      var n = v.split('\n').length;
      if (n !== this._lines) {
        var s = []; for (var i = 1; i <= n; i++) s.push(i);
        this._gut.textContent = s.join('\n'); this._lines = n;
      }
      this._sync(); this._mark();
    };
    El.prototype._sync = function () {
      this._pre.scrollTop = this._ta.scrollTop; this._pre.scrollLeft = this._ta.scrollLeft;
      this._gut.scrollTop = this._ta.scrollTop;
    };
    El.prototype._mark = function () {
      var ta = this._ta, line = ta.value.slice(0, ta.selectionStart).split('\n').length;
      if (line === this._cur) return;
      this._cur = line;
      var s = []; for (var i = 1; i <= this._lines; i++) s.push(i === line ? '<b>' + i + '</b>' : i);
      this._gut.innerHTML = s.join('\n');
    };
    Object.defineProperty(El.prototype, 'value', {
      get: function () { return this._ta ? this._ta.value : (this._pending || ''); },
      set: function (v) {
        v = String(v == null ? '' : v).replace(/\r\n?/g, '\n');
        if (!this._ta) { this._pending = v; return; }
        this._ta.value = v; this._render();
      }
    });
    Object.defineProperty(El.prototype, 'textarea', { get: function () { return this._ta || null; } });
    El.prototype.format = function () { var r = this._ctl ? this._ctl.format() : false; if (r) this._render(); return r; };
    El.prototype.focus = function () { if (this._ta) this._ta.focus(); };

    customElements.define(name, El);
    return El;
  }

  return {
    version: VERSION,
    defaults: DEFAULTS,
    format: format,
    handleKey: handleKey,
    highlight: highlight,
    attach: attach,
    defineElement: defineElement,
    _internal: { tokenize: tokenize, openStack: openStack, wrapTag: wrapTag, normalize: normalize }
  };
});
