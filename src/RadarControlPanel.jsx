import React, { useState } from 'react';
import { Radio, RefreshCw, Download, Users, Check } from 'lucide-react';

export function RadarControlPanel({
  activeBotId,
  radarTweets,
  trackedList,
  setTrackedList,
  isScanning,
  triggerScanNow,
  updateTrackedAccounts,
  injectTweetsToBot
}) {
  const [savedNotice, setSavedNotice] = useState(false);

  // Показываем панель только для ботов, которым нужен парсинг ленты X
  if (!['reply-radar', 'researcher'].includes(activeBotId)) {
    return null;
  }

  const handleSaveAccounts = async () => {
    await updateTrackedAccounts(trackedList);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div className="mb-3 p-3 bg-slate-950/90 border border-slate-800 rounded-xl space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-amber-400 flex items-center gap-1.5">
          <Radio className="w-3.5 h-3.5 animate-pulse" />
          X Live Radar (Авто-мониторинг)
        </span>
        <span className="text-[11px] text-slate-500">
          В кэше: {radarTweets.length} свежих постов
        </span>
      </div>

      {/* Поле редактирования отслеживаемых аккаунтов */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Users className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
          <input
            type="text"
            value={trackedList}
            onChange={(e) => setTrackedList(e.target.value)}
            placeholder="karpathy, levelsio, rauchg"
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

      {/* Кнопки сканирования и вставки в промпт */}
      <div className="flex gap-2 pt-0.5">
        <button
          onClick={triggerScanNow}
          disabled={isScanning}
          className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-xs text-slate-200 rounded-lg border border-slate-700 transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin text-amber-400' : ''}`} />
          <span>{isScanning ? 'Сканирую X...' : 'Обновить ленту сейчас'}</span>
        </button>

        <button
          onClick={() => injectTweetsToBot(activeBotId)}
          disabled={!radarTweets.length}
          className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 bg-amber-600/20 hover:bg-amber-600/30 disabled:opacity-40 text-xs text-amber-300 border border-amber-500/40 rounded-lg transition font-medium"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Загрузить в бота ({radarTweets.length})</span>
        </button>
      </div>
    </div>
  );
}
