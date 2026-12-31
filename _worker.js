/**
 * WNE24 — Cloudflare Pages Dynamic Edge Worker (Advanced Mode)
 *
 * Deployed automatically inside `out/_worker.js` alongside Next.js static files.
 * Keeps the site 100% static-host friendly while dynamically serving:
 *   - /                              (live latest stories from CDN)
 *   - /{category}/{slug}-{ID}.html   (dynamic post fetch + full SSR SEO & JSON-LD)
 *   - /{slug}-{ID}.html              (301 redirect to canonical /{category}/{slug}-{ID}.html)
 *   - /category/{slug}               (live category archive)
 *   - /tag/{slug}                    (live tag archive)
 *   - /search?q=...                  (live edge search)
 *   - /sitemap.xml                   (live dynamic sitemap)
 *   - /{bare-category}               (301 redirect to /category/{slug} when matching)
 *
 * All other routes (/about, /contact, /_next/*, /assets/*, etc.) are served
 * straight from Cloudflare's static asset CDN via env.ASSETS.
 */

const SITE_NAME = "WNE24";
const SITE_FULL_NAME = "WNE24 – World News 24x7";
const SITE_ALT_NAME = "World News 24x7";
const SITE_TAGLINE = "Your World. Your News.";
const SITE_DESCRIPTOR = "News • Information • Insights";

/**
 * Navigation menu config:
 *  - mode: "dynamic" -> shows up to maxHeaderItems from categories.json (+ "More ▾" dropdown)
 *  - mode: "static"  -> shows ONLY staticCategories below (safe even with 100+ CMS categories)
 */
const MENU_CONFIG = {
  mode: "dynamic",
  maxHeaderItems: 7,
  maxFooterItems: 6,
  maxSidebarCategories: 12,
  maxSidebarTags: 15,
  staticCategories: [
    { name: "World", slug: "world" },
    { name: "AI", slug: "ai" },
    { name: "Technology", slug: "technology" },
    { name: "Business", slug: "business" },
    { name: "Education", slug: "education" },
    { name: "Lifestyle", slug: "lifestyle" },
  ],
};

function resolveHeaderMenu(categories) {
  if (MENU_CONFIG.mode === "static") {
    return {
      primary: MENU_CONFIG.staticCategories.slice(0, MENU_CONFIG.maxHeaderItems),
      overflow: [],
      hasMore: categories.length > MENU_CONFIG.staticCategories.length,
    };
  }
  return {
    primary: categories.slice(0, MENU_CONFIG.maxHeaderItems),
    overflow: categories.slice(MENU_CONFIG.maxHeaderItems, MENU_CONFIG.maxHeaderItems + 24),
    hasMore: categories.length > MENU_CONFIG.maxHeaderItems,
  };
}

function resolveFooterCategories(categories) {
  if (MENU_CONFIG.mode === "static") {
    return {
      items: MENU_CONFIG.staticCategories.slice(0, MENU_CONFIG.maxFooterItems),
      hasMore: categories.length > MENU_CONFIG.maxFooterItems,
    };
  }
  return {
    items: categories.slice(0, MENU_CONFIG.maxFooterItems),
    hasMore: categories.length > MENU_CONFIG.maxFooterItems,
  };
}
const HOME_SEO = {
  title: "WNE24 (World News 24x7) – Latest News, Updates & Insights",
  description:
    "WNE24 (World News 24x7) brings you the latest news, breaking updates and in-depth insights on India, world affairs, business, technology, health, lifestyle and education.",
  h1: "News, Information & Insights That Matter",
};

const CATEGORY_META = {
  india: {
    title: "India News, Latest Updates & Analysis | WNE24",
    description:
      "Follow India news, policy developments, national updates, and clear explainers covering government, economy, education, and everyday life across the country on WNE24.",
  },
  world: {
    title: "World News, Global Updates & Analysis | WNE24",
    description:
      "Stay up to date with world news, international affairs, geopolitics, and global developments with concise reporting and clear analysis from WNE24.",
  },
  business: {
    title: "Business News, Markets & Economy Updates | WNE24",
    description:
      "Read business news, market shifts, economic policy updates, and enterprise insights shaping industries, startups, and households on WNE24.",
  },
  technology: {
    title: "Technology News, Trends & Explainers | WNE24",
    description:
      "Explore technology news, digital transformation stories, emerging trends, and practical explainers covering the tools and platforms reshaping everyday life on WNE24.",
  },
  ai: {
    title: "AI News, Trends & Everyday Insights | WNE24",
    description:
      "Track artificial intelligence news, real-world adoption, policy debates, and practical explainers on how AI is reshaping work, healthcare, education, and daily life on WNE24.",
  },
  education: {
    title: "Education News, Exams & Career Updates | WNE24",
    description:
      "Get education news, exam announcements, campus trends, and career insights designed to help students, educators, and families stay informed on WNE24.",
  },
  lifestyle: {
    title: "Lifestyle, Health & Everyday Insights | WNE24",
    description:
      "Discover lifestyle stories, health perspectives, culture updates, and practical everyday insights curated for curious readers on WNE24.",
  },
};

const ENTITY_MAP = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#039;": "'",
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
  "&hellip;": "…",
  "&ndash;": "–",
  "&mdash;": "—",
  "&lsquo;": "‘",
  "&rsquo;": "’",
  "&ldquo;": "“",
  "&rdquo;": "”",
  "&#8211;": "–",
  "&#8212;": "—",
  "&#8216;": "‘",
  "&#8217;": "’",
  "&#8220;": "“",
  "&#8221;": "”",
  "&#8230;": "…",
};

function getConfig(env) {
  const siteUrl = String(env.NEXT_PUBLIC_SITE_URL || "https://wne24.com").replace(/\/+$/, "");
  const cdnBase = String(env.WNE24_CDN_BASE_URL || "https://cdn.wne24.com").replace(/\/+$/, "");
  return {
    siteUrl,
    cdnBase,
    defaultOgImage: `${siteUrl}/assets/wne24-og-image.jpg`,
    logoUrl: `${siteUrl}/assets/wne24-logo.svg`,
  };
}

function escHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escAttr(value) {
  return escHtml(value);
}

function decodeEntities(input) {
  if (!input) return "";
  return String(input)
    .replace(/&(?:#\d+|#x[\da-fA-F]+|[a-zA-Z]+);/g, (entity) => {
      if (entity in ENTITY_MAP) return ENTITY_MAP[entity];
      if (entity.startsWith("&#x") || entity.startsWith("&#X")) {
        const code = parseInt(entity.slice(3, -1), 16);
        return Number.isFinite(code) ? String.fromCodePoint(code) : entity;
      }
      if (entity.startsWith("&#")) {
        const code = parseInt(entity.slice(2, -1), 10);
        return Number.isFinite(code) ? String.fromCodePoint(code) : entity;
      }
      return entity;
    })
    .trim();
}

function cleanExcerpt(input, maxLength = 180) {
  if (!input) return "";
  const stripped = String(input)
    .replace(/<[^>]*>/g, " ")
    .replace(/\[&hellip;\]/gi, "…")
    .replace(/\[…\]/g, "…");
  const decoded = decodeEntities(stripped).replace(/\s+/g, " ").trim();
  if (decoded.length <= maxLength) return decoded;
  const sliced = decoded.slice(0, maxLength);
  const lastSpace = sliced.lastIndexOf(" ");
  return `${(lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced).replace(/[.,;:—–-]+$/, "")}…`;
}

const ALLOWED_IFRAME_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
  "player.vimeo.com",
  "open.spotify.com",
  "platform.twitter.com",
  "twitframe.com",
  "instagram.com",
  "www.instagram.com",
  "facebook.com",
  "www.facebook.com",
  "google.com",
  "www.google.com",
  "maps.google.com",
  "dailymotion.com",
  "www.dailymotion.com",
  "soundcloud.com",
  "w.soundcloud.com",
  "codepen.io",
]);

