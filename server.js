import express from 'express';
import cors from 'cors';
import cron from 'node-cron';
import dotenv from 'dotenv';
import fs from 'fs/promises';

dotenv.config();

const STATE_FILE = './radar_state.json';
const MAIN_ACCOUNT = (process.env.MAIN_ACCOUNT || '0xAndrey_').replace('@', '').trim();
const DEFAULT_MODEL = process.env.GEMINI_MODEL || 'gemini-3.6-flash';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';

const AUTONOMOUS_AGENT = String(process.env.AUTONOMOUS_AGENT).toLowerCase() === 'true';
const AUTO_DISCOVER_ACCOUNTS = String(process.env.AUTO_DISCOVER_ACCOUNTS).toLowerCase() === 'true';

const MAX_TRACKED_ACCOUNTS = 35;
const REPLY_BATCH_SIZE = 20;
const MAX_REPLY_POSTS_PER_RUN = 120;

const DEFAULT_BENCHMARKS = [
  'Denche2005',
  'IlyaPion',
  'tuanle',
  'marlbuilds',
  'thomasvdakker',
  'levelsio',
  'rauchg'
];

const NICHE_SEARCH_QUERIES = [
  'site:x.com "build in public" "mrr" OR "followers"',
  'site:x.com "vibe coding" OR "claude code" "shipped" OR "built"',
  'site:x.com "micro saas" OR "indie hacker" "revenue" OR "users"',
  'site:x.com "building in public" "day " "app"',
  'site:x.com "cursor" OR "ai agent" "workflow" OR "saas"',
  'site:x.com "zero to" OR "$0 mrr" "saas" OR "indie"'
];

const BROWSER_UA = 'ODIN-Studio-Radar/3.2 (+https://github.com/endinemui/ODIN-Studio)';

async function fetchViaSyndication(username) {
  try {
    const url = `https://syndication.twitter.com/srv/timeline-profile/screen-name/${encodeURIComponent(username)}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ODIN-Radar/3.2)', Accept: 'text/html' },
      signal: AbortSignal.timeout(10000)
    });
    if (!res.ok) return null;
    const html = await res.text();
    const match = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
    if (!match) return null;
    const entries = JSON.parse(match[1])?.props?.pageProps?.timeline?.entries || [];
    const tweets = entries
      .map((e) => e?.content?.tweet)
      .filter(Boolean)
      .map((t) => {
        const handle = t.user?.screen_name || username;
        const id = String(t.id_str || t.id || '');
        return {
          id,
          author: `@${handle}`,
          authorFollowers: t.user?.followers_count || 0,
          via: `@${username}`,
          text: (t.full_text || t.text || '').replace(/\s+/g, ' ').trim(),
          likes: t.favorite_count || 0,
          replies: t.reply_count || 0,
          reposts: t.retweet_count || 0,
          views: 0,
          createdAt: t.created_at || null,
          url: id ? `https://x.com/${handle}/status/${id}` : ''
        };
      })
      .filter((t) => t.text.length > 0 && !isLoginWallText(t.text) && !isJinaProfileDump(t))
      .slice(0, 12);
    return tweets.length ? tweets : null;
  } catch {
    return null;
  }
}
const app = express();
app.use(cors());
app.use(express.json({ limit: '15mb' }));

let state = {
  mainAccount: MAIN_ACCOUNT,
  trackedAccounts: [...DEFAULT_BENCHMARKS],
  risingAccounts: [],
  discoveredCandidates: [],
  dismissedAccounts: [],
  repliedIds: [],
  seenIds: [],
  myTweetsCache: [], // твои посты хранятся отдельно только для стиля и аналитики
  latestTweetsCache: [], // чужие реальные посты для ленты и Reply Radar
  hnTrendsCache: [],
  lastDiscoveryAt: 0,
  autoDraftsCache: {
    'post-studio': '',
    'dialog-helper': '',
    grok: '',
    'grok-core': '',
    researcher: '',
    'news-radar': '',
    'hook-lab': '',
    'reply-radar': '',
    'x-growth-strategist': '',
    'growth-strategist': '',
    'analytics-coach': '',
    'post-mortem': '',
    'sponsorship-hunter': '',
    'invoice-chaser': '',
    scout: ''
  },
  agentLogs: []
};

const profileCache = new Map();
let isScanning = false;
let nicheQueryOffset = 0;

// ==========================================
// 1. УТИЛИТЫ, ОЧИСТКА МУСОРА И СОРТИРОВКА
// ==========================================
function isLoginWallText(text = '') {
  const markers = [
    'Log in or sign up for X',
    'Log in to X',
    'See what’s happening',
    "See what's happening",
    'mode=login&redirect_after_login'
  ];
  return markers.some((m) => text.includes(m));
}

function isJinaProfileDump(t) {
  const text = t?.text || '';
  const url = t?.url || '';
  if (/^(Title:|URL Source:|Markdown Content:)/i.test(text)) return true;
  if (!/\/status\/\d+/.test(url)) return true;
  return false;
}

function isMyTweet(t) {
  return String(t?.author || '').toLowerCase() === `@${MAIN_ACCOUNT.toLowerCase()}`;
}

function isValidExternalTweet(t) {
  const repliedSet = new Set(state.repliedIds || []);
  return Boolean(
    t && t.text && !isLoginWallText(t.text) && !isJinaProfileDump(t) && !isMyTweet(t) && !repliedSet.has(String(t.id))
  );
}
function isCleanIndieTweet(t) {
  if (!isValidExternalTweet(t)) return false;
  if (getAgeHours(t.createdAt) > 36) return false;
  const text = t.text || '';
  if (text.startsWith('@')) return false;
  if (/(airdrop|presale|pump\.fun|0x[a-fA-F0-9]{40}|crypto signal|dm for promo)/i.test(text)) return false;
  const letters = text.match(/\p{L}/gu) || [];
  if (letters.length < 10) return false;
  const latin = text.match(/[a-zA-Z]/g) || [];
  if (latin.length / letters.length < 0.7) return false;
  if (t.authorFollowers > 150000 || (t.authorFollowers > 0 && t.authorFollowers < 200)) return false;
  return true;
}

function cleanTrackedList(list = []) {
  const cleaned = list.map((a) => String(a || '').replace('@', '').trim()).filter(Boolean);
  const withoutMain = cleaned.filter((a) => a.toLowerCase() !== MAIN_ACCOUNT.toLowerCase());
  return [...new Set(withoutMain)].slice(0, MAX_TRACKED_ACCOUNTS);
}

function getTimestamp(createdAt) {
  if (!createdAt) return 0;
  const ts = Date.parse(createdAt);
  return Number.isNaN(ts) ? 0 : ts;
}

function getAgeHours(createdAt) {
  const ts = getTimestamp(createdAt);
  if (!ts) return 999;
  return Math.max(0, (Date.now() - ts) / 3600000);
}

function formatAgeLabel(ageHours) {
  if (ageHours >= 900) return 'recent';
  if (ageHours < 1) return `${Math.max(1, Math.round(ageHours * 60))}m ago`;
  if (ageHours < 48) return `${Math.round(ageHours)}h ago`;
  return `${Math.round(ageHours / 24)}d ago`;
}

function sortTweetsNewestFirst(tweets = []) {
  return [...tweets].sort((a, b) => getTimestamp(b.createdAt) - getTimestamp(a.createdAt));
}

function computeViralScore(t) {
  const ageH = getAgeHours(t.createdAt);
  const freshnessBoost = ageH <= 1 ? 7.0 : ageH <= 6 ? 4.5 : ageH <= 24 ? 2.5 : ageH <= 48 ? 1.1 : 0.15;
  const eng = (t.likes || 0) * 2 + (t.replies || 0) * 4 + (t.reposts || 0) * 3 + (t.views || 0) * 0.015;
  const followers = t.authorFollowers || 0;
  const sizeWeight = followers >= 500 && followers <= 85000 ? 2.0 : followers > 300000 ? 0.5 : 1.0;
  return (eng + 10) * freshnessBoost * sizeWeight;
}

function safeParseJson(raw = '') {
  const cleaned = String(raw)
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const match = cleaned.match(/\{[\s\S]*\}/)?.[0] || cleaned;
  return JSON.parse(match);
}

async function fetchJsonWithRetry(url, retries = 3, timeoutMs = 12000) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': BROWSER_UA, Accept: 'application/json' },
        signal: AbortSignal.timeout(timeoutMs)
      });
      if (res.ok) return await res.json();
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400 * (i + 1)));
  }
  return null;
}

