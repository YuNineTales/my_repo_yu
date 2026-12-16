/** html-autoindent v1.0.0 타입 정의 */
declare namespace HtmlAutoIndent {
  type Indent = 2 | 4 | number | 'tab' | string;

  interface Options {
    /** 들여쓰기 단위. 2 | 4 | 'tab' | 공백 문자열. 기본 2 */
    indent?: Indent;
    /** 이 길이를 넘는 태그는 속성을 한 줄씩 나눔. 0 = 나누지 않음. 기본 80 */
    maxLineLength?: number;
    /** '>' 입력 시 닫는 태그 자동 추가. 기본 true */
    autoClose?: boolean;
    /** '</' 입력 시 닫는 태그 이름 완성 + 정렬. 기본 true */
    completeCloseTag?: boolean;
    /** Tab/Shift+Tab 을 들여쓰기에 사용. 기본 true */
    captureTab?: boolean;
    /** Shift+Alt+F 로 전체 줄맞춤. 기본 true */
    formatShortcut?: boolean;
  }

  interface EditorState { value: string; start: number; end?: number; }
  interface KeyInfo {
    key: string; code?: string; keyCode?: number;
    shiftKey?: boolean; altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean; isComposing?: boolean;
  }
  /** value.slice(from, to) 를 text 로 바꾸고 선택 영역을 [start, end] 로 둔다 */
  interface Edit { from: number; to: number; text: string; start: number; end: number; }
  type KeyResult = Edit | { action: 'format' } | null;

  interface Controller {
    /** 전체 줄맞춤. 바뀐 내용이 있으면 true. Ctrl+Z 로 되돌릴 수 있음 */
    format(): boolean;
    setOptions(opts: Options): void;
    getOptions(): Required<Options>;
    /** 이벤트 리스너 제거 */
    destroy(): void;
  }

  interface AutoIndentEditorElement extends HTMLElement {
    value: string;
    readonly textarea: HTMLTextAreaElement | null;
    format(): boolean;
    focus(): void;
  }
}

declare const HtmlAutoIndent: {
  readonly version: string;
  readonly defaults: Required<HtmlAutoIndent.Options>;
  /** 문서 전체 줄맞춤 (DOM 불필요) */
  format(html: string, opts?: HtmlAutoIndent.Options): string;
  /** 키 입력 하나에 대한 편집 계산 (DOM 불필요). null 이면 기본 동작 유지 */
  handleKey(state: HtmlAutoIndent.EditorState, ev: HtmlAutoIndent.KeyInfo, opts?: HtmlAutoIndent.Options): HtmlAutoIndent.KeyResult;
  /** 문법 강조 HTML (이스케이프됨, class: t 태그 / a 속성 / v 값 / c 주석 / d doctype) */
  highlight(source: string): string;
  /** 기존 textarea 에 자동 줄맞춤 키 동작을 부착 */
  attach(textarea: HTMLTextAreaElement, opts?: HtmlAutoIndent.Options): HtmlAutoIndent.Controller;
  /** <auto-indent-editor> 웹 컴포넌트 등록. 브라우저가 아니면 null */
  defineElement(tagName?: string): CustomElementConstructor | null;
};

export = HtmlAutoIndent;
export as namespace HtmlAutoIndent;
