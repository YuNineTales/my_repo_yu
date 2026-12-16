# TEMPLATE-SPEC.md — `{{파라미터}}` 템플릿 규격

블록 편집기(`block-editor.html`)가 내보내는 HTML 템플릿과, 그 템플릿에 값을 넣는 쪽(서버, 배치, 다른 화면)이 함께 지켜야 하는 규격이다.
값을 넣는 구현은 `param-template.js`를 그대로 쓰거나, 다른 언어로 이 문서대로 구현한다.

## 1. 자리 표시 문법

```
{{이름}}
```

| 항목 | 규칙 |
|---|---|
| 여는·닫는 표시 | `{{` 와 `}}` |
| 안쪽 공백 | 허용하고 무시한다. `{{ titleName }}` = `{{titleName}}` |
| 이름 첫 글자 | 문자(영문, 한글 등 유니코드 문자) 또는 `_` |
| 이름 나머지 | 문자, 숫자, `_` |
| 중첩 | `.` 으로 구분한다. `{{customer.name}}` |
| 금지 | 공백이 든 이름, 숫자로 시작, `-`, 빈 이름, `.`으로 시작·끝 |

정규식 (유니코드 모드):

```
\{\{\s*([\p{L}_][\p{L}\p{N}_]*(?:\.[\p{L}_][\p{L}\p{N}_]*)*)\s*\}\}
```

규칙에 맞지 않는 `{{ ... }}`는 자리 표시로 보지 않고 글자 그대로 둔다.

## 2. 쓰이는 위치

블록 편집기는 다음 위치에 자리 표시를 넣을 수 있다. 모두 같은 규칙으로 치환한다.

| 위치 | 예 |
|---|---|
| 본문 글자 | `<h1>{{titleName}} 제목</h1>` |
| 표 칸 | `<td>{{price}}원</td>` |
| 링크·버튼 주소 | `<a class="btn" href="https://example.com/track/{{orderId}}">` |
| 이미지 주소·대체 텍스트 | `<img src="{{imageUrl}}" alt="{{productName}}">` |
| 문서 제목 | `<title>{{titleName}}</title>` |
| 코드 블록 | `<pre><code>{{snippet}}</code></pre>` |

## 3. 치환 규칙 (값을 넣는 쪽)

1. **값은 HTML 이스케이프한다.** `& < > " '` → `&amp; &lt; &gt; &quot; &#39;`
   본문과 속성 값 모두 같은 이스케이프로 안전하다. DB 값에 태그가 있어도 글자로 표시된다.
2. **이름 조회 순서**: 데이터에 `"customer.name"` 같은 평면 키가 있으면 그것을 먼저 쓰고, 없으면 `customer` → `name` 순서로 따라 들어간다. 객체 자신의 키만 본다(상속된 속성 제외).
3. **값이 없을 때** (`undefined`, `null`, 키 없음): 기본은 `{{이름}}`을 그대로 둔다(`missing: 'keep'`). 운영 화면에서는 빈칸으로 바꾸는 것(`missing: 'empty'`)을 권장한다.
4. `0`, `false`, 빈 문자열은 값이 있는 것으로 보고 그대로 넣는다.
5. 객체·배열 값은 JSON 문자열로 바꿔 넣는다. (반복 출력은 지원하지 않는다. 설계안은 `MAILING-NOTES.md`)
6. 치환은 한 번만 한다. 넣은 값 안에 `{{...}}`가 있어도 다시 치환하지 않는다.
7. 이스케이프하지 않는 출력(`escape: false`)은 HTML을 일부러 넣는 경우에만, 신뢰할 수 있는 값에만 쓴다.

## 4. URL 속성 주의

`href`, `src`에 들어가는 값은 이스케이프만으로는 `javascript:` 같은 주소를 막지 못한다.
URL 전체를 파라미터로 받는 경우(`href="{{link}}"`)에는 값을 넣는 쪽에서 `http:`, `https:` 등 허용한 스킴인지 검사한다.
주소 일부만 파라미터인 경우(`https://example.com/track/{{orderId}}`)에는 값에 `encodeURIComponent`를 먼저 적용하는 것을 권장한다.

## 5. 참고 구현

### 브라우저 / Node (이 폴더의 `param-template.js`)

```js
const html = ParamTemplate.render(template, row, { missing: 'empty' });
ParamTemplate.extract(template);            // ['titleName', 'customer.name', ...]
ParamTemplate.missingKeys(template, row);   // 값이 없는 이름 목록
ParamTemplate.isValidName('titleName');     // true
```

### 다른 언어로 옮길 때의 의사 코드

```
for each match m of PATTERN in template (왼쪽부터, 겹치지 않게):
    name  = m.group(1)
    value = lookup(data, name)          # 평면 키 우선, 없으면 '.' 경로
    if value is missing:   out = (missing == 'empty') ? '' : m.text
    else:                  out = htmlEscape(toString(value))
    replace m with out (치환 결과는 다시 검사하지 않음)
```

Java 예시 (의존성 없음):

```java
static final Pattern P = Pattern.compile("\\{\\{\\s*([\\p{L}_][\\p{L}\\p{N}_]*(?:\\.[\\p{L}_][\\p{L}\\p{N}_]*)*)\\s*\\}\\}");
static String render(String tpl, Map<String, Object> data, boolean emptyIfMissing) {
    Matcher m = P.matcher(tpl); StringBuilder sb = new StringBuilder();
    while (m.find()) {
        Object v = lookup(data, m.group(1));
        String out = v == null ? (emptyIfMissing ? "" : m.group()) : escape(String.valueOf(v));
        m.appendReplacement(sb, Matcher.quoteReplacement(out));
    }
    return m.appendTail(sb).toString();
}
```

## 6. 블록 편집기 파일 형식

- **HTML 템플릿**: 내보낸 결과. 위 규칙의 `{{이름}}`만 들어 있고 편집기 전용 속성은 없다. 다시 불러오면 블록으로 복원되지만 샘플 값은 없다.
- **JSON 저장 파일** (`저장(.json)`): 블록 구조와 파라미터 정의(이름, 샘플 값, 설명)를 모두 보관한다. 편집을 이어서 하려면 이 파일을 쓴다.

```json
{
  "format": "block-editor", "version": 1,
  "title": "주문 안내 메일",
  "params": [ { "name": "titleName", "sample": "가변!", "desc": "메일 제목 앞부분" } ],
  "blocks": [ { "id": "k3j9x0a", "type": "h1", "html": "…", "props": {} } ]
}
```

블록 `type`: `text`, `h1`, `h2`, `h3`, `bullet`, `number`, `quote`, `callout`, `divider`, `image`, `button`, `table`, `code`.