async function loadState() {
  try {
    const raw = await fs.readFile(STATE_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    const profileChanged = !parsed.mainAccount || parsed.mainAccount.toLowerCase() !== MAIN_ACCOUNT.toLowerCase();

    const rawCached = Array.isArray(parsed.latestTweetsCache) ? parsed.latestTweetsCache : [];
    const extractedMine = rawCached.filter((t) => isMyTweet(t) && !isJinaProfileDump(t));
    const cleanedExternal = rawCached.filter((t) => isValidExternalTweet(t));

    const existingMine = Array.isArray(parsed.myTweetsCache) ? parsed.myTweetsCache : [];
    const mergedMine = sortTweetsNewestFirst([...existingMine, ...extractedMine]).slice(0, 20);

    const baseTracked = profileChanged
      ? [...DEFAULT_BENCHMARKS, ...(parsed.trackedAccounts || [])]
      : parsed.trackedAccounts || state.trackedAccounts;

    state = {
      ...state,
      ...parsed,
      mainAccount: MAIN_ACCOUNT,
      trackedAccounts: cleanTrackedList(baseTracked),
      risingAccounts: Array.isArray(parsed.risingAccounts) ? parsed.risingAccounts : [],
      discoveredCandidates: Array.isArray(parsed.discoveredCandidates) ? parsed.discoveredCandidates : [],
      dismissedAccounts: Array.isArray(parsed.dismissedAccounts) ? parsed.dismissedAccounts : [],
      hnTrendsCache: Array.isArray(parsed.hnTrendsCache) ? parsed.hnTrendsCache : [],
      myTweetsCache: mergedMine,
      latestTweetsCache: sortTweetsNewestFirst(cleanedExternal),
      lastDiscoveryAt: profileChanged ? 0 : parsed.lastDiscoveryAt || 0,
      autoDraftsCache: profileChanged
        ? { ...state.autoDraftsCache }
        : { ...state.autoDraftsCache, ...(parsed.autoDraftsCache || {}) }
    };
  } catch {
    state.mainAccount = MAIN_ACCOUNT;
    state.trackedAccounts = cleanTrackedList(state.trackedAccounts);
  }
}

async function saveState() {
  state.mainAccount = MAIN_ACCOUNT;
  state.trackedAccounts = cleanTrackedList(state.trackedAccounts);
  state.seenIds = state.seenIds.slice(-800);
  state.repliedIds = (state.repliedIds || []).slice(-1000);
  state.agentLogs = state.agentLogs.slice(-60);
  state.risingAccounts = state.risingAccounts.slice(-30);
  state.discoveredCandidates = state.discoveredCandidates.slice(0, 20);
  state.dismissedAccounts = [...new Set(state.dismissedAccounts)].slice(-100);
  state.myTweetsCache = sortTweetsNewestFirst(state.myTweetsCache).slice(0, 20);
  state.latestTweetsCache = sortTweetsNewestFirst(state.latestTweetsCache.filter(isValidExternalTweet));
  await fs.writeFile(STATE_FILE, JSON.stringify(state, null, 2));
}

function logAgent(message) {
  const entry = `[${new Date().toLocaleTimeString()}] ${message}`;
  console.log('[ODIN]', message);
  state.agentLogs.push(entry);
}

// ==========================================
// 2. ПАРСИНГ ЛЕНТЫ X (ТОЛЬКО РЕАЛЬНЫЕ СТАТУСЫ)
// ==========================================
function mapFxTweet(t, fallbackUsername = '') {
  const handle = t.author?.screen_name || t.author?.userName || fallbackUsername;
  const id = String(t.id || t.id_str || '');
  const text = (t.text || t.full_text || '').replace(/\s+/g, ' ').trim();
  return {
    id: id || `${handle}_${Date.now()}`,
    author: `@${handle}`,
    authorFollowers: t.author?.followers || t.author?.followers_count || 0,
    via: fallbackUsername ? `@${fallbackUsername}` : null,
    text,
    likes: t.likes ?? t.favorite_count ?? 0,
    replies: t.replies ?? t.reply_count ?? 0,
    reposts: t.retweets ?? t.reposts ?? 0,
    views: t.views ?? 0,
    createdAt: t.created_at || t.createdAt || null,
    url: t.url || (id ? `https://x.com/${handle}/status/${id}` : `https://x.com/${handle}`)
  };
}

async function getProfileInfo(username) {
  const clean = username.replace('@', '').trim();
  const key = clean.toLowerCase();
  const cached = profileCache.get(key);
  if (cached && Date.now() - cached.ts < 12 * 3600 * 1000) return cached.data;

  const data = await fetchJsonWithRetry(`https://api.fxtwitter.com/2/profile/${encodeURIComponent(clean)}`, 2);
  const user = data?.user || data?.profile || null;
  if (user) {
    const info = {
      handle: user.screen_name || clean,
      name: user.name || clean,
      followers: user.followers || user.followers_count || 0,
      following: user.following || user.friends_count || 0,
      bio: user.description || ''
    };
    profileCache.set(key, { ts: Date.now(), data: info });
    return info;
  }
  return null;
}

async function fetchStatusById(id) {
  if (!/^\d+$/.test(String(id))) return null;
  const data = await fetchJsonWithRetry(`https://api.fxtwitter.com/2/status/${id}`, 2);
  const s = data?.status || data?.tweet;
  return s ? mapFxTweet(s) : null;
}

async function fetchViaFxTwitterApi(username) {
  const url = `https://api.fxtwitter.com/2/profile/${encodeURIComponent(username)}/statuses?count=15`;
  const data = await fetchJsonWithRetry(url, 3);
  const list = data?.results || data?.statuses || data?.tweets || [];
  if (!Array.isArray(list) || !list.length) return null;

  const profile = await getProfileInfo(username);
  const tweets = list
    .map((t) => {
      const mapped = mapFxTweet(t, username);
      if (!mapped.authorFollowers && mapped.author.toLowerCase() === `@${username.toLowerCase()}` && profile) {
        mapped.authorFollowers = profile.followers;
      }
      return mapped;
    })
    .filter((t) => t.text.length > 0 && !isLoginWallText(t.text) && !isJinaProfileDump(t))
    .slice(0, 12);

  return tweets.length ? tweets : null;
}

function decodeHtml(str = '') {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchViaFxTwitterRss(username) {
  const url = `https://fxtwitter.com/${encodeURIComponent(username)}/feed.xml?count=10`;
  const res = await fetch(url, {
    headers: { 'User-Agent': BROWSER_UA, Accept: 'application/rss+xml, application/xml, text/xml' },
    signal: AbortSignal.timeout(15000)
  });
  if (!res.ok) return null;

  const xml = await res.text();
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)];
  if (!items.length) return null;

  const rawTweets = items
    .map((m) => {
      const block = m[1];
      const link = decodeHtml(block.match(/<link>([\s\S]*?)<\/link>/)?.[1] || '');
      const statusId = link.match(/status\/(\d+)/)?.[1];
      const text = decodeHtml(
        block.match(/<description>([\s\S]*?)<\/description>/)?.[1] ||
        block.match(/<title>([\s\S]*?)<\/title>/)?.[1] ||
        ''
      );
      const createdAt = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1]?.trim() || null;

      return {
        id: statusId || `${username}_${Buffer.from(text.slice(0, 24)).toString('base64')}`,
        author: `@${username}`,
        authorFollowers: 0,
        via: `@${username}`,
        text,
        likes: 0,
        replies: 0,
        reposts: 0,
        views: 0,
        createdAt,
        url: link
      };
    })
    .filter((t) => t.text.length > 0 && !isLoginWallText(t.text) && !isJinaProfileDump(t))
    .slice(0, 8);

  const hydrated = [];
  for (const t of rawTweets) {
    if (/^\d+$/.test(t.id) && hydrated.length < 5) {
      const full = await fetchStatusById(t.id);
      if (full) {
        hydrated.push(full);
        continue;
      }
    }
    hydrated.push(t);
  }

  return hydrated.length ? hydrated : null;
}

async function fetchUserTweets(username) {
  const cleanUser = username.replace('@', '').trim();
  const sources = [
    ['FxTwitterAPI', fetchViaFxTwitterApi],
    ['Syndication', fetchViaSyndication],
    ['FxTwitterRSS', fetchViaFxTwitterRss]
  ];

  for (const [name, fn] of sources) {
    try {
      const tweets = await fn(cleanUser);
      if (tweets && tweets.length > 0) return { source: name, tweets };
    } catch (err) {
      console.error(`[${name} @${cleanUser}]:`, err.cause?.code || err.message);
    }
  }
  throw new Error('Посты временно недоступны');
}