function isAllowedIframeSrc(rawSrc) {
  if (!rawSrc) return false;
  try {
    const u = new URL(decodeEntities(rawSrc));
    if (u.protocol !== "https:") return false;
    return ALLOWED_IFRAME_HOSTS.has(u.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function getAttr(attrString, name) {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i");
  const m = attrString.match(re);
  return m ? (m[1] ?? m[2] ?? m[3] ?? "") : "";
}

function sanitizeArticleHtml(rawHtml) {
  if (!rawHtml) return "";
  let html = String(rawHtml);

  // Preserve safe HTTPS iframes (e.g. YouTube, Vimeo, Spotify, Maps, social embeds) via placeholders
  const preservedIframes = [];
  html = html.replace(/<iframe\b([^>]*)>[\s\S]*?<\/iframe>|<iframe\b([^>]*)\/>/gi, (_, attrs1, attrs2) => {
    const attrs = attrs1 || attrs2 || "";
    const src = getAttr(attrs, "src").trim();
    if (!isAllowedIframeSrc(src)) return "";
    const title = getAttr(attrs, "title") || "Embedded content";
    const widthNum = parseFloat(getAttr(attrs, "width"));
    const heightNum = parseFloat(getAttr(attrs, "height"));
    const isVertical = Number.isFinite(widthNum) && Number.isFinite(heightNum) && widthNum > 0 && heightNum > widthNum;
    const allow =
      getAttr(attrs, "allow") ||
      "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
    const ratioStyle =
      Number.isFinite(widthNum) && Number.isFinite(heightNum) && widthNum > 0 && heightNum > 0
        ? ` style="aspect-ratio:${widthNum} / ${heightNum}"`
        : "";
    const safeIframe = `<div class="article-embed${isVertical ? " is-vertical" : ""}"${ratioStyle}><iframe src="${escAttr(decodeEntities(src))}" title="${escAttr(decodeEntities(title))}" loading="lazy" allow="${escAttr(allow)}" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>`;
    const token = `__WNE24_IFRAME_${preservedIframes.length}__`;
    preservedIframes.push(safeIframe);
    return token;
  });

  // Strip dangerous container elements completely
  html = html.replace(/<(script|style|iframe|object|embed|form|textarea|button|select|svg|math)[\s\S]*?<\/\1>/gi, "");
  html = html.replace(/<(script|style|iframe|object|embed|form|input|meta|link|base)\b[^>]*\/?>/gi, "");
  // Strip inline event handlers
  html = html.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  // Neutralize javascript: / vbscript: / data: URIs
  html = html.replace(/\s+(href|src)\s*=\s*(["'])\s*(?:javascript|vbscript|data):[^"']*\2/gi, "");
  html = html.replace(/\s+(href|src)\s*=\s*(?:javascript|vbscript|data):[^\s>]+/gi, "");
  // Add safe target/rel for external links
  html = html.replace(/<a\b([^>]*?)href=(["'])(https?:\/\/[^"']+)\2([^>]*)>/gi, (match, before, quote, url, after) => {
    if (url.includes("wne24.com")) return match;
    if (/rel=/i.test(before + after)) return match;
    return `<a${before}href=${quote}${url}${quote}${after} target="_blank" rel="noopener noreferrer">`;
  });

  // Restore safe responsive iframes
  preservedIframes.forEach((snippet, idx) => {
    html = html.replace(`__WNE24_IFRAME_${idx}__`, snippet);
  });

  return html;
}

function formatDate(dateString) {
  if (!dateString) return "";
  const d = new Date(dateString);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

function formatDateTime(dateString) {
  if (!dateString) return "";
  const d = new Date(dateString);
  if (Number.isNaN(d.getTime())) return "";
  return (
    new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: "UTC",
    }).format(d) + " UTC"
  );
}

function formatMastheadDate() {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  })
    .format(new Date())
    .toUpperCase();
}

function estimateReadingTime(htmlOrText) {
  if (!htmlOrText) return 1;
  const text = String(htmlOrText).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  if (!text) return 1;
  return Math.max(1, Math.round(text.split(" ").length / 220));
}

function getAuthorDisplayName(rawName) {
  if (!rawName) return "WNE24 Editorial Desk";
  const normalized = String(rawName).trim();
  if (!normalized || normalized.toLowerCase() === "admin") return "WNE24 Editorial Desk";
  return normalized;
}

function humanizeSlug(slug) {
  return decodeURIComponent(String(slug || ""))
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function extractPostId(segment) {
  if (!segment) return null;
  let clean;
  try {
    clean = decodeURIComponent(segment).trim();
  } catch {
    clean = String(segment).trim();
  }
  const hyphen = clean.match(/-(\d+)\.html$/i);
  if (hyphen?.[1]) return hyphen[1];
  const bare = clean.match(/^(\d+)\.html$/i);
  if (bare?.[1]) return bare[1];
  return null;
}

function extractCategorySlugFromUrl(postUrl) {
  if (!postUrl) return "news";
  try {
    const parsed = new URL(postUrl);
    const parts = parsed.pathname.split("/").filter(Boolean);
    if (parts.length >= 2) return parts[0].toLowerCase();
  } catch {
    const parts = String(postUrl).split("/").filter(Boolean);
    if (parts.length >= 2) return parts[0].toLowerCase();
  }
  return "news";
}

function toLocalPostPath(postUrl, fallbackSlug, fallbackCategory = "news") {
  if (postUrl) {
    try {
      const parsed = new URL(postUrl);
      if (parsed.pathname && parsed.pathname !== "/") return parsed.pathname;
    } catch {
      if (String(postUrl).startsWith("/")) return String(postUrl);
    }
  }
  if (fallbackSlug) {
    const slug = fallbackSlug.endsWith(".html") ? fallbackSlug : `${fallbackSlug}.html`;
    return `/${fallbackCategory}/${slug}`;
  }
  return "/";
}

function getCategorySeo(cat) {
  const key = String(cat.slug || "").toLowerCase();
  if (CATEGORY_META[key]) return CATEGORY_META[key];
  return {
    title: `${cat.name} News, Updates & Insights | ${SITE_NAME}`,
    description: `Read the latest ${String(cat.name).toLowerCase()} news, breaking updates, analysis, and practical explainers published on ${SITE_NAME}.`,
  };
}

function getTagSeo(tag) {
  return {
    title: `${tag.name} – Stories & Coverage | ${SITE_NAME}`,
    description: `Browse articles, updates, and explainers tagged with ${tag.name} on ${SITE_NAME}.`,
  };
}

function jsonLdScript(data) {
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
}

async function fetchJson(url, ttl = 60) {
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      cf: { cacheTtl: ttl, cacheEverything: true },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function getLatest(cdnBase) {
  const data = await fetchJson(`${cdnBase}/index/latest.json`, 60);
  if (!data || !Array.isArray(data.posts)) return { updated_at: "", count: 0, posts: [] };
  return data;
}

async function getCategories(cdnBase) {
  const data = await fetchJson(`${cdnBase}/index/categories.json`, 300);
  return Array.isArray(data) ? data : [];
}

async function getTags(cdnBase) {
  const data = await fetchJson(`${cdnBase}/index/tags.json`, 300);
  return Array.isArray(data) ? data : [];
}

async function getPostById(cdnBase, id) {
  if (!/^\d+$/.test(String(id))) return null;
  const data = await fetchJson(`${cdnBase}/posts/${id}.json`, 60);
  if (!data || !data.id || !data.title) return null;
  return data;
}

function summarizePost(post, catMap, detail) {
  const primaryCat = detail?.categories?.[0];
  const catSlug = primaryCat?.slug || extractCategorySlugFromUrl(post.url);
  const mapped = catMap.get(catSlug);
  const categoryName = primaryCat?.name || mapped?.name || humanizeSlug(catSlug);
  const localPath = detail?.weburl_r || toLocalPostPath(post.url, post.slug, catSlug);
  return {
    ...post,
    categorySlug: catSlug,
    categoryName,
    localPath,
    categories: detail?.categories || (mapped ? [mapped] : [{ id: 0, name: categoryName, slug: catSlug }]),
    tags: detail?.tags || [],
    authorName: getAuthorDisplayName(detail?.author?.name),
    modified: detail?.modified,
    readingMinutes: estimateReadingTime(detail?.content || post.excerpt),
  };
}

async function getEnrichedLatest(cdnBase, limit = 24) {
  const [latest, categories] = await Promise.all([getLatest(cdnBase), getCategories(cdnBase)]);
  const catMap = new Map(categories.map((c) => [String(c.slug).toLowerCase(), c]));
  const slice = latest.posts.slice(0, limit);
  const details = await Promise.all(slice.map((p) => getPostById(cdnBase, p.id)));
  const posts = slice.map((p, i) => summarizePost(p, catMap, details[i]));
  return { updated_at: latest.updated_at, count: latest.count, posts, categories };
}

async function fetchAssetFollow(env, requestUrl, assetPath) {
  const firstUrl = new URL(assetPath, requestUrl);
  let res = await env.ASSETS.fetch(new Request(firstUrl));
  if (res.status >= 300 && res.status < 400) {
    const loc = res.headers.get("location");
    if (loc) {
      res = await env.ASSETS.fetch(new Request(new URL(loc, firstUrl)));
    }
  }
  return res;
}

/**
 * Extracts compiled <html class="..."> and <link rel="stylesheet|preload"> tags
 * directly from the static Next.js build so edge-rendered pages match 100%.
 */
async function getDesignShell(env, requestUrl) {
  try {
    const res = await fetchAssetFollow(env, requestUrl, "/");
    if (!res.ok) return { htmlAttrs: 'lang="en"', headLinks: "" };
    const html = await res.text();
    const htmlMatch = html.match(/<html\s+([^>]+)>/i);
    const htmlAttrs = htmlMatch ? htmlMatch[1] : 'lang="en"';
    const links = [];
    const linkRe = /<link\b[^>]*>/gi;
    let m;
    while ((m = linkRe.exec(html)) !== null) {
      const tag = m[0];
      if (/rel=["']stylesheet["']/i.test(tag) || (/rel=["']preload["']/i.test(tag) && /as=["']font["']/i.test(tag))) {
        links.push(tag);
      }
    }
    return { htmlAttrs, headLinks: links.join("\n") };
  } catch {
    return { htmlAttrs: 'lang="en"', headLinks: "" };
  }
}

const INTERACTIVE_SCRIPT = `<script>
(function(){
  var btn = document.getElementById('wne-search-toggle');
  var drawer = document.getElementById('wne-search-drawer');
  var moreBtn = document.getElementById('wne-more-toggle');
  var moreDrawer = document.getElementById('wne-more-drawer');

  if (btn && drawer) {
    btn.addEventListener('click', function(){
      var open = drawer.style.display !== 'none';
      drawer.style.display = open ? 'none' : 'block';
      btn.setAttribute('aria-expanded', String(!open));
      if (moreDrawer) { moreDrawer.style.display = 'none'; }
      if (moreBtn) { moreBtn.setAttribute('aria-expanded', 'false'); moreBtn.classList.remove('active'); }
      if (!open) { var inp = document.getElementById('header-search'); if (inp) inp.focus(); }
    });
  }

  if (moreBtn && moreDrawer) {
    moreBtn.addEventListener('click', function(e){
      e.stopPropagation();
      var open = moreDrawer.style.display !== 'none';
      moreDrawer.style.display = open ? 'none' : 'block';
      moreBtn.setAttribute('aria-expanded', String(!open));
      moreBtn.classList.toggle('active', !open);
      if (drawer) { drawer.style.display = 'none'; }
      if (btn) { btn.setAttribute('aria-expanded', 'false'); }
    });
    document.addEventListener('click', function(e){
      if (!moreDrawer.contains(e.target) && e.target !== moreBtn) {
        moreDrawer.style.display = 'none';
        moreBtn.setAttribute('aria-expanded', 'false');
        moreBtn.classList.remove('active');
      }
    });
  }

  function copyText(text, onDone){
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(onDone).catch(function(){ fallbackCopy(text, onDone); });
    } else {
      fallbackCopy(text, onDone);
    }
  }
  function fallbackCopy(text, onDone){
    var t = document.createElement('textarea');
    t.value = text;
    t.setAttribute('readonly', '');
    t.style.position = 'fixed';
    t.style.opacity = '0';
    document.body.appendChild(t);
    t.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(t);
    onDone();
  }

  var copyBtn = document.getElementById('wne-copy-link');
  if (copyBtn) {
    copyBtn.addEventListener('click', function(){
      var u = copyBtn.getAttribute('data-url') || window.location.href;
      copyText(u, function(){
        var label = copyBtn.querySelector('span');
        copyBtn.classList.add('is-copied');
        if (label) { label.textContent = 'Copied!'; }
        setTimeout(function(){
          copyBtn.classList.remove('is-copied');
          if (label) { label.textContent = 'Copy'; }
        }, 2000);
      });
    });
  }

  var shareBtn = document.getElementById('wne-native-share');
  if (shareBtn) {
    shareBtn.addEventListener('click', function(){
      var u = shareBtn.getAttribute('data-url') || window.location.href;
      var title = shareBtn.getAttribute('data-title') || document.title;
      if (navigator.share) {
        navigator.share({ title: title, text: title, url: u }).catch(function(err){
          if (err && err.name === 'AbortError') return;
          copyText(u, function(){
            if (copyBtn) copyBtn.click();
          });
        });
      } else {
        copyText(u, function(){
          var label = copyBtn && copyBtn.querySelector('span');
          if (copyBtn) copyBtn.classList.add('is-copied');
          if (label) label.textContent = 'Copied!';
          setTimeout(function(){
            if (copyBtn) copyBtn.classList.remove('is-copied');
            if (label) label.textContent = 'Copy';
          }, 2000);
        });
      }
    });
  }

  var nf = document.getElementById('wne-newsletter-form');
  if (nf) {
    nf.addEventListener('submit', function(e){
      e.preventDefault();
      var b = nf.querySelector('button');
      var m = document.getElementById('wne-newsletter-msg');
      if (b) { b.textContent = 'Subscribed — Preview'; b.disabled = true; }
      if (m) { m.style.display = 'block'; }
    });
  }

  var timeEls = document.querySelectorAll('time[data-local-time]');
  if (timeEls.length && typeof Intl !== 'undefined' && Intl.DateTimeFormat) {
    var fmt = new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZoneName: 'short'
    });
    for (var i = 0; i < timeEls.length; i++) {
      var el = timeEls[i];
      var iso = el.getAttribute('datetime');
      if (!iso) continue;
      var d = new Date(iso);
      if (isNaN(d.getTime())) continue;
      var prefix = el.getAttribute('data-prefix') || '';
      var out = prefix + fmt.format(d);
      el.textContent = el.getAttribute('data-upper') === '1' ? out.toUpperCase() : out;
    }
  }
})();
</script>`;

function renderSidebar(posts, categories, tags, heading = "Most read", stats = null) {
  const trendHtml = posts.length
    ? `<div class="sidebarbox"><h3>${escHtml(heading)}</h3>${posts
        .map(
          (p, i) =>
            `<a href="${escAttr(p.localPath)}" class="trend"><b>${String(i + 1).padStart(2, "0")}</b><div class="trend-copy"><span class="trend-title">${escHtml(p.title)}</span><span class="trend-meta">${escHtml(p.categoryName)} · ${p.readingMinutes || 1} min read</span></div></a>`,
        )
        .join("")}</div>`
    : "";

  const snapshotHtml = stats
    ? `<div class="sidebarbox snapshot-box"><h3>Coverage snapshot</h3><div class="stats-grid"><div class="stat-item"><strong>${stats.totalPosts}</strong><span>Stories</span></div><div class="stat-item"><strong>${categories.length}</strong><span>Desks</span></div><div class="stat-item"><strong>${tags.length}</strong><span>Topics</span></div></div>${
        stats.updatedAt
          ? `<div class="meta" style="margin-top:10px"><time datetime="${escAttr(stats.updatedAt)}" data-local-time="1" data-prefix="Updated ">Updated ${escHtml(formatDateTime(stats.updatedAt))}</time></div>`
          : ""
      }</div>`
    : "";

  const visibleCats = categories.slice(0, MENU_CONFIG.maxSidebarCategories);
  const catHtml = visibleCats.length
    ? `<div class="sidebarbox"><h3>Categories</h3><div class="chip-list">${visibleCats
        .map((c) => `<a href="/category/${escAttr(c.slug)}" class="chip">${escHtml(c.name)}</a>`)
        .join("")}</div>${
        categories.length > visibleCats.length
          ? `<a href="/category" class="sidebar-view-all">View all categories (${categories.length}) →</a>`
          : ""
      }</div>`
    : "";

  const visibleTags = tags.slice(0, MENU_CONFIG.maxSidebarTags);
  const tagHtml = visibleTags.length
    ? `<div class="sidebarbox"><h3>Topics</h3><div class="chip-list">${visibleTags
        .map((t) => `<a href="/tag/${escAttr(t.slug)}" class="chip">#${escHtml(t.name)}</a>`)
        .join("")}</div>${
        tags.length > visibleTags.length
          ? `<a href="/tag" class="sidebar-view-all">View all topics (${tags.length}) →</a>`
          : ""
      }</div>`
    : "";

  const newsletterHtml = `<div class="newsletter">
    <h3>The WNE24 Brief</h3>
    <p>Get the day's essential stories and clear insights in your inbox.</p>
    <form id="wne-newsletter-form">
      <label for="newsletter-email" class="sr-only">Email address</label>
      <input id="newsletter-email" type="email" placeholder="Your email address" required />
      <button class="btn" type="submit">Subscribe</button>
    </form>
    <div id="wne-newsletter-msg" class="newsletter-msg" style="display:none" role="status">
      Thank you for subscribing. Newsletter delivery will be enabled at launch.
    </div>
  </div>`;

  return `<aside>${trendHtml}${snapshotHtml}${catHtml}${tagHtml}${newsletterHtml}</aside>`;
}

function renderStoryListItem(post) {
  const excerpt = cleanExcerpt(post.seo_description || post.excerpt, 175);
  const dateLabel = formatDate(post.date);
  const tagsHtml =
    post.tags && post.tags.length
      ? `<div class="story-tags-inline">${post.tags
          .slice(0, 3)
          .map((t) => `<a href="/tag/${escAttr(t.slug)}" class="tag-mini">#${escHtml(t.name)}</a>`)
          .join("")}</div>`
      : "";
  return `<article class="liststory">
    <a href="${escAttr(post.localPath)}" class="liststory-thumb" aria-label="${escAttr(post.title)}">
      <img src="${escAttr(post.featured_image || "/assets/wne24-og-image.jpg")}" alt="${escAttr(post.title)}" loading="lazy" />
    </a>
    <div>
      <div class="story-meta-top">
        <a href="/category/${escAttr(post.categorySlug)}" class="kicker">${escHtml(post.categoryName)}</a>
        <span class="read-pill">${post.readingMinutes || 1} min read</span>
      </div>
      <h3><a href="${escAttr(post.localPath)}">${escHtml(post.title)}</a></h3>
      ${excerpt ? `<p>${escHtml(excerpt)}</p>` : ""}
      <div class="meta">${escHtml(post.authorName)}${dateLabel ? ` · ${escHtml(dateLabel)}` : ""}</div>
      ${tagsHtml}
    </div>
  </article>`;
}

function renderStoryCard(post) {
  const excerpt = cleanExcerpt(post.seo_description || post.excerpt, 125);
  const dateLabel = formatDate(post.date);
  return `<a href="${escAttr(post.localPath)}" class="story-card">
    <img src="${escAttr(post.featured_image || "/assets/wne24-og-image.jpg")}" alt="${escAttr(post.title)}" class="story-card-img" loading="lazy" />
    <div class="story-card-body">
      <div class="story-meta-top">
        <span class="kicker">${escHtml(post.categoryName)}</span>
        <span class="read-pill">${post.readingMinutes || 1} min read</span>
      </div>
      <h3>${escHtml(post.title)}</h3>
      ${excerpt ? `<p>${escHtml(excerpt)}</p>` : ""}
      <div class="meta">${escHtml(post.authorName)}${dateLabel ? ` · ${escHtml(dateLabel)}` : ""}</div>
    </div>
  </a>`;
}

function renderBreadcrumbs(items, currentUrl, siteUrl) {
  const schema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.href ? `${siteUrl}${item.href}` : currentUrl,
    })),
  };
  const trail = items
    .map((item, idx) => {
      const isLast = idx === items.length - 1;
      const sep = idx > 0 ? `<span class="sep">/</span>` : "";
      const inner =
        item.href && !isLast
          ? `<a href="${escAttr(item.href)}">${escHtml(item.name)}</a>`
          : `<span${isLast ? ' aria-current="page"' : ""}>${escHtml(item.name)}</span>`;
      return `<span style="display:inline-flex;align-items:center;gap:6px">${sep}${inner}</span>`;
    })
    .join("");
  return `${jsonLdScript(schema)}<nav class="breadcrumbs" aria-label="Breadcrumb">${trail}</nav>`;
}

function renderDocument({ shell, config, meta, activePath, categories, breakingStories = [], mainHtml, extraSchemas = [] }) {
  const year = new Date().getUTCFullYear();
  const orgSchema = {
    "@context": "https://schema.org",
    "@type": "NewsMediaOrganization",
    name: SITE_NAME,
    alternateName: [SITE_ALT_NAME, "World News 24", SITE_FULL_NAME],
    url: `${config.siteUrl}/`,
    logo: { "@type": "ImageObject", url: config.logoUrl },
    description:
      "WNE24 (World News 24x7) is an independent digital news and information publisher covering India, world affairs, business, technology, health, lifestyle and education.",
  };
  const siteSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    alternateName: [SITE_ALT_NAME, "World News 24", SITE_FULL_NAME],
    url: `${config.siteUrl}/`,
    potentialAction: {
      "@type": "SearchAction",
      target: `${config.siteUrl}/search?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };

  const headerMenu = resolveHeaderMenu(categories);
  const footerMenu = resolveFooterCategories(categories);
  const navLinks = [
    `<a href="/" class="nav-link${activePath === "/" ? " active" : ""}">Home</a>`,
    ...headerMenu.primary.map((cat) => {
      const href = `/category/${cat.slug}`;
      const active = activePath === href || activePath.startsWith(`/${cat.slug}/`);
      return `<a href="${escAttr(href)}" class="nav-link${active ? " active" : ""}">${escHtml(cat.name)}</a>`;
    }),
    headerMenu.hasMore
      ? `<button type="button" id="wne-more-toggle" class="nav-link nav-more-btn" aria-expanded="false" aria-controls="wne-more-drawer">More ▾</button>`
      : "",
  ].join("");

  const moreDrawerHtml = headerMenu.hasMore
    ? `<div id="wne-more-drawer" class="nav-more-drawer" style="display:none"><div class="wrap">${
        headerMenu.overflow.length
          ? `<div class="nav-more-grid">${headerMenu.overflow
              .map((c) => `<a href="/category/${escAttr(c.slug)}" class="nav-more-link">${escHtml(c.name)}</a>`)
              .join("")}</div>`
          : ""
      }<a href="/category" class="nav-more-all">Browse all categories (${categories.length}) →</a></div></div>`
    : "";

  const tickerItems = (Array.isArray(breakingStories) ? breakingStories : []).slice(0, 3);
  const tickerGroup = (hidden) =>
    `<div class="ticker-group"${hidden ? ' aria-hidden="true"' : ""}>${tickerItems
      .map(
        (s) =>
          `<span class="ticker-item"><span class="ticker-cat">${escHtml(s.categoryName || "News")}</span><a href="${escAttr(s.localPath)}" class="breaking-ticker"${hidden ? ' tabindex="-1"' : ""}>${escHtml(s.title)}</a><span class="ticker-dot" aria-hidden="true">•</span></span>`,
      )
      .join("")}</div>`;
  const breakingHtml = tickerItems.length
    ? `<div class="breaking" role="region" aria-label="Latest updates"><div class="wrap"><span class="breaking-label">Latest</span><div class="ticker-viewport"><div class="ticker-track">${tickerGroup(false)}${tickerGroup(true)}</div></div></div></div>`
    : "";

  const articleMetaTags =
    meta.ogType === "article"
      ? `${meta.publishedTime ? `<meta property="article:published_time" content="${escAttr(meta.publishedTime)}" />` : ""}
${meta.modifiedTime ? `<meta property="article:modified_time" content="${escAttr(meta.modifiedTime)}" />` : ""}
${meta.section ? `<meta property="article:section" content="${escAttr(meta.section)}" />` : ""}
${(meta.tags || []).map((t) => `<meta property="article:tag" content="${escAttr(t)}" />`).join("\n")}`
      : "";

  const allSchemas = [orgSchema, siteSchema, ...extraSchemas].map(jsonLdScript).join("\n");

  return `<!DOCTYPE html>
<html ${shell.htmlAttrs}>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escHtml(meta.title)}</title>
<meta name="description" content="${escAttr(meta.description)}" />
<meta name="robots" content="${escAttr(meta.robots || "index, follow, max-image-preview:large")}" />
<link rel="canonical" href="${escAttr(meta.canonical)}" />
<meta property="og:type" content="${escAttr(meta.ogType || "website")}" />
<meta property="og:site_name" content="${SITE_NAME}" />
<meta property="og:title" content="${escAttr(meta.ogTitle || meta.title)}" />
<meta property="og:description" content="${escAttr(meta.ogDescription || meta.description)}" />
<meta property="og:url" content="${escAttr(meta.canonical)}" />
<meta property="og:image" content="${escAttr(meta.ogImage || config.defaultOgImage)}" />
${meta.ogImageAlt ? `<meta property="og:image:alt" content="${escAttr(meta.ogImageAlt)}" />` : ""}
${articleMetaTags}
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${escAttr(meta.twitterTitle || meta.ogTitle || meta.title)}" />
<meta name="twitter:description" content="${escAttr(meta.twitterDescription || meta.ogDescription || meta.description)}" />
<meta name="twitter:image" content="${escAttr(meta.twitterImage || meta.ogImage || config.defaultOgImage)}" />
<link rel="icon" href="/assets/favicon.ico" sizes="any" />
<link rel="icon" type="image/svg+xml" href="/assets/favicon.svg" />
<link rel="icon" type="image/png" sizes="32x32" href="/assets/favicon-32.png" />
<link rel="icon" type="image/png" sizes="16x16" href="/assets/favicon-16.png" />
<link rel="apple-touch-icon" sizes="180x180" href="/assets/apple-touch-icon.png" />
<link rel="manifest" href="/manifest.webmanifest" />
${shell.headLinks}
${allSchemas}
<script async src="https://www.googletagmanager.com/gtm.js?id=GTM-PVXPHKKJ"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
</script>
</head>
<body>
<div class="topline">
  <div class="wrap">
    <span>${escHtml(formatMastheadDate())} &nbsp;•&nbsp; ${SITE_TAGLINE}</span>
    <div class="topline-links">
      <a href="/about">About</a>
      <a href="/contact">Contact</a>
      <a href="/editorial-policy">Editorial Policy</a>
    </div>
  </div>
</div>
<header class="masthead">
  <div class="wrap mastrow">
    <a href="/" class="brandblock" aria-label="WNE24 Home">
      <img src="/assets/wne24-logo.svg" alt="WNE24 — News, Information, Insights" class="brand-logo" width="200" height="53" />
      <span class="brand-descriptor">${SITE_DESCRIPTOR}</span>
    </a>
    <div class="datebox">WORLD NEWS 24x7 • INDEPENDENT MEDIA<br /><strong>Stay informed. Stay ahead.</strong></div>
  </div>
</header>
<nav class="nav" aria-label="Primary navigation">
  <div class="wrap navinner">
    <div class="nav-links">${navLinks}</div>
    <button type="button" id="wne-search-toggle" class="nav-search-btn" aria-label="Search stories" aria-expanded="false">
      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
    </button>
  </div>
  ${moreDrawerHtml}
  <div id="wne-search-drawer" class="search-drawer" style="display:none">
    <div class="wrap">
      <form class="search-form" action="/search" method="GET" role="search">
        <label for="header-search" class="sr-only">Search WNE24 stories</label>
        <input id="header-search" type="search" name="q" class="search-input" placeholder="Search stories, topics, or keywords…" />
        <button type="submit" class="btn">Search</button>
      </form>
    </div>
  </div>
</nav>
${breakingHtml}
<main>${mainHtml}</main>
<footer class="footer">
  <div class="wrap">
    <div class="footergrid">
      <div>
        <a href="/" aria-label="WNE24 Home"><img src="/assets/wne24-logo-dark.svg" alt="WNE24" class="footer-logo" width="170" height="45" /></a>
        <p><strong>WNE24 (World News 24x7)</strong> is a digital news and information publisher bringing together verified reporting, clear explainers, and insights on world affairs, technology, health, lifestyle, and business.</p>
        <div class="footer-tagline">${SITE_TAGLINE}</div>
      </div>
      <div class="footer-col">
        <h4>Explore</h4>
        <a href="/">Home</a>
        ${footerMenu.items.map((c) => `<a href="/category/${escAttr(c.slug)}">${escHtml(c.name)}</a>`).join("")}
        ${footerMenu.hasMore ? `<a href="/category" class="footer-all-link">All categories →</a>` : ""}
        <a href="/search">Search</a>
      </div>
      <div class="footer-col">
        <h4>WNE24</h4>
        <a href="/about">About us</a>
        <a href="/contact">Contact</a>
        <a href="/editorial-policy">Editorial policy</a>
        <a href="/privacy-policy">Privacy policy</a>
      </div>
    </div>
    <div class="copyright">
      <span>© ${year} WNE24 (World News 24x7). All rights reserved.</span>
      <span>News • Information • Insights</span>
    </div>
  </div>
</footer>
${INTERACTIVE_SCRIPT}
</body>
</html>`;
}

function htmlResponse(body, status = 200, maxAge = 60) {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": status === 200 ? `public, max-age=0, s-maxage=${maxAge}, stale-while-revalidate=300` : "no-store",
    },
  });
}

