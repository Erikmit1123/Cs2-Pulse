import React, { useEffect, useState } from 'react';

export interface SubNavItem {
  id: string;
  label: string;
}

const SUB_NAV_ITEMS: readonly SubNavItem[] = [
  { id: 'profile', label: '01. Профиль' },
  { id: 'top20', label: '02. HLTV Top 20' },
  { id: 'compare', label: '03. Сравнение VS' },
  { id: 'reports', label: '04. Отчёт' },
  { id: 'demo-player', label: '05. Demo Hub' },
] as const;

interface StickySubNavProps {
  onNavigate: (sectionId: string) => void;
}

export const StickySubNav: React.FC<StickySubNavProps> = ({ onNavigate }) => {
  const [activeId, setActiveId] = useState<string>('profile');

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;

    const elements = SUB_NAV_ITEMS.map((item) => document.getElementById(item.id)).filter(
      (el): el is HTMLElement => el !== null
    );
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.target.id) {
            setActiveId(entry.target.id);
          }
        }
      },
      {
        rootMargin: '-40% 0px -55% 0px',
        threshold: 0,
      }
    );

    for (const el of elements) {
      observer.observe(el);
    }

    return () => {
      observer.disconnect();
    };
  }, []);

  const handleClick = (id: string) => {
    setActiveId(id);
    onNavigate(id);
  };

  return (
    <nav
      aria-label="Навигация по разделам телеметрии"
      data-testid="sticky-sub-nav"
      className="sticky top-16 z-30 border-b border-white/10 bg-[#06050A]/70 backdrop-blur-xl"
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-11 flex items-center gap-2 overflow-x-auto">
        {SUB_NAV_ITEMS.map((item) => {
          const isActive = activeId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-subnav-id={item.id}
              data-active={isActive ? 'true' : 'false'}
              onClick={() => handleClick(item.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all shrink-0 cursor-pointer border ${
                isActive
                  ? 'bg-[#7C3AED]/25 text-white border-[#A855F7]/60 shadow-[0_0_16px_-4px_rgba(168,85,247,0.55)]'
                  : 'bg-transparent text-[#A1A1AA] border-transparent hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
