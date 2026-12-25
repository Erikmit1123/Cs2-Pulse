import React from 'react';

export type PulseTheme = 'dark-violet' | 'black' | 'white';

interface TopBarProps {
  onNavigate: (sectionId: string) => void;
  onOpenReport: () => void;
  theme?: PulseTheme;
  onChangeTheme?: (theme: PulseTheme) => void;
}

const MENU_ITEMS: Array<{ id: string; label: string }> = [
  { id: 'hero', label: 'Главная' },
  { id: 'top20', label: 'Топ-20 про' },
  { id: 'profile', label: 'Поиск' },
  { id: 'compare', label: 'Сравнение' },
  { id: 'reports', label: 'AI-анализ' },
  { id: 'about', label: 'О проекте' },
];

const THEME_OPTIONS: Array<{ id: PulseTheme; label: string; title: string }> = [
  { id: 'dark-violet', label: 'Violet', title: 'Тёмно-фиолетовая тема' },
  { id: 'black', label: 'Black', title: 'Чёрная тема' },
  { id: 'white', label: 'White', title: 'Белая тема' },
];

export const TopBar: React.FC<TopBarProps> = ({
  onNavigate,
  onOpenReport,
  theme = 'dark-violet',
  onChangeTheme,
}) => {
  return (
    <header className="sticky top-0 z-40 border-b border-white/12 bg-[#06050A]/55 backdrop-blur-2xl shadow-[inset_0_-1px_0_rgba(255,255,255,0.06)]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('hero')}
          className="flex items-center gap-2.5 shrink-0 cursor-pointer group"
          aria-label="CS2 Pulse — на главную"
        >
          <span className="w-8 h-8 rounded-xl glass-subtle flex items-center justify-center border border-[#A855F7]/35 text-[#C084FC] font-display font-bold text-sm group-hover:border-[#C084FC]/60 transition-colors">
            P
          </span>
          <span className="flex flex-col items-start leading-none">
            <span className="font-display font-bold text-[15px] tracking-tight text-white">
              CS2 Pulse
            </span>
            <span className="text-[10px] font-mono-tabular text-[#A1A1AA] mt-0.5">
              player telemetry
            </span>
          </span>
        </button>

        {/* Zone 2: Compact single-row navigation */}
        <nav
          aria-label="Основное меню"
          className="hidden md:flex items-center gap-0.5 rounded-xl border border-white/10 bg-white/[0.03] p-1"
        >
          {MENU_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#D4D4D8] hover:text-white hover:bg-white/[0.08] transition-colors whitespace-nowrap cursor-pointer"
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Theme switch + report CTA */}
        <div className="flex items-center gap-2 shrink-0">
          <div
            className="hidden sm:flex items-center gap-0.5 rounded-xl border border-white/10 bg-white/[0.03] p-0.5"
            role="group"
            aria-label="Тема оформления"
          >
            {THEME_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                title={option.title}
                aria-label={option.title}
                aria-pressed={theme === option.id}
                onClick={() => onChangeTheme?.(option.id)}
                className={`px-2 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                  theme === option.id
                    ? 'bg-[#7C3AED]/35 text-white border border-[#A855F7]/50'
                    : 'text-[#A1A1AA] hover:text-white border border-transparent'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onOpenReport}
            className="h-9 px-3.5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-[#7C3AED] to-[#A855F7] border border-white/20 shadow-[0_0_22px_-8px_rgba(168,85,247,0.65)] hover:from-[#8B5CF6] hover:to-[#C084FC] transition-all cursor-pointer whitespace-nowrap"
          >
            AI-отчёт
          </button>
        </div>
      </div>

      {/* Mobile navigation row */}
      <nav
        aria-label="Основное меню (мобильная версия)"
        className="md:hidden max-w-[1280px] mx-auto px-4 pb-2 flex items-center gap-1 overflow-x-auto"
      >
        {MENU_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigate(item.id)}
            className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-[#D4D4D8] bg-white/[0.04] border border-white/10 hover:text-white whitespace-nowrap cursor-pointer"
          >
            {item.label}
          </button>
        ))}
        <div className="flex items-center gap-0.5 ml-auto">
          {THEME_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-label={option.title}
              aria-pressed={theme === option.id}
              onClick={() => onChangeTheme?.(option.id)}
              className={`px-2 py-1 rounded-lg text-[10px] border cursor-pointer ${
                theme === option.id
                  ? 'border-[#A855F7]/60 text-white bg-[#7C3AED]/30'
                  : 'border-white/10 text-[#A1A1AA]'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </nav>
    </header>
  );
};