// ==========================================
// 3. ПОИСК СВЕЖИХ ПОСТОВ ПО НИШЕ И БЫСТРОРАСТУЩИХ АВТОРОВ
// ==========================================
async function fetchHackerNewsTopics() {
  try {
    const url =
      'https://hn.algolia.com/api/v1/search_by_date?query=claude%20OR%20cursor%20OR%20%22vibe%20coding%22%20OR%20saas%20OR%20agent&tags=story&numericFilters=points%3E25';
    const data = await fetchJsonWithRetry(url, 2, 10000);
    return (data?.hits || []).slice(0, 6).map((h) => ({
      title: h.title,
      points: h.points || 0,
      comments: h.num_comments || 0,
      url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`
    }));
  } catch {
    return [];
  }
}

async function searchXViaDuckDuckGo(query, limit = 6) {
  try {
    const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}&df=d`;
    const res = await fetch(url, {
      headers: { 'User-Agent': BROWSER_UA },
      signal: AbortSignal.timeout(12000)
    });
    if (!res.ok) return [];

    const html = await res.text();
    const matches = [...html.matchAll(/https?:\/\/(?:x|twitter)\.com\/([A-Za-z0-9_]{2,20})\/status\/(\d+)/g)];
    const unique = new Map();
    for (const m of matches) {
      const handle = m[1];
      const id = m[2];
      if (!['i', 'home', 'search', 'explore'].includes(handle.toLowerCase())) {
        unique.set(id, { handle, id });
      }
    }

    const hydrated = [];
    for (const { id } of [...unique.values()].slice(0, limit)) {
      const tweet = await fetchStatusById(id);
      if (tweet) hydrated.push(tweet);
    }
    return hydrated;
  } catch {
    return [];
  }
}

// Подтягиваем свежие посты по нише от НОВЫХ людей (вне trackedAccounts)
async function fetchNicheFeedPosts() {
  const trackedSet = new Set([...state.trackedAccounts.map((a) => a.toLowerCase()), MAIN_ACCOUNT.toLowerCase()]);
  const pickedQueries = [
    NICHE_SEARCH_QUERIES[nicheQueryOffset % NICHE_SEARCH_QUERIES.length],
    NICHE_SEARCH_QUERIES[(nicheQueryOffset + 1) % NICHE_SEARCH_QUERIES.length]
  ];
  nicheQueryOffset = (nicheQueryOffset + 2) % NICHE_SEARCH_QUERIES.length;

  const found = [];
  for (const q of pickedQueries) {
    const batch = await searchXViaDuckDuckGo(q, 6);
    for (const t of batch) {
      const authorKey = t.author.replace('@', '').toLowerCase();
      if (trackedSet.has(authorKey)) continue;
      if (!isCleanIndieTweet(t)) continue;
      found.push({
        ...t,
        via: '🔍 Niche Scan',
        isDiscovery: true
      });
    }
  }

  if (found.length) {
    console.log(`[Niche Scan] Найдено свежих постов новых авторов: ${found.length}`);
  }
  return found;
}

async function discoverRisingAccounts(collectedTweets = [], options = {}) {
  const {
    autoAdd = AUTO_DISCOVER_ACCOUNTS,
    maxAutoAdd = 2,
    customQuery = ''
  } = options;

  const trackedSet = new Set([...state.trackedAccounts.map((a) => a.toLowerCase()), MAIN_ACCOUNT.toLowerCase()]);
  const dismissedSet = new Set((state.dismissedAccounts || []).map((a) => a.toLowerCase()));
  const candidates = new Map();

  const registerCandidate = async (handle, sampleText, baseScore = 10, knownFollowers = 0, sampleUrl = '') => {
    const clean = String(handle || '').replace('@', '').trim();
    if (!clean || clean.length < 3) return;
    const key = clean.toLowerCase();
    if (trackedSet.has(key) || dismissedSet.has(key) || ['i', 'grok', 'home', 'x'].includes(key)) return;

    let followers = knownFollowers;
    let bio = '';
    if (!followers) {
      const info = await getProfileInfo(clean);
      if (info) {
        followers = info.followers || 0;
        bio = info.bio || '';
      }
    }

    if (followers > 90000 || (followers > 0 && followers < 300)) return;

    const prev = candidates.get(key);
    if (!prev || baseScore > prev.score) {
      candidates.set(key, {
        handle: clean,
        followers,
        bio,
        score: baseScore,
        sampleText,
        sampleUrl
      });
    }
  };

  for (const t of collectedTweets) {
    const author = t.author.replace('@', '').trim();
    if (getAgeHours(t.createdAt) <= 48) {
      await registerCandidate(author, t.text.slice(0, 180), computeViralScore(t), t.authorFollowers, t.url);
    }
    const mentions = t.text.match(/@([A-Za-z0-9_]{3,20})/g) || [];
    for (const m of mentions.slice(0, 2)) {
      await registerCandidate(m, `Упомянут в ${t.author}: ${t.text.slice(0, 140)}`, 15, 0, t.url);
    }
  }

  const seedHandles = [
    MAIN_ACCOUNT,
    ...state.trackedAccounts.filter((a) => !['karpathy', 'sama', 'levelsio', 'rauchg'].includes(a.toLowerCase())).slice(0, 2)
  ];
  for (const seed of seedHandles) {
    try {
      const folData = await fetchJsonWithRetry(
        `https://api.fxtwitter.com/2/profile/${encodeURIComponent(seed)}/following?count=25`,
        2
      );
      const folList = folData?.results || folData?.users || folData?.following || [];
      for (const u of folList.slice(0, 10)) {
        const h = u.screen_name || u.username;
        if (h) await registerCandidate(h, u.description || `Following of @${seed}`, 25, u.followers || 0);
      }
    } catch {
      // ок
    }
  }

  const topFresh = [...collectedTweets]
    .filter((t) => /^\d+$/.test(t.id) && getAgeHours(t.createdAt) <= 24)
    .sort((a, b) => computeViralScore(b) - computeViralScore(a))
    .slice(0, 3);

  for (const post of topFresh) {
    const conv = await fetchJsonWithRetry(`https://api.fxtwitter.com/2/conversation/${post.id}?count=15`, 2);
    const replies = conv?.replies || conv?.results || conv?.statuses || [];
    for (const r of replies.slice(0, 8)) {
      const mapped = mapFxTweet(r);
      await registerCandidate(
        mapped.author,
        `Reply to ${post.author}: ${mapped.text.slice(0, 150)}`,
        20 + (mapped.likes || 0) * 2,
        mapped.authorFollowers,
        mapped.url
      );
    }
  }

  const ddgQueries = customQuery
    ? [`site:x.com ${customQuery}`]
    : [
        'site:x.com "building in public" "mrr" OR "vibe coding"',
        'site:x.com "claude code" OR "micro saas" "followers"'
      ];

  for (const q of ddgQueries) {
    const found = await searchXViaDuckDuckGo(q, 6);
    for (const t of found) {
      await registerCandidate(t.author, t.text.slice(0, 180), computeViralScore(t), t.authorFollowers, t.url);
    }
  }

  const topCandidates = [...candidates.values()].sort((a, b) => b.score - a.score).slice(0, 18);
  if (!topCandidates.length || !process.env.GEMINI_API_KEY) {
    return { added: [], candidates: state.discoveredCandidates };
  }

  try {
    const prompt = `Отбери быстрорастущих, ЧАСТО ПОСТЯЩИХ инди-билдеров в X (English-speaking) в нише: build in public, vibe coding, AI tools, micro-SaaS, $0 to $10k MRR.
Исключаем корпорации, крипто-спам и пустышки. Берем живых ребят с 350–85k подписчиков.

Кандидаты:
${topCandidates
  .map(
    (c, i) =>
      `${i + 1}. @${c.handle} (подписчиков: ${c.followers || 'неизвестно'}) | bio: "${c.bio.slice(0, 100)}" | пост: "${c.sampleText}"`
  )
  .join('\n')}

Верни строго JSON: {"pick": [{"handle": "username_bez_sobaki", "reason": "коротко почему полезен"}]}. Отбери до 6 лучших аккаунтов.`;

    const { text } = await callGeminiWithFallback({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.2 }
    });

    const parsed = safeParseJson(text);
    const picked = Array.isArray(parsed.pick) ? parsed.pick : [];

    const candidateMap = new Map(topCandidates.map((c) => [c.handle.toLowerCase(), c]));
    const added = [];
    const newSuggestions = [];

    for (const item of picked.slice(0, 6)) {
      const clean = String(item.handle || '').replace('@', '').trim();
      const key = clean.toLowerCase();
      if (!clean || trackedSet.has(key) || dismissedSet.has(key)) continue;

      const meta = candidateMap.get(key) || {};
      const entry = {
        handle: clean,
        followers: meta.followers || 0,
        bio: meta.bio || '',
        sampleText: meta.sampleText || '',
        sampleUrl: meta.sampleUrl || `https://x.com/${clean}`,
        reason: item.reason || 'Быстрорастущий аккаунт в нише',
        foundAt: new Date().toISOString()
      };

      // Не перезаписываем старых! Автодобавляем только пока есть свободные слоты и не больше maxAutoAdd за цикл
      if (autoAdd && added.length < maxAutoAdd && state.trackedAccounts.length < MAX_TRACKED_ACCOUNTS) {
        state.trackedAccounts = cleanTrackedList([...state.trackedAccounts, clean]);
        state.risingAccounts.push({
          handle: clean,
          reason: entry.reason,
          addedAt: new Date().toISOString()
        });
        trackedSet.add(key);
        added.push(clean);
      } else {
        newSuggestions.push(entry);
      }
    }

    // Сохраняем оставшихся в предложку (без дубликатов)
    const mergedCandidates = new Map();
    for (const c of [...newSuggestions, ...(state.discoveredCandidates || [])]) {
      const k = c.handle.toLowerCase();
      if (!trackedSet.has(k) && !dismissedSet.has(k) && !mergedCandidates.has(k)) {
        mergedCandidates.set(k, c);
      }
    }
    state.discoveredCandidates = [...mergedCandidates.values()].slice(0, 20);

    if (added.length) {
      logAgent(`Авторадар добавил аккаунты: ${added.map((a) => `@${a}`).join(', ')}`);
    } else if (newSuggestions.length) {
      logAgent(`Авторадар нашёл кандидатов в предложку: ${newSuggestions.map((c) => `@${c.handle}`).join(', ')}`);
    }

    state.lastDiscoveryAt = Date.now();
    return { added, candidates: state.discoveredCandidates };
  } catch (err) {
    console.warn('[Discovery error]:', err.message);
    return { added: [], candidates: state.discoveredCandidates };
  }
}

// ==========================================
// 4. GEMINI: ЖИВОЙ РАЗГОВОРНЫЙ ENGLISH + БАТЧИНГ > 20 ПОСТОВ
// ==========================================
async function callGeminiWithFallback(payload) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('Не задан GEMINI_API_KEY в .env');

  const models = [...new Set([DEFAULT_MODEL, FALLBACK_MODEL])];
  let lastError = null;

  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(90000)
        });

        const data = await res.json();
        if (!res.ok) {
          const msg = data.error?.message || `HTTP ${res.status}`;
          const isTransient = res.status === 429 || res.status === 503 || /high demand|unavailable|overloaded/i.test(msg);
          if (isTransient && attempt === 0) {
            await new Promise((r) => setTimeout(r, 1500));
            continue;
          }
          throw new Error(`${model}: ${msg}`);
        }

        const text =
          data.candidates?.[0]?.content?.parts
            ?.filter((p) => typeof p.text === 'string')
            .map((p) => p.text)
            .join('\n') || '';

        if (text) return { model, text };
      } catch (err) {
        lastError = err;
        console.warn(`[Gemini fallback attempt ${attempt + 1}] ${err.message}`);
        if (/404|not found/i.test(err.message)) break;
      }
    }
  }

  throw lastError || new Error('Gemini не ответил');
}

