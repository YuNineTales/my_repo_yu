# html-editor

HTML 편집 도구 모음이다. 외부 의존성과 네트워크 요청이 없으므로 **폐쇄망 환경에서 이 폴더만 복사해서 사용**할 수 있다.
다른 폴더나 저장소 루트의 파일을 참조하지 않는다.

| 구성 | 용도 |
|---|---|
| **블록 편집기** (`block-editor.html`) | 노션처럼 블록을 쌓아 문서를 그리고, `{{파라미터}}` 자리를 넣어 HTML 템플릿으로 내보낸다 |
| **param-template** (`param-template.js`) | 템플릿의 `{{파라미터}}`에 DB 값 등을 넣는 치환 엔진 (브라우저·Node) |
| **html-autoindent** (`html-autoindent.js`) | HTML 코드 입력 중 자동 줄맞춤 + 전체 정렬 컴포넌트 |

## 파일 구성

| 파일 | 설명 |
|---|---|
| `block-editor.html` | 블록 편집기. 브라우저로 바로 연다 (예시 문서 포함) |
| `template-demo.html` | 템플릿 + DB 데이터(JSON) → 완성 화면 시연 |
| `param-template.js` | `{{파라미터}}` 치환 엔진 |
| `TEMPLATE-SPEC.md` | `{{파라미터}}` 문법·치환 규칙 규격 (서버 구현 시 기준) |
| `MAILING-NOTES.md` | 메일 발송용 참고: DB 여러 행을 표에 넣는 반복 행 설계안(미구현), 메일 HTML 주의점 |
| `html-autoindent.js` | 자동 줄맞춤 본체 |
| `html-autoindent.d.ts` | TypeScript 타입 정의 (선택) |
| `demo.html` | 자동 줄맞춤 시연 페이지 |
| `test/run.js` | 자동 줄맞춤 테스트. `node test/run.js` |
| `test/param-template.test.js` | 치환 엔진 테스트. `node test/param-template.test.js` |
| `AGENTS.md` | 다른 AI 에이전트용 통합 지침 |

`block-editor.html`과 `template-demo.html`은 같은 폴더의 `html-autoindent.js`, `param-template.js`를 불러오므로 함께 둔다.

# 블록 편집기

## 실행

`block-editor.html`을 브라우저로 연다. 처음 열면 예시 문서(주문 안내 메일)가 들어 있다. 작성 중인 문서는 브라우저 저장소(localStorage)에 자동 보관된다.

## 화면

- **맨 위 제목**: HTML의 `<title>`(브라우저 탭·메일 제목)이 된다. 본문처럼 `{{`로 파라미터를 넣을 수 있다.
- **가운데**: 문서. 블록을 위에서 아래로 쌓는다. 블록 왼쪽의 `+`는 블록 추가, `⋮⋮`는 드래그로 이동하거나 클릭해서 메뉴(이동, 복제, 삭제, 종류 바꾸기)를 연다.
- **오른쪽 — 파라미터 탭**: 파라미터 이름, 샘플 값, 설명을 관리한다. 사용 횟수, 정의되지 않은 파라미터(빨간 표시)를 보여 준다. 이름을 바꾸면 본문 전체에 반영된다.
- **오른쪽 — HTML 탭**: 내보낼 HTML. `템플릿`은 `{{이름}}`을 그대로 두고, `값 적용`은 샘플 값으로 바꾼 결과다.
- **상단 미리보기**: 샘플 값을 넣은 완성 화면.

## 입력 방법

