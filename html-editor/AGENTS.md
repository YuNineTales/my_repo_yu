# AGENTS.md — html-editor 통합 지침

이 문서는 이 폴더의 도구(html-autoindent, 블록 편집기, param-template)를 다른 UI·서버에 적용하는 AI 에이전트를 위한 지침이다.
1~8장은 html-autoindent(코드 자동 줄맞춤), 9장은 블록 편집기와 `{{파라미터}}` 템플릿이다.
사람용 설명은 `README.md`를 참고한다. 이 문서와 README가 충돌하면 이 문서를 따른다.

## 1. 목적

HTML을 편집하는 화면에 다음 두 기능을 추가한다.

1. 입력 중 자동 들여쓰기 (Enter, `>`, `</`, Tab)
2. 문서 전체 줄맞춤 (`format`), 긴 태그 속성의 줄 나누기 포함

## 2. 환경 제약 (폐쇄망) — 반드시 지킬 것

- 외부 네트워크에 접근하지 않는다. CDN, Google Fonts, npm 레지스트리, 원격 스크립트를 추가하지 않는다.
- `npm install` 등 패키지 설치를 전제로 하지 않는다. 이 폴더의 파일을 프로젝트에 **복사**해서 사용한다.
- 새 의존성을 추가하지 않는다. 본체는 `html-autoindent.js` 단일 파일이다.
- 글꼴은 시스템 글꼴만 사용한다. 웹 폰트 링크를 넣지 않는다.
- 빌드 도구가 없어도 동작해야 한다. `<script src>`로 직접 로드할 수 있는 형태를 유지한다.

## 3. 파일

| 파일 | 필수 | 용도 |
|---|---|---|
| `html-autoindent.js` | 예 | 본체 (UMD: 전역 `HtmlAutoIndent` / CommonJS / AMD) |
| `html-autoindent.d.ts` | 아니오 | TypeScript 프로젝트일 때만 복사 |
| `demo.html` | 아니오 | 시연·수동 확인용 |
| `test/run.js` | 아니오 | 회귀 테스트 (`node test/run.js`) |
| `block-editor.html` | 9장 | 블록 편집기 (html-autoindent.js, param-template.js 필요) |
| `param-template.js` | 9장 | `{{파라미터}}` 치환 엔진 |
| `TEMPLATE-SPEC.md` | 9장 | 템플릿 문법·치환 규격. 서버 구현의 기준 |
| `template-demo.html` | 아니오 | 템플릿 + 데이터 → 결과 시연 |
| `test/param-template.test.js` | 아니오 | 치환 엔진 회귀 테스트 |
| `MAILING-NOTES.md` | 참고 | 메일 발송·DB 여러 행 반복 행 설계안 (**미구현**) |

## 4. 통합 방식 선택 규칙

대상 UI의 상태를 보고 아래 순서대로 **첫 번째로 맞는 것 하나만** 선택한다.

| 조건 | 선택 | 이유 |
|---|---|---|
| 이미 `<textarea>`가 있고 화면 구성을 바꾸면 안 됨 | `attach(textarea, opts)` | 요소 추가 없이 키 동작만 붙는다 |
| 새 편집 영역이 필요하고 줄 번호·문법 강조가 필요함 | `<auto-indent-editor>` | 요소 3개(줄 번호, 강조, textarea)로 완결된다 |
| 화면 없이 문자열만 정리 (저장 전, 서버, 변환 단계) | `format(html, opts)` | DOM이 필요 없다 |
| 자체 편집기(contenteditable, CodeMirror 등)에 붙임 | `handleKey(state, ev, opts)` | 편집 결과만 계산해 반환하므로 적용은 호출 측이 한다 |

CodeMirror, Monaco 등 다른 편집기 라이브러리를 새로 도입하지 않는다.

## 5. 통합 절차

1. `html-autoindent.js`를 대상 프로젝트의 정적 자원 폴더(예: `static/vendor/`, `public/lib/`)에 복사한다.
2. 4장의 규칙으로 통합 방식을 고른다.
3. 아래 예시 중 해당하는 것을 적용한다.
4. 7장의 검증을 수행한다.

### 5.1 일반 HTML

```html
<script src="/lib/html-autoindent.js"></script>
<script>
  const ctl = HtmlAutoIndent.attach(document.querySelector('#editor'), { indent: 2, maxLineLength: 80 });
  document.querySelector('#formatBtn').addEventListener('click', () => ctl.format());
</script>
```

### 5.2 웹 컴포넌트

```html
<script src="/lib/html-autoindent.js"></script>
<script>HtmlAutoIndent.defineElement();</script>
<auto-indent-editor id="ed" indent="2" max-line-length="80" style="height:400px"></auto-indent-editor>
<script>
  const ed = document.getElementById('ed');
  ed.value = initialHtml;                 // 초기값은 JS로 넣는 것을 권장
  ed.addEventListener('input', () => save(ed.value));
</script>
```

