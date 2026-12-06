import React, { useState, useEffect, useRef } from 'react';
import {
  Terminal, Play, Settings, RefreshCw, Copy, Check, Search, Newspaper, Flame,
  MessageSquare, BarChart2, FileText, DollarSign, CreditCard, Compass, Cpu,
  Code, GitBranch, ExternalLink, Languages, X, PenTool, Send, Image, Trash2,
  MessageCircle, UserPlus, LayoutGrid, ListChecks, Zap, HelpCircle, Download,
  Sun, Moon, Columns, Shuffle
} from 'lucide-react';
import { useTwitterRadar } from './useTwitterRadar';
import { RadarControlPanel } from './RadarControlPanel';

const THEMES = [
  { id: 'travertine', label: 'Травертин', swatch: '#B35434' },
  { id: 'espresso', label: 'Эспрессо', swatch: '#C79A5B' },
  { id: 'sage', label: 'Шалфей', swatch: '#3C6350' }
];

const POST_FORMATS = [
  { id: 'trends', label: 'Идеи из трендов', icon: Compass, autoRun: true, tag: '[Формат: Анализ взлетевших тем и 4 разных поста по трендам X и HN]' },
  { id: 'matrix', label: 'Сетка 2×2', icon: LayoutGrid, autoRun: true, tag: '[Формат: Сетка 2x2 на актуальную тему AI / SaaS / X]' },
  { id: 'question', label: 'Вопрос', icon: HelpCircle, autoRun: false, tag: '[Формат: Короткий вопрос-провокация в 1-2 строки для максимума реплаев]' },
  { id: 'checklist', label: 'Чек-лист', icon: ListChecks, autoRun: false, tag: '[Формат: Практический разбор или чек-лист через > / -> на закладки]' },
  { id: 'hottake', label: 'Острый тейк', icon: Zap, autoRun: false, tag: '[Формат: Контрарное мнение по рынку AI или SaaS]' },
  { id: 'polish', label: 'Свой текст → EN', icon: PenTool, autoRun: false, tag: '[Формат: Перепиши мой текст в 4 живых варианта на English, строго сохраняя смысл]' }
];

const BOTS_CONFIG = [
  { id: 'post-studio', name: 'Post Studio', icon: PenTool, category: 'Редакция', description: 'Трендовые идеи, сетки 2×2 и 4 варианта постов на живом английском.', systemPrompt: 'Ты — Post Studio.', defaultInput: '[Формат: Анализ взлетевших тем и 4 разных поста по трендам X и HN]\nСобери разные свежие идеи на основе того, что сейчас залетает в ленте.' },
  { id: 'dialog-helper', name: 'Dialog Helper', icon: MessageCircle, category: 'Диалоги', description: 'Скриншот ветки (Ctrl+V) или текст — перевод и 3 живых ответа.', systemPrompt: 'Ты — Dialog Helper.', defaultInput: '' },
  { id: 'reply-radar', name: 'Reply Radar', icon: MessageSquare, category: 'Комментарии', description: 'Свежие посты авторов ниши и 2 осмысленных варианта ответа под каждый.', systemPrompt: 'Ты — Reply Radar.', defaultInput: 'Нажми «Реплаи 1–20» или подгрузи посты из радара выше.' },
  { id: 'hook-lab', name: 'Hook Lab', icon: Flame, category: 'Аналитика', description: 'Разбор цепляющих первых строк дня и 3 готовых поста.', systemPrompt: 'Ты — Hook Lab.', defaultInput: 'Идея: как строить софт в соло без раздутой команды.' },
  { id: 'researcher', name: 'Researcher', icon: Search, category: 'Данные', description: 'Разбор взлетевших постов по метрикам: почему сработал формат.', systemPrompt: 'Ты — Researcher.', defaultInput: 'Разбери свежие тренды из ленты.' },
  { id: 'news-radar', name: 'News Radar', icon: Newspaper, category: 'Данные', description: 'Главные инфоповоды AI и SaaS из X и Hacker News.', systemPrompt: 'Ты — News Radar.', defaultInput: 'Разбери свежие новости из ленты и HN.' },
  { id: 'grok', name: 'Editorial Core', icon: Cpu, category: 'Стратегия', description: 'Сводка готовых материалов и фокус дня.', systemPrompt: 'Ты — Editorial Core.', defaultInput: 'Сделай 3 поста по главным темам сегодняшней ленты.' },
  { id: 'analytics-coach', name: 'Analytics Coach', icon: BarChart2, category: 'Аналитика', description: 'Разбор статистики твоих постов и правки на завтра.', systemPrompt: 'Ты — Analytics Coach.', defaultInput: 'Разбери статистику моих последних постов.' },
  { id: 'post-mortem', name: 'Post-Mortem', icon: FileText, category: 'Аналитика', description: 'Разбор конкретного поста и 2 переписанных варианта.', systemPrompt: 'Ты — Post-Mortem.', defaultInput: 'Вставь текст поста или запусти для разбора из кэша.' },
  { id: 'sponsorship-hunter', name: 'Sponsorship', icon: DollarSign, category: 'Партнёрства', description: 'Короткие питчи для AI и SaaS продуктов на разговорном английском.', systemPrompt: 'Ты — Sponsorship Hunter.', defaultInput: 'Подбери 3 актуальных продукта и напиши питчи.' },
  { id: 'invoice-chaser', name: 'Invoices', icon: CreditCard, category: 'Партнёрства', description: 'Корректные напоминания об оплате на деловом английском.', systemPrompt: 'Ты — Invoice Chaser.', defaultInput: 'Клиент: [название]. Сумма: [детали]. Задержка: [дней].' },
  { id: 'growth-strategist', name: 'Growth Plan', icon: Compass, category: 'Стратегия', description: 'Тактический план роста охватов и переходов в профиль.', systemPrompt: 'Ты — X Growth Strategist.', defaultInput: 'Цель: системный рост охватов на ближайшие 2 месяца.' }
];

class SafeBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidUpdate(prevProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null });
    }
  }
  render() {
    if (this.state.error) {
      return (
        <div style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--accent)', color: 'var(--text-primary)' }} className="border rounded-xl p-4 text-xs space-y-2">
          <div style={{ color: 'var(--accent)' }} className="font-semibold">Ошибка блока: {this.state.error.message}</div>
          <button onClick={() => this.setState({ error: null })} className="odin-btn odin-btn-secondary px-3 py-1 rounded-lg">Восстановить</button>
        </div>
      );
    }
    return this.props.children;
  }
}

