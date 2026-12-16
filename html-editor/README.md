# html-editor

브라우저에서 바로 쓰는 단일 파일 HTML 편집기이다. 자동 줄맞춤 기능을 처음 만든 시제품이며,
재사용 가능한 컴포넌트 버전은 [`../html-autoindent/`](../html-autoindent/)에 있다.

## 실행

`index.html`을 브라우저로 연다. 설치와 빌드가 필요 없다.

## 기능

- 입력 중 자동 들여쓰기 (Enter, `>` 자동 닫기, `</` 닫는 태그 완성)
- 전체 줄맞춤 (Shift+Alt+F), 들여쓰기 2칸·4칸·탭 선택
- 긴 태그 속성 줄 나누기 (줄 길이 80·100·120 또는 끔)
- 문법 강조, 줄 번호, 실시간 미리보기 (sandbox iframe)
- 파일 열기, 복사, 작성 중인 문서를 브라우저 localStorage에 자동 보관

## 폐쇄망 사용 시 참고

`index.html`은 Google Fonts(Inter Tight, JetBrains Mono)를 불러온다.
인터넷이 없으면 글꼴 요청만 실패하고 시스템 글꼴로 표시되며, 기능에는 영향이 없다.
외부 요청을 완전히 없애야 하면 `<head>`의 `fonts.googleapis.com` 링크 두 줄을 삭제한다.

다른 UI에 통합하거나 다른 에이전트에 적용하는 경우에는 외부 요청이 없는 `html-autoindent`를 사용한다.
