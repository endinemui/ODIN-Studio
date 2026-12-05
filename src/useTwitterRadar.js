import { useState, useEffect } from 'react';

const BACKEND_URL = 'http://localhost:3001';

function getAgeHours(createdAt) {
  if (!createdAt) return 999;
  const ts = Date.parse(createdAt);
  if (Number.isNaN(ts)) return 999;
  return Math.max(0, (Date.now() - ts) / 3600000);
}

function formatAgeLabel(createdAt) {
  const h = getAgeHours(createdAt);
  if (h >= 900) return 'recent';
  if (h < 1) return `${Math.max(1, Math.round(h * 60))}m ago`;
  if (h < 48) return `${Math.round(h)}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

export function useTwitterRadar(setInputs, setOutputs) {
  const [radarTweets, setRadarTweets] = useState([]);
  const [trackedList, setTrackedList] = useState('');
  const [candidates, setCandidates] = useState([]);
  const [isScanning, setIsScanning] = useState(false);
  const [isDiscovering, setIsDiscovering] = useState(false);

  const syncWithBackend = (data) => {
    if (!data) return;
    if (Array.isArray(data.tweets)) setRadarTweets(data.tweets);
    if (Array.isArray(data.accounts)) setTrackedList(data.accounts.join(', '));
    if (Array.isArray(data.candidates)) setCandidates(data.candidates);

    // Подставляем готовые ночные/фоновые черновики прямо в окно вывода ботов
    if (data.drafts && setOutputs) {
      setOutputs((prev) => ({
        ...prev,
        ...(data.drafts['reply-radar'] ? { 'reply-radar': data.drafts['reply-radar'] } : {}),
        ...(data.drafts['researcher'] ? { researcher: data.drafts['researcher'] } : {})
      }));
    }
  };

  useEffect(() => {
    fetch(`${BACKEND_URL}/api/tweets`)
      .then((res) => res.json())
      .then(syncWithBackend)
      .catch(() => console.warn('Бэкенд ODIN Radar не запущен'));
  }, []);

  const triggerScanNow = async () => {
    setIsScanning(true);
    try {
      const res = await fetch(`${BACKEND_URL}/api/scan-now`, { method: 'POST' });
      const data = await res.json();
      syncWithBackend(data);
    } finally {
      setIsScanning(false);
    }
  };

  const triggerDiscoverNow = async (query = '') => {
    setIsDiscovering(true);
    try {
      const res = await fetch(`${BACKEND_URL}/api/discover-now`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'suggest', query: query.trim() })
      });
      const data = await res.json();
      syncWithBackend(data);
      return data;
    } finally {
      setIsDiscovering(false);
    }
  };

  const acceptCandidate = async (handle) => {
    const res = await fetch(`${BACKEND_URL}/api/candidates/accept`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ handle })
    });
    const data = await res.json();
    syncWithBackend(data);
  };

  const dismissCandidate = async (handle) => {
    const res = await fetch(`${BACKEND_URL}/api/candidates/dismiss`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ handle })
    });
    const data = await res.json();
    syncWithBackend(data);
  };

  const updateTrackedAccounts = async (rawString) => {
    const accounts = rawString
      .split(',')
      .map((s) => s.replace('@', '').trim())
      .filter(Boolean);
    const res = await fetch(`${BACKEND_URL}/api/accounts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accounts })
    });
    const data = await res.json();
    if (Array.isArray(data.accounts)) {
      setTrackedList(data.accounts.join(', '));
    } else {
      setTrackedList(accounts.join(', '));
    }
  };

  const injectTweetsToBot = (botId, mode = 'all') => {
    if (!radarTweets.length) return;

    let list = radarTweets;
    if (mode === 'fresh24') {
      const fresh = radarTweets.filter((t) => getAgeHours(t.createdAt) <= 24);
      list = fresh.length ? fresh : radarTweets;
    } else if (mode === 'niche') {
      const niche = radarTweets.filter((t) => t.isDiscovery || t.via === '🔍 Niche Scan');
      list = niche.length ? niche : radarTweets;
    }

    const formatted = list
      .map((t, idx) => {
        const age = formatAgeLabel(t.createdAt);
        const fol = t.authorFollowers ? ` | 👥${t.authorFollowers}` : '';
        const src = t.isDiscovery || t.via === '🔍 Niche Scan' ? ' | 🔍 Niche' : '';
        return `${idx + 1}) ${t.author} [${age} | ❤️${t.likes || 0}${fol}${src}]:\n"${t.text}"\nСсылка: ${t.url}`;
      })
      .join('\n\n');

    setInputs((prev) => ({
      ...prev,
      [botId]: `Свежие посты из X Radar (${list.length} шт.) для анализа:\n\n${formatted}`
    }));
  };

  return {
    radarTweets,
    trackedList,
    setTrackedList,
    candidates,
    isScanning,
    isDiscovering,
    triggerScanNow,
    triggerDiscoverNow,
    acceptCandidate,
    dismissCandidate,
    updateTrackedAccounts,
    injectTweetsToBot
  };
}