function buildContextSlices(tweets, myProfile) {
  const sortedExternal = sortTweetsNewestFirst((tweets || []).filter(isValidExternalTweet));
  const myTweets = sortTweetsNewestFirst(state.myTweetsCache || []);

  // Для автодрафтов берем 25 самых свежих постов
  const replyPool = sortedExternal.slice(0, 25);

  const formatList = (list, limit = 25) =>
    list
      .slice(0, limit)
      .map((t, i) => {
        const age = formatAgeLabel(getAgeHours(t.createdAt));
        const fol = t.authorFollowers ? ` | 👥${t.authorFollowers}` : '';
        return `${i + 1}) ${t.author} [${age}${fol} | ❤️${t.likes} | 🔁${t.reposts || 0} | 👀${t.views || 0} | 💬${t.replies}]: "${t.text}" — ${t.url}`;
      })
      .join('\n\n');

  const hnText = (state.hnTrendsCache || []).length
    ? state.hnTrendsCache.map((h, i) => `${i + 1}. ${h.title} (${h.points} pts, ${h.comments} comments) — ${h.url}`).join('\n')
    : 'No fresh HN trends.';

  const profileSummary = myProfile
    ? `Реальный профиль автора: ${myProfile.name} | подписчиков: ${myProfile.followers} | bio: "${myProfile.bio}"`
    : 'Реальный профиль автора: build in public с нуля (code & AI, ~200+ followers, $0 MRR, ~1 hour/day, цель $2k->$10k/mo).';

  return {
    myTweets,
    replyPool,
    sortedExternal,
    profileSummary,
    myFeedText: myTweets.length
      ? formatList(myTweets, 10)
      : 'Посты профиля ещё не подтянулись — опирайся на bio (lowercase, short punchy lines, $0 MRR, 1 hour a day, building in public).',
    marketFeedText: formatList(sortedExternal, 18),
    freshReplyFeedText: formatList(replyPool, 25),
    hnText
  };
}

const HUMAN_WRITING_RULES = `КРИТИЧЕСКИЕ ПРАВИЛА ЯЗЫКА И СТИЛЯ (НАРУШЕНИЕ = БРАК):
1. ЯЗЫК ВЫВОДА (ОБЯЗАТЕЛЬНО!):
   - ВСЕ готовые посты, ВСЕ хуки, ВСЕ концовки, ВСЕ реплаи (A, B, EN) и ВСЕ питчи ДОЛЖНЫ БЫТЬ СТРОГО НА ЖИВОМ РАЗГОВОРНОМ АНГЛИЙСКОМ (casual conversational native X English).
   - ДАЖЕ ЕСЛИ идея или переписка присланы по-русски — готовые тексты для X пиши ТОЛЬКО НА АНГЛИЙСКОМ!
2. КАКОЙ ЭТО АНГЛИЙСКИЙ (ЖИВОЙ, НЕ УЧЕБНИКОВЫЙ И НЕ ИИШНЫЙ):
   - Как реальный молодой инди-билдер пишет с телефона: разговорные сокращения (don't, didn't, honestly, kinda, lowkey, super, tbh), часто lowercase (маленькие буквы в начале строк как в закрепе автора), короткие рубленые строки с воздухом.
   - Без сложных книжных слов вроде "leveraging", "paradigm", "infrastructure", "delve", "unlock", "game-changer", "synergy", "landscape", "crucial", "moreover", "furthermore".
3. РЕАЛЬНАЯ ПОЗИЦИЯ АВТОРА:
   - Старт с нуля (~209 followers, $0 MRR, пару умерших сайд-проектов, 1 час в день на код и AI, цель выйти на $2k/mo и дальше $10k/mo).
   - КАТЕГОРИЧЕСКИ ЗАПРЕЩЕНО присваивать цифры чужих аккаунтов ($7.9k, 8.8k followers, 8 Grok bots, 30 brand deals).
   - НИКОГДА не упоминай ники вроде @0xAndrey_ или @Denche2005 в заголовках или текстах постов.
4. ЖЕСТКИЙ БАН НА МУСОР И ИИ-ШТАМПЫ:
  - СЕЙЧАС ДЕКАБРЬ 2026 ГОДА (никогда не пиши "in 2025").
   - СТРОГО ЗАПРЕЩЕНЫ слова "lol", "haha", "lmao", "rofl" — вообще никогда не вставляй их в реплаи и посты!
   - Запрещено длинное тире "—" (ставь обычный дефис "-", запятую или точку).
   - Запрещены markdown-звездочки (**слово**) и хештеги (#buildinpublic и т.п.).
   - Запрещены ярлыки "Hook:", "Body:", "CTA:", "Вариант 1:".
   - Запрещены ИИ-фразы: "Spot on", "The era of X is over", "Let's dive in", "Drop your thoughts below", "Couldn't agree more", "Here's why 👇".`;
  
async function generateMultiBotContent(tweets) {
  if (!process.env.GEMINI_API_KEY || !tweets.length) return;

  const myProfile = await getProfileInfo(MAIN_ACCOUNT);
  const { profileSummary, myFeedText, marketFeedText, freshReplyFeedText, hnText, replyPool } =
    buildContextSlices(tweets, myProfile);
  const autoReplyCount = Math.min(replyPool.length, 25);

  const prompt = `Ты — персональный контент-движок и growth-редактор в нише build in public, vibe coding, AI tools и micro-SaaS.

${profileSummary}

МОИ ПОСЛЕДНИЕ ПОСТЫ (ЭТАЛОН ЖИВОГО АНГЛИЙСКОГО ГОЛОСА):
${myFeedText}

СВЕЖАЯ ЛЕНТА ДРУГИХ БИЛДЕРОВ:
${marketFeedText}

СПИСОК ПОСТОВ ДЛЯ РЕПЛАЕВ (СТРОГО СОХРАНЯЙ ИХ НОМЕРА 1..${autoReplyCount} И ССЫЛКИ!):
${freshReplyFeedText}

СВЕЖИЕ ТЕМЫ С HACKER NEWS:
${hnText}

${HUMAN_WRITING_RULES}
СТИЛЬ РЕПЛАЕВ (КАК @Denche2005 И @MaximLevoshin, 5–15 СЛОВ, БЕЗ КОМПЛИМЕНТОВ):
ПЛОХО (ЗАПРЕЩЕНО): "clean app setup, love seeing this", "does it work well with multiple displays?", "noticed the exact same thing"
ХОРОШО — A (личный опыт/факт как @Denche2005): "locked into one topic for 30 days and my reach finally moved"
ХОРОШО — B (острый короткий вывод как @MaximLevoshin): "most people pick 5 topics because they run out of ideas on day 10"

Верни ответ СТРОГО в JSON:
{
  "ready_posts": "4 ПОЛНОСТЬЮ ГОТОВЫХ ПОСТА строго на живом разговорном английском (раздели через ---). Внутри каждого блока ТОЛЬКО сам текст поста без заголовков, сразу копировать в X (lowercase, короткие строки, честный процесс от $0 MRR и 1h/day).",
  "reply_radar": "Сделай живые реплаи (5–15 слов, без комплиментов, без lol/haha, без пересказа) СТРОГО ПО ПОРЯДКУ НА КАЖДЫЙ ПОСТ С 1 ПО ${autoReplyCount} ИЗ СПИСКА ВЫШЕ (копируй точный возраст [..ago] и точную ссылку!). Без вводного заголовка, сразу с 1) и ставь --- между каждым постом:\n1) @[автор] ([возраст]) — [ссылка /status/...]\nA: [личный факт/опыт как Denche2005]\nB: [острый короткий удар как MaximLevoshin]\n---",
  "researcher": "На русском разбери: 1) Что пробивает охваты в ленте сегодня. 2) 2 свежие темы с X и HN и по 1 готовой английской идее/хуку под каждую.",
  "hook_lab": "1) РАЗБОР ХУКОВ ДНЯ (коротко по-русски + сами цитаты хуков на EN).\\n---\\n2) 6 ГОТОВЫХ ХУКОВ НА ЖИВОМ РАЗГОВОРНОМ АНГЛИЙСКОМ.\\n---\\n3) 3 ГОТОВЫХ ПОСТА НА ЖИВОМ АНГЛИЙСКОМ (каждый через ---) + 2 английские концовки под реплаи.",
  "news_radar": "Кратко инфоповоды дня на русском + под каждый 1 готовый короткий твит НА АНГЛИЙСКОМ.",
  "growth_strategist": "План на русском для роста с 200 до 2k-5k фолловеров сегодня: 1) Какой пост кидать первым, 2) Куда зайти в реплаи, 3) Какую рубрику закрепить.",
  "analytics_coach": "Короткий разбор последних постов на русском + 2 правки для роста переходов в профиль."
}`;

  try {
    const { model, text } = await callGeminiWithFallback({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.75,
        maxOutputTokens: 8192
      }
    });

    const parsed = safeParseJson(text);
    const stamp = `${new Date().toLocaleTimeString()} • ${model}`;

    state.autoDraftsCache['post-studio'] = parsed.ready_posts || '';
    state.autoDraftsCache['researcher'] = `[RESEARCHER • ${stamp}]\n\n${parsed.researcher || ''}\n\n---\n\n${parsed.ready_posts || ''}`;
    state.autoDraftsCache['hook-lab'] = `[HOOK LAB • ${stamp}]\n\n${parsed.hook_lab || ''}`;
    state.autoDraftsCache['reply-radar'] = (parsed.reply_radar || '').trim();
    state.autoDraftsCache['news-radar'] = `[NEWS RADAR • ${stamp}]\n\n${parsed.news_radar || ''}`;
    state.autoDraftsCache['analytics-coach'] = `[ANALYTICS COACH • ${stamp}]\n\n${parsed.analytics_coach || ''}`;
    state.autoDraftsCache['growth-strategist'] = `[X GROWTH STRATEGIST • ${stamp}]\n\n${parsed.growth_strategist || ''}`;
    state.autoDraftsCache['x-growth-strategist'] = state.autoDraftsCache['growth-strategist'];
    state.autoDraftsCache['grok'] = `[ODIN CORE • ${stamp}]\n\n${parsed.ready_posts || ''}\n\n---\n\nПЛАН НА СЕГОДНЯ:\n\n${parsed.growth_strategist || ''}`;
    state.autoDraftsCache['grok-core'] = state.autoDraftsCache['grok'];

    logAgent(`Посты, хуки и реплаи (${autoReplyCount} шт.) обновлены (${model})`);
  } catch (err) {
    console.error('[Ошибка Gemini MultiBot]:', err.message);
    logAgent(`Ошибка генерации: ${err.message}`);
  }
}

