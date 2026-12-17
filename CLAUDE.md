# CLAUDE.md

이 파일은 Claude Code가 이 저장소에서 작업할 때 따라야 할 지침입니다.

## 프로젝트 개요

마크다운(`.md`) 파일로 작성한 글을 읽어 블로그 웹사이트로 보여주는 정적 사이트입니다.

- **프레임워크·라이브러리 없이** 순수 HTML, CSS, JavaScript(ES 모듈)만 사용합니다.
- 빌드 단계가 없습니다. 파일을 정적 서버에 올리면 그대로 동작해야 합니다.
- 디자인 목표: 깔끔하고 읽기 좋은 타이포그래피, **다크 모드 지원**, **모바일 반응형**.

## 기술 제약 (반드시 지킬 것)

- npm 패키지, CDN 스크립트, CSS 프레임워크(Bootstrap, Tailwind 등), 마크다운 라이브러리(marked, markdown-it 등)를 **추가하지 않습니다.**
- 마크다운 파서도 직접 구현합니다 (`js/markdown.js`).
- `package.json`, 번들러, 트랜스파일러를 만들지 않습니다.
- 최신 브라우저(Chrome, Edge, Safari, Firefox 최신 버전) 기준으로 작성하며, 표준 Web API만 사용합니다.
- 외부 웹폰트를 쓰지 않고 시스템 폰트 스택을 사용합니다.

## 디렉터리 구조

```
my-blog/
├── index.html          # 단일 진입점 (글 목록 + 글 본문을 모두 이 페이지에서 렌더링)
├── css/
│   └── style.css       # 전체 스타일 (CSS 변수로 라이트/다크 테마 정의)
├── js/
│   ├── app.js          # 진입점: 라우팅, 페이지 렌더링
│   ├── markdown.js     # 마크다운 → HTML 변환기 (직접 구현)
│   ├── frontmatter.js  # 글 머리의 메타데이터 파싱
│   └── theme.js        # 다크 모드 토글 및 저장
├── posts/
│   ├── posts.json      # 글 목록 매니페스트
│   ├── images/         # 글에 쓰는 이미지
│   └── *.md            # 블로그 글
└── serve.mjs           # 로컬 확인용 정적 서버 (Node 내장 모듈만 사용)
```

블로그 이름과 소개 문구는 `js/app.js`의 `SITE` 객체와 `index.html`(헤더, `<title>`, 푸터) 두 곳에 있으니 함께 바꿉니다.

## 동작 방식

1. `index.html`이 `js/app.js`를 `<script type="module">`로 불러옵니다.
2. `app.js`가 `posts/posts.json`을 `fetch`해 글 목록을 가져옵니다.
   (브라우저는 폴더 안의 파일 목록을 읽을 수 없으므로 매니페스트가 필요합니다.)
3. **해시 라우팅**을 사용합니다. 서버 설정 없이 GitHub Pages 같은 정적 호스팅에서도 동작합니다.
   - `#/` → 글 목록 (최신순)
   - `#/post/<slug>` → `posts/<slug>.md`를 불러와 렌더링
   - 없는 글이면 "글을 찾을 수 없습니다" 화면을 보여줍니다.
4. 글을 불러오면 front matter를 분리하고, 본문을 `markdown.js`로 HTML 변환해 화면에 넣습니다.
5. `document.title`을 글 제목으로 바꾸고, 페이지 이동 시 맨 위로 스크롤합니다.

## 글 작성 규칙

각 글은 `posts/<slug>.md`에 저장하고, 파일 맨 위에 front matter를 둡니다.

```markdown
---
title: 첫 번째 글
date: 2026-12-16
description: 목록에 보일 한 줄 요약
tags: [일상, 개발]
---

본문은 여기부터 작성합니다.
```

- `slug`는 파일 이름(확장자 제외)이며 영문 소문자, 숫자, 하이픈만 사용합니다.
- 이미지는 `posts/images/`에 넣고 본문에서 `![설명](images/파일.png)`처럼 씁니다. 상대 경로는 `posts/` 기준으로 바뀝니다.
- 다른 글은 `[제목](다른-글.md)`로 링크하면 `#/post/다른-글` 주소로 바뀝니다.
- 글 안의 HTML 태그는 보안상 실행되지 않고 글자로 보입니다.
- 새 글을 추가하면 **`posts/posts.json`에도 항목을 추가**해야 합니다:

```json
[
  { "slug": "first-post", "title": "첫 번째 글", "date": "2026-12-16", "description": "목록에 보일 한 줄 요약", "tags": ["일상", "개발"] }
]
```

## 마크다운 파서 지원 범위 (`js/markdown.js`)

