# MAILING-NOTES.md — 메일 발송용 템플릿 참고 (반복 행 설계안)

> **상태: 설계안이며 아직 구현되지 않았다.**
> 현재 `param-template.js`와 `block-editor.html`은 반복(여러 행)을 지원하지 않는다.
> 이 문서의 `data-each`, `data-empty`는 구현 전까지 치환되지 않고 속성으로 그대로 남는다.
> 현재 동작 규격은 `TEMPLATE-SPEC.md`를 따른다.

블록 편집기로 만든 템플릿을 메일 발송에 쓸 때, DB에서 여러 행(예: 주문 상품 목록)을 받아 표에 넣는 방법과 메일 HTML 작성 시 주의점을 정리한다.

## 1. 문제

`{{이름}}` 치환은 값 하나를 자리 하나에 넣는다. 주문 상품처럼 개수가 정해지지 않은 목록은 표현할 수 없다.

| 방법 | 평가 |
|---|---|
| **템플릿에 반복 행을 표시** (`data-each`) | **권장.** 디자인은 템플릿에, 데이터는 DB에 둔다 |
| 서버에서 `<tr>` HTML을 만들어 통째로 넣기 | 비권장. 이스케이프 없이 HTML을 넣어야 하므로 보안 규칙(값은 항상 이스케이프)에 어긋나고, 표 디자인이 서버 코드로 흩어진다 |
| `item1_name`, `item2_name`처럼 칸 고정 | 비권장. 개수가 바뀌면 대응할 수 없다 |

## 2. 권장 방식: 반복 행 (`data-each`)

### 2.1 템플릿 형식

반복할 `<tr>`에 목록 이름을 `data-each` 속성으로 지정한다.

```html
<table>
  <thead>
    <tr><th>상품명</th><th>수량</th><th>금액</th></tr>
  </thead>
  <tbody>
    <tr data-each="items">
      <td>{{productName}}</td><td>{{quantity}}</td><td>{{price}}원</td>
    </tr>
    <tr data-empty="items">
      <td colspan="3">주문 내역이 없습니다.</td>
    </tr>
  </tbody>
</table>
<p>합계: {{totalPrice}}원</p>
```

### 2.2 데이터 형식 (메일 한 통 = 객체 하나)

```json
{
  "customerName": "홍길동",
  "orderId": "A-20261216-0042",
  "totalPrice": "97,000",
  "items": [
    { "productName": "무선 키보드", "quantity": 1, "price": "59,000" },
    { "productName": "모니터 받침대", "quantity": 2, "price": "38,000" }
  ]
}
```

### 2.3 치환 결과

```html
<tbody>
  <tr><td>무선 키보드</td><td>1</td><td>59,000원</td></tr>
  <tr><td>모니터 받침대</td><td>2</td><td>38,000원</td></tr>
</tbody>
```

### 2.4 규칙 (구현 시 기준)

1. `data-each="목록이름"`이 붙은 요소는 데이터의 `목록이름` 배열 길이만큼 복제한다. 배열이 아니거나 없으면 0개로 본다.
2. 복제된 요소 안의 `{{이름}}`은 **현재 항목 → 바깥 데이터** 순서로 찾는다. 항목에 없는 이름(예: `{{orderId}}`)은 바깥 값으로 채운다.
3. 현재 항목 자체나 순번이 필요하면 예약 이름을 쓴다: `{{@index}}`(1부터), `{{@item}}`(항목이 문자열·숫자일 때). *(예약 이름의 정확한 표기는 구현 시 확정)*
4. `data-empty="목록이름"` 요소는 목록이 비었을 때만 남기고, 항목이 있으면 지운다.
5. 결과에서 `data-each`, `data-empty` 속성은 지운다.
6. 값 이스케이프, 빠진 값 처리 등 나머지는 `TEMPLATE-SPEC.md` 3장과 같다.
7. 처음 구현 범위는 `<tr>`, `<li>`로 한정하고 중첩 반복(반복 안의 반복)은 지원하지 않는다.

### 2.5 글자 방식(`{{#each}} … {{/each}}`)을 쓰지 않는 이유

