import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Clock, Compass, Settings, Sparkles } from 'lucide-react';
import { AlarmAlertModal } from './components/AlarmAlertModal';
import { HisnHomeView } from './components/HisnHomeView';
import { PrayerView } from './components/PrayerView';
import { QiblaView } from './components/QiblaView';
import { SettingsView } from './components/SettingsView';
import { TasbeehView } from './components/TasbeehView';
import { useAdhkarStore } from './hooks/useAdhkarStore';

type MainTabId = 'azkar' | 'prayer' | 'tasbeeh' | 'qibla' | 'settings';

const BOTTOM_TABS: {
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

export default function App() {
  const store = useAdhkarStore();
  const [activeTab, setActiveTab] = useState<MainTabId>('azkar');
  const [requestedChapterId, setRequestedChapterId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const navigateTab = useCallback((tab: MainTabId) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openPrayerTab = useCallback(() => {
    navigateTab('prayer');
  }, [navigateTab]);

  const openTasbeehTab = useCallback(() => {
    navigateTab('tasbeeh');
  }, [navigateTab]);

  const openChapterFromAnywhere = useCallback((chapterId: string) => {
    setRequestedChapterId(chapterId);
    setActiveTab('azkar');
  }, []);

  const clearRequestedChapter = useCallback(() => {
    setRequestedChapterId(null);
  }, []);

  return (
    <div className="min-h-dvh flex flex-col bg-[#F7F8FA] text-[#111827] dark:bg-[#0D1117] dark:text-[#F1F5F9] transition-colors duration-200">
      {/* Main Active Screen */}
      <main className="flex-1 w-full pb-safe-main">
        {activeTab === 'azkar' && (
          <HisnHomeView
            now={store.now}
            counts={store.daily.counts}
            favoriteChapterIds={store.favoriteChapterIds}
            fontScalePercent={store.settings.fontScalePercent}
            useArabicDigits={store.settings.useArabicDigits}
            hapticsEnabled={store.settings.hapticsEnabled}
            autoScrollNext={store.settings.autoScrollNext}
            overallDailyStats={store.overallDailyStats}
            dailyPrayers={store.dailyPrayers}
            duhaSchedule={store.duhaSchedule}
            qiyamSchedule={store.qiyamSchedule}
            whiteDaysInfo={store.whiteDaysInfo}
            onIncrementDhikr={store.incrementDhikr}
            onResetDhikr={store.resetDhikr}
            onResetChapter={store.resetChapter}
            onToggleFavoriteChapter={store.toggleFavoriteChapter}
            externalChapterId={requestedChapterId}
            onClearExternalChapter={clearRequestedChapter}
            onOpenPrayerTab={openPrayerTab}
            onNotify={showToast}
          />
        )}

        {activeTab === 'prayer' && (
          <PrayerView
            now={store.now}
            useArabicDigits={store.settings.useArabicDigits}
            reminders={store.reminders}
            dailyPrayers={store.dailyPrayers}
            duhaSchedule={store.duhaSchedule}
            qiyamSchedule={store.qiyamSchedule}
            whiteDaysInfo={store.whiteDaysInfo}
            resolvedDuhaHHMM={store.resolvedDuhaHHMM}
            resolvedQiyamHHMM={store.resolvedQiyamHHMM}
            onUpdateReminders={store.updateReminders}
            onTogglePrayerAlert={store.togglePrayerAlert}
            onTestDuhaAlarm={store.testDuhaAlarm}
            onTestQiyamAlarm={store.testQiyamAlarm}
            onTestWhiteDaysAlarm={store.testWhiteDaysAlarm}
            onTestMonThuFastingAlarm={store.testMonThuFastingAlarm}
            onTestFridayDuaAlarm={store.testFridayDuaAlarm}
            onTestFridayKahfAlarm={store.testFridayKahfAlarm}
            onNotify={showToast}
          />
        )}

        {activeTab === 'tasbeeh' && (
          <TasbeehView
            tasbeeh={store.tasbeeh}
            formulas={store.allTasbeehFormulas}
            useArabicDigits={store.settings.useArabicDigits}
            hapticsEnabled={store.settings.hapticsEnabled}
            onTap={store.tapTasbeeh}
            onSelectFormula={store.selectTasbeehFormula}
            onSetTarget={store.setTasbeehTarget}
            onResetCurrent={store.resetTasbeehCurrent}
            onResetAll={store.resetTasbeehAll}
            onAddCustomFormula={store.addCustomTasbeehFormula}
            onRemoveCustomFormula={store.removeCustomTasbeehFormula}
            onNotify={showToast}
          />
        )}

        {activeTab === 'qibla' && (
          <QiblaView
            cityId={store.reminders.cityId}
            useArabicDigits={store.settings.useArabicDigits}
            onNotify={showToast}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={store.settings}
            reminders={store.reminders}
            onUpdateSettings={store.updateSettings}
            onUpdateReminders={store.updateReminders}
            onAddCustomReminder={store.addCustomAdhkarReminder}
            onUpdateCustomReminder={store.updateCustomAdhkarReminder}
            onRemoveCustomReminder={store.removeCustomAdhkarReminder}
            onTestCustomReminder={store.testCustomAdhkarReminder}
            onOpenChapter={openChapterFromAnywhere}
            onNotify={showToast}
          />
        )}
      </main>

      {/* Active Scheduled / Test Alarm Modal */}
      <AlarmAlertModal
        alarm={store.activeAlarm}
        soundEnabled={store.reminders.soundEnabled}
        useArabicDigits={store.settings.useArabicDigits}
        onDismiss={store.dismissActiveAlarm}
        onOpenTasbeeh={openTasbeehTab}
        onOpenChapter={openChapterFromAnywhere}
      />

      {/* Toast Feedback */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed left-4 right-4 bottom-safe-toast z-50 flex justify-center"
      >
        {toastMessage && (
          <div className="rounded-2xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2.5 text-xs sm:text-sm font-medium shadow-lg">
            {toastMessage}
          </div>
        )}
      </div>

      {/* Fixed Bottom Navigation Bar: 5 Sections Only (Active tab inside colored Pill with icon + label; others icons only) */}
      <nav
        aria-label="شريط التنقل السفلي"
        className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#131920]/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 pb-safe shadow-[0_-2px_12px_rgba(0,0,0,0.04)]"
      >
        <div className="max-w-lg mx-auto h-16 px-3 flex items-center justify-around gap-1">
          {BOTTOM_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => navigateTab(tab.id)}
                aria-label={tab.label}
                aria-current={isActive ? 'page' : undefined}
                title={tab.label}
                className={`min-h-[44px] flex items-center justify-center gap-2 transition-all duration-200 whitespace-nowrap ${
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
    </div>
  );
}
