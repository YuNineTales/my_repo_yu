/* param-template 테스트 — 의존성 없음. 실행: node test/param-template.test.js */
'use strict';
const assert = require('assert');
const P = require('../param-template.js');

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + e.message); }
}

console.log('param-template');
test('기본 치환', () => assert.strictEqual(P.render('<h2>{{titleName}} 제목</h2>', {titleName: '가변!'}), '<h2>가변! 제목</h2>'));
test('중괄호 안 공백 허용', () => assert.strictEqual(P.render('{{ a }}/{{a}}', {a: 1}), '1/1'));
test('값은 HTML 이스케이프', () => assert.strictEqual(P.render('{{x}}', {x: '<b>"&\''}), '&lt;b&gt;&quot;&amp;&#39;'));
test('escape:false 는 그대로', () => assert.strictEqual(P.render('{{x}}', {x: '<b>'}, {escape: false}), '<b>'));
test('중첩 경로', () => assert.strictEqual(P.render('{{user.name}}', {user: {name: '홍길동'}}), '홍길동'));
test('평면 키 user.name 우선', () => assert.strictEqual(P.render('{{user.name}}', {'user.name': 'A', user: {name: 'B'}}), 'A'));
test('한글 이름', () => assert.strictEqual(P.render('{{상품명}}', {상품명: '키보드'}), '키보드'));
test('값 없으면 기본은 그대로 둠', () => assert.strictEqual(P.render('{{a}}-{{b}}', {a: 1}), '1-{{b}}'));
test("missing:'empty'", () => assert.strictEqual(P.render('{{a}}-{{b}}', {a: 1}, {missing: 'empty'}), '1-'));
test('null 은 값 없음으로 처리', () => assert.strictEqual(P.render('[{{a}}]', {a: null}, {missing: 'empty'}), '[]'));
test('0, false 는 값으로 처리', () => assert.strictEqual(P.render('{{a}}{{b}}', {a: 0, b: false}), '0false'));
test('객체 값은 JSON 문자열', () => assert.strictEqual(P.render('{{o}}', {o: {k: 1}}, {escape: false}), '{"k":1}'));
test('속성 안에서도 치환', () => assert.strictEqual(P.render('<a href="/t/{{id}}">', {id: 'A"1'}), '<a href="/t/A&quot;1">'));
test('규칙에 안 맞는 이름은 건드리지 않음', () => assert.strictEqual(P.render('{{1a}} {{a b}} {{}}', {}), '{{1a}} {{a b}} {{}}'));
test('extract: 순서 유지·중복 제거', () => assert.deepStrictEqual(P.extract('{{b}}{{a}}{{ b }}{{c.d}}'), ['b', 'a', 'c.d']));
test('missingKeys', () => assert.deepStrictEqual(P.missingKeys('{{a}}{{b.c}}{{d}}', {a: 1, b: {c: 2}}), ['d']));
test('isValidName', () => {
  ['titleName', '_x', 'user.name', '상품명', 'a1'].forEach(n => assert.ok(P.isValidName(n), n));
  ['1a', 'a b', 'a.', '.a', '', 'a-b', '{{a}}'].forEach(n => assert.ok(!P.isValidName(n), n));
});
test('프로토타입 속성은 값으로 쓰지 않음', () => assert.strictEqual(P.render('{{constructor}}{{toString}}', {}), '{{constructor}}{{toString}}'));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