`<tbody>` 바로 안에 글자가 들어가면 HTML 규칙에 어긋난다. 브라우저와 블록 편집기의 "HTML 불러오기"(DOMParser)는 그 글자를 표 밖으로 옮겨 버리므로 템플릿이 깨진다.
`data-each` 속성 방식은 올바른 HTML이라 편집기에서 불러오거나 브라우저로 열어도 구조가 유지된다.

## 3. DB 쪽에서 할 일

- **머리·상세를 나눠 조회한다.** 주문 정보 1행(머리)과 주문 상품 N행(상세)을 각각 조회한 뒤, 상세를 `items` 배열로 묶어 하나의 객체로 만든다.
  JOIN 한 번으로 받으면 주문 정보가 행마다 반복되므로 주문 번호로 묶어 합친다.
- **계산은 미리 한다.** 합계, 건수, 날짜·금액 형식(`97,000`, `12월 18일 (금)`)은 SQL이나 서버에서 만들어 넘긴다. 템플릿은 값을 끼워 넣기만 한다.
- **이름을 맞춘다.** DB 컬럼 이름과 파라미터 이름이 다르면 조회 결과를 객체로 바꿀 때 맞춘다. 템플릿 쪽 이름을 바꾸려면 블록 편집기 파라미터 탭에서 고친다.

예 (Node, 구현 후 사용 형태):

```js
const head  = await db.one('SELECT customer_name, order_id, total_price FROM orders WHERE order_id = $1', [id]);
const items = await db.any('SELECT product_name, quantity, price FROM order_items WHERE order_id = $1 ORDER BY seq', [id]);

const data = {
  customerName: head.customer_name,
  orderId: head.order_id,
  totalPrice: head.total_price.toLocaleString('ko-KR'),
  items: items.map(r => ({ productName: r.product_name, quantity: r.quantity, price: r.price.toLocaleString('ko-KR') }))
};
const html = ParamTemplate.render(template, data, { missing: 'empty' });
```

## 4. 메일 HTML 작성 시 주의점

메일 프로그램은 브라우저보다 HTML·CSS 지원이 제한적이다. 특히 Outlook 데스크톱처럼 오래된 렌더링 엔진을 쓰는 프로그램은 `<style>` 블록, 여백, 둥근 모서리 같은 CSS를 무시하는 경우가 있다.

- 스타일은 각 태그에 직접 넣는다 (인라인 `style` 속성).
- 배치는 `<table>`로 잡고, 너비는 고정값(보통 600px 안팎)을 기준으로 한다.
- 이미지는 메일 안에 넣지 말고(data URI 비권장) 외부에서 열 수 있는 주소를 쓰며, `alt`를 반드시 넣는다.
- 버튼은 `<a>`에 배경색·글자색·여백을 인라인으로 넣는다.
- 글꼴은 시스템 글꼴만 쓴다.

현재 블록 편집기는 `<style>` 블록으로 내보낸다. 따라서 메일 프로그램에 따라 모양이 다르게 보일 수 있다.
어느 프로그램에서 어떻게 깨지는지는 프로그램·버전마다 달라 **확실하지 않으므로**, 실제 발송 대상 메일 프로그램으로 테스트한다.

## 5. 구현 예정 항목 (미정)

| 영역 | 내용 |
|---|---|
| 블록 편집기 | 표 블록의 행 메뉴에 "반복 행" 지정과 목록 이름 입력, 빈 목록 대체 행, 여러 행 샘플 데이터로 미리보기 |
| `param-template.js` | `data-each`, `data-empty` 처리, 항목 → 바깥 순서 조회, 테스트 추가 |
| 문서 | `TEMPLATE-SPEC.md`에 반복 규칙 정식 반영, `AGENTS.md`에 DB 데이터 모양 추가 |
| `template-demo.html` | 상품 여러 개가 든 주문 예시 |
| 내보내기 | 메일용 인라인 스타일 내보내기 옵션 |

구현 전까지 다른 에이전트는 이 문서의 문법을 이미 동작하는 기능으로 가정하지 않는다.
