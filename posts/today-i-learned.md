---
title: 오늘 배운 것
date: 2026-12-16
description: 클로드 코드로 블로그를 만들면서 배운 HTML, CSS, JavaScript의 역할을 정리했습니다.
tags: [TIL, HTML, CSS, JavaScript]
---

오늘은 클로드 코드와 함께 프레임워크 없이 이 블로그를 만들었습니다.
만들면서 웹 페이지를 이루는 세 가지, **HTML**, **CSS**, **JavaScript**가 각각 무슨 일을 하는지 확실히 알게 되었습니다.

한 문장으로 줄이면 이렇습니다.

> HTML은 **뼈대**, CSS는 **옷**, JavaScript는 **움직임**이다.

## HTML — 내용과 구조

HTML은 페이지에 **무엇이 있는지**를 정합니다. 제목, 문단, 목록, 링크, 버튼 같은 것들입니다.

이 블로그의 `index.html`은 아주 짧습니다. 머리(헤더), 본문, 바닥(푸터)이라는 틀만 있고, 실제 글은 비어 있습니다.

```html
<header class="site-header">…</header>
<main id="app"></main>
<footer class="site-footer">…</footer>
```

배운 점:

- `<div>`만 쓰기보다 `<header>`, `<main>`, `<article>`, `<time>`처럼 **의미 있는 태그**를 쓰면, 화면 읽기 프로그램과 검색 엔진도 페이지 구조를 이해할 수 있다.
- `<meta name="viewport">` 한 줄이 없으면 휴대폰에서 페이지가 작게 축소되어 보인다.

## CSS — 모양과 배치

CSS는 내용이 **어떻게 보일지**를 정합니다. 색, 글자 크기, 여백, 배치가 모두 CSS의 일입니다.

가장 인상 깊었던 것은 **CSS 변수**로 다크 모드를 만드는 방법이었습니다.
색을 변수로 한 번만 정의해 두고, 다크 모드에서는 변수 값만 바꾸면 페이지 전체 색이 바뀝니다.

```css
:root {
  --bg: #fdfdfc;
  --text: #1f2328;
}

[data-theme="dark"] {
  --bg: #16181d;
  --text: #e4e6ea;
}

body {
  background-color: var(--bg);
  color: var(--text);
}
```

배운 점:

- **미디어 쿼리**(`@media (min-width: 768px)`)로 화면 크기에 따라 다른 스타일을 줄 수 있다. 작은 화면을 기준으로 먼저 만들고 넓은 화면을 덧붙이는 방식을 *모바일 우선*이라고 한다.
- `word-break: keep-all`을 쓰면 한국어 단어가 중간에서 끊기지 않는다.
- 코드 블록이나 표에 `overflow-x: auto`를 주면 페이지 전체가 아니라 그 부분만 옆으로 스크롤된다.

## JavaScript — 동작과 데이터

JavaScript는 페이지가 **무엇을 할지**를 정합니다. 클릭에 반응하고, 파일을 불러오고, 화면 내용을 바꿉니다.

이 블로그에서 JavaScript가 하는 일은 이렇습니다.

1. `fetch`로 `posts.json`과 마크다운 파일을 불러온다.
2. 마크다운 글을 HTML로 바꾼다.
3. 주소의 `#/post/글이름` 부분을 보고 어떤 화면을 보여 줄지 정한다.
4. 테마 버튼을 누르면 다크 모드로 바꾸고, 그 선택을 `localStorage`에 기억한다.

```js
button.addEventListener('click', () => {
  const next = current === 'dark' ? 'light' : 'dark';
  localStorage.setItem('theme', next);
  document.documentElement.setAttribute('data-theme', next);
});
```

배운 점:

- 브라우저는 보안 때문에 폴더 안의 파일 목록을 읽을 수 없다. 그래서 글 목록을 `posts.json`에 따로 적어 둔다.
- `fetch`는 파일을 더블클릭해서 연 페이지(`file://`)에서는 동작하지 않는다. 그래서 **로컬 서버**가 필요하다.
- 글 내용을 그대로 `innerHTML`에 넣으면 위험하다. `<`, `>` 같은 기호를 먼저 바꿔 주어야(**이스케이프**) 글 안의 `<script>`가 실행되지 않는다.

## 셋을 한눈에

| | 맡은 일 | 비유 | 이 블로그에서 |
|---|---|---|---|
| **HTML** | 내용과 구조 | 뼈대 | 헤더·본문·푸터의 틀 |
| **CSS** | 모양과 배치 | 옷 | 읽기 좋은 글꼴, 다크 모드, 모바일 화면 |
| **JavaScript** | 동작과 데이터 | 움직임 | 글 불러오기, 마크다운 변환, 테마 전환 |

## 마치며

프레임워크 없이 만들어 보니 세 가지가 어떻게 나뉘어 일하는지 오히려 더 잘 보였습니다.
다음에는 태그별로 글을 모아 보는 기능을 직접 만들어 보고 싶습니다.

- [x] HTML·CSS·JavaScript의 역할 이해하기
- [x] 다크 모드와 모바일 화면 만들기
- [ ] 태그별 글 모아보기 만들기