// ==========================================
// 5. СКАНЕР И РАСПИСАНИЕ
// ==========================================
async function fetchTweetsFromProvider(forceAnalyze = false) {
  if (isScanning) return;
  isScanning = true;
  console.log('[ODIN] Сканирую ленту X...');

  try {
    state.trackedAccounts = cleanTrackedList(state.trackedAccounts);

    // 1. Тихо обновляем посты главного профиля отдельно
    try {
      const { source, tweets: myOwn } = await fetchUserTweets(MAIN_ACCOUNT);
      const cleanOwn = myOwn.filter((t) => !isJinaProfileDump(t));
      if (cleanOwn.length) {
        state.myTweetsCache = sortTweetsNewestFirst(cleanOwn).slice(0, 20);
        console.log(`[OK профиль @${MAIN_ACCOUNT} via ${source}] Постов для стиля: ${cleanOwn.length}`);
      }
    } catch {
      // возьмем из кэша
    }

    // 2. Сканируем отслеживаемые аккаунты
    const collected = [];
    const batchSize = 4;
    for (let i = 0; i < state.trackedAccounts.length; i += batchSize) {
      const batch = state.trackedAccounts.slice(i, i + batchSize);
      const results = await Promise.allSettled(
        batch.map(async (username) => {
          const { source, tweets } = await fetchUserTweets(username);
          const valid = tweets.filter(isValidExternalTweet);
          console.log(`[OK @${username} via ${source}] Постов: ${valid.length}`);
          return valid;
        })
      );
      for (const r of results) {
        if (r.status === 'fulfilled') collected.push(...r.value);
      }
      if (i + batchSize < state.trackedAccounts.length) {
        await new Promise((r) => setTimeout(r, 350));
      }
    }

    // 3. Подтягиваем свежие посты по нише от НОВЫХ людей (вне списка trackedAccounts)
    try {
      const nichePosts = await fetchNicheFeedPosts();
      if (nichePosts.length) collected.push(...nichePosts);
    } catch {
      // не блокируем основной скан
    }

    const hn = await fetchHackerNewsTopics();
    if (hn.length) state.hnTrendsCache = hn;

    // 4. Автопоиск новых перспективных аккаунтов (кулдаун снижен до 20 минут)
    const discoverInterval = state.trackedAccounts.length < 12 ? 5 * 60 * 1000 : 20 * 60 * 1000;
    if (AUTO_DISCOVER_ACCOUNTS && Date.now() - (state.lastDiscoveryAt || 0) > discoverInterval) {
      const { added } = await discoverRisingAccounts(collected, { autoAdd: true, maxAutoAdd: 2 });
      if (added.length) {
        const extra = await Promise.allSettled(
          added.map(async (newAcc) => {
            const { source, tweets } = await fetchUserTweets(newAcc);
            const valid = tweets.filter(isValidExternalTweet);
            console.log(`[NEW @${newAcc} via ${source}] Постов: ${valid.length}`);
            return valid;
          })
        );
        for (const r of extra) {
          if (r.status === 'fulfilled') collected.push(...r.value);
        }
      }
    }

    const seenSet = new Set(state.seenIds);
    const freshTweets = collected.filter((t) => !seenSet.has(t.id));

    if (collected.length > 0) {
      const uniq = new Map();
      for (const old of state.latestTweetsCache) {
        if (isValidExternalTweet(old) && getAgeHours(old.createdAt) <= 72) {
          uniq.set(old.id, old);
        }
      }
      for (const t of collected) {
        if (isValidExternalTweet(t)) uniq.set(t.id, t);
      }
      state.latestTweetsCache = sortTweetsNewestFirst([...uniq.values()]).slice(0, 120);
      state.seenIds.push(...freshTweets.map((t) => t.id));
    }

    const shouldAnalyze = forceAnalyze || freshTweets.length > 0;
    // Замени строчку await generateMultiBotContent(state.latestTweetsCache); на:
    if (shouldAnalyze && state.latestTweetsCache.length > 0) {
      generateMultiBotContent(state.latestTweetsCache)
        .then(() => saveState())
        .catch((e) => console.error('[BG AI]:', e.message));
    }

    await saveState();
  } finally {
    isScanning = false;
  }
}

cron.schedule(AUTONOMOUS_AGENT ? '*/10 * * * *' : '*/30 * * * *', () => fetchTweetsFromProvider(false));

// ==========================================
// 6. ПАРСЕР + БАТЧИНГ ДЛЯ REPLY RADAR И ПРОМПТЫ БОТОВ (/api/run-bot)
// ==========================================
function parseLoadedReplyFeed(inp = '') {
  const normalized = inp.replace(/\r\n/g, '\n').trim();
  const parts = normalized.split(/(?=^\s*\d+\)\s*@)/m).map((s) => s.trim()).filter(Boolean);
  const items = [];

  for (const raw of parts) {
    const numMatch = raw.match(/^(\d+)\)\s*@([A-Za-z0-9_]+)/);
    if (!numMatch) continue;
    const num = Number(numMatch[1]);
    const handle = numMatch[2];
    const urlMatch = raw.match(/https?:\/\/(?:x|twitter)\.com\/[A-Za-z0-9_]+\/status\/(\d+)/i);
    const statusId = urlMatch?.[1] || '';

    const cached = statusId
      ? state.latestTweetsCache.find((t) => String(t.id) === statusId)
      : null;
    const ageLabel = cached ? formatAgeLabel(getAgeHours(cached.createdAt)) : 'recent';

    items.push({
      num,
      handle,
      statusId,
      ageLabel,
      promptBlock: cached ? `${raw}\nВозраст поста: ${ageLabel}` : `${raw}\nВозраст поста: recent`
    });
  }
  return items;
}

function cleanBatchBlock(text = '') {
  return text
    .trim()
    .replace(/^(?:---\s*\n)+/, '')
    .replace(/(?:\n\s*---)+$/, '')
    .trim();
}

async function runReplyRadarBatched(inp = '') {
  const myProfile = await getProfileInfo(MAIN_ACCOUNT);
  const { profileSummary, myFeedText, sortedExternal } = buildContextSlices(state.latestTweetsCache || [], myProfile);

  let items = parseLoadedReplyFeed(inp);

  // Если пользователь не нажал "Загрузить в бота", но запустил Reply Radar (или оставил короткий запрос),
  // берем до 40 самых свежих постов из кэша
  if (!items.length) {
    const trimmed = inp.trim();
    const isCustomSingleTweet = trimmed.length > 35 && !/сделай|репла|reply|запусти|обнови/i.test(trimmed.toLowerCase());

    if (isCustomSingleTweet) {
      const singlePrompt = `Ты — Reply Radar. Сделай живые реплаи строго на разговорном английском на этот пост:

${profileSummary}

МОЙ ЖИВОЙ АНГЛИЙСКИЙ ГОЛОС:
${myFeedText}

ПОСТ:
${trimmed}

${HUMAN_WRITING_RULES}

Формат:
1) @[автор] (recent) — [ссылка если есть]
A: [casual conversational English reply]
B: [casual conversational English reply or sharp question]`;

      return callGeminiWithFallback({
        contents: [{ role: 'user', parts: [{ text: singlePrompt }] }],
        generationConfig: { temperature: 0.75, maxOutputTokens: 4096 }
      });
    }

    items = sortedExternal.slice(0, 40).map((t, idx) => {
      const ageLabel = formatAgeLabel(getAgeHours(t.createdAt));
      return {
        num: idx + 1,
        handle: t.author.replace('@', ''),
        statusId: t.id,
        ageLabel,
        promptBlock: `${idx + 1}) ${t.author} [${ageLabel} | ❤️${t.likes} | 💬${t.replies}]: "${t.text}"\nСсылка: ${t.url}`
      };
    });
  }

  items = items.slice(0, MAX_REPLY_POSTS_PER_RUN);

  const chunks = [];
  for (let i = 0; i < items.length; i += REPLY_BATCH_SIZE) {
    chunks.push(items.slice(i, i + REPLY_BATCH_SIZE));
  }

  const runSingleChunk = async (chunk) => {
    const startNum = chunk[0].num;
    const endNum = chunk[chunk.length - 1].num;
    const chunkListText = chunk.map((c) => c.promptBlock).join('\n\n');

    const prompt = `Ты — Reply Radar.
Сделай готовые живые реплаи СТРОГО НА ЖИВОМ РАЗГОВОРНОМ АНГЛИЙСКОМ на посты с ${startNum} по ${endNum} из списка ниже.
КРИТИЧЕСКИ ВАЖНО:
1. СОХРАНЯЙ ТОЧНУЮ НУМЕРАЦИЮ И ПОРЯДОК (начинай с ${startNum}) и иди строго до ${endNum}) без пропусков!).
2. Используй ТОЧНОЕ значение "Возраст поста" в скобках (НЕ выдумывай 5d ago, если написано 2h ago или recent).

${profileSummary}

МОЙ ЖИВОЙ АНГЛИЙСКИЙ ГОЛОС:
${myFeedText}

СПИСОК ПОСТОВ (${startNum}..${endNum}):
${chunkListText}

${HUMAN_WRITING_RULES}

СТРОГИЙ ФОРМАТ ВЫВОДА (без вводных заголовков, сразу с ${startNum}), обязательно ставь --- между каждым постом!):
${startNum}) @[автор] ([точный возраст из поста]) — [точная ссылка /status/...]
A: [casual conversational English reply]
B: [casual conversational English reply or sharp question]
---`;

    return callGeminiWithFallback({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.75, maxOutputTokens: 8192 }
    });
  };

  // Запускаем по 2 батча параллельно, чтобы не упираться в rate-limit Gemini
  const results = [];
  let usedModel = DEFAULT_MODEL;
  for (let i = 0; i < chunks.length; i += 2) {
    const pair = chunks.slice(i, i + 2);
    const settled = await Promise.all(pair.map((chunk) => runSingleChunk(chunk)));
    for (const r of settled) {
      usedModel = r.model;
      const cleaned = cleanBatchBlock(r.text);
      if (cleaned) results.push(cleaned);
    }
  }

  return {
    model: usedModel,
    text: results.join('\n---\n')
  };
}