const AUTO_EMOJIS = [
  [/money|cash|mrr|payout|sales|revenue|profit|price|dollar|\$/i, '💵'],
  [/brand|deal|sponsor|client|agency|partner|call/i, '🤝'],
  [/bot|ai|grok|claude|gpt|agent|automat|code|script|api/i, '🤖'],
  [/viral|hook|fire|hot|trend|boom|hit|growth/i, '🔥'],
  [/view|eye|impress|reach|traffic|watch/i, '👀'],
  [/reply|comment|dm|chat|discuss|thread|talk/i, '💬'],
  [/book|guide|playbook|course|learn|lesson|list|doc/i, '📘'],
  [/write|post|tweet|newsletter|content|story|log/i, '✍️'],
  [/saas|app|tool|product|build|ship|launch/i, '🛠️'],
  [/dead|ghost|silence|noise|spam|pod|zero|fail|trap|bait/i, '💀'],
  [/fast|speed|quick|hour|day|time|minute/i, '⚡'],
  [/slow|long|compound|game|patience|year/i, '⏳']
];

const pickEmoji = (t = '', s = '') => AUTO_EMOJIS.find(([re]) => re.test(`${t} ${s}`))?.[1] || '📌';

const splitBlocks = (txt = '') => {
  const str = String(txt || '');
  let b = str.split(/\n\s*---+\s*\n/).map((x) => x.trim()).filter(Boolean);
  if (b.length <= 1 && /\n\d+\)\s+@/.test(str)) b = str.split(/\n(?=\d+\)\s+@)/).map((x) => x.trim()).filter((x) => x && !/^\[.+\]$/.test(x));
  return b.length ? b : str.trim() ? [str.trim()] : [];
};

const cleanLine = (l) => String(l || '').replace(/^#{1,4}\s*/, '').replace(/\*\*(.*?)\*\*/g, '$1').trim();

function FormattedLine({ line, muted = false }) {
  const c = cleanLine(line);
  if (!c) return <div className="h-1.5" />;
  const isHdr = /^(#{1,4}\s|\d+\.\s[А-ЯA-ZЁ]{3,}|Что написали|Вариант \d|РАЗБОР|\[.+\])/.test(String(line || '').trim());
  return (
    <div style={{ color: muted ? 'var(--text-muted)' : isHdr ? 'var(--accent)' : 'var(--text-primary)' }} className={muted ? 'text-xs leading-relaxed' : isHdr ? 'font-semibold text-sm mt-1.5' : 'text-[13.5px] leading-relaxed'}>
      {c.split(/(https?:\/\/[^\s)]+)/g).map((p, i) =>
        /^https?:\/\//.test(p) ? (
          <a key={i} href={p} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)' }} className="inline-flex items-center gap-1 underline underline-offset-2 break-all">
            <span>{p}</span><ExternalLink className="w-3 h-3 shrink-0" />
          </a>
        ) : <span key={i}>{p}</span>
      )}
    </div>
  );
}

