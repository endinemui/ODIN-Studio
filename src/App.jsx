import React, { useState, useEffect, useRef } from 'react';
import {
  Bot, Terminal, Play, Settings, RefreshCw, Copy, Check,
  Search, Newspaper, Flame, MessageSquare, BarChart2,
  FileText, DollarSign, CreditCard, Compass, Cpu,
  Sparkles, Code, GitBranch, ExternalLink, Languages, X,
  PenTool, Send, Image, Trash2, MessageCircle
} from 'lucide-react';

import { useTwitterRadar } from './useTwitterRadar';
import { RadarControlPanel } from './RadarControlPanel';

const POST_FORMATS = [
  {
    label: '📍 Build in Public',
    tag: '[Формат: Build in Public — честный отчёт за сегодня: что сделал за 1 час, что сломалось, без пафоса]'
  },
  {
    label: '🔥 Острый тейк',
    tag: '[Формат: Острый тейк / непопулярное мнение, которое цепляет и вызывает дискуссию в комментах]'
  },
  {
    label: '🛠️ Мини-разбор',
    tag: '[Формат: Практический разбор через > или ->, чтобы люди сохраняли в закладки]'
  },
  {
    label: '⚡ Короткий 1-liner',
    tag: '[Формат: Ультра-короткий пост до 160 символов или вопрос на комменты]'
  },
  {
    label: '✨ Черновик → Живой EN',
    tag: '[Формат: Перепиши мой черновик в 4 живых разговорных английских варианта, строго сохраняя смысл]'
  }
];

const BOTS_CONFIG = [
  {
    id: 'post-studio',
    name: 'Post Studio (Свои посты)',
    icon: PenTool,
    category: 'Посты',
    color: 'from-cyan-500 to-emerald-500',
    description: 'Пишешь сырую мысль на русском или кривом английском — получаешь 4 живых поста, готовых для X.',
    systemPrompt: `Ты — Post Studio, личный гострайтер для X. Превращай заметку автора в 4 готовых поста на живом разговорном английском.`,
    defaultInput:
      '[Формат: Build in Public — честный отчёт за сегодня: что сделал за 1 час, что сломалось, без пафоса]\nСегодня 1 час пилил свой проект с AI: застрял на парсере, но в итоге починил и понял одну важную вещь...'
  },
  {
    id: 'dialog-helper',
    name: 'Dialog Helper (Скрины)',
    icon: MessageCircle,
    category: 'Диалоги',
    color: 'from-violet-500 to-cyan-500',
    description: 'Скидывай скриншот ветки/ответа (Ctrl+V) или переписку текстом — переведёт и предложит 3 живых ответа.',
    systemPrompt: `Ты — Dialog Helper. Проанализируй скриншот или текст переписки из X, переведи последнее сообщение на русский и предложи 3 живых разговорных ответа на английском (без lol/haha).`,
    defaultInput: ''
  },
  {
    id: 'grok',
    name: 'Grok Core',
    icon: Cpu,
    category: 'Оркестрация',
    color: 'from-blue-500 to-cyan-500',
    description: 'Главный ИИ-собеседник. Собирает готовые посты на живом английском из свежих трендов дня.',
    systemPrompt: `Ты — Grok Core, главный оркестратор ODIN Studio. Помогай дорабатывать посты на живом разговорном английском для X и координируй стратегию.`,
    defaultInput: 'Make 3 ready-to-post tweets in casual English about building with AI 1 hour a day from $0 MRR.'
  },
  {
    id: 'researcher',
    name: 'Researcher',
    icon: Search,
    category: 'Данные',
    color: 'from-amber-500 to-orange-500',
    description: 'Ищет посты, которые взлетели за ночь/день в твоей нише, и раскладывает причины их вирусности.',
    systemPrompt: `Ты — Researcher в ODIN Studio. Разбери реальные свежие посты из ленты (на русском) и дай 2 готовые адаптации строго на живом разговорном английском.`,
    defaultInput: 'Нажми «Загрузить в бота» выше или сразу запусти для анализа текущей ленты.'
  },
  {
    id: 'news-radar',
    name: 'News Radar',
    icon: Newspaper,
    category: 'Данные',
    color: 'from-red-500 to-rose-500',
    description: 'Мониторит главные новости в AI и SaaS, сверяет источники и готовит английские посты с разным углом.',
    systemPrompt: `Ты — News Radar в ODIN Studio. Выдели главные инфоповоды дня и подготовь 2 готовых поста на живом разговорном английском.`,
    defaultInput: 'Разбери свежие инфоповоды из ленты X и Hacker News и преврати их в 2 поста на английском.'
  },
  {
    id: 'hook-lab',
    name: 'Hook Lab',
    icon: Flame,
    category: 'Аналитика',
    color: 'from-pink-500 to-rose-400',
    description: 'Разбирает лучшие хуки дня из ленты, превращает идею в 6 английских хуков и 3 готовых поста.',
    systemPrompt: `Ты — Hook Lab. Проанализируй, какие первые строки сейчас пробивают ленту, дай 6 разноплановых хуков и собери 3 готовых поста строго на живом разговорном английском.`,
    defaultInput: 'Идея: Как я перестал писать шаблонный код и начал собирать проекты за 1 час в день с AI-агентами.'
  },
  {
    id: 'reply-radar',
    name: 'Reply Radar',
    icon: MessageSquare,
    category: 'Данные',
    color: 'from-amber-600 to-yellow-500',
    description: 'Находит свежие посты растущих и крупных авторов и дает живые английские реплаи под каждый.',
    systemPrompt: `Ты — Reply Radar. Напиши живые короткие комментарии строго на разговорном английском к самым свежим постам из ленты, без воды и подхалимства.`,
    defaultInput: 'Нажми «Загрузить в бота» выше или сразу запусти для генерации английских реплаев.'
  },
  {
    id: 'analytics-coach',
    name: 'Analytics Coach',
    icon: BarChart2,
    category: 'Аналитика',
    color: 'from-emerald-500 to-teal-500',
    description: 'Разбор метрик последних постов: что дало показы/реплаи, что просело и 1 готовый английский пост.',
    systemPrompt: `Ты — Analytics Coach в ODIN Studio. Разбери метрики постов и дай 1 готовый пост на замену на живом разговорном английском.`,
    defaultInput: 'Разбери статистику моих последних постов из ленты.'
  },
  {
    id: 'post-mortem',
    name: 'Post-Mortem',
    icon: FileText,
    category: 'Аналитика',
    color: 'from-purple-500 to-indigo-500',
    description: 'Глубокий разбор конкретного поста + 2 переписанных варианта на живом разговорном английском.',
    systemPrompt: `Ты — Post-Mortem бот. Разложи пост по полочкам и перепиши его в 2 более сильных варианта на живом разговорном английском.`,
    defaultInput: 'Вставь текст поста или запусти без текста для разбора лучшего и слабого поста из кэша.'
  },
  {
    id: 'sponsorship-hunter',
    name: 'Sponsorship Hunter',
    icon: DollarSign,
    category: 'Монетизация',
    color: 'from-orange-500 to-amber-500',
    description: 'Подбирает актуальные бренды и готовит короткие питчи на разговорном английском для коллаб.',
    systemPrompt: `Ты — Sponsorship Hunter. Сформулируй короткий живой питч на английском (Cold DM или Email) для AI/SaaS бренда.`,
    defaultInput: 'Подбери 3 актуальных AI/SaaS продукта из свежей ленты и напиши под них питчи (или впиши свой бренд).'
  },
  {
    id: 'invoice-chaser',
    name: 'Invoice Chaser',
    icon: CreditCard,
    category: 'Монетизация',
    color: 'from-red-400 to-pink-600',
    description: 'Готовит вежливые, но чёткие напоминания о счетах и оплатах на английском.',
    systemPrompt: `Ты — Invoice Chaser. Составь 3 последовательных фоллоу-апа на живом деловом английском для клиента с задержкой оплаты.`,
    defaultInput: 'Клиент: [название]. Сумма и дата: [детали]. Задержка: [кол-во дней].'
  },
  {
    id: 'growth-strategist',
    name: 'X Growth Strategist',
    icon: Compass,
    category: 'Стратегия',
    color: 'from-teal-400 to-emerald-600',
    description: 'Тактический план роста охватов и подписчиков на ближайшие дни и недели.',
    systemPrompt: `Ты — X Growth Strategist в ODIN Studio. Составь конкретный план роста охватов в нише AI / Vibe Coding / Micro-SaaS: форматы, тайминги и реплаи.`,
    defaultInput: 'Цель: быстрый рост охватов и целевых подписчиков за 1–2 месяца в нише AI / Vibe Coding.'
  }
];