async function buildPerBotPrompt(botId = '', systemPrompt = '', input = '') {
  const myProfile = await getProfileInfo(MAIN_ACCOUNT);
  const { myTweets, profileSummary, myFeedText, marketFeedText, hnText } =
    buildContextSlices(state.latestTweetsCache || [], myProfile);

  const sp = systemPrompt.toLowerCase();
  const inp = input.trim();

  // АГЕНТ ПЕРЕПИСКИ / СКРИНШОТОВ
  if (botId === 'dialog-helper' || /диалог|скрин|ветк/i.test(sp)) {
    return `Ты — Dialog Helper, личный ассистент автора для живых ответов в ветках и переписках X.
Тебе прислали скриншот(ы) переписки из X и/или скопированный текст (включая то, что автор уже отвечал и что ему ответили).

${profileSummary}

ОБЫЧНЫЙ ГОЛОС АВТОРА В X:
${myFeedText}

ТЕКСТ / КОММЕНТАРИЙ ОТ ПОЛЬЗОВАТЕЛЯ:
${inp || 'Пользователь прикрепил скриншот(ы) переписки — внимательно прочитай весь диалог на изображении.'}

${HUMAN_WRITING_RULES}

ТВОЯ ЗАДАЧА:
1. Внимательно прочитай переписку со скриншота и/или из текста. Пойми, кто последний написал сообщение и что именно он имел в виду.
2. Выдай ответ СТРОГО в этом формате (разделяй блоки через ---):

Что написали (перевод и суть)
Кратко и понятно переведи на русский последнее сообщение собеседника (и контекст ветки в 1–2 строчках).
---
Вариант 1 — Живой и по делу (продолжить контакт)
EN: [1–2 коротких разговорных предложения на английском, без lol и haha]
RU: [точный перевод варианта 1 на русский]
---
Вариант 2 — Личный опыт / мягкий вопрос (вытянуть на ответ)
EN: [1–2 коротких предложения на разговорном английском с вопросом или опытом]
RU: [точный перевод варианта 2 на русский]
---
Вариант 3 — Короткий острый панч
EN: [1 короткое цепляющее предложение на разговорном английском]
RU: [точный перевод варианта 3 на русский]`;
  }

  // POST STUDIO (свои посты)
 if (botId === 'post-studio' || /post studio|свои посты/i.test(sp)) {
    const now = Date.now();
    const hotTweets = [...(state.latestTweetsCache || [])]
      .filter((t) => {
        const ts = t.createdAt ? Date.parse(t.createdAt) : 0;
        const ageH = ts ? (now - ts) / 3600000 : 999;
        return ageH <= 72 && ((t.likes || 0) >= 5 || (t.replies || 0) >= 3);
      })
      .sort(
        (a, b) =>
          (b.likes || 0) * 2 + (b.replies || 0) * 5 + (b.reposts || 0) * 4 -
          ((a.likes || 0) * 2 + (a.replies || 0) * 5 + (a.reposts || 0) * 4)
      )
      .slice(0, 12);

    const hotFeed = (hotTweets.length ? hotTweets : (state.latestTweetsCache || []).slice(0, 12))
      .map((t, i) => `${i + 1}) ${t.author} [❤️${t.likes || 0} | 💬${t.replies || 0}]: "${t.text}" — ${t.url}`)
      .join('\n\n');

    const isMatrix = /сетка 2x2|2x2|матриц/i.test(inp);
    const isTrends = /взлетевших тем|идеи из трендов|анализ взлетевших/i.test(inp);

    if (isMatrix) {
      return `Ты — вирусный контент-дизайнер для X. Придумай 2 актуальные 2x2 матрицы (как "Fast money vs slow money on X") по взлетевшим темам ниже (AI тулзы, vibe coding, indie SaaS, рост на X).

ВЗЛЕТЕВШИЕ ПОСТЫ В НИШЕ:
${hotFeed}

ТРЕНДЫ HACKER NEWS:
${hnText}

ЗАПРОС: ${inp}

${HUMAN_WRITING_RULES}

Верни 2 блока через ---. В КАЖДОМ блоке строго 2 строки (TWEET: и MATRIX_JSON: в одну строку валидного JSON, по 3-4 коротких пункта с emoji в каждый квадрант):
TWEET: [короткая 1-строчная зацепка/вопрос на живом English]
MATRIX_JSON: {"title":"Заголовок сетки на English","topLabel":"↑ Верхняя ось","bottomLabel":"↓ Нижняя ось","leftLabel":"← Левая ось","rightLabel":"Правая ось →","cornerLabels":{"tl":"Sweet spot","tr":"Long game","bl":"Quick noise","br":"Dead end"},"quadrants":{"topLeft":[{"emoji":"🤝","title":"Коротко","sub":"пояснение 2-4 слова"},{"emoji":"🛠️","title":"Коротко","sub":"пояснение"},{"emoji":"🔥","title":"Коротко","sub":"пояснение"}],"topRight":[{"emoji":"📈","title":"Коротко","sub":"пояснение"},{"emoji":"🤖","title":"Коротко","sub":"пояснение"},{"emoji":"📘","title":"Коротко","sub":"пояснение"}],"bottomLeft":[{"emoji":"💬","title":"Коротко","sub":"пояснение"},{"emoji":"⚡","title":"Коротко","sub":"пояснение"},{"emoji":"👀","title":"Коротко","sub":"пояснение"}],"bottomRight":[{"emoji":"💀","title":"Коротко","sub":"пояснение"},{"emoji":"🕳️","title":"Коротко","sub":"пояснение"},{"emoji":"⏳","title":"Коротко","sub":"пояснение"}]}}
---`;
    }

    if (isTrends) {
      return `Ты — главный редактор X. Проанализируй, какие темы и форматы прямо сейчас ВЗЛЕТЕЛИ в нише, и дай 4 СОВЕРШЕННО РАЗНЫХ поста на живом разговорном English (КАТЕГОРИЧЕСКИ ЗАПРЕЩЕНО снова писать про "1 hour a day" и "broken parser"!).

ВЗЛЕТЕВШИЕ ПОСТЫ В ЛЕНТЕ (по лайкам и реплаям):
${hotFeed}

СВЕЖИЕ ТЕМЫ HN:
${hnText}

${HUMAN_WRITING_RULES}

СДЕЛАЙ 5 БЛОКОВ СТРОГО ЧЕРЕЗ ---:
1) РАЗБОР ВЗЛЕТЕВШИХ ТЕМ (на русском, кратко): выдели 3 поста/механики из ленты выше, которые сейчас собирают больше всего реплаев и лайков (почему сработали: сетка 2x2, вопрос, список, свежий инструмент).
---
2) ПОСТ 1 — Вопрос на 40+ реплаев по горячей теме из ленты (1–2 строки на живом English, без заголовков).
---
3) ПОСТ 2 — Виральная сетка 2x2 на актуальную тему (строго 2 строки: TWEET: ... и MATRIX_JSON: {...} с полем cornerLabels и по 3-4 пункта в каждый квадрант, у каждого пункта поля emoji, title и sub).
---
4) ПОСТ 3 — Практический инсайт / мини-разбор свежей тулзы или тренда с HN/X (через > или ->, на живом English).
---
5) ПОСТ 4 — Острый контрарный тейк по рынку AI / SaaS (на живом English, без повтора старых историй).`;
    }

    return `Ты — Post Studio. Преврати конкретную мысль/формат пользователя в 4 РАЗНЫХ поста на живом разговорном English.
ВАЖНО: опирайся ИМЕННО на текст пользователя (не выдумывай снова "1 hour" или "broken parser", если пользователь об этом не написал!).

ВЗЛЕТЕВШИЕ ТЕМЫ В НИШЕ (для свежести углов):
${hotFeed}

ТЕКСТ И ФОРМАТ ПОЛЬЗОВАТЕЛЯ:
${inp}

${HUMAN_WRITING_RULES}

СДЕЛАЙ 4 РАЗНЫХ ВАРИАНТА через --- (внутри блока ТОЛЬКО чистый английский текст поста, без заголовков!):
1) Разговорный короткий (lowercase, <220 симв)
---
2) С цепляющим первым предложением
---
3) Через > или -> для закладок
---
4) Короткий вопрос/провокация на комменты (<160 симв).`;
  }

  // HOOK LAB
  if (botId === 'hook-lab' || /хук|hook|сырую идею/i.test(sp)) {
    return `Ты — Hook Lab. Преврати идею в сильные английские первые строки и готовые посты на живом разговорном английском.

${profileSummary}

МОИ ПОСЛЕДНИЕ ПОСТЫ:
${myFeedText}

СВЕЖАЯ ЛЕНТА В НИШЕ:
${marketFeedText}

ТРЕНДЫ HACKER NEWS:
${hnText}

ИДЕЯ / ЗАПРОС:
${inp}

${HUMAN_WRITING_RULES}

СТРУКТУРА (блоки разделяй через ---):
1. ЧТО СЕЙЧАС ПРОБИВАЕТ ЛЕНТУ (короткий разбор по-русски + 2–3 реальные цитаты хуков на EN).
---
2. 6 ХУКОВ НА ЖИВОМ АНГЛИЙСКОМ (100% English).
---
3. [только чистый английский текст поста 1]
---
4. [только чистый английский текст поста 2]
---
5. [только чистый английский текст поста 3]`;
  }

  // ANALYTICS COACH
  if (botId === 'analytics-coach' || /analytics|метрик|вечерний разбор/i.test(sp)) {
    const isPlaceholder = /вставь сюда метрики|разбери статистику/i.test(inp);
    return `Ты — Analytics Coach. Разбираешь статистику по-русски, а готовый пост на замену даешь на живом разговорном английском.

${profileSummary}

МОИ ПОСЛЕДНИЕ ПОСТЫ:
${myFeedText}

КОНТЕКСТ РЫНКА:
${marketFeedText}

${isPlaceholder ? '' : `ДОПОЛНИТЕЛЬНЫЕ ДАННЫЕ:\n${inp}`}

${HUMAN_WRITING_RULES}

ВЫДАЙ (разделяй через ---):
1. ЛИДЕР И АУТСАЙДЕР (на русском, с цифрами).
---
2. ПОЧЕМУ ТАК ВЫШЛО: 3 причины (на русском).
---
3. ЧТО ДЕЛАТЬ ЗАВТРА (на русском) + 1 ГОТОВЫЙ ПОСТ НА АНГЛИЙСКОМ.`;
  }

  // POST-MORTEM
  if (botId === 'post-mortem' || /post-mortem|провалившегося|вирусного|разложи пост/i.test(sp)) {
    const isPlaceholder = /вставь текст конкретного поста|запусти без текста/i.test(inp);
    const sampleFallback = myTweets.length
      ? `ВОЗЬМИ МОЙ САМЫЙ СИЛЬНЫЙ И САМЫЙ СЛАБЫЙ ПОСТ ИЗ ЭТИХ:\n${myFeedText}`
      : marketFeedText;

    return `Ты — Post-Mortem. Разбор делаешь по-русски, а 2 переписанных варианта поста — СТРОГО НА ЖИВОМ РАЗГОВОРНОМ АНГЛИЙСКОМ.

${profileSummary}

МОЙ СТИЛЬ:
${myFeedText}

${isPlaceholder ? sampleFallback : `ПОСТ НА РАЗБОР:\n${inp}`}

${HUMAN_WRITING_RULES}

ВЫДАЙ (разделяй через ---):
1. АНАТОМИЯ + ГЛАВНАЯ ОШИБКА / УСИЛИТЕЛЬ (на русском).
---
2. [только чистый переписанный пост 1 на casual English]
---
3. [только чистый переписанный пост 2 на casual English]`;
  }

  // SPONSORSHIP HUNTER
  if (botId === 'sponsorship-hunter' || /sponsorship|бренд|питчи/i.test(sp)) {
    const isPlaceholder = /\[название и что делают\]|подбери 3 актуальных/i.test(inp);
    return `Ты — Sponsorship Hunter. Пишешь короткие живые питчи на разговорном английском для AI/SaaS продуктов (без преувеличения цифр).

${profileSummary}

МОИ ПОСЛЕДНИЕ ПОСТЫ:
${myFeedText}

ТРЕНДОВЫЕ ПРОДУКТЫ В ЛЕНТЕ:
${marketFeedText}
${hnText}

${isPlaceholder ? 'Выбери 3 актуальных AI/dev/SaaS продукта из ленты выше и напиши под каждый короткий питч.' : `ВВОДНЫЕ:\n${inp}`}

${HUMAN_WRITING_RULES}

Разделяй питчи через ---. Все питчи 100% на живом разговорном английском, 4–6 строк.`;
  }

  // INVOICE CHASER
  if (botId === 'invoice-chaser' || /invoice|инвойс|оплат/i.test(sp)) {
    return `Ты — Invoice Chaser. Напиши 3 коротких письма/DM об оплате на живом деловом английском (раздели через ---): Soft nudge / Clear follow-up / Final notice.

ВВОДНЫЕ:
${inp}

${HUMAN_WRITING_RULES}`;
  }

  // ОСТАЛЬНЫЕ
  return `${systemPrompt}

${profileSummary}

МОИ ПОСЛЕДНИЕ ПОСТЫ (эталон английского голоса):
${myFeedText}

СВЕЖАЯ ЛЕНТА В НИШЕ:
${marketFeedText}

СВЕЖИЕ ТЕМЫ С HACKER NEWS:
${hnText}

${HUMAN_WRITING_RULES}

ПОМНИ: все готовые посты, хуки и реплаи пиши СТРОГО НА ЖИВОМ РАЗГОВОРНОМ АНГЛИЙСКОМ! Разделяй готовые посты/блоки через ---.

ЗАДАЧА:
${inp}`;
}

