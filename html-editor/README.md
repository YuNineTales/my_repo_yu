# html-autoindent

HTML 입력 시 자동 줄맞춤(들여쓰기)과 문서 전체 정렬을 제공하는 컴포넌트이다.
외부 의존성과 네트워크 요청이 없으므로 **폐쇄망 환경에서 파일 복사만으로 사용**할 수 있다.

- 버전: 1.0.0
- 크기: 단일 JS 파일 (빌드 불필요)
- 지원 형태: `<script>` 전역 변수 `HtmlAutoIndent` / CommonJS `require` / AMD
- 브라우저: `customElements`, `setRangeText`를 지원하는 최신 브라우저 (Chrome, Edge, Firefox, Safari)
- Node.js: `format()`, `handleKey()`, `highlight()`는 Node에서도 동작한다 (DOM 불필요)

이 폴더(`html-editor/`)만 복사하면 된다. 다른 폴더나 저장소 루트의 파일을 참조하지 않는다.

## 파일 구성

| 파일 | 설명 |
|---|---|
| `html-autoindent.js` | 본체. 이 파일 하나만 있으면 동작한다 |
| `html-autoindent.d.ts` | TypeScript 타입 정의 (선택) |
| `demo.html` | 시연 페이지. 브라우저로 바로 연다 |
| `test/run.js` | 단위 테스트. `node test/run.js` |
| `AGENTS.md` | 다른 AI 에이전트용 통합 지침 |

## 시연

`demo.html`을 브라우저로 연다. 로컬 파일(`file://`)로 열어도 동작하며 인터넷 연결이 필요 없다.
데모는 세 가지 사용 방식을 한 화면에 보여준다.

1. 웹 컴포넌트 `<auto-indent-editor>` + 실시간 미리보기
2. 기존 `<textarea>`에 `attach()`로 기능만 부착
3. 순수 함수 `format()`의 입력·출력 비교

## 사용 방식 (세 가지 중 택일)

### 1) 기존 textarea에 기능만 붙이기 — 화면 요소 추가 없음

```html
<textarea id="code"></textarea>
<script src="html-autoindent.js"></script>
<script>
  const ctl = HtmlAutoIndent.attach(document.getElementById('code'), { indent: 2, maxLineLength: 80 });
  // ctl.format();        전체 줄맞춤
  // ctl.setOptions({ indent: 4 });
  // ctl.destroy();       해제
</script>
```

### 2) 웹 컴포넌트 — 줄 번호·문법 강조 포함

구성 요소는 줄 번호 1개, 강조 레이어 1개, textarea 1개이다 (Shadow DOM).

```html
<script src="html-autoindent.js"></script>
<script>HtmlAutoIndent.defineElement();</script>

<auto-indent-editor id="ed" indent="2" max-line-length="80" style="height:400px">
<script type="text/html">
<div><p>초기 내용</p></div>
</script>
</auto-indent-editor>

<script>
  const ed = document.getElementById('ed');
  ed.addEventListener('input', () => console.log(ed.value));
  ed.format();
</script>
```

초기 내용 안에 `</script>`가 들어가면 `<\/script>`로 적는다. 컴포넌트가 자동으로 복원한다.

### 3) 순수 함수 — 서버·저장 전 정리 등

```js
const H = require('./html-autoindent.js');
const pretty = H.format('<div><p>x</p></div>', { indent: 2, maxLineLength: 80 });
```

## 옵션

| 옵션 (JS) | 속성 (웹 컴포넌트) | 기본값 | 설명 |
|---|---|---|---|
| `indent` | `indent` | `2` | `2`, `4`, `'tab'` 또는 공백 문자열 |
| `maxLineLength` | `max-line-length` | `80` | 이 길이를 넘는 태그는 속성을 한 줄씩 나눈다. `0`이면 나누지 않는다 |
| `autoClose` | `auto-close` | `true` | `>` 입력 시 닫는 태그 자동 추가 |
| `completeCloseTag` | `complete-close-tag` | `true` | `</` 입력 시 닫는 태그 이름 완성 및 들여쓰기 정렬 |
| `captureTab` | `capture-tab` | `true` | Tab/Shift+Tab을 들여쓰기에 사용. 접근성상 Tab으로 포커스 이동이 필요하면 `false` |
| `formatShortcut` | `format-shortcut` | `true` | Shift+Alt+F로 전체 줄맞춤 |

