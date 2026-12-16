/*!
 * param-template v1.0.0
 * {{파라미터}} 치환 엔진 — 블록 편집기가 만든 HTML 템플릿에 값을 넣는다.
 * - 외부 의존성 없음, 네트워크 요청 없음 (폐쇄망 사용 가능)
 * - 사용 형태: <script> 전역(ParamTemplate) / CommonJS(require) / AMD
 *
 * 문법 (TEMPLATE-SPEC.md 참고)
 *   {{name}}        값을 HTML 이스케이프해서 넣는다
 *   {{ name }}      중괄호 안쪽 공백은 무시한다
 *   {{user.name}}   점(.)으로 중첩 객체 값에 접근한다
 *   이름 규칙: 첫 글자는 문자(한글 포함) 또는 _, 이후 문자·숫자·_·. (예: titleName, user_id, 상품명)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.ParamTemplate = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var VERSION = '1.0.0';
  var NAME = '[\\p{L}_][\\p{L}\\p{N}_]*(?:\\.[\\p{L}_][\\p{L}\\p{N}_]*)*';
  var NAME_RE = new RegExp('^' + NAME + '$', 'u');
  function tokenRe() { return new RegExp('\\{\\{\\s*(' + NAME + ')\\s*\\}\\}', 'gu'); }

  /** 파라미터 이름이 규칙에 맞는지 */
  function isValidName(name) { return typeof name === 'string' && NAME_RE.test(name); }

  /** 템플릿에 쓰인 파라미터 이름 목록 (처음 나온 순서, 중복 제거) */
  function extract(template) {
    var seen = {}, out = [], m, re = tokenRe(), s = String(template == null ? '' : template);
    while ((m = re.exec(s))) if (!seen[m[1]]) { seen[m[1]] = true; out.push(m[1]); }
    return out;
  }

  function escapeHtml(v) {
    return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /** data 에서 a.b.c 경로 값 조회. 없으면 undefined */
  function lookup(data, path) {
    if (data == null) return undefined;
    if (Object.prototype.hasOwnProperty.call(data, path)) return data[path]; // 'user.name' 같은 평면 키 우선
    var parts = path.split('.'), cur = data;
    for (var i = 0; i < parts.length; i++) {
      if (cur == null || typeof cur !== 'object' || !Object.prototype.hasOwnProperty.call(cur, parts[i])) return undefined;
      cur = cur[parts[i]];
    }
    return cur;
  }

  /**
   * 템플릿에 값을 넣는다.
   * @param {string} template
   * @param {object} data  { titleName: '가변!' } 또는 중첩 객체
   * @param {{missing?: 'keep'|'empty', escape?: boolean}} [opts]
   *   missing: 값이 없을 때 'keep' = {{name}} 그대로 둠(기본), 'empty' = 빈 문자열
   *   escape : 값을 HTML 이스케이프 (기본 true). false 는 신뢰할 수 있는 값에만 사용
   * @returns {string}
   */
  function render(template, data, opts) {
    opts = opts || {};
    var missing = opts.missing === 'empty' ? 'empty' : 'keep';
    var esc = opts.escape !== false;
    return String(template == null ? '' : template).replace(tokenRe(), function (whole, name) {
      var v = lookup(data, name);
      if (v === undefined || v === null) return missing === 'empty' ? '' : whole;
      if (typeof v === 'object') v = JSON.stringify(v);
      return esc ? escapeHtml(v) : String(v);
    });
  }

  /** 템플릿에 쓰였지만 data 에 없는 이름 목록 */
  function missingKeys(template, data) {
    return extract(template).filter(function (n) { var v = lookup(data, n); return v === undefined || v === null; });
  }

  return {
    version: VERSION,
    isValidName: isValidName,
    extract: extract,
    render: render,
    missingKeys: missingKeys,
    escapeHtml: escapeHtml
  };
});