const GEMINI_MODELS = ['gemini-3.6-flash', 'gemini-3.5-flash-lite'];

function splitTextIntoBlocks(text = '') {
  let rawBlocks = text
    .split(/\n\s*---+\s*\n/)
    .map((b) => b.replace(/^(?:---+\s*\n?)+|(?:\n?\s*---+)+$/g, '').trim())
    .filter(Boolean);

  if (rawBlocks.length <= 1 && /\n\d+\)\s+@/.test(text)) {
    rawBlocks = text
      .split(/\n(?=\d+\)\s+@)/)
      .map((b) => b.replace(/^(?:---+\s*\n?)+|(?:\n?\s*---+)+$/g, '').trim())
      .filter((b) => b && !/^\[.+\]$/.test(b));
  }

  return rawBlocks.length ? rawBlocks : text.trim() ? [text.trim()] : [];
}

function cleanLineFormatting(line) {
  return line
    .replace(/^#{1,4}\s*/, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .trim();
}

function FormattedLine({ line, muted = false }) {
  const cleaned = cleanLineFormatting(line);
  if (!cleaned) return <div className="h-2" />;

  const isHeader =
    /^(#{1,4}\s|\d+\.\s[А-ЯA-ZЁ]{3,}|READY POSTS|ГОТОВЫЕ ПОСТЫ|ПЛАН НА СЕГОДНЯ|ХУКИ|Что написали|Вариант \d|\[.+\])/.test(
      line.trim()
    );

  const parts = cleaned.split(/(https?:\/\/[^\s)]+)/g);

  return (
    <div
      className={
        muted
          ? 'text-slate-400 text-xs leading-relaxed'
          : isHeader
            ? 'text-cyan-300 font-semibold text-sm mt-2 first:mt-0'
            : 'text-slate-200 text-sm leading-relaxed'
      }
    >
      {parts.map((part, idx) =>
        /^https?:\/\//.test(part) ? (
          <a
            key={idx}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-cyan-400 hover:text-cyan-300 underline underline-offset-2 break-all"
          >
            <span>{part}</span>
            <ExternalLink className="w-3 h-3 shrink-0" />
          </a>
        ) : (
          <span key={idx}>{part}</span>
        )
      )}
    </div>
  );
}

