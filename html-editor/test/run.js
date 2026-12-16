/* html-autoindent 테스트 — 의존성 없음. 실행: node test/run.js */
'use strict';
const assert = require('assert');
const H = require('../html-autoindent.js');

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n').join('\n       ')); }
}
/** 커서 위치를 | 로 표시한 문자열 → state */
function st(s) { const a = s.indexOf('|'); return { value: s.replace('|', ''), start: a, end: a }; }
/** handleKey 결과를 적용해 | 로 커서를 표시한 문자열로 반환 */
function key(s, k, opts) {
  const S = st(s), r = H.handleKey(S, typeof k === 'string' ? { key: k } : k, opts);
  if (!r) return null;
  if (r.action) return r;
  const v = S.value.slice(0, r.from) + r.text + S.value.slice(r.to);
  return v.slice(0, r.start) + '|' + v.slice(r.start);
}

console.log('format()');
test('중첩 블록 들여쓰기', () => {
  assert.strictEqual(H.format('<div><ul><li>a</li><li>b</li></ul></div>'),
    '<div>\n  <ul>\n    <li>a</li>\n    <li>b</li>\n  </ul>\n</div>\n');
});
test('인라인 요소는 한 줄 유지', () => {
  assert.strictEqual(H.format('<p>글 <b>굵게</b> 글</p>'), '<p>글 <b>굵게</b> 글</p>\n');
});
test('들여쓰기 4칸 / 탭', () => {
  assert.strictEqual(H.format('<div><p>x</p></div>', { indent: 4 }), '<div>\n    <p>x</p>\n</div>\n');
  assert.strictEqual(H.format('<div><p>x</p></div>', { indent: 'tab' }), '<div>\n\t<p>x</p>\n</div>\n');
});
test('void 요소는 깊이를 바꾸지 않음', () => {
  assert.strictEqual(H.format('<div><br><img src="a.png"><hr/></div>'),
    '<div>\n  <br>\n  <img src="a.png">\n  <hr/>\n</div>\n');
});
test('긴 태그는 속성을 한 줄씩 나눔', () => {
  const out = H.format('<input type="email" id="mail" name="mail" placeholder="이메일 주소를 입력하세요" required>', { maxLineLength: 40 });
  assert.strictEqual(out, '<input\n  type="email"\n  id="mail"\n  name="mail"\n  placeholder="이메일 주소를 입력하세요"\n  required>\n');
});
test('maxLineLength: 0 이면 나누지 않음', () => {
  const src = '<input type="email" id="mail" name="mail" placeholder="이메일 주소를 입력하세요" required>';
  assert.strictEqual(H.format(src, { maxLineLength: 0 }), src + '\n');
});
test('속성이 하나면 길어도 나누지 않음', () => {
  const src = '<a href="https://example.com/a/very/long/path/that/goes/on/and/on/forever">x</a>';
  assert.ok(!H.format(src, { maxLineLength: 20 }).includes('\n  href'));
});
test('따옴표 안의 공백·> 는 보존', () => {
  assert.strictEqual(H.format('<div title="a   b > c"><p>x</p></div>'), '<div title="a   b > c">\n  <p>x</p>\n</div>\n');
});
test('script/style 내용은 괄호 기준 재들여쓰기', () => {
  assert.strictEqual(H.format('<script>\nfunction f(){\nif(a){\nb();\n}\n}\n</script>'),
    '<script>\n  function f(){\n    if(a){\n      b();\n    }\n  }\n</script>\n');
});
test('pre/textarea 내용은 그대로', () => {
  const src = '<div><pre>  a\n    b</pre></div>';
  assert.strictEqual(H.format(src), '<div>\n  <pre>  a\n    b</pre>\n</div>\n');
});
test('주석·doctype 유지', () => {
  assert.strictEqual(H.format('<!DOCTYPE html><!-- c --><p>x</p>'), '<!DOCTYPE html>\n<!-- c -->\n<p>x</p>\n');
});
test('멱등성: 두 번 돌려도 같음', () => {
  const src = '<html><head><title>t</title></head><body><div class="a"><p>글 <b>b</b></p><img src="" alt="x"><a href="https://example.com/very/long/path" class="link primary" target="_blank" rel="noopener">링크</a></div></body></html>';
  [40, 80, 0].forEach(lim => {
    const once = H.format(src, { maxLineLength: lim });
    assert.strictEqual(H.format(once, { maxLineLength: lim }), once, 'lim=' + lim);
  });
});
test('CRLF 입력도 처리, 빈 입력은 빈 문자열', () => {
  assert.strictEqual(H.format('<div>\r\n<p>x</p>\r\n</div>'), '<div>\n  <p>x</p>\n</div>\n');
  assert.strictEqual(H.format(''), '');
});
test('짝 없는 닫는 태그가 있어도 음수 들여쓰기 없음', () => {
  assert.strictEqual(H.format('</div><p>x</p>'), '</div>\n<p>x</p>\n');
});

