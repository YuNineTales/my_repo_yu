# my_repo_yu

개인 저장소. 작은 프로젝트들을 폴더 단위로 모아 둔다.

## 프로젝트 목록

| 폴더 | 설명 | 대상 환경 |
| --- | --- | --- |
| [`electron-offline-starter/`](electron-offline-starter/) | npm 없이 개발·실행·패키징하는 Electron 기본 구성 + 로컬 LLM 용 README | 오프라인 Windows (Node 24) |
| [`html-autoindent/`](html-autoindent/) | HTML 자동 줄맞춤 컴포넌트 (textarea 부착·웹 컴포넌트·format 함수) + 데모 + 에이전트용 AGENTS.md | 폐쇄망 브라우저 / Node |
| [`html-editor/`](html-editor/) | 단일 파일 HTML 편집기 (자동 줄맞춤·문법 강조·미리보기) 시제품 | 브라우저 (글꼴만 온라인, 없으면 시스템 글꼴) |

## 규칙

1. **프로젝트 하나 = 최상위 폴더 하나.** 폴더 안에서 완결되게 만든다.
   - `README.md`, `.gitignore`, 설정 파일, 스크립트를 전부 그 폴더 안에 둔다.
   - 다른 프로젝트 폴더나 저장소 루트의 파일을 참조하지 않는다.
   - 폴더 이름은 영문 소문자 + 하이픈 (`my-tool`, `log-viewer` 등).
2. **커밋도 프로젝트 단위로.** 한 커밋에 여러 프로젝트를 섞지 않는다. 커밋 메시지 앞에 폴더 이름을 붙인다.
   ```
   electron-offline-starter: 프록시 다운로드 지원
   log-viewer: 첫 구성
   ```
3. **민감한 정보는 올리지 않는다.** 이 저장소는 **public** 이다. 서버/프록시 주소, 계정, 비공개 코드·데이터는 git 에 올라가는 파일에 쓰지 않는다 (각 프로젝트의 git 제외 설정 파일 사용).
4. 새 프로젝트를 만들면 위 **프로젝트 목록** 표에 한 줄 추가한다.

## 프로젝트 하나만 가져가기

**방법 1: 전체 ZIP 에서 폴더만 꺼내기 (가장 쉬움)**

GitHub 저장소 페이지 → **Code** → **Download ZIP** → 압축을 풀고 필요한 프로젝트 폴더만 복사.

**방법 2: git 으로 그 폴더만 받기 (sparse checkout)**

```bat
git clone --filter=blob:none --sparse https://github.com/YuNineTales/my_repo_yu.git
cd my_repo_yu
git sparse-checkout set electron-offline-starter
```

**방법 3: 그 폴더만 zip 으로 만들기 (git 이 있는 PC 에서)**

```bat
git archive --format=zip -o electron-offline-starter.zip HEAD:electron-offline-starter
```

`HEAD:<폴더>` 로 지정하면 zip 안에 상위 폴더 없이 프로젝트 내용만 들어간다.