function OutputBlocks({ text, translatedBlocks, viewMode, copiedId, onCopy }) {
  const rawBlocks = splitTextIntoBlocks(text);
  const hasTranslation = Array.isArray(translatedBlocks) && translatedBlocks.length === rawBlocks.length;

  if (rawBlocks.length === 0) return null;

  return (
    <div className="space-y-3">
      {rawBlocks.map((block, idx) => {
        const cardCopyId = `block-${idx}`;
        const cleanCopyText = block
          .split('\n')
          .map((l) => l.replace(/^#{1,4}\s*/, '').replace(/\*\*(.*?)\*\*/g, '$1'))
          .join('\n')
          .trim();

        // Формат Reply Radar (A: / B:)
        const aMatch = block.match(/(?:^|\n)A:\s*([\s\S]*?)(?=\nB:|\n---|$)/);
        const bMatch = block.match(/(?:^|\n)B:\s*([\s\S]*?)(?=\n\d+\)|\n---|$)/);
        const replyA = aMatch?.[1]?.trim();
        const replyB = bMatch?.[1]?.trim();

        // Формат Dialog Helper (EN: / RU:)
        const enMatch = block.match(/(?:^|\n)EN:\s*([\s\S]*?)(?=\nRU:|\n---|$)/);
        const ruMatch = block.match(/(?:^|\n)RU:\s*([\s\S]*?)(?=\n---|$)/);
        const dialogEN = enMatch?.[1]?.trim();
        const dialogRU = ruMatch?.[1]?.trim();
        const dialogTitle = dialogEN
          ? block
              .split('\n')
              .find((l) => l.trim() && !/^(EN|RU):/i.test(l.trim()))
              ?.trim()
          : null;

        const ruBlock = hasTranslation ? translatedBlocks[idx] : '';
        const showEnglish = !hasTranslation || viewMode === 'en' || viewMode === 'bilingual';
        const showRussian = hasTranslation && (viewMode === 'ru' || viewMode === 'bilingual') && Boolean(ruBlock);

        const isPostLike =
          !replyA &&
          !replyB &&
          !dialogEN &&
          !/^\[.+\]/.test(cleanCopyText) &&
          !/^(1\.|ЛИДЕР|АНАТОМИЯ|ЧТО СЕЙЧАС|Что написали)/i.test(cleanCopyText);
        const charCount = cleanCopyText.length;

        return (
          <div
            key={idx}
            className="bg-slate-900/80 border border-slate-800/90 hover:border-slate-700 rounded-xl p-4 transition"
          >
            <div className="flex items-center justify-between gap-2 mb-2 pb-2 border-b border-slate-800/70 flex-wrap">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 shrink-0">
                  {dialogTitle ? cleanLineFormatting(dialogTitle) : `#${idx + 1}`}
                </span>
                {isPostLike && (
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded border ${
                      charCount <= 280
                        ? 'bg-emerald-950/60 border-emerald-800/60 text-emerald-400'
                        : 'bg-amber-950/60 border-amber-800/60 text-amber-300'
                    }`}
                  >
                    {charCount} / 280
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {replyA && (
                  <button
                    onClick={() => onCopy(replyA, `${cardCopyId}-a`)}
                    className="text-xs text-cyan-300 hover:text-white px-2.5 py-1 rounded-lg bg-cyan-950/50 border border-cyan-800/60 hover:border-cyan-400 transition flex items-center gap-1"
                  >
                    {copiedId === `${cardCopyId}-a` ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{copiedId === `${cardCopyId}-a` ? 'Скопировано!' : 'Копировать A'}</span>
                  </button>
                )}
                {replyB && (
                  <button
                    onClick={() => onCopy(replyB, `${cardCopyId}-b`)}
                    className="text-xs text-emerald-300 hover:text-white px-2.5 py-1 rounded-lg bg-emerald-950/50 border border-emerald-800/60 hover:border-emerald-400 transition flex items-center gap-1"
                  >
                    {copiedId === `${cardCopyId}-b` ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{copiedId === `${cardCopyId}-b` ? 'Скопировано!' : 'Копировать B'}</span>
                  </button>
                )}
                {dialogEN && (
                  <button
                    onClick={() => onCopy(dialogEN, `${cardCopyId}-en`)}
                    className="text-xs text-cyan-300 hover:text-white px-2.5 py-1 rounded-lg bg-cyan-950/50 border border-cyan-800/60 hover:border-cyan-400 transition flex items-center gap-1"
                  >
                    {copiedId === `${cardCopyId}-en` ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{copiedId === `${cardCopyId}-en` ? 'Скопировано!' : 'Копировать EN'}</span>
                  </button>
                )}
                {!replyA && !replyB && !dialogEN && (
                  <>
                    <button
                      onClick={() => onCopy(cleanCopyText, cardCopyId)}
                      className="text-xs text-slate-400 hover:text-cyan-300 flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-950/70 border border-slate-800 hover:border-cyan-500/40 transition"
                    >
                      {copiedId === cardCopyId ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-emerald-400">Скопировано</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Копировать EN</span>
                        </>
                      )}
                    </button>
                    {isPostLike && (
                      <a
                        href={`https://x.com/intent/post?text=${encodeURIComponent(cleanCopyText)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-emerald-300 hover:text-white flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-950/50 border border-emerald-800/60 hover:border-emerald-400 transition"
                      >
                        <Send className="w-3 h-3" />
                        <span>В X</span>
                      </a>
                    )}
                  </>
                )}
              </div>
            </div>

            {dialogEN ? (
              <div className="space-y-2.5">
                <div className="text-sm text-slate-100 leading-relaxed whitespace-pre-wrap">{dialogEN}</div>
                {dialogRU && (
                  <div className="bg-slate-950/60 border border-slate-800/70 rounded-lg p-2.5 text-xs text-slate-400 leading-relaxed">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-indigo-400 mr-1.5">
                      Перевод:
                    </span>
                    {dialogRU}
                  </div>
                )}
              </div>
            ) : (
              <>
                {showEnglish && (
                  <div className="space-y-1">
                    {block.split('\n').map((line, i) => (
                      <FormattedLine key={i} line={line} />
                    ))}
                  </div>
                )}

                {showRussian && (
                  <div
                    className={
                      showEnglish
                        ? 'mt-3 pt-2.5 border-t border-slate-800/80 bg-slate-950/55 rounded-lg p-3 space-y-1'
                        : 'space-y-1'
                    }
                  >
                    {showEnglish && (
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-indigo-400 mb-1">
                        Перевод на русский (для себя)
                      </div>
                    )}
                    {ruBlock.split('\n').map((line, i) => (
                      <FormattedLine key={i} line={line} muted={showEnglish} />
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function OdinStudioApp() {
  const [activeBotId, setActiveBotId] = useState('post-studio');
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('ODIN_GEMINI_API_KEY') || '');
  const [showSettings, setShowSettings] = useState(false);
  const [showGitModal, setShowGitModal] = useState(false);
  const [showTranslator, setShowTranslator] = useState(false);

  const [inputs, setInputs] = useState(() => {
    const initial = {};
    BOTS_CONFIG.forEach((b) => {
      initial[b.id] = b.defaultInput;
    });
    return initial;
  });
  const [attachedImages, setAttachedImages] = useState([]); // [{ id, name, mimeType, data, previewUrl }]
  const [outputs, setOutputs] = useState({});
  const [translations, setTranslations] = useState({});
  const [viewMode, setViewMode] = useState('bilingual');
  const [translatingOutput, setTranslatingOutput] = useState(false);

  const [trInput, setTrInput] = useState('');
  const [trOutput, setTrOutput] = useState('');
  const [trLoading, setTrLoading] = useState(false);

  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  const fileInputRef = useRef(null);
  const radar = useTwitterRadar(setInputs, setOutputs);
  const prevScanningRef = useRef(false);
  const activeBot = BOTS_CONFIG.find((b) => b.id === activeBotId);

  const syncDraftsFromServer = async (overwrite = false) => {
    try {
      const res = await fetch('http://localhost:3001/api/tweets');
      if (!res.ok) return;
      const data = await res.json();
      const drafts = data?.drafts || {};
      setOutputs((prev) => {
        const next = { ...prev };
        BOTS_CONFIG.forEach((bot) => {
          const serverDraft = drafts[bot.id] || (bot.id === 'grok' ? drafts['grok-core'] : '') || '';
          if (serverDraft && (overwrite || !next[bot.id])) {
            next[bot.id] = serverDraft;
          }
        });
        return next;
      });
    } catch {
      // сервер ещё не запущен
    }
  };

  useEffect(() => {
    const savedKey = localStorage.getItem('ODIN_GEMINI_API_KEY');
    if (savedKey) setApiKey(savedKey);
    syncDraftsFromServer(false);
  }, []);

  useEffect(() => {
    if (prevScanningRef.current && !radar.isScanning) {
      syncDraftsFromServer(true);
      const timer = setTimeout(() => syncDraftsFromServer(true), 400);
      return () => clearTimeout(timer);
    }
    prevScanningRef.current = radar.isScanning;
  }, [radar.isScanning]);

  const saveApiKey = (key) => {
    setApiKey(key);
    localStorage.setItem('ODIN_GEMINI_API_KEY', key);
  };

  const applyPostFormat = (formatTag) => {
    setInputs((prev) => {
      const current = (prev['post-studio'] || '').replace(/^\[Формат:[^\]]+\]\s*\n*/i, '').trim();
      const body = current || 'Напиши сюда свою мысль (можно по-русски)...';
      return { ...prev, 'post-studio': `${formatTag}\n${body}` };
    });
  };

  const attachImageFiles = (files) => {
    Array.from(files || []).forEach((file) => {
      if (!file.type || !file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        const commaIdx = dataUrl.indexOf(',');
        if (commaIdx === -1) return;
        const base64 = dataUrl.slice(commaIdx + 1);
        setAttachedImages((prev) =>
          [
            ...prev,
            {
              id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
              name: file.name || 'screenshot.png',
              mimeType: file.type || 'image/png',
              data: base64,
              previewUrl: dataUrl
            }
          ].slice(0, 4)
        );
      };
      reader.readAsDataURL(file);
    });
  };

  const handlePaste = (e) => {
    if (activeBotId !== 'dialog-helper') return;
    const items = e.clipboardData?.items;
    if (!items) return;
    const imageFiles = [];
    for (const item of items) {
      if (item.type && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) imageFiles.push(file);
      }
    }
    if (imageFiles.length > 0) {
      e.preventDefault();
      attachImageFiles(imageFiles);
    }
  };

  const handleDrop = (e) => {
    if (activeBotId !== 'dialog-helper') return;
    e.preventDefault();
    if (e.dataTransfer?.files?.length) {
      attachImageFiles(e.dataTransfer.files);
    }
  };

  const callDirectGemini = async (promptText, imagesList = []) => {
    let lastErr = null;
    const parts = [{ text: promptText }];
    for (const img of imagesList.slice(0, 4)) {
      if (img?.data && img?.mimeType) {
        parts.push({ inlineData: { mimeType: img.mimeType, data: img.data } });
      }
    }

    for (const model of GEMINI_MODELS) {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey
          },
          body: JSON.stringify({
            contents: [{ role: 'user', parts }]
          })
        }
      );

      const data = await response.json();
      if (response.ok) {
        const text = data.candidates?.[0]?.content?.parts
          ?.map((p) => p.text)
          .filter(Boolean)
          .join('\n');
        if (text) return text;
      }
      lastErr = new Error(data.error?.message || `HTTP ${response.status} (${model})`);
    }
    throw lastErr || new Error('Gemini не вернул ответ');
  };

  const handleRunBot = async () => {
    if (!activeBot) return;
    setLoading(true);
    const currentInput = inputs[activeBotId] || '';
    const imagesToSend =
      activeBotId === 'dialog-helper'
        ? attachedImages.map(({ mimeType, data }) => ({ mimeType, data }))
        : [];
    const fullPrompt = `${activeBot.systemPrompt}\n\nВХОДНЫЕ ДАННЫЕ:\n${currentInput}`;

    try {
      try {
        const serverRes = await fetch('http://localhost:3001/api/run-bot', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            botId: activeBotId,
            systemPrompt: activeBot.systemPrompt,
            input: currentInput,
            images: imagesToSend
          })
        });
        const serverData = await serverRes.json();
        if (serverRes.ok && serverData.text) {
          setOutputs((prev) => ({ ...prev, [activeBotId]: serverData.text }));
          return;
        }
        if (serverData.error && !serverData.error.includes('GEMINI_API_KEY')) {
          throw new Error(serverData.error);
        }
      } catch (backendErr) {
        if (backendErr.message && !backendErr.message.includes('Failed to fetch')) {
          throw backendErr;
        }
      }

      if (apiKey) {
        const text = await callDirectGemini(fullPrompt, imagesToSend);
        setOutputs((prev) => ({ ...prev, [activeBotId]: text }));
        return;
      }

      await new Promise((r) => setTimeout(r, 900));
      setOutputs((prev) => ({
        ...prev,
        [activeBotId]: `[ODIN DEMO MODE — Добавьте Gemini API Key в настройках ⚙️ или в .env]`
      }));
    } catch (err) {
      setOutputs((prev) => ({ ...prev, [activeBotId]: `Ошибка выполнения: ${err.message}` }));
    } finally {
      setLoading(false);
    }
  };

  const handleTranslateOutput = async () => {
    const currentText = outputs[activeBotId];
    if (!currentText) return;

    if (translations[activeBotId]?.source === currentText) {
      setViewMode((prev) => (prev === 'en' ? 'bilingual' : 'en'));
      return;
    }

    const blocks = splitTextIntoBlocks(currentText);
    setTranslatingOutput(true);

    try {
      const res = await fetch('http://localhost:3001/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target: 'ru', blocks })
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.translations)) {
        setTranslations((prev) => ({
          ...prev,
          [activeBotId]: { source: currentText, blocks: data.translations }
        }));
        setViewMode('bilingual');
        return;
      }
      throw new Error(data.error || 'Не удалось перевести');
    } catch (err) {
      if (apiKey) {
        try {
          const prompt = `Переведи каждый блок из массива на живой понятный русский язык. Верни строго JSON {"translations": [...]} той же длины (${blocks.length}):\n${JSON.stringify(blocks)}`;
          const raw = await callDirectGemini(prompt);
          const parsed = JSON.parse(raw.match(/\{[\s\S]*\}/)?.[0] || raw);
          if (Array.isArray(parsed.translations)) {
            setTranslations((prev) => ({
              ...prev,
              [activeBotId]: { source: currentText, blocks: parsed.translations }
            }));
            setViewMode('bilingual');
            return;
          }
        } catch {
          // ignore
        }
      }
      alert(`Ошибка перевода: ${err.message}`);
    } finally {
      setTranslatingOutput(false);
    }
  };

  const handleQuickTranslate = async (target) => {
    if (!trInput.trim()) return;
    setTrLoading(true);
    try {
      const res = await fetch('http://localhost:3001/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target, text: trInput })
      });
      const data = await res.json();
      if (res.ok && data.text) {
        setTrOutput(data.text);
        return;
      }
      throw new Error(data.error || 'Ошибка перевода');
    } catch (err) {
      if (apiKey) {
        try {
          const prompt =
            target === 'en_x'
              ? `Translate this into 2 casual, native conversational English tweets for X (lowercase indie builder style, no lol/haha, no hashtags):\n${trInput}`
              : `Переведи на естественный русский язык с пояснением сленга:\n${trInput}`;
          const text = await callDirectGemini(prompt);
          setTrOutput(text);
          return;
        } catch {
          // ignore
        }
      }
      setTrOutput(`Ошибка: ${err.message}`);
    } finally {
      setTrLoading(false);
    }
  };

  const copyToClipboard = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const activeOutput = outputs[activeBotId] || '';
  const activeTranslation = translations[activeBotId]?.source === activeOutput ? translations[activeBotId].blocks : null;

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 font-sans antialiased overflow-hidden">
      {/* Боковая панель */}
      <aside className="w-80 bg-slate-900 border-r border-slate-800 flex flex-col justify-between">
        <div>
          <div className="p-5 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="p-2.5 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-xl shadow-lg shadow-cyan-500/20">
                <Sparkles className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="font-bold text-lg tracking-wide bg-gradient-to-r from-white via-slate-200 to-slate-400 bg-clip-text text-transparent">
                  ODIN Studio
                </h1>
                <p className="text-xs text-slate-400 flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  12-Bot AI Engine
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowSettings(true)}
              className="p-2 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition"
              title="Настройки API"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>

          <div className="p-3 space-y-1 overflow-y-auto max-h-[calc(100vh-210px)]">
            <div className="px-3 py-1.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Команда Ассистентов
            </div>
            {BOTS_CONFIG.map((bot) => {
              const Icon = bot.icon;
              const isActive = bot.id === activeBotId;
              const hasOutput = Boolean(outputs[bot.id]);
              return (
                <button
                  key={bot.id}
                  onClick={() => setActiveBotId(bot.id)}
                  className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl transition text-left ${
                    isActive
                      ? 'bg-slate-800 text-white shadow-md border border-slate-700/60'
                      : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                  }`}
                >
                  <div className={`p-2 rounded-lg bg-gradient-to-br ${bot.color} text-white shadow-sm`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate flex items-center justify-between gap-2">
                      <span className="truncate">{bot.name}</span>
                      {hasOutput && (
                        <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" title="Есть готовый черновик" />
                      )}
                    </div>
                    <div className="text-xs text-slate-500 truncate">{bot.category}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-4 border-t border-slate-800 bg-slate-900/50">
          <button
            onClick={() => setShowGitModal(true)}
            className="w-full flex items-center justify-center space-x-2 py-2.5 px-3 bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 font-medium rounded-xl border border-slate-700 transition"
          >
            <GitBranch className="w-4 h-4 text-cyan-400" />
            <span>Запуск на ПК через Git</span>
          </button>
        </div>
      </aside>

      {/* Главная рабочая область */}
      <main className="flex-1 min-h-0 flex flex-col bg-slate-950 overflow-hidden">
        <header className="h-16 shrink-0 border-b border-slate-800 px-8 flex items-center justify-between bg-slate-900/40 backdrop-blur">
          <div className="flex items-center space-x-3">
            {activeBot && (
              <>
                <div className={`p-2 rounded-xl bg-gradient-to-br ${activeBot.color} text-white shadow-md`}>
                  <activeBot.icon className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-white">{activeBot.name}</h2>
                  <p className="text-xs text-slate-400">{activeBot.description}</p>
                </div>
              </>
            )}
          </div>
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setShowTranslator(true)}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full bg-indigo-950/70 hover:bg-indigo-900/70 border border-indigo-700/70 text-indigo-300 transition"
            >
              <Languages className="w-3.5 h-3.5" />
              <span>Переводчик RU ↔ EN</span>
            </button>
            <span
              className={`text-xs px-2.5 py-1 rounded-full border ${
                apiKey
                  ? 'bg-emerald-950/60 border-emerald-800 text-emerald-400'
                  : 'bg-cyan-950/60 border-cyan-800 text-cyan-400'
              }`}
            >
              {apiKey ? 'Gemini API Подключен' : 'Ключ из .env / Server'}
            </span>
          </div>
        </header>

        <div className="flex-1 min-h-0 grid grid-cols-2 gap-6 p-8 overflow-hidden">
          {/* Левая колонка */}
          <div
            onPaste={handlePaste}
            onDragOver={(e) => activeBotId === 'dialog-helper' && e.preventDefault()}
            onDrop={handleDrop}
            className="flex flex-col h-full min-h-0 bg-slate-900/60 border border-slate-800 rounded-2xl p-5 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between mb-3 shrink-0">
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                <Code className="w-4 h-4 text-cyan-400" />
                Входные данные / Сигнал
              </label>
              <button
                onClick={() => {
                  setInputs((prev) => ({ ...prev, [activeBotId]: activeBot.defaultInput }));
                  if (activeBotId === 'dialog-helper') setAttachedImages([]);
                }}
                className="text-xs text-slate-500 hover:text-slate-300 flex items-center gap-1 transition"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Сбросить
              </button>
            </div>

            {activeBotId === 'post-studio' && (
              <div className="mb-3 shrink-0 flex flex-wrap gap-1.5">
                {POST_FORMATS.map((f) => (
                  <button
                    key={f.label}
                    onClick={() => applyPostFormat(f.tag)}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-950/80 hover:bg-slate-800 border border-slate-800 hover:border-cyan-500/50 text-slate-300 hover:text-cyan-300 transition"
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}

            {activeBotId === 'dialog-helper' && (
              <div className="mb-3 shrink-0 bg-slate-950/75 border border-dashed border-slate-700 rounded-xl p-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 text-xs text-slate-300">
                    <Image className="w-4 h-4 text-violet-400" />
                    <span>Вставь скрин через <kbd className="px-1.5 py-0.5 bg-slate-800 rounded text-cyan-300">Ctrl+V</kbd> или перетащи сюда</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        attachImageFiles(e.target.files);
                        e.target.value = '';
                      }}
                    />
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="text-xs px-2.5 py-1 rounded-lg bg-violet-950/70 hover:bg-violet-900/70 border border-violet-700/60 text-violet-200 transition"
                    >
                      + Выбрать скрин
                    </button>
                    {attachedImages.length > 0 && (
                      <button
                        onClick={() => setAttachedImages([])}
                        className="text-xs px-2 py-1 rounded-lg bg-slate-900 hover:bg-red-950/60 border border-slate-800 text-slate-400 hover:text-red-300 transition flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Очистить</span>
                      </button>
                    )}
                  </div>
                </div>

                {attachedImages.length > 0 && (
                  <div className="mt-2.5 flex gap-2 flex-wrap">
                    {attachedImages.map((img) => (
                      <div key={img.id} className="relative group rounded-lg overflow-hidden border border-slate-700 bg-slate-900">
                        <img src={img.previewUrl} alt={img.name} className="h-20 w-auto max-w-[160px] object-cover" />
                        <button
                          onClick={() => setAttachedImages((prev) => prev.filter((i) => i.id !== img.id))}
                          className="absolute top-1 right-1 p-0.5 rounded bg-slate-950/85 text-slate-300 hover:text-red-400 transition"
                          title="Удалить скрин"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="shrink-0">
              <RadarControlPanel
                activeBotId={activeBotId}
                radarTweets={radar.radarTweets}
                trackedList={radar.trackedList}
                setTrackedList={radar.setTrackedList}
                candidates={radar.candidates}
                isScanning={radar.isScanning}
                isDiscovering={radar.isDiscovering}
                triggerScanNow={radar.triggerScanNow}
                triggerDiscoverNow={radar.triggerDiscoverNow}
                acceptCandidate={radar.acceptCandidate}
                dismissCandidate={radar.dismissCandidate}
                updateTrackedAccounts={radar.updateTrackedAccounts}
                injectTweetsToBot={radar.injectTweetsToBot}
              />
            </div>

            <textarea
              value={inputs[activeBotId] || ''}
              onChange={(e) => setInputs((prev) => ({ ...prev, [activeBotId]: e.target.value }))}
              placeholder={
                activeBotId === 'dialog-helper'
                  ? 'Опционально: вставь сюда текст ответа или уточни (например: "до этого я ответил..., а он прислал..."). Если на скрине всё видно — просто жми кнопку ниже!'
                  : 'Напиши свою мысль, дневной прогресс или черновик (можно по-русски — готовые посты выйдут на живом английском)...'
              }
              className="flex-1 min-h-0 w-full bg-slate-950 border border-slate-800 rounded-xl p-4 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 resize-none font-mono overflow-y-auto"
            />

            <div className="mt-4 shrink-0 flex items-center justify-between">
              <p className="text-xs text-slate-500">Ручной режим • Без автопостинга в X</p>
              <button
                onClick={handleRunBot}
                disabled={loading}
                className={`flex items-center space-x-2 px-5 py-2.5 rounded-xl font-medium text-sm text-white shadow-lg transition ${
                  loading
                    ? 'bg-slate-700 cursor-not-allowed'
                    : 'bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 shadow-cyan-500/25'
                }`}
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
                <span>
                  {loading
                    ? 'Обработка...'
                    : activeBotId === 'post-studio'
                      ? 'Сделать 4 варианта'
                      : activeBotId === 'dialog-helper'
                        ? 'Разобрать и предложить ответы'
                        : 'Запустить ассистента'}
                </span>
              </button>
            </div>
          </div>

          {/* Правая колонка */}
          <div className="flex flex-col h-full min-h-0 bg-slate-900/60 border border-slate-800 rounded-2xl p-5 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between gap-2 mb-3 shrink-0 flex-wrap">
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                <Terminal className="w-4 h-4 text-emerald-400" />
                Результат / Черновики
              </label>

              {activeOutput && (
                <div className="flex items-center gap-2">
                  {activeTranslation ? (
                    <div className="flex items-center bg-slate-950 border border-slate-800 rounded-lg p-0.5 text-[11px]">
                      {[
                        { id: 'en', label: 'EN' },
                        { id: 'bilingual', label: 'EN + RU' },
                        { id: 'ru', label: 'RU' }
                      ].map((m) => (
                        <button
                          key={m.id}
                          onClick={() => setViewMode(m.id)}
                          className={`px-2 py-0.5 rounded-md transition ${
                            viewMode === m.id
                              ? 'bg-indigo-600 text-white font-medium'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  ) : (
                    activeBotId !== 'dialog-helper' && (
                      <button
                        onClick={handleTranslateOutput}
                        disabled={translatingOutput}
                        className="text-xs text-indigo-300 hover:text-white px-2.5 py-1 rounded-lg bg-indigo-950/60 border border-indigo-700/60 hover:border-indigo-400 flex items-center gap-1 transition"
                        title="Перевести все посты и реплаи на русский, чтобы понимать для себя"
                      >
                        {translatingOutput ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Languages className="w-3.5 h-3.5" />
                        )}
                        <span>{translatingOutput ? 'Перевожу...' : 'Перевести на RU'}</span>
                      </button>
                    )
                  )}

                  <button
                    onClick={() => copyToClipboard(activeOutput, 'output')}
                    className="text-xs text-cyan-400 hover:text-cyan-300 flex items-center gap-1 transition"
                  >
                    {copiedId === 'output' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedId === 'output' ? 'Скопировано!' : 'Скопировать всё'}</span>
                  </button>
                </div>
              )}
            </div>

            <div className="flex-1 min-h-0 bg-slate-950 border border-slate-800 rounded-xl p-4 overflow-y-auto">
              {activeOutput ? (
                <OutputBlocks
                  text={activeOutput}
                  translatedBlocks={activeTranslation}
                  viewMode={viewMode}
                  copiedId={copiedId}
                  onCopy={copyToClipboard}
                />
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-slate-600">
                  <Bot className="w-10 h-10 mb-2 stroke-1" />
                  <p className="text-sm">
                    {activeBotId === 'dialog-helper'
                      ? 'Вставь скриншот (Ctrl+V) или текст переписки и нажми кнопку'
                      : 'Нажмите «Запустить ассистента» для обработки'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Встроенный переводчик RU <-> Живой X English */}
      {showTranslator && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 w-full max-w-2xl shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Languages className="w-5 h-5 text-indigo-400" />
                <h3 className="text-base font-semibold text-white">Переводчик RU ↔ Живой X English</h3>
              </div>
              <button
                onClick={() => setShowTranslator(false)}
                className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-400 mb-3">
              Напиши мысль по-русски и получи 2 варианта на разговорном английском для X, либо вставь английский твит, чтобы понять точный смысл и сленг.
            </p>

            <textarea
              value={trInput}
              onChange={(e) => setTrInput(e.target.value)}
              rows={4}
              placeholder="Напиши сюда свою мысль на русском или вставь пост из X на английском..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500 resize-none"
            />

            <div className="flex items-center gap-2 mt-3 flex-wrap">
              <button
                onClick={() => handleQuickTranslate('en_x')}
                disabled={trLoading}
                className="px-4 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-xs font-medium text-white rounded-xl transition flex items-center gap-1.5"
              >
                {trLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>Перевести в живой English (для X)</span>
              </button>

              <button
                onClick={() => handleQuickTranslate('ru_single')}
                disabled={trLoading}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 rounded-xl transition"
              >
                Перевести на русский
              </button>

              {trOutput && (
                <>
                  <button
                    onClick={() => copyToClipboard(trOutput, 'tr-copy')}
                    className="ml-auto px-3 py-2 bg-slate-800 hover:bg-slate-700 text-xs text-cyan-300 rounded-xl flex items-center gap-1 transition"
                  >
                    {copiedId === 'tr-copy' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedId === 'tr-copy' ? 'Скопировано!' : 'Копировать'}</span>
                  </button>
                  <button
                    onClick={() => {
                      setInputs((prev) => ({ ...prev, [activeBotId]: trOutput }));
                      setShowTranslator(false);
                    }}
                    className="px-3 py-2 bg-emerald-950/70 hover:bg-emerald-900/70 border border-emerald-700/60 text-xs text-emerald-300 rounded-xl transition"
                  >
                    Вставить в бота
                  </button>
                </>
              )}
            </div>

            {trOutput && (
              <div className="mt-4 bg-slate-950 border border-slate-800 rounded-xl p-4 max-h-60 overflow-y-auto space-y-1">
                {trOutput.split('\n').map((line, i) => (
                  <FormattedLine key={i} line={line} />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Настройки */}
      {showSettings && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <h3 className="text-lg font-semibold text-white mb-2">Настройки ODIN Studio</h3>
            <p className="text-xs text-slate-400 mb-4">
              Опциональный ключ Gemini для браузера (модель gemini-3.6-flash). Если оставить пустым — запросы пойдут через .env на локальном сервере.
            </p>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Google Gemini API Key</label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => saveApiKey(e.target.value)}
                  placeholder="Оставьте пустым для работы через .env"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-sm text-white focus:outline-none focus:border-cyan-500 font-mono"
                />
              </div>
            </div>
            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setShowSettings(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-sm font-medium text-white rounded-xl transition"
              >
                Закрыть
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Git-модалка */}
      {showGitModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 w-full max-w-xl shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                <GitBranch className="w-5 h-5 text-cyan-400" />
                Локальный запуск ODIN Studio через Git
              </h3>
            </div>
            <p className="text-xs text-slate-400 mb-4 leading-relaxed">
              Вы можете склонировать этот проект к себе на ПК и запускать его локально в 1 команду:
            </p>
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3 font-mono text-xs text-slate-300">
              <div>
                <span className="text-slate-500"># 1. Клонировать репозиторий</span>
                <div className="text-cyan-400">git clone https://github.com/your-username/odin-studio.git</div>
              </div>
              <div>
                <span className="text-slate-500"># 2. Перейти в папку и установить зависимости</span>
                <div className="text-cyan-400">cd odin-studio && npm install</div>
              </div>
              <div>
                <span className="text-slate-500"># 3. Запустить локально</span>
                <div className="text-cyan-400">npm run dev</div>
              </div>
            </div>
            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setShowGitModal(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-sm font-medium text-white rounded-xl transition"
              >
                Понятно
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}