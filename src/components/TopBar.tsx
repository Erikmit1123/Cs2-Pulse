import React from 'react';

interface TopBarProps {
  onNavigate: (sectionId: string) => void;
  onOpenReport: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ onNavigate, onOpenReport }) => {
  return (
    <header className="sticky top-0 z-40 border-b border-white/12 bg-[#06050A]/55 backdrop-blur-2xl shadow-[inset_0_-1px_0_rgba(255,255,255,0.06)]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <a
          href="#hero"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('hero');
          }}
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          CS2 Pulse
        </a>

        {/* Zone 2: 4 concise single-line nav links */}
        <nav
          aria-label="Основная навигация"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#D4D4D8]"
        >
          <a
            href="#top20"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('top20');
            }}
            className="nav-link-holo hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            HLTV Top 20
          </a>
          <a
            href="#profile"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('profile');
            }}
            className="nav-link-holo hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Профиль
          </a>
          <a
            href="#compare"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('compare');
            }}
            className="nav-link-holo hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Сравнение VS
          </a>
          <a
            href="#demo-player"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('demo-player');
            }}
            className="nav-link-holo hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Хайлайты 60 FPS
          </a>
        </nav>

        {/* Zone 3: 1 primary CTA */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenReport}
            className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-[#7C3AED] to-[#9333EA] hover:from-[#8B5CF6] hover:to-[#A855F7] border border-white/20 shadow-[0_0_24px_-6px_rgba(168,85,247,0.65)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            Разбор отчёта
          </button>
        </div>
      </div>
    </header>
  );
};
