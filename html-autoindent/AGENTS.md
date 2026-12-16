# AGENTS.md — html-autoindent 통합 지침

이 문서는 html-autoindent를 다른 UI에 통합하는 AI 에이전트를 위한 지침이다.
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
