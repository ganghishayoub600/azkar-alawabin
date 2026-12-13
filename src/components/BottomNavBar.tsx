import React, { memo } from 'react';
import { BookOpen, Clock, Compass, Settings, Sparkles } from 'lucide-react';

export type MainTabId = 'azkar' | 'prayer' | 'tasbeeh' | 'qibla' | 'settings';

export interface BottomNavBarProps {
  readonly activeTab: MainTabId;
  readonly onSelectTab: (tab: MainTabId) => void;
}

const BOTTOM_TABS: readonly {
  id: MainTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'azkar', label: 'الأذكار', icon: BookOpen },
  { id: 'prayer', label: 'الصلاة', icon: Clock },
  { id: 'tasbeeh', label: 'السبحة', icon: Sparkles },
  { id: 'qibla', label: 'القبلة', icon: Compass },
  { id: 'settings', label: 'إعدادات', icon: Settings },
];

export const BottomNavBar = memo(function BottomNavBar({
  activeTab,
  onSelectTab,
}: Readonly<BottomNavBarProps>) {
  return (
    <nav
      aria-label="شريط التنقل السفلي"
      className="fixed bottom-0 left-0 right-0 z-40 bg-app-surface/95 dark:bg-app-nav-dark/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 pb-safe shadow-[0_-2px_12px_rgba(0,0,0,0.04)]"
    >
      <div className="max-w-lg mx-auto h-16 px-3 flex items-center justify-around gap-1">
        {BOTTOM_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              aria-label={tab.label}
              aria-current={isActive ? 'page' : undefined}
              title={tab.label}
              className={`min-h-[44px] flex items-center justify-center gap-2 transition-all duration-200 whitespace-nowrap active:scale-95 ${
                isActive
                  ? 'theme-bg text-white rounded-full px-4 py-2 shadow-sm'
                  : 'min-w-[44px] text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 rounded-2xl p-2'
              }`}
            >
              <Icon
                className={`w-[21px] h-[21px] shrink-0 ${
                  isActive ? 'stroke-[2.2]' : 'stroke-[1.9]'
                }`}
              />
              {isActive && (
                <span className="text-xs sm:text-sm font-bold leading-none">
                  {tab.label}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
});
