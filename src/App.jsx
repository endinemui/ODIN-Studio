import React, { useState, useEffect } from 'react';
import { 
  Bot, Terminal, Play, Settings, RefreshCw, Copy, Check, 
  Search, Newspaper, Flame, MessageSquare, BarChart2, 
  FileText, DollarSign, CreditCard, Compass, Cpu, 
  Sparkles, Code, GitBranch, ArrowRight, ShieldCheck
} from 'lucide-react';

const BOTS_CONFIG = [
  {
    id: 'grok',
    name: 'Grok Core',
    icon: Cpu,
    category: 'Оркестрация',
    color: 'from-blue-500 to-cyan-500',
    description: 'Главный ИИ-собеседник. Собирает черновики, прорабатывает идеи и ведает общей стратегией.',
    systemPrompt: `Ты — Grok Core, главный ординатор системы ODIN Studio. Твоя задача — вести диалог с автором, помогать дорабатывать посты, генерировать идеи и координировать работу остальных 9 ботов. Никогда не отравляй автопосты от лица автора.`,
    defaultInput: 'Придумай 3 концепта тредов про Vibe Coding и интеграцию LLM в workflow веб-разработчика.'
  },
  {
    id: 'researcher',
    name: 'Researcher',
    icon: Search,
    category: 'Данные',
    color: 'from-amber-500 to-orange-500',
    description: 'Ищет посты, которые взлетели за ночь/день в вашей нише, и раскладывает причины их вирусности.',
    systemPrompt: `Ты — Researcher в ODIN Studio. Разбери переданные посты за день. Выдели 3–5 лучших: укажи хук, суть, причину вирусности и дай 1–2 адаптации под тему Web3 / AI / Vibe Coding. Без автопостинга.`,
    defaultInput: 'Вот 3 поста с высоким вовлечением в теме AI за сегодня:\n1) " I replaced my entire QA team with 3 LLM agents..."\n2) "Vibe coding is not just prompt engineering. Here is the stack..."'
  },
  {
    id: 'news-radar',
    name: 'News Radar',
    icon: Newspaper,
    category: 'Данные',
    color: 'from-red-500 to-rose-500',
    description: 'Мониторит главные новости в AI/Web3, сверяет источники и готовит 2 черновика с разным углом.',
    systemPrompt: `Ты — News Radar в ODIN Studio. Выдели суть новости, проверь факты и подготовь 2 черновика поста: 1) Практический/Builder угол, 2) Реакция на тренд.`,
    defaultInput: 'Новость дня: OpenAI анонсировала новый API для вызова автономных агентов с поддержкой веб-поиска.'
  },
  {
    id: 'hook-lab',
    name: 'Hook Lab',
    icon: Flame,
    category: 'Аналитика',
    color: 'from-pink-500 to-rose-400',
    description: 'Превращает сырую идею в 5 мощных цепляющих хуков (первая строка/твит) по формулам вирусности.',
    systemPrompt: `Ты — Hook Lab. Разбери идею автора и предложи 5 вариаций хуков: 1) Контраст/Ошибка, 2) Цифры/Результат, 3) Проблема->Награда, 4) Интрига, 5) Ультиматум.`,
    defaultInput: 'Идея: Как я перестал писать стандартный boilerplate-код и перешёл на Vibe Coding с Claude и Cursor.'
  },
  {
    id: 'reply-radar',
    name: 'Reply Radar',
    icon: MessageSquare,
    category: 'Данные',
    color: 'from-amber-600 to-yellow-500',
    description: 'Находит свежие посты инфлюенсеров и предлагает ценные углы для ранних реплаев под ними.',
    systemPrompt: `Ты — Reply Radar. Подскажи 3 варианта ценного комментария к посту крупного автора. Ответ должен добавлять экспертную мысль, а не быть шаблонным ИИ-мусором.`,
    defaultInput: 'Пост крупного автора (@tech_lead): "Junior developers who only rely on AI will lose their jobs in 2 years. Agree or disagree?"'
  },
  {
    id: 'analytics-coach',
    name: 'Analytics Coach',
    icon: BarChart2,
    category: 'Аналитика',
    color: 'from-emerald-500 to-teal-500',
    description: 'Вечерний разбор метрик в 22:00: что дало показы/реплаи, что просело и 1 главный фокус на завтра.',
    systemPrompt: `Ты — Analytics Coach в ODIN Studio. Проанализируй метрики автора за день (показы, реплаи, подписки). Дай краткий итог: Что сработало, Что просело, 1 фокус на завтра.`,
    defaultInput: 'Дневная статистика:\n- Пост про Cursor: 14,200 показов, 48 реплаев, 120 закладок.\n- Тред про Solana: 1,100 показов, 2 реплая.\n- Реплаи у крупных аккаунтов: 15 шт.'
  },
  {
    id: 'post-mortem',
    name: 'Post-Mortem',
    icon: FileText,
    category: 'Аналитика',
    color: 'from-purple-500 to-indigo-500',
    description: 'Глубокий разбор конкретного вирусного или провалившегося поста для извлечения шаблона.',
    systemPrompt: `Ты — Post-Mortem бот. Разложи выбранный пост на составляющие: структурируй хук, динамику подачи, точку удержания и объясни, как воспроизвести успех.`,
    defaultInput: 'Пост: "I built an app in 4 hours using Vibe Coding with zero budget. Here is my exact stack and prompt library 👇 (12k likes)"'
  },
  {
    id: 'sponsorship-hunter',
    name: 'Sponsorship Hunter',
    icon: DollarSign,
    category: 'Монетизация',
    color: 'from-orange-500 to-amber-500',
    description: 'Ищет бренды, запускающие кампании в X, и готовит короткие питчи для предложений сотрудничества.',
    systemPrompt: `Ты — Sponsorship Hunter. Сформулируй персонализированный краткий питч (Cold DM или Email) для бренда в нише AI/Web3, учитывая аудиторию автора.`,
    defaultInput: 'Бренд: Новая платформой для деплоя ИИ-агентов (AgentDeploy.ai). Выдели ключевые преимущества для моих 8.5K подписчиков-разработчиков.'
  },
  {
    id: 'invoice-chaser',
    name: 'Invoice Chaser',
    icon: CreditCard,
    category: 'Монетизация',
    color: 'from-red-400 to-pink-600',
    description: 'Отслеживает статус выплат за интеграции и готовит вежливые, но чёткие напоминания о счетах.',
    systemPrompt: `Ты — Invoice Chaser. Составь вежливый профессиональный фоллоу-ап для спонсора/клиента, у которого задерживается оплата по согласованной интеграции.`,
    defaultInput: 'Клиент: CryptoSaaS Co. Оплата $350 за тред от 15 ноября. Задержка 5 дней.'
  },
  {
    id: 'growth-strategist',
    name: 'X Growth Strategist',
    icon: Compass,
    category: 'Стратегия',
    color: 'from-teal-400 to-emerald-600',
    description: 'Глобальное планирование сетки контента, позиционирования и воронки подписок на недели вперёд.',
    systemPrompt: `Ты — X Growth Strategist в ODIN Studio. Составь недельный стратегический план контента (комбинация тредов, GM-постов, кейсов и вирусных тестов) для роста с 8K до 15K фолловеров.`,
    defaultInput: 'Текущий статус: 8,600 подписчиков, цель — 15,000 за следующий месяц. Основные ниши: Vibe Coding и Web3 AI.'
  }
];

