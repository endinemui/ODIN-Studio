import React, { useState } from 'react';
import {
  Radio,
  RefreshCw,
  Download,
  Users,
  Check,
  UserPlus,
  Sparkles,
  X,
  ExternalLink,
  Search,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

function isWithin24h(createdAt) {
  if (!createdAt) return false;
  const ts = Date.parse(createdAt);
  if (Number.isNaN(ts)) return false;
  return (Date.now() - ts) / 3600000 <= 24;
}

export function RadarControlPanel({
  activeBotId,
  radarTweets = [],
  trackedList,
  setTrackedList,
  candidates = [],
  isScanning,
  isDiscovering,
  triggerScanNow,
  triggerDiscoverNow,
  acceptCandidate,
  dismissCandidate,
  updateTrackedAccounts,
  injectTweetsToBot
}) {
  const [savedNotice, setSavedNotice] = useState(false);
  const [showCandidates, setShowCandidates] = useState(false);
  const [customQuery, setCustomQuery] = useState('');
  const [busyHandle, setBusyHandle] = useState(null);

  // Показываем панель только для ботов, которым нужен парсинг ленты X
  if (!['reply-radar', 'researcher'].includes(activeBotId)) {
    return null;
  }

  const fresh24Count = radarTweets.filter((t) => isWithin24h(t.createdAt)).length;
  const nicheCount = radarTweets.filter((t) => t.isDiscovery || t.via === '🔍 Niche Scan').length;

  const handleSaveAccounts = async () => {
    await updateTrackedAccounts(trackedList);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleDiscoverClick = async (query = '') => {
    setShowCandidates(true);
    await triggerDiscoverNow(query);
  };

  const handleAccept = async (handle) => {
    setBusyHandle(handle);
    try {
      await acceptCandidate(handle);
    } finally {
      setBusyHandle(null);
    }
  };

  const handleDismiss = async (handle) => {
    setBusyHandle(handle);
    try {
      await dismissCandidate(handle);
    } finally {
      setBusyHandle(null);
    }
  };

  return (
    <div className="mb-3 p-3 bg-slate-950/90 border border-slate-800 rounded-xl space-y-2.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs font-semibold text-amber-400 flex items-center gap-1.5">
          <Radio className="w-3.5 h-3.5 animate-pulse" />
          X Live Radar (Авто-мониторинг)
        </span>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-slate-500">
            Кэш: {radarTweets.length} (до 24ч: {fresh24Count})
          </span>
          <button
            onClick={() => setShowCandidates((v) => !v)}
            className={`text-[11px] px-2 py-0.5 rounded-md border transition flex items-center gap-1 ${
              candidates.length > 0
                ? 'bg-emerald-950/60 border-emerald-700/60 text-emerald-300 hover:border-emerald-400'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>Предложка ({candidates.length})</span>
            {showCandidates ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>
      </div>

      {/* Поле редактирования отслеживаемых аккаунтов */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Users className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
          <input
            type="text"
            value={trackedList}
            onChange={(e) => setTrackedList(e.target.value)}
            placeholder="Denche2005, levelsio, rauchg"
            className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-8 pr-2 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-amber-500 font-mono"
          />
        </div>
        <button
          onClick={handleSaveAccounts}
          className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 rounded-lg border border-slate-700 transition flex items-center gap-1"
        >
          {savedNotice ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : 'Сохранить'}
        </button>
      </div>

      {/* Кнопки сканирования, поиска авторов и загрузки в бота */}
      <div className="flex gap-1.5 flex-wrap pt-0.5">
        <button
          onClick={triggerScanNow}
          disabled={isScanning}
          className="flex-1 min-w-[130px] flex items-center justify-center gap-1.5 py-1.5 px-2.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-xs text-slate-200 rounded-lg border border-slate-700 transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin text-amber-400' : ''}`} />
          <span>{isScanning ? 'Сканирую...' : 'Обновить ленту'}</span>
        </button>

        <button
          onClick={() => handleDiscoverClick(customQuery)}
          disabled={isDiscovering}
          className="flex items-center justify-center gap-1.5 py-1.5 px-2.5 bg-cyan-950/60 hover:bg-cyan-900/60 disabled:opacity-50 text-xs text-cyan-300 border border-cyan-700/50 rounded-lg transition"
          title="Найти новых активных авторов в нише (не добавляя автоматически)"
        >
          {isDiscovering ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <UserPlus className="w-3.5 h-3.5" />
          )}
          <span>{isDiscovering ? 'Ищу...' : 'Найти авторов'}</span>
        </button>

        <button
          onClick={() => injectTweetsToBot(activeBotId, 'fresh24')}
          disabled={!radarTweets.length}
          className="flex items-center justify-center gap-1.5 py-1.5 px-2.5 bg-amber-600/20 hover:bg-amber-600/30 disabled:opacity-40 text-xs text-amber-300 border border-amber-500/40 rounded-lg transition font-medium"
          title="Загрузить только посты за последние 24 часа"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Свежие 24ч ({fresh24Count || radarTweets.length})</span>
        </button>

        {nicheCount > 0 && (
          <button
            onClick={() => injectTweetsToBot(activeBotId, 'niche')}
            className="flex items-center justify-center gap-1 py-1.5 px-2.5 bg-emerald-950/60 hover:bg-emerald-900/60 text-xs text-emerald-300 border border-emerald-700/50 rounded-lg transition"
            title="Посты новых людей из поиска по нише (вне твоего списка)"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Новые ({nicheCount})</span>
          </button>
        )}

        <button
          onClick={() => injectTweetsToBot(activeBotId, 'all')}
          disabled={!radarTweets.length}
          className="flex items-center justify-center gap-1 py-1.5 px-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-xs text-slate-300 border border-slate-700 rounded-lg transition"
          title="Загрузить вообще все посты из кэша"
        >
          <span>Все ({radarTweets.length})</span>
        </button>
      </div>

      {/* Выдвижной блок «Предложка новых авторов» */}
      {showCandidates && (
        <div className="pt-2 border-t border-slate-800/80 space-y-2">
          <div className="flex gap-1.5">
            <div className="relative flex-1">
              <Search className="w-3 h-3 text-slate-500 absolute left-2.5 top-2" />
              <input
                type="text"
                value={customQuery}
                onChange={(e) => setCustomQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleDiscoverClick(customQuery)}
                placeholder='Ключ для поиска (опц.): напр. "vibe coding" OR "mrr"'
                className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-7 pr-2 py-1 text-[11px] text-slate-200 placeholder-slate-600 focus:outline-none focus:border-cyan-500"
              />
            </div>
            <button
              onClick={() => handleDiscoverClick(customQuery)}
              disabled={isDiscovering}
              className="px-2.5 py-1 bg-cyan-950/70 hover:bg-cyan-900/70 border border-cyan-700/50 text-[11px] text-cyan-200 rounded-lg transition"
            >
              Искать
            </button>
          </div>

          {isDiscovering ? (
            <div className="text-xs text-slate-400 py-3 text-center">
              Сканирую ветки, подписки и поиск X — отбираю живых инди-билдеров...
            </div>
          ) : candidates.length === 0 ? (
            <div className="text-[11px] text-slate-500 py-2 text-center">
              Кандидатов пока нет. Нажми «Найти авторов» или впиши тему в поиск выше.
            </div>
          ) : (
            <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
              {candidates.map((c) => (
                <div
                  key={c.handle}
                  className="bg-slate-900/90 border border-slate-800 rounded-lg p-2 flex items-start justify-between gap-2"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <a
                        href={`https://x.com/${c.handle}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 flex items-center gap-1"
                      >
                        <span>@{c.handle}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      {c.followers > 0 && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                          {c.followers.toLocaleString()} подп.
                        </span>
                      )}
                    </div>
                    {c.reason && <div className="text-[11px] text-amber-300/90 leading-snug">{c.reason}</div>}
                    {c.sampleText && (
                      <div className="text-[11px] text-slate-400 line-clamp-2 leading-snug">
                        «{c.sampleText}»
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col gap-1 shrink-0">
                    <button
                      onClick={() => handleAccept(c.handle)}
                      disabled={busyHandle === c.handle}
                      className="px-2 py-1 bg-emerald-950/70 hover:bg-emerald-900/70 border border-emerald-700/60 text-[11px] text-emerald-300 rounded-md transition"
                    >
                      {busyHandle === c.handle ? '...' : '+ В радар'}
                    </button>
                    <button
                      onClick={() => handleDismiss(c.handle)}
                      disabled={busyHandle === c.handle}
                      className="px-2 py-0.5 bg-slate-950 hover:bg-red-950/50 border border-slate-800 text-[10px] text-slate-400 hover:text-red-300 rounded-md transition flex items-center justify-center gap-0.5"
                    >
                      <X className="w-2.5 h-2.5" />
                      <span>Скрыть</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}