- 높이는 반드시 지정한다 (기본 320px).
- `defineElement()`는 한 번만 호출하면 되고, 중복 호출해도 안전하다.
- 다른 태그 이름이 필요하면 `defineElement('my-html-editor')`.

### 5.3 React

```jsx
import { useEffect, useRef } from 'react';
import HtmlAutoIndent from './lib/html-autoindent.js';

export function HtmlEditor({ value, onChange }) {
  const ref = useRef(null);
  useEffect(() => {
    const ctl = HtmlAutoIndent.attach(ref.current, { indent: 2, maxLineLength: 80 });
    return () => ctl.destroy();           // 언마운트 시 반드시 해제
  }, []);
  return <textarea ref={ref} value={value} onChange={e => onChange(e.target.value)}
                   spellCheck={false} wrap="off" style={{ fontFamily: 'monospace', tabSize: 4 }} />;
}
```

자동 편집은 네이티브 `input` 이벤트를 발생시키므로 React의 `onChange`가 정상 호출된다.

### 5.4 Vue 3

```vue
<template><textarea ref="ta" v-model="code" spellcheck="false" wrap="off" /></template>
<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue';
import HtmlAutoIndent from './lib/html-autoindent.js';
const code = ref(''); const ta = ref(null); let ctl;
onMounted(() => { ctl = HtmlAutoIndent.attach(ta.value, { indent: 2 }); });
onBeforeUnmount(() => ctl && ctl.destroy());
</script>
```

### 5.5 자체 편집기 (handleKey)

```js
el.addEventListener('keydown', ev => {
  const r = HtmlAutoIndent.handleKey({ value: getText(), start: selStart(), end: selEnd() }, ev, opts);
  if (!r) return;                         // null: 기본 동작 유지
  ev.preventDefault();
  if (r.action === 'format') return setText(HtmlAutoIndent.format(getText(), opts));
  // r = { from, to, text, start, end }: text[from..to) 를 r.text 로 바꾸고 선택 영역을 [start, end] 로
  replaceRange(r.from, r.to, r.text); setSelection(r.start, r.end);
});
```

## 6. 하지 말아야 할 것

- `html-autoindent.js` 본체를 대상 프로젝트 안에서 직접 수정하지 않는다. 동작 변경이 필요하면 옵션으로 해결하고, 옵션으로 불가능하면 사용자에게 보고한다.
- IME 조합 중(`isComposing` 또는 `keyCode === 229`) 키 이벤트를 가로채는 코드를 추가하지 않는다. 한글 입력이 깨진다.
- `textarea.value = ...`로 자동 편집을 구현하지 않는다. 실행 취소 이력이 사라진다. `attach()` 또는 `handleKey()` 결과를 사용한다.
- 사용자 입력 HTML을 편집기 화면에 `innerHTML`로 넣지 않는다. 강조 표시는 `highlight()` 결과(이스케이프됨)만 사용한다.
- 미리보기를 만들 경우 `<iframe sandbox="allow-scripts" srcdoc=...>`처럼 격리한다. 같은 문서에 삽입하지 않는다.
- `format()` 결과를 사용자 확인 없이 자동 저장하지 않는다. 줄맞춤은 사용자가 버튼·단축키로 실행하는 동작이다.

## 7. 검증 (완료 전 필수)

1. 단위 테스트: 패키지 폴더에서 `node test/run.js` 실행. `33 passed, 0 failed` 여야 한다.
2. 수동 확인 (대상 화면에서):
   - `<div>` 입력 → `</div>`가 자동으로 붙고 커서가 사이에 있다.
   - 그 상태에서 Enter → 세 줄로 나뉘고 가운데 줄이 들여쓰기 된다.
   - 한글을 입력하면서 Enter → 조합 중인 글자가 깨지지 않는다.
   - 전체 줄맞춤 실행 → Ctrl+Z 한 번으로 원래대로 돌아간다.
   - 개발자 도구 Network 탭에 외부 요청이 없다.
3. 결과 보고 시 선택한 통합 방식, 적용 옵션, 테스트 결과를 함께 적는다.

## 8. 공개 API 요약

```
HtmlAutoIndent.version                       // '1.0.0'
HtmlAutoIndent.defaults                      // 기본 옵션
HtmlAutoIndent.format(html, opts) -> string
HtmlAutoIndent.handleKey(state, ev, opts) -> Edit | {action:'format'} | null
HtmlAutoIndent.highlight(source) -> string   // 이스케이프된 HTML, class: t a v c d
HtmlAutoIndent.attach(textarea, opts) -> { format(), setOptions(o), getOptions(), destroy() }
HtmlAutoIndent.defineElement(tagName?) -> CustomElementConstructor | null
```

