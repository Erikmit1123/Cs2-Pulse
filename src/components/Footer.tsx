import React from 'react';

export const Footer: React.FC = () => {
  return (
    <footer id="about" className="relative border-t border-white/10 mt-14">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
          <div>
            <p className="font-display text-base font-bold text-white tracking-tight">
              CS2 Pulse · by ErikmiT · 2026–2027
            </p>
            <p className="mt-1.5 text-xs text-[#A1A1AA] leading-relaxed max-w-md">
              Аналитика игроков CS2 на основе открытых данных Steam и FACEIT. Отчёты AI-анализа
              помечены как оценка, а не факт.
            </p>
          </div>

          <nav aria-label="Навигация в подвале" className="text-xs">
            <p className="text-[11px] uppercase tracking-wider text-[#A1A1AA] mb-2">Разделы</p>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1">
              <a href="#hero" className="text-[#D4D4D8] hover:text-white transition-colors">Главная</a>
              <a href="#top20" className="text-[#D4D4D8] hover:text-white transition-colors">Топ-20 про</a>
              <a href="#profile" className="text-[#D4D4D8] hover:text-white transition-colors">Поиск</a>
              <a href="#compare" className="text-[#D4D4D8] hover:text-white transition-colors">Сравнение</a>
              <a href="#reports" className="text-[#D4D4D8] hover:text-white transition-colors">AI-анализ</a>
              <a href="#about" className="text-[#D4D4D8] hover:text-white transition-colors">О проекте</a>
            </div>
          </nav>

          <div className="text-xs text-[#A1A1AA] md:text-right">
            <p className="text-[11px] uppercase tracking-wider mb-2">Данные и права</p>
            <p className="leading-relaxed">
              Не связан с Valve, HLTV, FACEIT, Leetify, scope.gg. Данные принадлежат их владельцам.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
};