| 입력 | 동작 |
|---|---|
| `/` | 블록 메뉴. 이어서 글자를 치면 걸러진다 (`/표`, `/제목2`, `/image`) |
| `{{` | 파라미터 목록. 이름을 치고 Enter, 없는 이름이면 새로 만든다 |
| `{{이름}}` 직접 입력 | `}}`를 치는 순간 파라미터 칩으로 바뀐다 |
| `#`, `##`, `###` + 공백 | 제목 1·2·3 |
| `-` 또는 `*` + 공백 / `1.` + 공백 | 글머리 목록 / 번호 목록 |
| `>` + 공백 / `---` | 인용 / 구분선 |
| Enter / Shift+Enter | 새 블록 / 블록 안 줄바꿈 |
| 빈 목록에서 Enter | 목록 끝내기 |
| 맨 앞에서 Backspace | 일반 텍스트로 바꾸기, 한 번 더 누르면 위 블록과 합치기 |
| 글자 선택 | 서식 도구(굵게, 기울임, 밑줄, 취소선, 코드, 링크, 선택한 글자를 파라미터로) |
| Ctrl+Z / Ctrl+Shift+Z | 되돌리기 / 다시 실행 |
| 표에서 Tab / Enter | 다음 칸 / 아래 칸 (마지막 행에서 Enter는 행 추가) |

블록 종류: 텍스트, 제목 1·2·3, 글머리 목록, 번호 목록, 인용, 콜아웃(기본·주의·완료), 구분선, 이미지(주소·파일·파라미터), 버튼(링크 주소에 파라미터 가능), 표, 코드.

## 파라미터 규칙 요약

- 형식: `{{이름}}`. 이름은 글자(한글 포함) 또는 `_`로 시작하고 글자·숫자·`_`를 쓴다. 중첩은 `{{customer.name}}`.
- 내보낸 HTML에는 `{{이름}}`만 남는다. 샘플 값은 편집기 미리보기에만 쓰인다.
- 값을 넣을 때는 HTML 이스케이프한다. 자세한 규격은 `TEMPLATE-SPEC.md`.

예: `<h2>{{titleName}} 제목</h2>` + `titleName = "가변!"` → `<h2>가변! 제목</h2>`

## 저장과 불러오기

| 기능 | 형식 | 용도 |
|---|---|---|
| HTML 복사 / 다운로드 | HTML 템플릿 | 서버·다른 화면에서 값을 넣어 쓰는 결과물 |
| 저장(.json) | 블록 + 파라미터 정의 | 편집을 이어서 하기 위한 원본. 샘플 값까지 보관 |
| 불러오기 | `.json` 또는 `.html` | HTML은 블록으로 복원된다 (샘플 값은 비어 있음) |

## 값 넣기 (DB 연동)

```js
// 브라우저: <script src="param-template.js"></script>
// Node:     const ParamTemplate = require('./param-template.js');
const html = ParamTemplate.render(templateHtml, row, { missing: 'empty' });
```

`template-demo.html`에서 템플릿과 JSON 데이터를 바꿔 가며 결과를 확인할 수 있다.

## 블록 편집기 제한

- 목록 들여쓰기(중첩 목록), 여러 단(칼럼) 배치, 반복 행(DB 여러 행)은 지원하지 않는다. 반복 행 설계안은 `MAILING-NOTES.md` 참고.
- 일반 HTML을 불러오면 지원하는 블록 종류로만 변환된다. 지원하지 않는 레이아웃·스타일은 사라진다.
- 붙여넣기는 서식 없는 글자로 들어간다. 여러 줄은 줄마다 블록이 된다.
- 이미지 파일은 data URI로 문서 안에 들어가므로 큰 이미지는 HTML 크기를 키운다. 운영에서는 이미지 주소나 `{{imageUrl}}` 파라미터를 권장한다.

# html-autoindent

HTML 입력 시 자동 줄맞춤(들여쓰기)과 문서 전체 정렬을 제공하는 컴포넌트이다.

- 버전: 1.0.0
- 크기: 단일 JS 파일 (빌드 불필요)
- 지원 형태: `<script>` 전역 변수 `HtmlAutoIndent` / CommonJS `require` / AMD
- 브라우저: `customElements`, `setRangeText`를 지원하는 최신 브라우저 (Chrome, Edge, Firefox, Safari)
- Node.js: `format()`, `handleKey()`, `highlight()`는 Node에서도 동작한다 (DOM 불필요)

## 자동 줄맞춤 시연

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
node test/run.js                     # html-autoindent 33개
node test/param-template.test.js     # param-template 18개
```

외부 패키지 없이 Node.js 내장 `assert`만 사용한다. 모든 항목이 통과해야 한다.