반드시 지원:
- 제목 `#` ~ `######`
- 문단, 줄바꿈
- **굵게**, *기울임*, ~~취소선~~, `인라인 코드`
- 링크 `[텍스트](url)`, 이미지 `![alt](src)`
- 순서 없는 목록 / 순서 있는 목록 (한 단계 중첩)
- 인용문 `>`
- 펜스 코드 블록 ```` ```lang ```` (언어 이름은 `class="language-lang"`로 남김)
- 수평선 `---`
- 표 (GFM 스타일)

구현 원칙:
- **보안**: 변환 전에 원문의 `<`, `>`, `&`, `"`를 이스케이프해 XSS를 막습니다. 코드 블록 안 내용은 항상 이스케이프합니다. 링크의 `javascript:` 스킴은 막습니다.
- 블록 단위(줄 기반)로 먼저 나누고, 그 다음 인라인 문법을 처리하는 2단계 구조로 작성합니다.
- 외부 링크에는 `target="_blank" rel="noopener noreferrer"`를 붙입니다.
- 이미지에는 `loading="lazy"`를 붙입니다.

## 디자인 가이드

### 읽기 좋은 본문
- 본문 최대 너비 약 `68ch`(대략 680–720px), 가운데 정렬.
- 기본 글자 크기 `18px`(모바일 `17px`), 줄 간격 `1.75`.
- 시스템 폰트 스택: `-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Pretendard", "Malgun Gothic", "Noto Sans KR", sans-serif`.
- 한국어 줄바꿈: `word-break: keep-all; overflow-wrap: break-word;`
- 코드 폰트: `ui-monospace, SFMono-Regular, Consolas, "D2Coding", monospace`.
- 제목과 문단 사이 여백을 넉넉하게, 장식은 최소화합니다.

### 색상과 다크 모드
- 모든 색은 `:root`의 **CSS 변수**로 정의하고, 컴포넌트에서는 변수만 참조합니다.
  (`--bg`, `--text`, `--text-muted`, `--accent`, `--border`, `--code-bg` 등)
- 테마 결정 순서:
  1. `localStorage`에 저장된 사용자 선택 (`"light"` / `"dark"`)
  2. 없으면 `prefers-color-scheme` 시스템 설정을 따름
- 선택된 테마는 `<html data-theme="dark">` 속성으로 적용합니다.
- 헤더에 테마 토글 버튼을 둡니다 (`aria-label` 필수).
- **깜빡임 방지**: 테마를 정하는 짧은 인라인 스크립트를 `<head>`에 넣어 CSS 적용 전에 `data-theme`을 설정합니다.
- 라이트/다크 모두 본문 텍스트 대비 WCAG AA(4.5:1) 이상을 유지합니다.
- 다크 모드 배경은 순수 검정(`#000`) 대신 짙은 회색 계열을 사용합니다.

### 모바일 반응형
- 모바일 우선(mobile-first)으로 작성하고 `min-width` 미디어 쿼리로 확장합니다.
- `<meta name="viewport" content="width=device-width, initial-scale=1">` 필수.
- 좌우 여백은 모바일에서 최소 `1rem`.
- 코드 블록과 표는 가로 스크롤(`overflow-x: auto`)되게 하고, 페이지 전체가 가로로 넘치지 않게 합니다.
- 이미지는 `max-width: 100%; height: auto;`.
- 터치 대상(버튼, 링크)은 최소 44×44px.

### 접근성
- 시맨틱 태그 사용: `<header>`, `<main>`, `<article>`, `<nav>`, `<footer>`, `<time datetime="...">`.
- 키보드 포커스 표시(`:focus-visible`)를 지우지 않습니다.
- `prefers-reduced-motion`을 존중해 전환 효과를 줄입니다.

## 코드 스타일

- JavaScript: ES 모듈, `const`/`let`, 화살표 함수, `async/await`. 세미콜론 사용, 들여쓰기 2칸.
- 사용자 입력이나 마크다운 내용을 `innerHTML`에 넣을 때는 반드시 이스케이프된 결과만 넣습니다.
- 함수는 작고 하나의 일만 하도록 나눕니다. 전역 변수를 만들지 않습니다.
- CSS: 클래스 이름은 소문자-하이픈(`post-list`, `post-meta`). `!important`를 쓰지 않습니다.
- 주석과 UI 문구는 한국어로 작성합니다.

## 로컬에서 실행하기

`fetch`는 `file://`에서 동작하지 않으므로 반드시 로컬 서버로 엽니다. 기본은 저장소에 있는 서버입니다 (Node.js만 있으면 되고 설치할 것이 없음):

```powershell
node serve.mjs
```

그 뒤 브라우저에서 `http://localhost:8000`을 엽니다. `python -m http.server 8000`이나 VS Code의 Live Server 확장을 써도 됩니다.

`serve.mjs`는 개발용 도구일 뿐이며, 배포할 때는 정적 파일만 올리면 됩니다.

## 작업 후 확인할 것

변경 후에는 다음을 직접 확인합니다:
- 글 목록과 글 상세 페이지가 정상 렌더링되는지
- 라이트/다크 전환이 되고, 새로고침 후에도 유지되는지
- 모바일 폭(375px)에서 가로 스크롤 없이 보이는지
- 브라우저 콘솔에 오류가 없는지