function MatrixChartCard({ data, tweet, onCopy, copiedId, cid }) {
  const canvasRef = useRef(null);
  const [light, setLight] = useState(true);
  const [watermark, setWatermark] = useState(true);
  const [seed, setSeed] = useState(0);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !data) return;
    const ctx = c.getContext('2d');
    const W = 1200, H = 920;
    const bg = light ? '#ffffff' : '#161412';
    const fg = light ? '#111827' : '#f2ede4';
    const sub = light ? '#6b7280' : '#9c948a';
    const faint = light ? '#9ca3af' : '#5e574e';
    const axis = light ? '#cbd5e1' : '#3d362e';

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = fg;
    ctx.font = 'bold 36px Manrope, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(data.title || '2x2 Matrix', 56, 66);

    const cx = 600, cy = 495, padX = 95, padTop = 148, padBot = 845;
    ctx.strokeStyle = axis;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padX, cy); ctx.lineTo(W - padX, cy);
    ctx.moveTo(cx, padTop); ctx.lineTo(cx, padBot);
    ctx.stroke();

    const drawArrow = (x, y, dx, dy) => {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - dx * 10 - dy * 5, y - dy * 10 + dx * 5);
      ctx.lineTo(x - dx * 10 + dy * 5, y - dy * 10 - dx * 5);
      ctx.closePath();
      ctx.fillStyle = axis;
      ctx.fill();
    };
    drawArrow(cx, padTop, 0, -1);
    drawArrow(cx, padBot, 0, 1);
    drawArrow(padX, cy, -1, 0);
    drawArrow(W - padX, cy, 1, 0);

    ctx.fillStyle = fg;
    ctx.font = '600 20px Manrope, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(data.topLabel || data.top_label || '↑ High', cx, 128);
    ctx.fillText(data.bottomLabel || data.bottom_label || '↓ Low', cx, 878);
    ctx.textAlign = 'left';
    ctx.fillText(data.leftLabel || data.left_label || '← Fast', 28, cy - 16);
    ctx.textAlign = 'right';
    ctx.fillText(data.rightLabel || data.right_label || 'Slow →', W - 28, cy - 16);

    const cl = data.cornerLabels || data.corner_labels;
    if (cl) {
      ctx.fillStyle = faint;
      ctx.font = '500 14px Manrope, system-ui, sans-serif';
      if (cl.tl) { ctx.textAlign = 'left'; ctx.fillText(cl.tl, 105, 165); }
      if (cl.tr) { ctx.textAlign = 'right'; ctx.fillText(cl.tr, W - 105, 165); }
      if (cl.bl) { ctx.textAlign = 'left'; ctx.fillText(cl.bl, 105, 832); }
      if (cl.br) { ctx.textAlign = 'right'; ctx.fillText(cl.br, W - 105, 832); }
    }

    const pools = [
      [[0.22, 0.22], [0.76, 0.16], [0.46, 0.56], [0.80, 0.84], [0.18, 0.82]],
      [[0.24, 0.18], [0.78, 0.30], [0.44, 0.72], [0.16, 0.62], [0.82, 0.86]],
      [[0.20, 0.26], [0.74, 0.20], [0.52, 0.60], [0.22, 0.84], [0.82, 0.80]],
      [[0.26, 0.20], [0.76, 0.32], [0.42, 0.56], [0.18, 0.82], [0.78, 0.84]]
    ];

    const q = data.quadrants || data;
    const drawQuad = (items = [], xMin, yMin, boxW, boxH, poolIdx) => {
      if (!Array.isArray(items) || !items.length) return;
      const list = items.slice(0, 5);
      const pool = pools[(poolIdx + seed) % pools.length];
      const anchors = list.length === 2 ? [pool[0], pool[3]] : pool;
      list.forEach((item, idx) => {
        const anchor = anchors[idx % anchors.length];
        const title = typeof item === 'string' ? item : item.title || item.name || '';
        const subtitle = typeof item === 'string' ? '' : item.sub || item.desc || '';
        const emoji = (typeof item === 'object' && item.emoji) || pickEmoji(title, subtitle);
        const hash = [...title].reduce((a, ch) => a + ch.charCodeAt(0), 0) + seed * 17 + idx * 31;
        const px = xMin + anchor[0] * boxW + ((hash % 29) - 14);
        const py = yMin + anchor[1] * boxH + (((hash * 7) % 21) - 10);

        ctx.font = '30px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(emoji, px, py);
        ctx.fillStyle = fg;
        ctx.font = 'bold 17px Manrope, system-ui, sans-serif';
        ctx.fillText(String(title).slice(0, 24), px, py + 24);
        if (subtitle) {
          ctx.fillStyle = sub;
          ctx.font = '13px Manrope, system-ui, sans-serif';
          ctx.fillText(String(subtitle).slice(0, 34), px, py + 43);
        }
      });
    };

    drawQuad(q.topLeft || q.top_left || q.tl, 165, 195, 365, 225, 0);
    drawQuad(q.topRight || q.top_right || q.tr, 670, 195, 365, 225, 1);
    drawQuad(q.bottomLeft || q.bottom_left || q.bl, 165, 555, 365, 225, 2);
    drawQuad(q.bottomRight || q.bottom_right || q.br, 670, 555, 365, 225, 3);

    if (watermark) {
      ctx.fillStyle = faint;
      ctx.font = '15px Manrope, system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('by @0xAndrey_', W - 40, H - 22);
    }
  }, [data, light, watermark, seed]);

  const downloadPng = () => {
    const a = document.createElement('a');
    a.download = `matrix-${Date.now()}.png`;
    a.href = canvasRef.current.toDataURL('image/png');
    a.click();
  };

  return (
    <div style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }} className="border rounded-xl p-4 space-y-3">
      <div style={{ borderColor: 'var(--border)' }} className="flex items-center justify-between gap-2 flex-wrap border-b pb-2.5">
        <span style={{ color: 'var(--accent)' }} className="text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5">
          <LayoutGrid className="w-3.5 h-3.5" /> Сетка 2×2
        </span>
        <div className="flex items-center gap-1.5 flex-wrap">
          <button onClick={() => setSeed((s) => s + 1)} className="odin-btn odin-btn-secondary text-xs px-2.5 py-1 rounded-lg flex items-center gap-1">
            <Shuffle className="w-3 h-3" /><span>Перемешать</span>
          </button>
          <button onClick={() => setLight((v) => !v)} className="odin-btn odin-btn-secondary text-xs px-2.5 py-1 rounded-lg flex items-center gap-1">
            {light ? <Moon className="w-3 h-3" /> : <Sun className="w-3 h-3" />}<span>{light ? 'Тёмная' : 'Светлая'}</span>
          </button>
          <button onClick={() => setWatermark((v) => !v)} className="odin-btn odin-btn-secondary text-xs px-2.5 py-1 rounded-lg">
            {watermark ? 'Ник: вкл' : 'Ник: выкл'}
          </button>
          <button onClick={downloadPng} className="odin-btn odin-btn-primary text-xs px-3 py-1 rounded-lg font-medium flex items-center gap-1">
            <Download className="w-3 h-3" /> PNG
          </button>
          {tweet && <button onClick={() => onCopy(tweet, cid)} className="odin-btn odin-btn-secondary text-xs px-2.5 py-1 rounded-lg">{copiedId === cid ? 'Скопировано' : 'Копировать EN'}</button>}
          {tweet && <a href={`https://x.com/intent/post?text=${encodeURIComponent(tweet)}`} target="_blank" rel="noopener noreferrer" className="odin-btn odin-btn-secondary text-xs px-2.5 py-1 rounded-lg flex items-center gap-1"><Send className="w-3 h-3" /> В X</a>}
        </div>
      </div>
      {tweet && <div style={{ color: 'var(--text-primary)' }} className="text-sm">{tweet}</div>}
      <canvas ref={canvasRef} width={1200} height={920} style={{ borderColor: 'var(--border)' }} className="w-full h-auto rounded-lg border" />
    </div>
  );
}