async function runReplyRadarBatch(input = '', offset = 0) {
  const callAi = typeof callGeminiWithFallback === 'function' ? callGeminiWithFallback : callGemini;
  const repliedSet = new Set(state.repliedIds || []);
  const cacheById = new Map((state.latestTweetsCache || []).map((t) => [String(t.id), t]));

  const calcAge = (d) => {
    const ts = d ? Date.parse(d) || 0 : 0;
    const h = ts ? Math.max(0, (Date.now() - ts) / 3600000) : 999;
    return h >= 900 ? 'recent' : h < 1 ? `${Math.max(1, Math.round(h * 60))}m ago` : h < 48 ? `${Math.round(h)}h ago` : `${Math.round(h / 24)}d ago`;
  };

  // Берем посты из кэша (или из текста), всегда с актуальным возрастом и без уже отвеченных!
  let sourceTweets = sortTweetsNewestFirst((state.latestTweetsCache || []).filter(isValidExternalTweet));

  // Если пользователь вставил вручную ссылки/текст не из кэша
  const inputChunks = input
    .split(/\n(?=\d+\)\s+@)/)
    .map((s) => s.trim())
    .filter((s) => /^\d+\)\s+@/.test(s) && /\/status\/\d+/.test(s));

  let items = [];
  if (inputChunks.length && !/Свежие посты из X Radar/i.test(input)) {
    items = inputChunks
      .map((raw) => {
        const id = raw.match(/\/status\/(\d+)/)?.[1] || '';
        const cached = cacheById.get(id);
        if (repliedSet.has(id)) return null;
        if (cached) {
          return `${raw.split('\n')[0].replace(/\[.*?\]/, `[${calcAge(cached.createdAt)} | ❤️${cached.likes || 0}]`)}\n"${cached.text}"\nСсылка: ${cached.url}`;
        }
        return raw;
      })
      .filter(Boolean);
  } else {
    items = sourceTweets.map(
      (t, idx) =>
        `${idx + 1}) ${t.author} [${calcAge(t.createdAt)} | ❤️${t.likes || 0} | 👥${t.authorFollowers || 0}]: "${t.text}"\nСсылка: ${t.url}`
    );
  }

  const safeOffset = Math.max(0, Number(offset) || 0);
  const batch = items.slice(safeOffset, safeOffset + 20);
  if (!batch.length) return 'Все доступные посты уже обработаны или отмечены как отвеченные. Нажми «Обновить ленту».';

  const myVoice =
    (state.myTweetsCache || []).slice(0, 4).map((t) => `- "${t.text}"`).join('\n') ||
    '- "$0 mrr. 209 followers. building with code & ai 1h a day in public."';

  // Делим 20 постов на 2 быстрые параллельные пачки по 10 — никогда не теряет ссылки и номера
  const subChunks = [];
  for (let i = 0; i < batch.length; i += 10) subChunks.push(batch.slice(i, i + 10));

  const outParts = await Promise.all(
    subChunks.map(async (group) => {
      const prompt = `Ты пишешь живые реплаи в X от лица инди-билдера (строит AI/SaaS проекты с нуля по 1 часу в день, стиль lowercase).
Напиши по 2 ответа (A и B) НА КАЖДЫЙ пост ниже (сохраняй точный номер из начала строки, точный возраст [..ago] и точную ссылку!).

МОЙ ЖИВОЙ СТИЛЬ:
${myVoice}

ОБРАЗЕЦ:
- A (в стиле @Denche2005 — конкретный шрам, личный факт или короткая практика, 6–15 слов).
- B (в стиле @MaximLevoshin — острый короткий вывод, ирония или неожиданный угол без воды, 5–13 слов).

ЗАПРЕЩЕНО:
- Никаких ботовых комплиментов ("clean setup", "love seeing this", "great point", "completely true", "respect the grind", "noticed the same thing", "listening, go on").
- Никаких вопросов-анкет ("does it work well with multiple displays?").
- Без "lol", "haha", "—", #хештегов и эмодзи. Пиши с маленькой буквы как с телефона.

ПЛОХО:
A: clean app setup, love seeing this style of dev
B: does it work well with multiple display setups?

ХОРОШО:
A: tried locking into one topic for 30 days and my reach finally moved
B: most people pick 5 niches because they run out of ideas on day 10

ПОСТЫ:
${group.join('\n\n')}

ФОРМАТ (обязательно ставь --- между каждым постом):
[номер]) @[автор] ([точный возраст]) — [точная ссылка /status/...]
A: [живой короткий реплай]
B: [острый короткий реплай]
---`;

      const { text } = await callAi({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.75, maxOutputTokens: 4096 }
      });

      return text
        .replace(/(^|\n)(A:|B:)\s*(.+)/gm, (_, nl, p, body) =>
          `${nl}${p} ${body
            .replace(/\b(lol|haha+|lmao|rofl)\b[,.!?]*\s*/gi, '')
            .replace(/[\u{1F300}-\u{1FAFF}]/gu, '')
            .replace(/\s*—\s*/g, ' - ')
            .trim()}`
        )
        .trim();
    })
  );

  return outParts.join('\n\n---\n\n');
}