웹 컴포넌트에서 불리언 속성은 `"false"`일 때만 꺼진다. 추가 속성: `readonly`, `placeholder`, `aria-label`, `highlight="false"`, `line-numbers="false"`.

## 웹 컴포넌트 API

- 속성(property): `value` (읽기/쓰기), `textarea` (내부 textarea, 읽기 전용)
- 메서드: `format()` → 변경 여부(boolean), `focus()`
- 이벤트: `input` (입력마다, Shadow DOM 밖으로 전달됨), `change`
- 스타일 파트: `::part(gutter)`, `::part(highlight)`, `::part(textarea)`
- CSS 변수: `--aie-bg`, `--aie-fg`, `--aie-border`, `--aie-radius`, `--aie-font`, `--aie-font-size`, `--aie-line-height`, `--aie-caret`, `--aie-selection`, `--aie-focus`, `--aie-tag`, `--aie-attr`, `--aie-value`, `--aie-comment`, `--aie-gutter-bg`, `--aie-gutter-fg`

글꼴은 시스템 고정폭 글꼴(`ui-monospace, Menlo, Consolas, "Liberation Mono", "D2Coding"`)을 사용하며 외부 글꼴을 내려받지 않는다.

## 동작 규칙

### 입력 중 (handleKey)

| 입력 | 동작 |
|---|---|
| Enter | 현재 줄 들여쓰기 유지. 여는 태그 또는 `{ [ (` 뒤에서는 한 단계 더 들여쓴다 |
| Enter (`<div>│</div>`) | 세 줄로 나누고 가운데 줄만 들여쓴다 |
| Enter (속성 입력 중) | 다음 속성 줄로 한 단계 들여쓴다 |
| `>` | 여는 태그가 끝나면 짝이 되는 닫는 태그를 커서 뒤에 넣는다 (void 요소 제외) |
| `</` | 아직 닫히지 않은 가장 가까운 태그 이름을 완성한다. 빈 줄이면 여는 태그와 같은 깊이로 정렬하고, 이미 있는 닫는 태그는 중복 생성하지 않는다 |
| Tab / Shift+Tab | 들여쓰기 / 내어쓰기 (여러 줄 선택 지원) |
| Shift+Alt+F | 전체 줄맞춤 |
| 한글 등 IME 조합 중 | 어떤 키에도 관여하지 않는다 |

모든 편집은 `execCommand('insertText')`로 적용해 브라우저 실행 취소(Ctrl+Z)가 유지된다. 지원하지 않는 환경에서는 `setRangeText` + `input` 이벤트로 대체된다.

### 전체 줄맞춤 (format)

- 블록 요소는 한 줄에 하나씩, 깊이마다 한 단계 들여쓴다.
- 텍스트와 인라인 요소(`a b i span strong em code` 등)로만 된 내용은 한 줄로 유지한다.
- `maxLineLength`를 넘고 속성이 2개 이상인 태그는 속성을 한 줄에 하나씩 나눈다.
- `<script>`, `<style>` 내용은 괄호 짝 기준으로 다시 들여쓴다.
- `<pre>`, `<textarea>` 내용은 변경하지 않는다.
- 결과는 멱등이다. 같은 옵션으로 여러 번 실행해도 결과가 같다.
- 줄바꿈은 `\n`으로 통일하고, 비어 있지 않은 결과는 `\n` 하나로 끝난다.

## 알려진 제한

- HTML 파서가 아니라 토큰 기반 정렬기이다. 짝이 맞지 않는 태그도 오류 없이 처리하지만 들여쓰기는 근사치가 된다.
- `<script>`, `<style>` 정렬은 괄호 개수 기반이다. 문자열·정규식 안의 괄호가 복잡하면 어긋날 수 있다.
- 긴 텍스트 줄 자체는 줄바꿈하지 않는다.
- 웹 컴포넌트는 줄 번호·강조를 입력마다 다시 그린다. 수천 줄 이상에서는 `highlight="false"` 또는 `attach()` 방식을 권장한다.

## 테스트

```bash
node test/run.js
```

외부 패키지 없이 Node.js 내장 `assert`만 사용한다. 33개 항목 모두 통과해야 한다.