옵션: `indent`(2|4|'tab'), `maxLineLength`(기본 80, 0=끔), `autoClose`, `completeCloseTag`, `captureTab`, `formatShortcut` (불리언은 모두 기본 true).
`_internal`로 시작하는 멤버는 공개 API가 아니므로 사용하지 않는다.

## 9. 블록 편집기와 `{{파라미터}}` 템플릿

### 9.1 역할 분담

| 단계 | 담당 | 결과물 |
|---|---|---|
| 화면 설계 | 사람이 `block-editor.html`에서 블록과 `{{파라미터}}`를 배치 | HTML 템플릿, 저장용 `.json` |
| 값 넣기 | 서버·배치·다른 화면이 `param-template.js` 또는 같은 규격의 구현으로 치환 | 완성 HTML |

규격은 `TEMPLATE-SPEC.md` 하나로 정한다. 다른 언어로 치환을 구현할 때도 그 문서를 따른다.

### 9.2 반드시 지킬 것

- 파라미터 형식은 `{{이름}}` 하나뿐이다. `${이름}`, `{이름}`, `{{{이름}}}`, `{{#each}}` 같은 다른 문법을 추가하지 않는다.
- 이름 규칙: 첫 글자는 글자 또는 `_`, 이후 글자·숫자·`_`, 중첩은 `.`. 판별은 `ParamTemplate.isValidName()`과 같아야 한다.
- 값은 **항상 HTML 이스케이프**해서 넣는다. `escape: false`는 사용자가 명시적으로 요청하고, 신뢰할 수 있는 값일 때만 쓴다.
- `href`, `src`에 URL 전체를 파라미터로 넣는 경우 허용 스킴(`http:`, `https:` 등)을 검사한다 (TEMPLATE-SPEC.md 4장).
- 운영 출력은 `missing: 'empty'`로 하고, 값이 빠진 이름은 `missingKeys()`로 기록한다. 화면에 `{{이름}}`이 그대로 노출되면 안 된다.
- 템플릿을 문자열 그대로 `innerHTML`로 넣고 나서 치환하지 않는다. 치환을 끝낸 HTML을 넣는다.
- `MAILING-NOTES.md`의 `data-each`, `data-empty`는 **설계안이며 아직 동작하지 않는다.** 구현 요청 없이 이 문법을 쓰는 템플릿이나 코드를 만들지 않는다. DB 여러 행을 넣어야 하면 사용자에게 먼저 알린다.
- 블록 편집기를 다른 화면에 넣을 때는 `block-editor.html`을 iframe으로 띄우거나 별도 페이지로 연다. 내부 코드를 다른 프레임워크로 다시 작성하지 않는다.

### 9.3 서버 연동 예 (Node)

```js
const fs = require('fs');
const ParamTemplate = require('./html-editor/param-template.js');

const template = fs.readFileSync('templates/order-mail.html', 'utf8');   // 블록 편집기에서 내보낸 HTML
function build(row) {                                                     // row = DB 조회 결과 한 행
  const missing = ParamTemplate.missingKeys(template, row);
  if (missing.length) console.warn('값 없음:', missing.join(', '));
  return ParamTemplate.render(template, row, { missing: 'empty' });
}
```

DB 컬럼 이름과 파라미터 이름이 다르면 조회 결과를 객체로 바꿀 때 맞춘다. 템플릿의 이름을 DB에 맞춰 바꾸려면 블록 편집기 파라미터 탭에서 이름을 고친다(본문 전체에 반영된다).

### 9.4 검증

1. `node test/param-template.test.js` → `18 passed, 0 failed`
2. `block-editor.html`에서: `/` 메뉴가 뜨는지, `{{`로 파라미터를 넣을 수 있는지, 미리보기에 샘플 값이 들어가는지 확인한다.
3. 내보낸 HTML을 `template-demo.html`에 붙여넣고 데이터를 넣어 결과를 확인한다.
4. 값에 `<img src=x onerror=alert(1)>`를 넣어 글자로 표시되는지(이스케이프) 확인한다.
5. 개발자 도구 Network 탭에 외부 요청이 없는지 확인한다.

### 9.5 공개 API 요약

```
ParamTemplate.version                         // '1.0.0'
ParamTemplate.render(template, data, { missing: 'keep'|'empty', escape: true }) -> string
ParamTemplate.extract(template) -> string[]   // 쓰인 이름, 처음 나온 순서
ParamTemplate.missingKeys(template, data) -> string[]
ParamTemplate.isValidName(name) -> boolean
ParamTemplate.escapeHtml(value) -> string
```
