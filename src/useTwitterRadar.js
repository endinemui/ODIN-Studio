import { useState, useEffect } from 'react';

const BACKEND_URL = 'http://localhost:3001';

export function useTwitterRadar(setInputs, setOutputs) {
  const [radarTweets, setRadarTweets] = useState([]);
  const [trackedList, setTrackedList] = useState('');
  const [isScanning, setIsScanning] = useState(false);

  const syncWithBackend = (data) => {
    if (data.tweets) setRadarTweets(data.tweets);
    if (data.accounts) setTrackedList(data.accounts.join(', '));
    
    // Подставляем готовые ночные/фоновые черновики прямо в окно вывода ботов
    if (data.drafts && setOutputs) {
      setOutputs(prev => ({
        ...prev,
        ...(data.drafts['reply-radar'] ? { 'reply-radar': data.drafts['reply-radar'] } : {}),
        ...(data.drafts['researcher'] ? { 'researcher': data.drafts['researcher'] } : {})
      }));
    }
  };

  useEffect(() => {
    fetch(`${BACKEND_URL}/api/tweets`)
      .then(res => res.json())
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

  const updateTrackedAccounts = async (rawString) => {
    const accounts = rawString.split(',').map(s => s.trim()).filter(Boolean);
    await fetch(`${BACKEND_URL}/api/accounts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accounts })
    });
    setTrackedList(accounts.join(', '));
  };

  const injectTweetsToBot = (botId) => {
    if (!radarTweets.length) return;
    const formatted = radarTweets
      .map((t, idx) => `${idx + 1}) ${t.author} (❤️ ${t.likes}):\n"${t.text}"\nСсылка: ${t.url}`)
      .join('\n\n');

    setInputs(prev => ({
      ...prev,
      [botId]: `Свежие посты из X Radar для анализа:\n\n${formatted}`
    }));
  };

  return {
    radarTweets,
    trackedList,
    setTrackedList,
    isScanning,
    triggerScanNow,
    updateTrackedAccounts,
    injectTweetsToBot
  };
}