async function notFoundResponse(env, requestUrl) {
  try {
    const res = await fetchAssetFollow(env, requestUrl, "/404");
    if (res.ok) {
      return new Response(await res.text(), {
        status: 404,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
    }
  } catch {
    // ignore
  }
  return new Response("Not Found", { status: 404 });
}

async function handleArticle(env, requestUrl, config, pathname, postId) {
  const [post, latestData, tags, shell] = await Promise.all([
    getPostById(config.cdnBase, postId),
    getEnrichedLatest(config.cdnBase, 10),
    getTags(config.cdnBase),
    getDesignShell(env, requestUrl),
  ]);

  if (!post) {
    return notFoundResponse(env, requestUrl);
  }

  const localPath = post.weburl_r || toLocalPostPath(post.url, post.slug, pathname.split("/").filter(Boolean)[0] || "news");
  const canonical = post.seo?.canonical?.trim() || `${config.siteUrl}${localPath}`;
  const primaryCat = post.categories?.[0];
  const authorName = getAuthorDisplayName(post.author?.name);
  const authorInitial = authorName.trim().charAt(0).toUpperCase() || "W";
  const publishedDate = formatDate(post.date);
  const modifiedLabel = post.modified && post.modified !== post.date ? formatDateTime(post.modified) : "";
  const readingMinutes = estimateReadingTime(post.content);
  const deck = cleanExcerpt(post.seo?.description || post.excerpt, 240);
  const safeBody = sanitizeArticleHtml(post.content);
  const otherPosts = latestData.posts.filter((p) => p.id !== post.id).slice(0, 5);

  const seoTitle = post.seo?.title?.trim() || `${post.title} | ${SITE_NAME}`;
  const seoDesc = post.seo?.description?.trim() || cleanExcerpt(post.excerpt || post.content, 160);
  const ogImage = post.seo?.open_graph?.image?.trim() || post.featured_image?.trim() || config.defaultOgImage;
  const schemaType =
    post.seo?.schema_type === "NewsArticle" || post.seo?.schema_type === "Article"
      ? post.seo.schema_type
      : "NewsArticle";

  const articleSchema = {
    "@context": "https://schema.org",
    "@type": schemaType,
    headline: post.title,
    description: seoDesc,
    image: [post.featured_image?.trim() || ogImage],
    datePublished: post.date,
    dateModified: post.modified || post.date,
    author: {
      "@type": authorName === "WNE24 Editorial Desk" ? "Organization" : "Person",
      name: authorName,
    },
    publisher: {
      "@type": "NewsMediaOrganization",
      name: SITE_NAME,
      logo: { "@type": "ImageObject", url: config.logoUrl },
    },
    mainEntityOfPage: { "@type": "WebPage", "@id": canonical },
    articleSection: primaryCat?.name,
    keywords: post.tags?.map((t) => t.name).join(", ") || undefined,
  };

  const breadcrumbs = [
    { name: "Home", href: "/" },
    ...(primaryCat ? [{ name: primaryCat.name, href: `/category/${primaryCat.slug}` }] : []),
    { name: post.title },
  ];

  const encodedUrl = encodeURIComponent(canonical);
  const encodedTitle = encodeURIComponent(post.title);

  const mainHtml = `<div class="wrap">
    <div class="article-layout">
      <article>
        ${renderBreadcrumbs(breadcrumbs, canonical, config.siteUrl)}
        ${
          post.categories?.length
            ? `<div class="article-categories">${post.categories
                .map((c) => `<a href="/category/${escAttr(c.slug)}">${escHtml(c.name)}</a>`)
                .join("")}</div>`
            : ""
        }
        <h1 class="article-title">${escHtml(post.title)}</h1>
        ${deck ? `<p class="article-deck">${escHtml(deck)}</p>` : ""}
        <div class="byline-bar">
          <div class="byline">
            <div class="avatar" aria-hidden="true">${escHtml(authorInitial)}</div>
            <div>
              <strong>${escHtml(authorName)}</strong>
              <div>${publishedDate ? `Published ${escHtml(publishedDate)}` : ""}${
                modifiedLabel
                  ? ` · <time datetime="${escAttr(post.modified)}" data-local-time="1" data-prefix="Updated ">Updated ${escHtml(modifiedLabel)}</time>`
                  : ""
              } · ${readingMinutes} min read</div>
            </div>
          </div>
          <div class="share-bar" aria-label="Share this article">
            <button type="button" id="wne-native-share" class="share-btn share-btn-primary" data-title="${escAttr(post.title)}" data-url="${escAttr(canonical)}" aria-label="Share article">Share</button>
            <a class="share-btn" href="https://twitter.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}" target="_blank" rel="noopener noreferrer" aria-label="Share on X">X</a>
            <a class="share-btn" href="https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}" target="_blank" rel="noopener noreferrer" aria-label="Share on Facebook">Facebook</a>
            <a class="share-btn" href="https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}" target="_blank" rel="noopener noreferrer" aria-label="Share on LinkedIn">LinkedIn</a>
            <a class="share-btn" href="https://wa.me/?text=${encodedTitle}%20${encodedUrl}" target="_blank" rel="noopener noreferrer" aria-label="Share on WhatsApp">WhatsApp</a>
            <button type="button" id="wne-copy-link" class="share-btn" data-url="${escAttr(canonical)}"><span>Copy</span></button>
          </div>
        </div>
        ${
          post.featured_image
            ? `<figure class="article-figure"><img src="${escAttr(post.featured_image)}" alt="${escAttr(post.title)}" class="article-cover" /><figcaption class="caption">${escHtml(post.title)} | WNE24</figcaption></figure>`
            : ""
        }
        <div class="article-body">${safeBody}</div>
        ${
          post.tags?.length
            ? `<div class="article-tags"><span class="article-tags-label">Topics:</span>${post.tags
                .map((t) => `<a href="/tag/${escAttr(t.slug)}" class="chip">#${escHtml(t.name)}</a>`)
                .join("")}</div>`
            : ""
        }
      </article>
      ${renderSidebar(otherPosts, latestData.categories, tags, "Related stories")}
    </div>
  </div>`;

  const html = renderDocument({
    shell,
    config,
    activePath: localPath,
    categories: latestData.categories,
    breakingStories: latestData.posts.slice(0, 3),
    extraSchemas: [articleSchema],
    meta: {
      title: seoTitle,
      description: seoDesc,
      canonical,
      robots: `${post.seo?.robots || "index, follow"}, max-image-preview:large`,
      ogType: "article",
      ogTitle: post.seo?.open_graph?.title?.trim() || post.title,
      ogDescription: post.seo?.open_graph?.description?.trim() || seoDesc,
      ogImage,
      ogImageAlt: post.title,
      twitterTitle: post.seo?.twitter?.title?.trim() || post.title,
      twitterDescription: post.seo?.twitter?.description?.trim() || seoDesc,
      twitterImage: post.seo?.twitter?.image?.trim() || ogImage,
      publishedTime: post.date,
      modifiedTime: post.modified || post.date,
      section: primaryCat?.name,
      tags: post.tags?.map((t) => t.name) || [],
    },
    mainHtml,
  });

  return htmlResponse(html, 200, 60);
}

async function handleHome(env, requestUrl, config) {
  const [latestData, tags, shell] = await Promise.all([
    getEnrichedLatest(config.cdnBase, 24),
    getTags(config.cdnBase),
    getDesignShell(env, requestUrl),
  ]);

  if (!latestData.posts.length && !latestData.categories.length) {
    return fetchAssetFollow(env, requestUrl, "/");
  }

  const posts = latestData.posts;
  const categories = latestData.categories;
  const hero = posts[0];
  const sideLeads = posts.slice(1, 4);
  const highlightCards = posts.slice(0, 3);
  const hasMultiple = posts.length > 1;
  const totalPosts = latestData.count || posts.length;

  const categoryCounts = new Map();
  for (const post of posts) {
    const slugs = new Set([
      post.categorySlug.toLowerCase(),
      ...post.categories.map((c) => String(c.slug).toLowerCase()),
    ]);
    for (const slug of slugs) {
      categoryCounts.set(slug, (categoryCounts.get(slug) || 0) + 1);
    }
  }

  const heroSection = hero
    ? `<section class="hero-grid" aria-label="Featured stories">
        <a href="${escAttr(hero.localPath)}" class="hero">
          <img src="${escAttr(hero.featured_image || "/assets/wne24-og-image.jpg")}" alt="${escAttr(hero.title)}" class="hero-img" />
          <div class="hero-copy">
            <div class="hero-badges">
              <span class="kicker">Top story · ${escHtml(hero.categoryName)}</span>
              <span class="hero-read-badge">${hero.readingMinutes || 1} min read</span>
            </div>
            <h1 class="hero-title">${escHtml(hero.title)}</h1>
            <p class="hero-excerpt">${escHtml(cleanExcerpt(hero.seo_description || hero.excerpt, 180))}</p>
            <div class="meta">By ${escHtml(hero.authorName)}${formatDate(hero.date) ? `  •  ${escHtml(formatDate(hero.date))}` : ""}</div>
          </div>
        </a>
        <div class="hero-side">
          ${sideLeads
            .map(
              (p) => `<a href="${escAttr(p.localPath)}" class="sidelead">
                <img src="${escAttr(p.featured_image || "/assets/wne24-og-image.jpg")}" alt="${escAttr(p.title)}" />
                <div><span class="kicker">${escHtml(p.categoryName)}</span><h3>${escHtml(p.title)}</h3><div class="meta">${escHtml(formatDate(p.date))} · ${p.readingMinutes || 1} min read</div></div>
              </a>`,
            )
            .join("")}
          <div class="hero-snapshot">
            <div class="hero-snapshot-title">At a glance</div>
            <div class="stats-grid compact">
              <div class="stat-item"><strong>${totalPosts}</strong><span>Stories</span></div>
              <div class="stat-item"><strong>${categories.length}</strong><span>Desks</span></div>
              <div class="stat-item"><strong>${tags.length}</strong><span>Topics</span></div>
            </div>
            <a href="/search" class="hero-snapshot-link">Search all coverage →</a>
          </div>
        </div>
      </section>`
    : `<section class="empty-state"><h1>${HOME_SEO.h1}</h1><p>Fresh stories are being published. Please check back shortly.</p></section>`;

  const highlightsHtml = highlightCards.length
    ? `<section class="highlights-section" aria-label="Featured highlights"><div class="sectionhead"><h2>Editor's picks</h2><a href="/search">View all stories →</a></div><div class="cards">${highlightCards.map(renderStoryCard).join("")}</div></section>`
    : "";

  const feedList = posts.length
    ? posts.slice(0, 12).map(renderStoryListItem).join("")
    : `<div class="empty-state"><h3>No stories yet</h3><p>Articles published to the WNE24 feed will appear here automatically.</p></div>`;

  const desksHtml = categories.length
    ? `<div style="margin-top:40px">
        <div class="sectionhead"><h2>Explore desks</h2><a href="/category">${
          categories.length > 6 ? `All categories (${categories.length}) →` : "Browse desks →"
        }</a></div>
        <div class="desk-grid">${categories
          .slice(0, 6)
          .map((c) => {
            const m = getCategorySeo(c);
            const count = categoryCounts.get(String(c.slug).toLowerCase()) || 0;
            const badge = count > 0 ? `${count} ${count === 1 ? "story" : "stories"}` : "Upcoming";
            return `<a href="/category/${escAttr(c.slug)}" class="desk-card"><div><div class="desk-card-top"><span class="kicker">Section</span><span class="desk-count">${badge}</span></div><h3>${escHtml(c.name)}</h3><p>${escHtml(m.description)}</p></div><span class="desk-card-cta">Read ${escHtml(c.name)} →</span></a>`;
          })
          .join("")}</div>
      </div>`
    : "";

  const mainHtml = `<div class="wrap">
    <div class="sectionhead"><h2>Top stories</h2><span class="meta">${
      latestData.updated_at
        ? `<time datetime="${escAttr(latestData.updated_at)}" data-local-time="1" data-prefix="Updated " data-upper="1">UPDATED ${escHtml(formatDateTime(latestData.updated_at).toUpperCase())}</time>`
        : "LIVE COVERAGE"
    }</span></div>
    ${heroSection}
    ${highlightsHtml}
    <div class="content-grid">
      <section>
        <div class="sectionhead"><h2>${hasMultiple ? "Latest news" : "In focus"}</h2><a href="/search">Browse archive →</a></div>
        ${feedList}
        ${desksHtml}
      </section>
      ${renderSidebar(posts.slice(0, 5), categories, tags, hasMultiple ? "Most read" : "Featured", {
        totalPosts,
        updatedAt: latestData.updated_at,
      })}
    </div>
  </div>`;

  const html = renderDocument({
    shell,
    config,
    activePath: "/",
    categories,
    breakingStories: posts.slice(0, 3),
    meta: {
      title: HOME_SEO.title,
      description: HOME_SEO.description,
      canonical: `${config.siteUrl}/`,
      ogType: "website",
      ogImage: config.defaultOgImage,
      ogImageAlt: "WNE24 — News, Information, Insights",
    },
    mainHtml,
  });

  return htmlResponse(html, 200, 60);
}

async function handleCategory(env, requestUrl, config, slug) {
  const [latestData, tags, shell] = await Promise.all([
    getEnrichedLatest(config.cdnBase, 50),
    getTags(config.cdnBase),
    getDesignShell(env, requestUrl),
  ]);

  const category = latestData.categories.find((c) => String(c.slug).toLowerCase() === slug.toLowerCase());
  if (!category) return notFoundResponse(env, requestUrl);

  const seo = getCategorySeo(category);
  const matching = latestData.posts.filter(
    (p) =>
      p.categorySlug.toLowerCase() === category.slug.toLowerCase() ||
      p.categories.some((c) => String(c.slug).toLowerCase() === category.slug.toLowerCase()),
  );
  const canonical = `${config.siteUrl}/category/${category.slug}`;

  const mainHtml = `<div class="wrap">
    ${renderBreadcrumbs([{ name: "Home", href: "/" }, { name: category.name }], canonical, config.siteUrl)}
    <div class="category-intro"><span class="kicker">Category</span><h1>${escHtml(category.name)}</h1><p>${escHtml(seo.description)}</p></div>
    <div class="content-grid" style="margin-top:0">
      <section>
        <div class="sectionhead"><h2>Latest in ${escHtml(category.name)}</h2><span class="meta">${matching.length} ${matching.length === 1 ? "STORY" : "STORIES"}</span></div>
        ${
          matching.length
            ? matching.map(renderStoryListItem).join("")
            : `<div class="empty-state"><h3>No stories in ${escHtml(category.name)} yet</h3><p>New reporting for this section will appear here as soon as it is published.</p><a href="/" class="btn">Back to homepage</a></div>`
        }
      </section>
      ${renderSidebar(latestData.posts.slice(0, 5), latestData.categories, tags, "Latest stories")}
    </div>
  </div>`;

  const html = renderDocument({
    shell,
    config,
    activePath: `/category/${category.slug}`,
    categories: latestData.categories,
    breakingStories: latestData.posts.slice(0, 3),
    meta: { title: seo.title, description: seo.description, canonical, ogType: "website" },
    mainHtml,
  });

  return htmlResponse(html, 200, 60);
}

async function handleTag(env, requestUrl, config, slug) {
  const [latestData, tags, shell] = await Promise.all([
    getEnrichedLatest(config.cdnBase, 50),
    getTags(config.cdnBase),
    getDesignShell(env, requestUrl),
  ]);

  const tag = tags.find((t) => String(t.slug).toLowerCase() === slug.toLowerCase());
  if (!tag) return notFoundResponse(env, requestUrl);

  const seo = getTagSeo(tag);
  const matching = latestData.posts.filter((p) =>
    p.tags.some((t) => String(t.slug).toLowerCase() === tag.slug.toLowerCase()),
  );
  const canonical = `${config.siteUrl}/tag/${tag.slug}`;

  const mainHtml = `<div class="wrap">
    ${renderBreadcrumbs([{ name: "Home", href: "/" }, { name: `Topic: ${tag.name}` }], canonical, config.siteUrl)}
    <div class="category-intro"><span class="kicker">Topic</span><h1>#${escHtml(tag.name)}</h1><p>${escHtml(seo.description)}</p></div>
    <div class="content-grid" style="margin-top:0">
      <section>
        <div class="sectionhead"><h2>Tagged stories</h2><span class="meta">${matching.length} ${matching.length === 1 ? "STORY" : "STORIES"}</span></div>
        ${
          matching.length
            ? matching.map(renderStoryListItem).join("")
            : `<div class="empty-state"><h3>No stories tagged #${escHtml(tag.name)} yet</h3><p>Check back soon or browse other topics on WNE24.</p><a href="/" class="btn">Back to homepage</a></div>`
        }
      </section>
      ${renderSidebar(latestData.posts.slice(0, 5), latestData.categories, tags, "Latest stories")}
    </div>
  </div>`;

  const html = renderDocument({
    shell,
    config,
    activePath: `/tag/${tag.slug}`,
    categories: latestData.categories,
    breakingStories: latestData.posts.slice(0, 3),
    meta: { title: seo.title, description: seo.description, canonical, ogType: "website" },
    mainHtml,
  });

  return htmlResponse(html, 200, 60);
}

async function handleSearch(env, requestUrl, config, query) {
  const [latestData, tags, shell] = await Promise.all([
    getEnrichedLatest(config.cdnBase, 50),
    getTags(config.cdnBase),
    getDesignShell(env, requestUrl),
  ]);

  const trimmed = String(query || "").trim();
  const needle = trimmed.toLowerCase();
  const results = needle
    ? latestData.posts.filter((p) => {
        const hay = [
          p.title,
          p.excerpt,
          p.seo_description || "",
          p.categoryName,
          ...p.categories.map((c) => c.name),
          ...p.tags.map((t) => t.name),
        ]
          .join(" ")
          .toLowerCase();
        return hay.includes(needle);
      })
    : latestData.posts;

  const mainHtml = `<div class="wrap">
    ${renderBreadcrumbs([{ name: "Home", href: "/" }, { name: "Search" }], `${config.siteUrl}/search`, config.siteUrl)}
    <div class="content-grid" style="margin-top:0">
      <section>
        <div class="category-intro">
          <span class="kicker">Archive</span>
          <h1>${trimmed ? `Results for “${escHtml(trimmed)}”` : "Search WNE24"}</h1>
          <form class="search-form" action="/search" method="GET" style="margin-top:14px">
            <label for="search-page-input" class="sr-only">Search WNE24</label>
            <input id="search-page-input" type="search" name="q" value="${escAttr(trimmed)}" class="search-input" placeholder="Search headlines, categories, or topics…" />
            <button type="submit" class="btn">Search</button>
          </form>
        </div>
        <div class="sectionhead"><h2>${trimmed ? "Matching stories" : "Recent stories"}</h2><span class="meta">${results.length} ${results.length === 1 ? "RESULT" : "RESULTS"}</span></div>
        ${
          results.length
            ? results.map(renderStoryListItem).join("")
            : `<div class="empty-state"><h3>No matching stories</h3><p>Try a different keyword or browse one of the sections below.</p><a href="/" class="btn">Return home</a></div>`
        }
      </section>
      ${renderSidebar(latestData.posts.slice(0, 5), latestData.categories, tags, "Latest stories")}
    </div>
  </div>`;

  const html = renderDocument({
    shell,
    config,
    activePath: "/search",
    categories: latestData.categories,
    breakingStories: latestData.posts.slice(0, 3),
    meta: {
      title: `Search | ${SITE_NAME}`,
      description: "Search news, explainers, and insights published on WNE24.",
      canonical: `${config.siteUrl}/search`,
      robots: "noindex, follow",
      ogType: "website",
    },
    mainHtml,
  });

  return htmlResponse(html, 200, 30);
}

async function handleSitemap(env, requestUrl, config) {
  const [latestData, tags] = await Promise.all([
    getEnrichedLatest(config.cdnBase, 50),
    getTags(config.cdnBase),
  ]);

  if (!latestData.posts.length && !latestData.categories.length) {
    return fetchAssetFollow(env, requestUrl, "/sitemap.xml");
  }

  const urls = [
    { loc: `${config.siteUrl}/`, lastmod: latestData.updated_at, changefreq: "hourly", priority: "1.0" },
    { loc: `${config.siteUrl}/about`, changefreq: "monthly", priority: "0.4" },
    { loc: `${config.siteUrl}/contact`, changefreq: "monthly", priority: "0.4" },
    { loc: `${config.siteUrl}/editorial-policy`, changefreq: "monthly", priority: "0.3" },
    { loc: `${config.siteUrl}/privacy-policy`, changefreq: "monthly", priority: "0.3" },
    ...latestData.categories.map((c) => ({ loc: `${config.siteUrl}/category/${c.slug}`, changefreq: "daily", priority: "0.8" })),
    ...tags.map((t) => ({ loc: `${config.siteUrl}/tag/${t.slug}`, changefreq: "weekly", priority: "0.5" })),
    ...latestData.posts.map((p) => ({
      loc: `${config.siteUrl}${p.localPath}`,
      lastmod: p.date,
      changefreq: "weekly",
      priority: "0.9",
    })),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) =>
      `  <url><loc>${escHtml(u.loc)}</loc>${u.lastmod ? `<lastmod>${escHtml(u.lastmod)}</lastmod>` : ""}<changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`,
  )
  .join("\n")}
</urlset>`;

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=600",
    },
  });
}

