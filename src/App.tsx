import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { AlarmAlertModal } from './components/AlarmAlertModal';
import { BottomNavBar, MainTabId } from './components/BottomNavBar';
import { HisnHomeView } from './components/HisnHomeView';
import { useAdhkarStore } from './hooks/useAdhkarStore';

const PrayerView = lazy(() =>
  import('./components/PrayerView').then((m) => ({ default: m.PrayerView }))
);
const TasbeehView = lazy(() =>
  import('./components/TasbeehView').then((m) => ({ default: m.TasbeehView }))
);
const QiblaView = lazy(() =>
  import('./components/QiblaView').then((m) => ({ default: m.QiblaView }))
);
const SettingsView = lazy(() =>
  import('./components/SettingsView').then((m) => ({ default: m.SettingsView }))
);

function TabLoadingFallback() {
  return (
    <div
      dir="rtl"
      className="min-h-[60dvh] flex flex-col items-center justify-center gap-3 px-6 text-center text-slate-500 dark:text-slate-400"
    >
      <div className="h-8 w-8 rounded-full border-2 border-slate-200 dark:border-slate-700 border-t-current theme-text animate-spin" />
      <p className="text-sm font-medium">جاري تحميل القسم...</p>
    </div>
  );
}

export interface AppProps {
  readonly className?: string;
}

export default function App(_props: Readonly<AppProps>) {
  const [activeTab, setActiveTab] = useState<MainTabId>('azkar');
  const needsSecondTicker = activeTab === 'azkar' || activeTab === 'prayer';
  const store = useAdhkarStore(needsSecondTicker);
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
    <div className="min-h-dvh flex flex-col bg-app-bg text-app-ink dark:bg-app-bg-dark dark:text-app-ink-dark transition-colors duration-200">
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
            feedbackMuted={store.settings.feedbackMuted}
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
            onToggleFeedbackMuted={store.toggleFeedbackMuted}
            externalChapterId={requestedChapterId}
            onClearExternalChapter={clearRequestedChapter}
            onOpenPrayerTab={openPrayerTab}
            onNotify={showToast}
          />
        )}

        {activeTab !== 'azkar' && (
          <Suspense fallback={<TabLoadingFallback />}>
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
                feedbackMuted={store.settings.feedbackMuted}
                onTap={store.tapTasbeeh}
                onSelectFormula={store.selectTasbeehFormula}
                onSetTarget={store.setTasbeehTarget}
                onResetCurrent={store.resetTasbeehCurrent}
                onResetAll={store.resetTasbeehAll}
                onAddCustomFormula={store.addCustomTasbeehFormula}
                onRemoveCustomFormula={store.removeCustomTasbeehFormula}
                onToggleFeedbackMuted={store.toggleFeedbackMuted}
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
          </Suspense>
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

      {/* Fixed Bottom Navigation Bar */}
      <BottomNavBar activeTab={activeTab} onSelectTab={navigateTab} />
    </div>
  );
}