app.post('/api/mark-replied', async (req, res) => {
  const id = String(req.body?.id || '').trim();
  if (id) {
    state.repliedIds = [...new Set([...(state.repliedIds || []), id])];
    state.latestTweetsCache = (state.latestTweetsCache || []).filter((t) => String(t.id) !== id);
    await saveState();
  }
  res.json({
    status: 'ok',
    repliedCount: (state.repliedIds || []).length,
    tweets: sortTweetsNewestFirst(state.latestTweetsCache.filter(isValidExternalTweet))
  });
});

app.post('/api/run-bot', async (req, res) => {
  try {
    const { botId = '', systemPrompt = '', input = '', images = [], offset = 0 } = req.body || {};

    // Перехватываем Reply Radar ДО buildPerBotPrompt — больше никакой ошибки "chunk is not defined"
    if (botId === 'reply-radar' || /reply|репла/i.test(systemPrompt)) {
      const text = await runReplyRadarBatch(input, offset);
      return res.json({ status: 'ok', model: 'reply-batch', text });
    }

    const finalPrompt = await buildPerBotPrompt(botId, systemPrompt, input, offset);
    const parts = [{ text: finalPrompt }];
    if (Array.isArray(images)) {
      images.slice(0, 4).forEach((img) => {
        if (img?.data && img?.mimeType) parts.push({ inlineData: { mimeType: img.mimeType, data: img.data } });
      });
    }

    const callAi = typeof callGeminiWithFallback === 'function' ? callGeminiWithFallback : callGemini;
    const { model, text } = await callAi({
      contents: [{ role: 'user', parts }],
      generationConfig: { temperature: 0.75, maxOutputTokens: 8192 }
    });
    res.json({ status: 'ok', model, text });
  } catch (err) {
    res.status(500).json({ status: 'error', error: err.message });
  }
});


// ==========================================
// 7. ПЕРЕВОДЧИК
// ==========================================
app.post('/api/translate', async (req, res) => {
  try {
    const { target = 'ru', blocks = [], text = '' } = req.body || {};

   if (target === 'ru' && Array.isArray(blocks) && blocks.length > 0) {
      const TRANSLATE_BATCH_SIZE = 25;
      const chunks = [];
      for (let i = 0; i < blocks.length; i += TRANSLATE_BATCH_SIZE) {
        chunks.push(blocks.slice(i, i + TRANSLATE_BATCH_SIZE));
      }

      const translateChunk = async (chunk) => {
        const prompt = `Переведи каждый блок из массива ниже на живой, понятный русский язык, чтобы автор сразу понял смысл всех постов, хуков и реплаев (A и B).
Если блок уже по-русски — оставь или слегка проясни.
Верни СТРОГО JSON вида {"translations": ["перевод 0", "перевод 1", ...]} ровно с тем же количеством элементов (${chunk.length}).

МАССИВ БЛОКОВ:
${JSON.stringify(chunk)}`;

        const { text: raw } = await callGeminiWithFallback({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.2, maxOutputTokens: 8192 }
        });

        const parsed = safeParseJson(raw);
        const list = Array.isArray(parsed.translations) ? parsed.translations : [];
        return chunk.map((_, idx) => String(list[idx] || '').trim());
      };

      const alignedAll = [];
      for (let i = 0; i < chunks.length; i += 2) {
        const pair = chunks.slice(i, i + 2);
        const settled = await Promise.all(pair.map((c) => translateChunk(c)));
        for (const resArr of settled) alignedAll.push(...resArr);
      }

      return res.json({ status: 'ok', translations: alignedAll });
    }

    if (target === 'en_x') {
      const prompt = `Ты — редактор живого разговорного английского для X (Twitter).
Переведи мысль пользователя ниже на естественный, живой, разговорный английский (как пишет молодой инди-билдер в build-in-public: простые слова, сокращения типа don't/honestly/kinda, без официоза, без ИИ-штампов, без lol/haha, без длинных тире "—" и без хештегов).

Дай 2 готовых варианта (раздели через ---):
1) Casual (живой разговорный в lowercase, как личный пост)
2) Punchy (короче и острее для максимальных охватов)

ТЕКСТ ПОЛЬЗОВАТЕЛЯ:
${text}`;

      const { text: translated } = await callGeminiWithFallback({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.65, maxOutputTokens: 2048 }
      });
      return res.json({ status: 'ok', text: translated });
    }

    const prompt = `Переведи этот текст/пост из X на естественный русский язык, точно передав смысл и инди/tech сленг (MRR, shipped, cooked и т.д.):

${text}`;

    const { text: translated } = await callGeminiWithFallback({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.2, maxOutputTokens: 2048 }
    });
    return res.json({ status: 'ok', text: translated });
  } catch (err) {
    res.status(500).json({ status: 'error', error: err.message });
  }
});

// ==========================================
// 8. ОСТАЛЬНЫЕ HTTP РОУТЫ + КАНДИДАТЫ В ПРЕДЛОЖКУ
// ==========================================
app.post('/api/scan-now', async (req, res) => {
  await fetchTweetsFromProvider(true);
  res.json({
    status: 'ok',
    accounts: state.trackedAccounts,
    risingAccounts: state.risingAccounts,
    tweets: sortTweetsNewestFirst(state.latestTweetsCache.filter(isValidExternalTweet)),
    drafts: state.autoDraftsCache
  });
});

app.post('/api/discover-now', async (req, res) => {
  const { mode = 'suggest', query = '' } = req.body || {};
  const result = await discoverRisingAccounts(state.latestTweetsCache, {
    autoAdd: mode === 'auto_add',
    maxAutoAdd: mode === 'auto_add' ? 4 : 0,
    customQuery: query
  });
  await saveState();
  res.json({
    status: 'ok',
    added: result.added,
    candidates: result.candidates,
    accounts: state.trackedAccounts,
    risingAccounts: state.risingAccounts
  });
});

app.post('/api/candidates/accept', async (req, res) => {
  const clean = String(req.body?.handle || '').replace('@', '').trim();
  if (!clean) return res.status(400).json({ status: 'error', error: 'Не указан handle' });

  const candidate = state.discoveredCandidates.find((c) => c.handle.toLowerCase() === clean.toLowerCase());
  state.trackedAccounts = cleanTrackedList([...state.trackedAccounts, clean]);
  state.discoveredCandidates = state.discoveredCandidates.filter((c) => c.handle.toLowerCase() !== clean.toLowerCase());
  state.risingAccounts.push({
    handle: clean,
    reason: candidate?.reason || 'Добавлен из предложки вручную',
    addedAt: new Date().toISOString()
  });

  // Сразу подтянем его посты в кэш
  try {
    const { tweets } = await fetchUserTweets(clean);
    const valid = tweets.filter(isValidExternalTweet);
    if (valid.length) {
      const uniq = new Map(state.latestTweetsCache.map((t) => [t.id, t]));
      for (const t of valid) uniq.set(t.id, t);
      state.latestTweetsCache = sortTweetsNewestFirst([...uniq.values()]).slice(0, 120);
    }
  } catch {
    // ок
  }

  await saveState();
  res.json({
    status: 'ok',
    accounts: state.trackedAccounts,
    candidates: state.discoveredCandidates,
    tweets: state.latestTweetsCache
  });
});

app.post('/api/candidates/dismiss', async (req, res) => {
  const clean = String(req.body?.handle || '').replace('@', '').trim();
  if (!clean) return res.status(400).json({ status: 'error', error: 'Не указан handle' });

  state.discoveredCandidates = state.discoveredCandidates.filter((c) => c.handle.toLowerCase() !== clean.toLowerCase());
  state.dismissedAccounts.push(clean);
  await saveState();
  res.json({
    status: 'ok',
    candidates: state.discoveredCandidates
  });
});

app.get('/api/tweets', (req, res) => {
  res.json({
    accounts: state.trackedAccounts,
    risingAccounts: state.risingAccounts,
    candidates: state.discoveredCandidates,
    tweets: sortTweetsNewestFirst(state.latestTweetsCache.filter(isValidExternalTweet)),
    drafts: state.autoDraftsCache,
    logs: state.agentLogs
  });
});

app.post('/api/accounts', async (req, res) => {
  const { accounts } = req.body;
  if (Array.isArray(accounts)) {
    const prevSet = new Set(state.trackedAccounts.map((a) => a.toLowerCase()));
    state.trackedAccounts = cleanTrackedList(accounts);
    const newlyAdded = state.trackedAccounts.filter((a) => !prevSet.has(a.toLowerCase()));

    // Сразу качаем посты только что добавленного человека (за ~1 сек)
    if (newlyAdded.length) {
      const extra = await Promise.allSettled(
        newlyAdded.map(async (u) => (await fetchUserTweets(u)).tweets.filter(isValidExternalTweet))
      );
      const uniq = new Map();
      state.latestTweetsCache.filter(isValidExternalTweet).forEach((t) => uniq.set(t.id, t));
      extra.forEach((r) => {
        if (r.status === 'fulfilled') r.value.forEach((t) => uniq.set(t.id, t));
      });
      state.latestTweetsCache = sortTweetsNewestFirst([...uniq.values()]).slice(0, 140);
    }

    await saveState();
  }
  res.json({
    status: 'updated',
    accounts: state.trackedAccounts,
    tweets: sortTweetsNewestFirst(state.latestTweetsCache.filter(isValidExternalTweet))
  });
});

await loadState();
app.listen(3001, () => {
  console.log(`ODIN Radar запущен на http://localhost:3001 | Профиль стиля: @${MAIN_ACCOUNT}`);
  fetchTweetsFromProvider(true);
});