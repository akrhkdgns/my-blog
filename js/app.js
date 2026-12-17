// 진입점: 해시 라우팅과 페이지 렌더링
//   #/             → 글 목록
//   #/post/<slug>  → posts/<slug>.md 를 불러와 보여 줌

import { parseFrontmatter } from './frontmatter.js';
import { markdownToHtml, escapeHtml } from './markdown.js';
import { initTheme } from './theme.js';

const SITE = {
  title: '내 블로그',
  description: '생각과 배운 것을 기록하는 공간입니다.',
};

const POSTS_DIR = 'posts/';
const SLUG_RE = /^[a-z0-9-]+$/;
const app = document.getElementById('app');

let postsPromise = null;
let renderId = 0;
let firstRender = true;

/* ------------------------------------------------------------------------
   데이터
   ------------------------------------------------------------------------ */

async function fetchText(url) {
  const response = await fetch(url, { cache: 'no-cache' });
  if (!response.ok) {
    const error = new Error(`${url} 불러오기 실패 (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return response.text();
}

function loadPosts() {
  postsPromise ??= fetchText(`${POSTS_DIR}posts.json`)
    .then((text) => JSON.parse(text))
    .then((list) =>
      list
        .filter((post) => post && SLUG_RE.test(post.slug))
        .sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? ''))),
    )
    .catch((error) => {
      postsPromise = null; // 다음에 다시 시도할 수 있게
      throw error;
    });
  return postsPromise;
}

/* ------------------------------------------------------------------------
   HTML 조각
   ------------------------------------------------------------------------ */

function formatDate(value) {
  const match = String(value ?? '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return escapeHtml(value ?? '');
  const [, y, m, d] = match;
  return `${Number(y)}년 ${Number(m)}월 ${Number(d)}일`;
}

const dateHtml = (date) =>
  date ? `<time datetime="${escapeHtml(date)}">${formatDate(date)}</time>` : '';

function tagsHtml(tags) {
  const list = Array.isArray(tags) ? tags : tags ? [tags] : [];
  if (!list.length) return '';
  return `<ul class="tags" aria-label="태그">${list
    .map((tag) => `<li class="tag">#${escapeHtml(tag)}</li>`)
    .join('')}</ul>`;
}

function postItemHtml(post) {
  const title = escapeHtml(post.title || post.slug);
  const desc = post.description ? `<p class="post-item-desc">${escapeHtml(post.description)}</p>` : '';
  return `
    <li class="post-item">
      <article>
        <h2 class="post-item-title"><a href="#/post/${post.slug}">${title}</a></h2>
        <p class="post-meta">${dateHtml(post.date)}</p>
        ${desc}
        ${tagsHtml(post.tags)}
      </article>
    </li>`;
}

function messageHtml(title, text) {
  return `
    <section class="message">
      <h1>${escapeHtml(title)}</h1>
      <p>${escapeHtml(text)}</p>
      <a class="back-link" href="#/">← 목록으로</a>
    </section>`;
}

/* ------------------------------------------------------------------------
   화면
   ------------------------------------------------------------------------ */

function setPage(html, title) {
  app.innerHTML = html;
  app.removeAttribute('aria-busy');
  document.title = title ? `${title} | ${SITE.title}` : SITE.title;
}

function showLoading() {
  app.setAttribute('aria-busy', 'true');
  app.innerHTML = '<p class="status">불러오는 중…</p>';
}

async function renderList(id) {
  const posts = await loadPosts();
  if (id !== renderId) return;

  const list = posts.length
    ? `<ul class="post-list">${posts.map(postItemHtml).join('')}</ul>`
    : '<p class="status">아직 글이 없습니다.</p>';

  setPage(
    `<section class="intro">
       <h1>${escapeHtml(SITE.title)}</h1>
       <p>${escapeHtml(SITE.description)}</p>
     </section>
     ${list}`,
  );
}

async function renderPost(id, slug) {
  if (!SLUG_RE.test(slug)) {
    renderNotFound();
    return;
  }

  let markdown;
  try {
    markdown = await fetchText(`${POSTS_DIR}${slug}.md`);
  } catch (error) {
    if (id !== renderId) return;
    if (error.status === 404) renderNotFound();
    else throw error;
    return;
  }

  // 목록 정보는 제목·날짜가 front matter에 없을 때의 대체값으로만 쓴다.
  const posts = await loadPosts().catch(() => []);
  if (id !== renderId) return;

  const entry = posts.find((post) => post.slug === slug) ?? {};
  const { data, content } = parseFrontmatter(markdown);
  const meta = { ...entry, ...data };
  const title = meta.title || slug;
  const body = markdownToHtml(content, {
    baseUrl: POSTS_DIR,
    postLink: (target) => `#/post/${target}`,
  });

  setPage(
    `<article class="post">
       <header class="post-header">
         <h1 class="post-title">${escapeHtml(title)}</h1>
         <p class="post-meta">${dateHtml(meta.date)}</p>
         ${tagsHtml(meta.tags)}
       </header>
       <div class="post-content">${body}</div>
       <footer class="post-footer">
         <a class="back-link" href="#/">← 목록으로</a>
       </footer>
     </article>`,
    title,
  );
}

function renderNotFound() {
  setPage(messageHtml('글을 찾을 수 없습니다', '주소가 바뀌었거나 삭제된 글일 수 있습니다.'), '찾을 수 없음');
}

function renderError(error) {
  console.error(error);
  setPage(messageHtml('문제가 생겼습니다', '잠시 후 다시 시도해 주세요.'), '오류');
}

/* ------------------------------------------------------------------------
   라우터
   ------------------------------------------------------------------------ */

async function route() {
  const id = ++renderId;
  const hash = location.hash.replace(/^#/, '');
  let path;
  try {
    path = decodeURIComponent(hash) || '/';
  } catch {
    path = hash; // 잘못된 % 인코딩이면 그대로 두고 "찾을 수 없음"으로 보낸다
  }
  const postMatch = path.match(/^\/post\/([^/]+)\/?$/);

  showLoading();
  try {
    if (path === '/') await renderList(id);
    else if (postMatch) await renderPost(id, postMatch[1]);
    else renderNotFound();
  } catch (error) {
    if (id === renderId) renderError(error);
  }

  if (id !== renderId) return;
  window.scrollTo(0, 0);
  // 첫 화면이 아니면 화면 읽기 프로그램을 위해 본문으로 초점을 옮긴다.
  if (!firstRender) app.focus({ preventScroll: true });
  firstRender = false;
}

initTheme(document.getElementById('theme-toggle'));
window.addEventListener('hashchange', route);
route();
