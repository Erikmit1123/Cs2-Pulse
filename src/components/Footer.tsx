import React from 'react';

interface FooterProps {
  onNavigate: (sectionId: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  return (
    <footer className="border-t border-white/10 bg-[#040308]/85 backdrop-blur-2xl mt-10">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#A1A1AA]">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-display font-medium text-white/90 tracking-tight">
            CS2 Pulse • Next-Gen Esports Telemetry • By ErikmiT 2026–2027
          </span>
        </div>

        <nav aria-label="Навигация в подвале" className="flex flex-wrap items-center gap-5">
          <button
            type="button"
            onClick={() => onNavigate('top20')}
            className="hover:text-white transition-colors cursor-pointer"
          >
            HLTV Top 20
          </button>
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="hover:text-white transition-colors cursor-pointer"
          >
            Профиль
          </button>
          <button
            type="button"
            onClick={() => onNavigate('compare')}
            className="hover:text-white transition-colors cursor-pointer"
          >
            Сравнение VS
          </button>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="hover:text-white transition-colors cursor-pointer"
          >
            Отчёты
          </button>
          <button
            type="button"
            onClick={() => onNavigate('demo-player')}
            className="hover:text-white transition-colors cursor-pointer"
          >
            Demo Hub 60 FPS
          </button>
        </nav>
      </div>
    </footer>
  );
};