function OutputBlocks({ text, translatedBlocks, viewMode, copiedId, onCopy, onMarkReplied }) {
  const blocks = splitBlocks(text);
  const hasTr = Array.isArray(translatedBlocks) && translatedBlocks.length === blocks.length;

  return (
    <div className="space-y-3">
      {blocks.map((block, idx) => {
        const mJson = block.match(/MATRIX_JSON:\s*(\{[\s\S]*\})/)?.[1];
        if (mJson) {
          try {
            const parsedM = JSON.parse(mJson);
            const tweetTxt = (block.match(/TWEET:\s*(.+)/)?.[1] || parsedM.tweet || '').trim();
            return <MatrixChartCard key={idx} data={parsedM} tweet={tweetTxt} onCopy={onCopy} copiedId={copiedId} cid={`m-${idx}`} />;
          } catch {}
        }

        const cid = `b-${idx}`;
        const cleanCopy = block.split('\n').map((l) => l.replace(/^#{1,4}\s*/, '').replace(/\*\*(.*?)\*\*/g, '$1')).join('\n').trim();
        const rA = block.match(/(?:^|\n)A:\s*([\s\S]*?)(?=\nB:|\n---|$)/)?.[1]?.trim();
        const rB = block.match(/(?:^|\n)B:\s*([\s\S]*?)(?=\n\d+\)|\n---|$)/)?.[1]?.trim();
        const dEN = block.match(/(?:^|\n)EN:\s*([\s\S]*?)(?=\nRU:|\n---|$)/)?.[1]?.trim();
        const dRU = block.match(/(?:^|\n)RU:\s*([\s\S]*?)(?=\n---|$)/)?.[1]?.trim();
        const dTitle = dEN ? block.split('\n').find((l) => l.trim() && !/^(EN|RU):/i.test(l.trim())) : null;
        const num = block.match(/^(\d+)\)\s+@/)?.[1];
        const tweetId = block.match(/\/status\/(\d+)/)?.[1] || '';
        const badge = dTitle ? cleanLine(dTitle) : num ? `Пост ${num}` : `Материал ${idx + 1}`;
        const isPost = !rA && !rB && !dEN && !/^\[.+\]/.test(cleanCopy) && !/^(1\.|ЛИДЕР|АНАТОМИЯ|ЧТО СЕЙЧАС|Что написали|РАЗБОР)/i.test(cleanCopy);
        const ru = hasTr ? translatedBlocks[idx] : '';
        const showEN = !hasTr || viewMode === 'en' || viewMode === 'bilingual';
        const showRU = hasTr && (viewMode === 'ru' || viewMode === 'bilingual') && Boolean(ru);

        return (
          <div key={idx} style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }} className="border rounded-xl p-4 transition">
            <div style={{ borderColor: 'var(--border)' }} className="flex items-center justify-between gap-2 mb-2.5 pb-2 border-b flex-wrap">
              <div className="flex items-center gap-2">
                <span style={{ color: 'var(--text-muted)' }} className="text-[11px] font-semibold uppercase tracking-wider">{badge}</span>
                {isPost && (
                  <span style={{ backgroundColor: cleanCopy.length <= 280 ? 'var(--ok-soft)' : 'var(--accent-soft)', color: cleanCopy.length <= 280 ? 'var(--ok)' : 'var(--accent)' }} className="font-mono-clean text-[11px] px-2 py-0.5 rounded-md font-medium">
                    {cleanCopy.length} / 280
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {rA && (
                  <button onClick={() => onCopy(rA, `${cid}-a`)} className="odin-btn odin-btn-secondary text-xs px-2.5 py-1 rounded-lg flex items-center gap-1">
                    {copiedId === `${cid}-a` ? <Check className="w-3 h-3" style={{ color: 'var(--ok)' }} /> : <Copy className="w-3 h-3" />}
                    <span>{copiedId === `${cid}-a` ? 'Скопировано' : 'Вариант A'}</span>
                  </button>
                )}
                {rB && (
                  <button onClick={() => onCopy(rB, `${cid}-b`)} className="odin-btn odin-btn-secondary text-xs px-2.5 py-1 rounded-lg flex items-center gap-1">
                    {copiedId === `${cid}-b` ? <Check className="w-3 h-3" style={{ color: 'var(--ok)' }} /> : <Copy className="w-3 h-3" />}
                    <span>{copiedId === `${cid}-b` ? 'Скопировано' : 'Вариант B'}</span>
                  </button>
                )}
                {(rA || rB) && typeof onMarkReplied === 'function' && (
                  <button onClick={() => onMarkReplied(tweetId, idx)} className="odin-btn odin-btn-secondary text-xs px-2 py-1 rounded-lg flex items-center gap-1" title="Скрыть пост — больше не показывать в радаре">
                    <Check className="w-3 h-3" style={{ color: 'var(--ok)' }} /><span>Ответил</span>
                  </button>
                )}
                {dEN && (
                  <button onClick={() => onCopy(dEN, `${cid}-en`)} className="odin-btn odin-btn-secondary text-xs px-2.5 py-1 rounded-lg flex items-center gap-1">
                    {copiedId === `${cid}-en` ? <Check className="w-3 h-3" style={{ color: 'var(--ok)' }} /> : <Copy className="w-3 h-3" />}
                    <span>{copiedId === `${cid}-en` ? 'Скопировано' : 'Копировать EN'}</span>
                  </button>
                )}
                {!rA && !rB && !dEN && (
                  <>
                    <button onClick={() => onCopy(cleanCopy, cid)} className="odin-btn odin-btn-secondary text-xs px-2.5 py-1 rounded-lg flex items-center gap-1">
                      {copiedId === cid ? <Check className="w-3.5 h-3.5" style={{ color: 'var(--ok)' }} /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedId === cid ? 'Скопировано' : 'Копировать EN'}</span>
                    </button>
                    {isPost && (
                      <a href={`https://x.com/intent/post?text=${encodeURIComponent(cleanCopy)}`} target="_blank" rel="noopener noreferrer" className="odin-btn odin-btn-secondary text-xs px-2.5 py-1 rounded-lg flex items-center gap-1">
                        <Send className="w-3 h-3" /><span>В X</span>
                      </a>
                    )}
                  </>
                )}
              </div>
            </div>

            {dEN ? (
              <div className="space-y-2.5">
                <div style={{ color: 'var(--text-primary)' }} className="text-[13.5px] leading-relaxed whitespace-pre-wrap">{dEN}</div>
                {dRU && (
                  <div style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }} className="rounded-lg p-3 text-xs leading-relaxed">
                    <span style={{ color: 'var(--accent)' }} className="font-semibold uppercase text-[10px] mr-1.5">Перевод:</span>{dRU}
                  </div>
                )}
              </div>
            ) : (
              <>
                {showEN && <div className="space-y-1">{block.split('\n').map((l, i) => <FormattedLine key={i} line={l} />)}</div>}
                {showRU && (
                  <div style={{ backgroundColor: showEN ? 'var(--bg-subtle)' : 'transparent', borderColor: 'var(--border)' }} className={showEN ? 'mt-3 pt-2.5 border-t rounded-lg p-3 space-y-1' : 'space-y-1'}>
                    {ru.split('\n').map((l, i) => <FormattedLine key={i} line={l} muted={showEN} />)}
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
  const [theme, setTheme] = useState(() => localStorage.getItem('ODIN_THEME') || 'travertine');
  const [activeBotId, setActiveBotId] = useState('post-studio');
  const [selectedFormatId, setSelectedFormatId] = useState('trends');
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('ODIN_GEMINI_API_KEY') || '');
  const [modal, setModal] = useState(null);
  const [inputs, setInputs] = useState(() => Object.fromEntries(BOTS_CONFIG.map((b) => [b.id, b.defaultInput])));
  const [images, setImages] = useState([]);
  const [outputs, setOutputs] = useState({});
  const [translations, setTranslations] = useState({});
  const [viewMode, setViewMode] = useState('bilingual');
  const [translating, setTranslating] = useState(false);
  const [discovering, setDiscovering] = useState(false);
  const [candidates, setCandidates] = useState([]);
  const [discoverMsg, setDiscoverMsg] = useState('');
  const [replyOffset, setReplyOffset] = useState(0);
  const [trIn, setTrIn] = useState('');
  const [trOut, setTrOut] = useState('');
  const [trLoading, setTrLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  const fileRef = useRef(null);
  const radar = useTwitterRadar(setInputs, setOutputs);
  const prevScan = useRef(false);
  const activeBot = BOTS_CONFIG.find((b) => b.id === activeBotId);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('ODIN_THEME', theme);
  }, [theme]);

  const syncDrafts = async (overwrite = false) => {
    try {
      const r = await fetch('http://localhost:3001/api/tweets');
      if (!r.ok) return;
      const drafts = (await r.json())?.drafts || {};
      setOutputs((prev) => {
        const next = { ...prev };
        BOTS_CONFIG.forEach((b) => {
          const val = drafts[b.id] || (b.id === 'grok' ? drafts['grok-core'] : '');
          if (val && (overwrite || !next[b.id])) next[b.id] = val;
        });
        return next;
      });
    } catch {}
  };

  useEffect(() => { syncDrafts(false); }, []);
  useEffect(() => {
    if (prevScan.current && !radar.isScanning) {
      syncDrafts(true);
      setReplyOffset(0);
      const t1 = setTimeout(() => syncDrafts(true), 400);
      const t2 = setTimeout(() => syncDrafts(true), 7000);
      return () => { clearTimeout(t1); clearTimeout(t2); };
    }
    prevScan.current = radar.isScanning;
  }, [radar.isScanning]);

  const attachFiles = (files) => {
    Array.from(files || []).forEach((f) => {
      if (!f.type?.startsWith('image/')) return;
      const r = new FileReader();
      r.onload = () => {
        const url = String(r.result || '');
        const idx = url.indexOf(',');
        if (idx !== -1) setImages((p) => [...p, { id: `${Date.now()}_${Math.random()}`, mimeType: f.type, data: url.slice(idx + 1), previewUrl: url }].slice(0, 4));
      };
      r.readAsDataURL(f);
    });
  };

  const handlePaste = (e) => {
    if (activeBotId !== 'dialog-helper') return;
    const files = [...(e.clipboardData?.items || [])].filter((i) => i.type?.startsWith('image/')).map((i) => i.getAsFile()).filter(Boolean);
    if (files.length) { e.preventDefault(); attachFiles(files); }
  };

  const runBot = async (customOffset = 0, overrideInput = null) => {
    if (!activeBot) return;
    setLoading(true);
    const offset = typeof customOffset === 'number' ? customOffset : 0;
    const payloadInput = overrideInput ?? (inputs[activeBotId] || '');
    try {
      const res = await fetch('http://localhost:3001/api/run-bot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          botId: activeBotId,
          systemPrompt: activeBot.systemPrompt,
          input: payloadInput,
          images: activeBotId === 'dialog-helper' ? images.map(({ mimeType, data }) => ({ mimeType, data })) : [],
          offset
        })
      });
      const data = await res.json();
      if (!res.ok || !data.text) throw new Error(data.error || 'Ошибка сервера');
      if (activeBotId === 'reply-radar') {
        setReplyOffset(offset);
        setOutputs((p) => ({ ...p, [activeBotId]: offset > 0 && p[activeBotId] ? `${p[activeBotId].trim()}\n\n---\n\n${data.text.trim()}` : data.text }));
      } else {
        setOutputs((p) => ({ ...p, [activeBotId]: data.text }));
      }
    } catch (e) {
      setOutputs((p) => ({ ...p, [activeBotId]: `Ошибка: ${e.message}` }));
    } finally { setLoading(false); }
  };

  const markReplied = (tweetId, blockIdx) => {
    if (tweetId) {
      fetch('http://localhost:3001/api/mark-replied', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: tweetId })
      }).catch(() => {});
    }
    setOutputs((prev) => {
      const blocks = splitBlocks(prev[activeBotId] || '').filter((_, i) => i !== blockIdx);
      return { ...prev, [activeBotId]: blocks.join('\n\n---\n\n') };
    });
  };

  const discoverPeople = async () => {
    setDiscovering(true);
    setDiscoverMsg('');
    try {
      const r = await fetch('http://localhost:3001/api/discover-now', { method: 'POST' });
      const d = await r.json();
      if (r.ok && Array.isArray(d.candidates)) {
        setCandidates(d.candidates);
        if (!d.candidates.length) setDiscoverMsg('Новых подходящих авторов не найдено. Обнови ленту или впиши тему в поиск выше.');
      } else {
        setDiscoverMsg(d.error || 'Не удалось выполнить поиск.');
      }
    } catch { setDiscoverMsg('Сервер не отвечает (node server.js).'); } finally { setDiscovering(false); }
  };

  const addCandidate = async (handle) => {
    const cur = String(radar.trackedList || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (cur.some((a) => a.toLowerCase() === handle.toLowerCase())) return;
    const upd = [...cur, handle];
    await fetch('http://localhost:3001/api/accounts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ accounts: upd }) });
    radar.setTrackedList?.(upd.join(', '));
    setCandidates((p) => p.map((c) => (c.handle === handle ? { ...c, added: true } : c)));
  };

  const translateOut = async () => {
    const txt = outputs[activeBotId];
    if (!txt) return;
    if (translations[activeBotId]?.source === txt) { setViewMode((v) => (v === 'en' ? 'bilingual' : 'en')); return; }
    setTranslating(true);
    try {
      const r = await fetch('http://localhost:3001/api/translate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ target: 'ru', blocks: splitBlocks(txt) }) });
      const d = await r.json();
      if (r.ok && Array.isArray(d.translations)) { setTranslations((p) => ({ ...p, [activeBotId]: { source: txt, blocks: d.translations } })); setViewMode('bilingual'); }
    } catch (e) { alert(`Ошибка: ${e.message}`); } finally { setTranslating(false); }
  };

  const quickTranslate = async (target) => {
    if (!trIn.trim()) return;
    setTrLoading(true);
    try {
      const r = await fetch('http://localhost:3001/api/translate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ target, text: trIn }) });
      const d = await r.json();
      setTrOut(d.text || d.error || '');
    } catch (e) { setTrOut(e.message); } finally { setTrLoading(false); }
  };

  const copy = (t, id) => { navigator.clipboard.writeText(t); setCopiedId(id); setTimeout(() => setCopiedId(null), 1800); };
  const activeOut = outputs[activeBotId] || '';
  const activeTr = translations[activeBotId]?.source === activeOut ? translations[activeBotId].blocks : null;
  const totalTweets = radar.radarTweets?.length || 0;
  const nextOff = replyOffset + 20;

  return (
    <div style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }} className="flex flex-col lg:flex-row min-h-screen lg:h-screen antialiased lg:overflow-hidden">
      <aside style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }} className="hidden lg:flex w-64 shrink-0 border-r flex-col justify-between">
        <div className="min-h-0 flex flex-col">
          <div style={{ borderColor: 'var(--border)' }} className="px-5 py-4 border-b flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }} className="w-8 h-8 rounded-lg flex items-center justify-center"><Columns className="w-4 h-4" /></div>
              <div>
                <h1 className="font-editorial text-xl font-bold leading-none tracking-tight">ODIN</h1>
                <p style={{ color: 'var(--text-muted)' }} className="text-[11px] mt-0.5">Editorial Desk</p>
              </div>
            </div>
            <button onClick={() => setModal('settings')} className="odin-btn p-1.5 rounded-lg hover:opacity-75" style={{ color: 'var(--text-muted)' }} title="Настройки"><Settings className="w-4 h-4" /></button>
          </div>
          <div className="p-2.5 space-y-0.5 overflow-y-auto flex-1">
            {BOTS_CONFIG.map((bot) => {
              const Icon = bot.icon;
              const isAct = bot.id === activeBotId;
              return (
                <button key={bot.id} onClick={() => setActiveBotId(bot.id)} style={{ backgroundColor: isAct ? 'var(--accent-soft)' : 'transparent', color: isAct ? 'var(--text-primary)' : 'var(--text-secondary)', borderColor: isAct ? 'var(--accent)' : 'transparent' }} className="odin-btn w-full flex items-center gap-2.5 px-3 py-2 rounded-lg border text-left">
                  <Icon className="w-4 h-4 shrink-0" style={{ color: isAct ? 'var(--accent)' : 'var(--text-muted)' }} strokeWidth={1.75} />
                  <span className="text-[13px] font-medium truncate flex-1">{bot.name}</span>
                  {outputs[bot.id] && <span style={{ backgroundColor: 'var(--ok)' }} className="w-1.5 h-1.5 rounded-full shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
        <div style={{ borderColor: 'var(--border)' }} className="p-3 border-t">
          <button onClick={() => setModal('git')} className="odin-btn odin-btn-secondary w-full flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-medium">
            <GitBranch className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} /><span>Синхронизация Git</span>
          </button>
        </div>
      </aside>

      <main className="flex-1 min-w-0 min-h-0 flex flex-col">
        <header style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }} className="shrink-0 border-b px-4 lg:px-7 py-3 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            {activeBot && (
              <>
                <div style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--accent)', borderColor: 'var(--border)' }} className="p-2 rounded-lg border shrink-0"><activeBot.icon className="w-4 h-4" strokeWidth={1.75} /></div>
                <div className="min-w-0">
                  <h2 className="font-editorial text-xl font-bold leading-tight truncate">{activeBot.name}</h2>
                  <p style={{ color: 'var(--text-muted)' }} className="text-xs truncate">{activeBot.description}</p>
                </div>
              </>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)' }} className="flex items-center gap-1 p-1 rounded-lg border">
              {THEMES.map((t) => (
                <button key={t.id} onClick={() => setTheme(t.id)} style={{ backgroundColor: theme === t.id ? 'var(--bg-elevated)' : 'transparent', color: theme === t.id ? 'var(--text-primary)' : 'var(--text-muted)' }} className="odin-btn flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium">
                  <span style={{ backgroundColor: t.swatch }} className="w-2.5 h-2.5 rounded-full border border-black/15" /><span className="hidden sm:inline">{t.label}</span>
                </button>
              ))}
            </div>
            <button onClick={() => setModal('tr')} className="odin-btn odin-btn-secondary flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg font-medium">
              <Languages className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} /><span>Переводчик</span>
            </button>
          </div>
        </header>

        <div style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }} className="flex lg:hidden gap-1.5 px-4 py-2 border-b overflow-x-auto shrink-0">
          {BOTS_CONFIG.map((bot) => (
            <button key={bot.id} onClick={() => setActiveBotId(bot.id)} className={`odin-btn px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${bot.id === activeBotId ? 'odin-btn-primary' : 'odin-btn-secondary'}`}>{bot.name}</button>
          ))}
        </div>

        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 gap-5 p-4 lg:p-6 lg:overflow-hidden">
          <div onPaste={handlePaste} onDragOver={(e) => activeBotId === 'dialog-helper' && e.preventDefault()} onDrop={(e) => { if (activeBotId === 'dialog-helper') { e.preventDefault(); attachFiles(e.dataTransfer?.files); } }} style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }} className="flex flex-col min-h-[460px] lg:h-full lg:min-h-0 border rounded-xl p-5 overflow-hidden">
            <div className="flex items-center justify-between mb-3 shrink-0">
              <label style={{ color: 'var(--text-muted)' }} className="text-xs font-semibold uppercase tracking-wider flex items-center gap-2"><Code className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} /> Черновик и данные</label>
              <button onClick={() => { setInputs((p) => ({ ...p, [activeBotId]: activeBot.defaultInput })); if (activeBotId === 'post-studio') setSelectedFormatId('trends'); if (activeBotId === 'dialog-helper') setImages([]); }} className="odin-btn text-xs flex items-center gap-1 hover:opacity-75" style={{ color: 'var(--text-muted)' }}><RefreshCw className="w-3 h-3" /> Сбросить</button>
            </div>

            {activeBotId === 'post-studio' && (
              <div className="mb-3 shrink-0 flex flex-wrap gap-1.5">
                {POST_FORMATS.map((f) => {
                  const FIcon = f.icon;
                  return (
                    <button
                      key={f.id}
                      onClick={() => {
                        setSelectedFormatId(f.id);
                        const clean = (inputs['post-studio'] || '').replace(/^\[Формат:[^\]]+\]\s*\n*/i, '').trim();
                        const nextTxt = f.autoRun ? `${f.tag}\nТема из свежих взлетевших постов.` : `${f.tag}\n${clean}`;
                        setInputs((p) => ({ ...p, 'post-studio': nextTxt }));
                        if (f.autoRun) setTimeout(() => runBot(0, nextTxt), 40);
                      }}
                      className={`odin-chip text-xs px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 ${selectedFormatId === f.id ? 'odin-chip-active' : ''}`}
                    >
                      <FIcon className="w-3.5 h-3.5" /><span>{f.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {activeBotId === 'dialog-helper' && (
              <div style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-strong)' }} className="mb-3 shrink-0 border border-dashed rounded-xl p-3">
                <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                  <span style={{ color: 'var(--text-secondary)' }} className="flex items-center gap-2"><Image className="w-4 h-4" style={{ color: 'var(--accent)' }} /> Вставь скрин через Ctrl+V</span>
                  <div className="flex gap-1.5">
                    <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { attachFiles(e.target.files); e.target.value = ''; }} />
                    <button onClick={() => fileRef.current?.click()} className="odin-btn odin-btn-secondary px-2.5 py-1 rounded-lg text-xs font-medium">+ Скрин</button>
                    {images.length > 0 && <button onClick={() => setImages([])} className="odin-btn odin-btn-secondary px-2 py-1 rounded-lg"><Trash2 className="w-3.5 h-3.5" /></button>}
                  </div>
                </div>
                {images.length > 0 && <div className="mt-2.5 flex gap-2 flex-wrap">{images.map((im) => <div key={im.id} style={{ borderColor: 'var(--border)' }} className="relative rounded-lg overflow-hidden border"><img src={im.previewUrl} alt="" className="h-20 w-auto object-cover" /><button onClick={() => setImages((p) => p.filter((x) => x.id !== im.id))} style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }} className="odin-btn absolute top-1 right-1 p-0.5 rounded"><X className="w-3 h-3" /></button></div>)}</div>}
              </div>
            )}

            <SafeBoundary resetKey={activeBotId}>
              <div className="odin-radar-host shrink-0"><RadarControlPanel activeBotId={activeBotId} {...radar} /></div>
            </SafeBoundary>

            {(activeBotId === 'reply-radar' || activeBotId === 'researcher') && (
              <div className="mb-3 shrink-0">
                <button onClick={discoverPeople} disabled={discovering} className="odin-btn odin-btn-secondary w-full py-2 px-3 rounded-lg text-xs font-medium flex items-center justify-center gap-2">
                  {discovering ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />}
                  <span>{discovering ? 'Ищу авторов в нише...' : 'Найти новых авторов и посты'}</span>
                </button>
                {discoverMsg && <p style={{ color: 'var(--text-muted)' }} className="text-[11px] mt-1.5 text-center">{discoverMsg}</p>}
                {candidates.length > 0 && (
                  <div style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)' }} className="mt-2 border rounded-xl p-2.5 max-h-40 overflow-y-auto space-y-1.5">
                    <div className="flex justify-between text-[11px] px-1"><span style={{ color: 'var(--text-muted)' }}>Кандидаты в ленту:</span><button onClick={() => setCandidates([])} className="odin-btn" style={{ color: 'var(--text-muted)' }}>Скрыть</button></div>
                    {candidates.map((c) => (
                      <div key={c.handle} style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }} className="flex items-center justify-between gap-2 p-2 rounded-lg border text-xs">
                        <div className="min-w-0 flex-1">
                          <a href={c.sampleUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)' }} className="font-semibold hover:underline">@{c.handle}</a>
                          <span style={{ color: 'var(--text-muted)' }} className="text-[11px] ml-2">{c.followers ? `${c.followers} подп.` : ''} • {c.sampleAge}</span>
                          <p style={{ color: 'var(--text-secondary)' }} className="text-[11px] truncate">{c.reason}</p>
                        </div>
                        <button onClick={() => addCandidate(c.handle)} disabled={c.added} className="odin-btn odin-btn-secondary shrink-0 px-2.5 py-1 rounded-md text-[11px] font-medium flex items-center gap-1">
                          {c.added ? <Check className="w-3 h-3" style={{ color: 'var(--ok)' }} /> : <UserPlus className="w-3 h-3" />}<span>{c.added ? 'Добавлен' : 'В радар'}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <textarea value={inputs[activeBotId] || ''} onChange={(e) => setInputs((p) => ({ ...p, [activeBotId]: e.target.value }))} placeholder="Напиши заметку, мысль или вставь переписку..." style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border)', color: 'var(--text-primary)' }} className="flex-1 min-h-[160px] lg:min-h-0 w-full border rounded-xl p-4 text-[13px] focus:outline-none resize-none font-mono-clean overflow-y-auto" />

            <div className="mt-4 shrink-0 flex items-center justify-between gap-2 flex-wrap">
              <span style={{ color: 'var(--text-muted)' }} className="text-xs">Ручная публикация</span>
              <div className="flex items-center gap-2">
                {activeBotId === 'reply-radar' && totalTweets > 20 && nextOff < totalTweets && (
                  <button onClick={() => runBot(nextOff)} disabled={loading} className="odin-btn odin-btn-secondary px-3.5 py-2 rounded-lg text-xs font-medium">+ След. 20 ({nextOff + 1}–{Math.min(nextOff + 20, totalTweets)})</button>
                )}
                <button onClick={() => runBot(0)} disabled={loading} className="odin-btn odin-btn-primary flex items-center gap-2 px-5 py-2.5 rounded-lg font-medium text-sm">
                  {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                  <span>{loading ? 'Обработка...' : activeBotId === 'post-studio' ? 'Сделать 4 варианта' : activeBotId === 'reply-radar' ? 'Реплаи 1–20' : 'Запустить'}</span>
                </button>
              </div>
            </div>
          </div>

          <div style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }} className="flex flex-col min-h-[460px] lg:h-full lg:min-h-0 border rounded-xl p-5 overflow-hidden">
            <div className="flex items-center justify-between gap-2 mb-3 shrink-0 flex-wrap">
              <label style={{ color: 'var(--text-muted)' }} className="text-xs font-semibold uppercase tracking-wider flex items-center gap-2"><Terminal className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} /> Готовые материалы</label>
              {activeOut && (
                <div className="flex items-center gap-2">
                  {activeTr ? (
                    <div style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)' }} className="flex border rounded-lg p-0.5 text-[11px]">
                      {['en', 'bilingual', 'ru'].map((m) => (
                        <button key={m} onClick={() => setViewMode(m)} style={{ backgroundColor: viewMode === m ? 'var(--accent)' : 'transparent', color: viewMode === m ? 'var(--accent-fg)' : 'var(--text-muted)' }} className="odin-btn px-2 py-0.5 rounded-md font-medium">{m === 'bilingual' ? 'EN + RU' : m.toUpperCase()}</button>
                      ))}
                    </div>
                  ) : activeBotId !== 'dialog-helper' && (
                    <button onClick={translateOut} disabled={translating} className="odin-btn odin-btn-secondary text-xs px-2.5 py-1 rounded-lg flex items-center gap-1">
                      {translating ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Languages className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />}<span>{translating ? 'Перевод...' : 'Перевести на RU'}</span>
                    </button>
                  )}
                  <button onClick={() => copy(activeOut, 'out')} className="odin-btn odin-btn-secondary text-xs px-2.5 py-1 rounded-lg font-medium flex items-center gap-1">
                    {copiedId === 'out' ? <Check className="w-3.5 h-3.5" style={{ color: 'var(--ok)' }} /> : <Copy className="w-3.5 h-3.5" />}<span>{copiedId === 'out' ? 'Скопировано' : 'Копировать всё'}</span>
                  </button>
                </div>
              )}
            </div>
            <div style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border)' }} className="flex-1 min-h-0 border rounded-xl p-4 overflow-y-auto">
              <SafeBoundary resetKey={`${activeBotId}-${activeOut.slice(0, 20)}`}>
                {activeOut ? (
                  <OutputBlocks
                    text={activeOut}
                    translatedBlocks={activeTr}
                    viewMode={viewMode}
                    copiedId={copiedId}
                    onCopy={copy}
                    onMarkReplied={activeBotId === 'reply-radar' ? markReplied : null}
                  />
                ) : (
                  <div style={{ color: 'var(--text-muted)' }} className="h-full flex flex-col items-center justify-center text-sm">
                    {activeBotId === 'reply-radar' ? 'Нажми «Реплаи 1–20» или «Обновить ленту»' : 'Выбери формат слева и нажми кнопку запуска'}
                  </div>
                )}
              </SafeBoundary>
            </div>
          </div>
        </div>
      </main>

      {modal === 'tr' && (
        <div className="fixed inset-0 bg-black/45 backdrop-blur-[2px] flex items-center justify-center z-50 p-4">
          <div style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }} className="border rounded-xl p-6 w-full max-w-2xl shadow-xl">
            <div className="flex justify-between items-center mb-3"><h3 className="font-editorial text-xl font-bold">Переводчик RU ↔ English для X</h3><button onClick={() => setModal(null)} className="odin-btn"><X className="w-4 h-4" style={{ color: 'var(--text-muted)' }} /></button></div>
            <textarea value={trIn} onChange={(e) => setTrIn(e.target.value)} rows={4} placeholder="Мысль на русском или пост из X..." style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border)', color: 'var(--text-primary)' }} className="w-full border rounded-xl p-3 text-sm resize-none focus:outline-none" />
            <div className="flex gap-2 mt-3 flex-wrap">
              <button onClick={() => quickTranslate('en_x')} disabled={trLoading} className="odin-btn odin-btn-primary px-4 py-2 text-xs font-medium rounded-lg">{trLoading ? 'Перевожу...' : 'В живой English'}</button>
              <button onClick={() => quickTranslate('ru_single')} disabled={trLoading} className="odin-btn odin-btn-secondary px-4 py-2 text-xs rounded-lg">На русский</button>
              {trOut && <button onClick={() => copy(trOut, 'trc')} className="odin-btn odin-btn-secondary ml-auto px-3 py-2 text-xs rounded-lg">{copiedId === 'trc' ? 'Скопировано' : 'Копировать'}</button>}
              {trOut && <button onClick={() => { setInputs((p) => ({ ...p, [activeBotId]: trOut })); setModal(null); }} className="odin-btn odin-btn-secondary px-3 py-2 text-xs rounded-lg font-medium">В редактор</button>}
            </div>
            {trOut && <div style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border)' }} className="mt-3 border rounded-xl p-4 max-h-60 overflow-y-auto space-y-1">{trOut.split('\n').map((l, i) => <FormattedLine key={i} line={l} />)}</div>}
          </div>
        </div>
      )}

      {modal === 'settings' && (
        <div className="fixed inset-0 bg-black/45 backdrop-blur-[2px] flex items-center justify-center z-50 p-4">
          <div style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }} className="border rounded-xl p-6 w-full max-w-md shadow-xl">
            <h3 className="font-editorial text-xl font-bold mb-2">Настройки</h3>
            <p style={{ color: 'var(--text-muted)' }} className="text-xs mb-3">Опциональный ключ Gemini (обычно берётся из .env на сервере).</p>
            <input type="password" value={apiKey} onChange={(e) => { setApiKey(e.target.value); localStorage.setItem('ODIN_GEMINI_API_KEY', e.target.value); }} placeholder="Gemini API Key" style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border)', color: 'var(--text-primary)' }} className="w-full border rounded-lg p-3 text-sm font-mono-clean" />
            <div className="mt-4 flex justify-end"><button onClick={() => setModal(null)} className="odin-btn odin-btn-primary px-4 py-2 text-xs font-medium rounded-lg">Готово</button></div>
          </div>
        </div>
      )}

      {modal === 'git' && (
        <div className="fixed inset-0 bg-black/45 backdrop-blur-[2px] flex items-center justify-center z-50 p-4">
          <div style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }} className="border rounded-xl p-6 w-full max-w-lg text-xs space-y-3 shadow-xl">
            <h3 className="font-editorial text-xl font-bold">Синхронизация ПК ↔ Ноут</h3>
            <div style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border)' }} className="p-3 rounded-lg border font-mono-clean space-y-1.5">
              <div style={{ color: 'var(--accent)' }}>git add . &amp;&amp; git commit -m "update" &amp;&amp; git push</div>
              <div style={{ color: 'var(--ok)' }}>git pull</div>
            </div>
            <div className="flex justify-end"><button onClick={() => setModal(null)} className="odin-btn odin-btn-secondary px-4 py-2 text-xs rounded-lg font-medium">Закрыть</button></div>
          </div>
        </div>
      )}
    </div>
  );
}