const STATIC_ROUTES = new Set(["/about", "/contact", "/editorial-policy", "/privacy-policy", "/article", "/article.html"]);

const worker = {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method !== "GET" && request.method !== "HEAD") {
      return env.ASSETS.fetch(request);
    }

    const config = getConfig(env);
    const pathname = url.pathname;

    // Static assets & known static pages
    if (
      pathname.startsWith("/_next/") ||
      pathname.startsWith("/assets/") ||
      pathname === "/favicon.ico" ||
      pathname === "/robots.txt" ||
      pathname === "/manifest.webmanifest" ||
      STATIC_ROUTES.has(pathname.replace(/\/+$/, ""))
    ) {
      return env.ASSETS.fetch(request);
    }

    // Dynamic sitemap
    if (pathname === "/sitemap.xml") {
      return handleSitemap(env, request.url, config);
    }

    // Dynamic homepage
    if (pathname === "/" || pathname === "/index.html") {
      return handleHome(env, request.url, config);
    }

    // Dynamic search
    if (pathname === "/search" || pathname === "/search/") {
      return handleSearch(env, request.url, config, url.searchParams.get("q") || "");
    }

    const segments = pathname.split("/").filter(Boolean);

    // /category/{slug}
    if (segments.length === 2 && segments[0] === "category") {
      return handleCategory(env, request.url, config, decodeURIComponent(segments[1]));
    }

    // /tag/{slug}
    if (segments.length === 2 && segments[0] === "tag") {
      return handleTag(env, request.url, config, decodeURIComponent(segments[1]));
    }

    // /{category}/{slug}-{ID}.html -> dynamic post rendering with full SEO
    if (segments.length === 2 && segments[1].toLowerCase().endsWith(".html")) {
      const postId = extractPostId(segments[1]);
      if (postId) {
        return handleArticle(env, request.url, config, pathname, postId);
      }
      return notFoundResponse(env, request.url);
    }

    // /{slug}-{ID}.html -> 301 redirect to canonical /{category}/{slug}-{ID}.html
    if (segments.length === 1 && segments[0].toLowerCase().endsWith(".html")) {
      const postId = extractPostId(segments[0]);
      if (postId) {
        const post = await getPostById(config.cdnBase, postId);
        if (!post) return notFoundResponse(env, request.url);
        const target = post.weburl_r || toLocalPostPath(post.url, post.slug);
        return Response.redirect(new URL(target, url.origin).toString(), 301);
      }
      return notFoundResponse(env, request.url);
    }

    // Bare category slug /{category} -> 301 redirect to /category/{slug}
    if (segments.length === 1 && !segments[0].includes(".")) {
      const categories = await getCategories(config.cdnBase);
      const matched = categories.find(
        (c) => String(c.slug).toLowerCase() === decodeURIComponent(segments[0]).toLowerCase(),
      );
      if (matched) {
        return Response.redirect(new URL(`/category/${matched.slug}`, url.origin).toString(), 301);
      }
    }

    // Fallback to static asset server (handles /404.html etc.)
    return env.ASSETS.fetch(request);
  },
};

export default worker;