console.log('handleKey()');
test('Enter: 들여쓰기 유지', () => assert.strictEqual(key('  abc|', 'Enter'), '  abc\n  |'));
test('Enter: 여는 태그 뒤 한 단계 들여쓰기', () => assert.strictEqual(key('<div>|', 'Enter'), '<div>\n  |'));
test('Enter: 태그 사이에서 세 줄로 분리', () => assert.strictEqual(key('<div>|</div>', 'Enter'), '<div>\n  |\n</div>'));
test('Enter: void 요소 뒤에는 들여쓰기 안 함', () => assert.strictEqual(key('<br>|', 'Enter'), '<br>\n|'));
test('Enter: 속성 입력 중이면 속성 줄로 들여쓰기', () => assert.strictEqual(key('<div class="a"|', 'Enter'), '<div class="a"\n  |'));
test('Enter: 여러 줄 태그를 닫은 뒤 원래 태그 기준', () =>
  assert.strictEqual(key('<div\n  id="a">|', 'Enter'), '<div\n  id="a">\n  |'));
test('Enter: { 뒤 들여쓰기', () => assert.strictEqual(key('a{|}', 'Enter'), 'a{\n  |\n}'));
test('> : 닫는 태그 자동 추가', () => assert.strictEqual(key('<p|', '>'), '<p>|</p>'));
test('> : void 요소는 추가 안 함', () => assert.strictEqual(key('<img src="a"|', '>'), null));
test('> : autoClose:false', () => assert.strictEqual(key('<p|', '>', { autoClose: false }), null));
test('</ : 이름 완성 + 여는 태그 깊이로 정렬', () =>
  assert.strictEqual(key('<div>\n  <p>x</p>\n  <|', '/'), '<div>\n  <p>x</p>\n</div>|'));
test('</ : 이미 있는 닫는 태그는 중복 생성 안 함', () => assert.strictEqual(key('<p>x<|</p>', '/'), '<p>x</p>|'));
test('</ : 아랫줄의 기존 닫는 태그와 합쳐 하나만 남김', () =>
  assert.strictEqual(key('<section>\n  <p>x</p>\n  <|\n</section>', '/'), '<section>\n  <p>x</p>\n</section>|'));
test('Tab: 들여쓰기 삽입', () => assert.strictEqual(key('a|', 'Tab'), 'a  |'));
test('Shift+Tab: 내어쓰기', () => assert.strictEqual(key('    a|', { key: 'Tab', shiftKey: true }), '  a|'));
test('Tab: captureTab:false 면 관여 안 함', () => assert.strictEqual(key('a|', 'Tab', { captureTab: false }), null));
test('IME 조합 중에는 관여하지 않음', () => {
  assert.strictEqual(key('<div>|', { key: 'Enter', isComposing: true }), null);
  assert.strictEqual(key('<div>|', { key: 'Process', keyCode: 229 }), null);
});
test('Shift+Alt+F: format 액션', () =>
  assert.deepStrictEqual(key('x|', { key: 'F', code: 'KeyF', shiftKey: true, altKey: true }), { action: 'format' }));

console.log('highlight()');
test('출력은 이스케이프되어 스크립트 주입 불가', () => {
  const h = H.highlight('<img src=x onerror="alert(1)"><script>a<b</script>');
  assert.ok(!/<img|<script/i.test(h));
});

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