export default function OdinStudioApp() {
  const [activeBotId, setActiveBotId] = useState('grok');
  const [apiKey, setApiKey] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [showGitModal, setShowGitModal] = useState(false);
  const [inputs, setInputs] = useState({});
  const [outputs, setOutputs] = useState({});
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  const activeBot = BOTS_CONFIG.find(b => b.id === activeBotId);

  useEffect(() => {
    const savedKey = localStorage.getItem('ODIN_GEMINI_API_KEY');
    if (savedKey) setApiKey(savedKey);
    
    // Инициализация стандартных полей ввода
    const initialInputs = {};
    BOTS_CONFIG.forEach(b => {
      initialInputs[b.id] = b.defaultInput;
    });
    setInputs(initialInputs);
  }, []);

  const saveApiKey = (key) => {
    setApiKey(key);
    localStorage.setItem('ODIN_GEMINI_API_KEY', key);
  };

  const handleRunBot = async () => {
    setLoading(true);
    const currentInput = inputs[activeBotId] || '';

    try {
      if (!apiKey) {
        // Имитация ответа в Demo Mode
        await new Promise(r => setTimeout(r, 1200));
        setOutputs(prev => ({
          ...prev,
          [activeBotId]: `[ODIN DEMO MODE — Добавьте Gemini API Key в настройках ⚙️]\n\nРезультат обработки для ${activeBot.name}:\n\n1. Анализ входного сигнала пройден успешно.\n2. Сформировано 3 ключевых вывода.\n3. Готовый черновик для вашей ручной правки:\n\n"Vibe coding is changing everything. But 95% of devs use it wrong. Here is the framework I use daily 👇"\n\n(Все данные сформированы согласно вашим предохранителям без автопостинга).`
        }));
      } else {
        // Запрос к Gemini API
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              { role: 'user', parts: [{ text: `${activeBot.systemPrompt}\n\nВХОДНЫЕ ДАННЫЕ:\n${currentInput}` }] }
            ]
          })
        });
        const data = await response.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text || 'Ошибка при получении ответа от API.';
        setOutputs(prev => ({ ...prev, [activeBotId]: text }));
      }
    } catch (err) {
      setOutputs(prev => ({ ...prev, [activeBotId]: `Ошибка выполнения: ${err.message}` }));
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 font-sans antialiased overflow-hidden">
      
      {/* Боковая панель (Sidebar) */}
      <aside className="w-80 bg-slate-900 border-r border-slate-800 flex flex-col justify-between">
        <div>
          {/* Брендинг ODIN Studio */}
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
                  10-Bot AI Engine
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

          {/* Список ботов */}
          <div className="p-3 space-y-1 overflow-y-auto max-h-[calc(100vh-210px)]">
            <div className="px-3 py-1.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Команда Ассистентов
            </div>
            {BOTS_CONFIG.map(bot => {
              const Icon = bot.icon;
              const isActive = bot.id === activeBotId;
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
                    <div className="text-sm font-medium truncate">{bot.name}</div>
                    <div className="text-xs text-slate-500 truncate">{bot.category}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Футер сайдбара с Git-инструкцией */}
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
      <main className="flex-1 flex flex-col bg-slate-950 overflow-hidden">
        
        {/* Шапка текущего бота */}
        <header className="h-16 border-b border-slate-800 px-8 flex items-center justify-between bg-slate-900/40 backdrop-blur">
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
            <span className={`text-xs px-2.5 py-1 rounded-full border ${
              apiKey ? 'bg-emerald-950/60 border-emerald-800 text-emerald-400' : 'bg-amber-950/60 border-amber-800 text-amber-400'
            }`}>
              {apiKey ? 'Gemini API Подключен' : 'Demo Mode (Без ключа)'}
            </span>
          </div>
        </header>

        {/* Основной контент (Ввод / Вывод) */}
        <div className="flex-1 grid grid-cols-2 gap-6 p-8 overflow-hidden">
          
          {/* Левая колонка: Ввод данных */}
          <div className="flex flex-col h-full bg-slate-900/60 border border-slate-800 rounded-2xl p-5 shadow-xl">
            <div className="flex items-center justify-between mb-3">
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                <Code className="w-4 h-4 text-cyan-400" />
                Входные данные / Сигнал
              </label>
              <button
                onClick={() => setInputs(prev => ({ ...prev, [activeBotId]: activeBot.defaultInput }))}
                className="text-xs text-slate-500 hover:text-slate-300 flex items-center gap-1 transition"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Сбросить пресет
              </button>
            </div>
            
            <textarea
              value={inputs[activeBotId] || ''}
              onChange={(e) => setInputs({ ...inputs, [activeBotId]: e.target.value })}
              placeholder="Вставьте ссылки, посты, новости или цифры для анализа..."
              className="flex-1 w-full bg-slate-950 border border-slate-800 rounded-xl p-4 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 resize-none font-mono"
            />

            <div className="mt-4 flex items-center justify-between">
              <p className="text-xs text-slate-500">
                Ручной режим • Без автопостинга в X
              </p>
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
                <span>{loading ? 'Обработка...' : 'Запустить ассистента'}</span>
              </button>
            </div>
          </div>

          {/* Правая колонка: Вывод результатов */}
          <div className="flex flex-col h-full bg-slate-900/60 border border-slate-800 rounded-2xl p-5 shadow-xl">
            <div className="flex items-center justify-between mb-3">
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                <Terminal className="w-4 h-4 text-emerald-400" />
                Результат / Черновики
              </label>
              {outputs[activeBotId] && (
                <button
                  onClick={() => copyToClipboard(outputs[activeBotId], 'output')}
                  className="text-xs text-cyan-400 hover:text-cyan-300 flex items-center gap-1 transition"
                >
                  {copiedId === 'output' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedId === 'output' ? 'Скопировано!' : 'Скопировать всё'}</span>
                </button>
              )}
            </div>

            <div className="flex-1 bg-slate-950 border border-slate-800 rounded-xl p-4 overflow-y-auto">
              {outputs[activeBotId] ? (
                <pre className="text-sm text-slate-300 font-sans whitespace-pre-wrap leading-relaxed">
                  {outputs[activeBotId]}
                </pre>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-slate-600">
                  <Bot className="w-10 h-10 mb-2 stroke-1" />
                  <p className="text-sm">Нажмите «Запустить ассистента» для обработки</p>
                </div>
              )}
            </div>
          </div>

        </div>
      </main>

      {/* Модальное окно настроек (API Key) */}
      {showSettings && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <h3 className="text-lg font-semibold text-white mb-2">Настройки ODIN Studio</h3>
            <p className="text-xs text-slate-400 mb-4">
              Включите бесплатный API ключ Gemini для работы с реальной моделью gemini-2.5-flash.
            </p>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Google Gemini API Key</label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => saveApiKey(e.target.value)}
                  placeholder="AIzaSy..."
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

      {/* Модальное окно локального запуска через Git */}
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
              Вы можете склонировать этот проект к себе на ПК или ПК/ноутбук и запускать его локально в 1 команду:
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