import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { AlarmAlertModal } from './components/AlarmAlertModal';
import { BottomNavBar, MainTabId } from './components/BottomNavBar';
import { HisnHomeView } from './components/HisnHomeView';
import { HISN_CHAPTER_BY_ID, HisnCategoryId } from './data/azkarData';
import { useAdhkarStore } from './hooks/useAdhkarStore';
import { registerNotificationTapListener } from './utils/nativeNotifications';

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

export type CategorySelection = HisnCategoryId | 'all' | null;

interface AppNavState {
  azkarAppNav: true;
  tab: MainTabId;
  category: CategorySelection;
  favoritesOnly: boolean;
  chapterId: string | null;
  depth: number;
}

const ROOT_NAV: AppNavState = {
  azkarAppNav: true,
  tab: 'azkar',
  category: null,
  favoritesOnly: false,
  chapterId: null,
  depth: 0,
};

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
  const [nav, setNav] = useState<AppNavState>(ROOT_NAV);
  const navRef = useRef<AppNavState>(nav);
  navRef.current = nav;

  const isOnHomeRoot = nav.tab === 'azkar' && nav.category === null && nav.chapterId === null;
  const store = useAdhkarStore(isOnHomeRoot || nav.tab === 'prayer');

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

  const activeAlarmRef = useRef(store.activeAlarm);
  activeAlarmRef.current = store.activeAlarm;
  const dismissActiveAlarmRef = useRef(store.dismissActiveAlarm);
  dismissActiveAlarmRef.current = store.dismissActiveAlarm;

  useEffect(() => {
    const win = window as Window & { __azkarHandleBack?: () => boolean };
    win.__azkarHandleBack = () => {
      if (activeAlarmRef.current) {
        dismissActiveAlarmRef.current();
        return true;
      }
      const openModal = document.querySelector(
        '[role="dialog"][aria-modal="true"], [role="alertdialog"][aria-modal="true"]'
      );
      if (openModal) {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        return true;
      }
      return false;
    };
    return () => {
      delete win.__azkarHandleBack;
    };
  }, []);

  useEffect(() => {
    window.history.replaceState(ROOT_NAV, '');
    const onPopState = (event: PopStateEvent) => {
      const state = event.state as Partial<AppNavState> | null;
      if (state && state.azkarAppNav) {
        setNav({
          azkarAppNav: true,
          tab: state.tab ?? 'azkar',
          category: state.category ?? null,
          favoritesOnly: Boolean(state.favoritesOnly),
          chapterId: state.chapterId ?? null,
          depth: typeof state.depth === 'number' ? state.depth : 0,
        });
      } else {
        setNav(ROOT_NAV);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const navigateTab = useCallback((tab: MainTabId) => {
    const cur = navRef.current;
    if (tab === 'azkar') {
      if (cur.depth > 0) {
        window.history.go(-cur.depth);
      } else {
        setNav(ROOT_NAV);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }

    if (cur.tab === tab) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (cur.tab === 'azkar') {
      const nextState: AppNavState = {
        azkarAppNav: true,
        tab,
        category: null,
        favoritesOnly: false,
        chapterId: null,
        depth: cur.depth + 1,
      };
      window.history.pushState(nextState, '');
      setNav(nextState);
    } else {
      const nextState: AppNavState = {
        azkarAppNav: true,
        tab,
        category: null,
        favoritesOnly: false,
        chapterId: null,
        depth: cur.depth,
      };
      window.history.replaceState(nextState, '');
      setNav(nextState);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openCategory = useCallback((category: CategorySelection, favoritesOnly = false) => {
    const nextState: AppNavState = {
      azkarAppNav: true,
      tab: 'azkar',
      category,
      favoritesOnly,
      chapterId: null,
      depth: navRef.current.depth + 1,
    };
    window.history.pushState(nextState, '');
    setNav(nextState);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openChapter = useCallback((chapterId: string) => {
    const cur = navRef.current;
    const nextState: AppNavState = {
      azkarAppNav: true,
      tab: 'azkar',
      category: cur.tab === 'azkar' ? cur.category : null,
      favoritesOnly: cur.tab === 'azkar' ? cur.favoritesOnly : false,
      chapterId,
      depth: cur.depth + 1,
    };
    window.history.pushState(nextState, '');
    setNav(nextState);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const goBack = useCallback(() => {
    if (navRef.current.depth > 0) {
      window.history.back();
    } else {
      setNav(ROOT_NAV);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const openPrayerTab = useCallback(() => {
    navigateTab('prayer');
  }, [navigateTab]);

  const openTasbeehTab = useCallback(() => {
    navigateTab('tasbeeh');
  }, [navigateTab]);

  useEffect(() => {
    return registerNotificationTapListener((extra) => {
      if (extra.chapterId && HISN_CHAPTER_BY_ID[extra.chapterId]) {
        openChapter(extra.chapterId);
      } else if (extra.tab === 'prayer') {
        openPrayerTab();
      }
    });
  }, [openChapter, openPrayerTab]);

  return (
    <div className="min-h-dvh flex flex-col bg-app-bg text-app-ink dark:bg-app-bg-dark dark:text-app-ink-dark transition-colors duration-200">
      {/* Main Active Screen */}
      <main className="flex-1 w-full pb-safe-main">
        {nav.tab === 'azkar' && (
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
            selectedCategory={nav.category}
            openFavoritesOnCategory={nav.favoritesOnly}
            selectedChapterId={nav.chapterId}
            onOpenCategory={openCategory}
            onOpenChapter={openChapter}
            onGoBack={goBack}
            onIncrementDhikr={store.incrementDhikr}
            onResetDhikr={store.resetDhikr}
            onResetChapter={store.resetChapter}
            onToggleFavoriteChapter={store.toggleFavoriteChapter}
            onToggleFeedbackMuted={store.toggleFeedbackMuted}
            onOpenPrayerTab={openPrayerTab}
            onNotify={showToast}
          />
        )}

        {nav.tab !== 'azkar' && (
          <Suspense fallback={<TabLoadingFallback />}>
            {nav.tab === 'prayer' && (
              <PrayerView
                now={store.now}
                useArabicDigits={store.settings.useArabicDigits}
                reminders={store.reminders}
                notificationPermission={store.notificationPermission}
                dailyPrayers={store.dailyPrayers}
                duhaSchedule={store.duhaSchedule}
                qiyamSchedule={store.qiyamSchedule}
                whiteDaysInfo={store.whiteDaysInfo}
                resolvedDuhaHHMM={store.resolvedDuhaHHMM}
                resolvedQiyamHHMM={store.resolvedQiyamHHMM}
                onUpdateReminders={store.updateReminders}
                onTogglePrayerAlert={store.togglePrayerAlert}
                onToggleNotifications={store.setNotificationsEnabled}
                onOpenNotificationSettings={store.openNotificationSettings}
                onTestDuhaAlarm={store.testDuhaAlarm}
                onTestQiyamAlarm={store.testQiyamAlarm}
                onTestWhiteDaysAlarm={store.testWhiteDaysAlarm}
                onTestMonThuFastingAlarm={store.testMonThuFastingAlarm}
                onTestFridayDuaAlarm={store.testFridayDuaAlarm}
                onTestFridayKahfAlarm={store.testFridayKahfAlarm}
                onNotify={showToast}
              />
            )}

            {nav.tab === 'tasbeeh' && (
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

            {nav.tab === 'qibla' && (
              <QiblaView
                cityId={store.reminders.cityId}
                useArabicDigits={store.settings.useArabicDigits}
                onNotify={showToast}
              />
            )}

            {nav.tab === 'settings' && (
              <SettingsView
                settings={store.settings}
                reminders={store.reminders}
                notificationPermission={store.notificationPermission}
                exactAlarmStatus={store.exactAlarmStatus}
                ignoringBatteryOptimizations={store.ignoringBatteryOptimizations}
                workScheduled={store.workScheduled}
                scheduledNotificationsCount={store.scheduledNotificationsCount}
                onUpdateSettings={store.updateSettings}
                onUpdateReminders={store.updateReminders}
                onToggleNotifications={store.setNotificationsEnabled}
                onSendTestNotification={store.sendTestNotification}
                onRequestExactAlarms={store.requestExactAlarms}
                onOpenNotificationSettings={store.openNotificationSettings}
                onOpenBatteryOptimizationSettings={store.openBatteryOptimizationSettings}
                onAddCustomReminder={store.addCustomAdhkarReminder}
                onUpdateCustomReminder={store.updateCustomAdhkarReminder}
                onRemoveCustomReminder={store.removeCustomAdhkarReminder}
                onTestCustomReminder={store.testCustomAdhkarReminder}
                onExportBackup={store.exportBackup}
                onPreviewBackup={store.previewBackupJson}
                onRestoreBackup={store.restoreBackupJson}
                onOpenChapter={openChapter}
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
        onOpenChapter={openChapter}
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
      <BottomNavBar activeTab={nav.tab} onSelectTab={navigateTab} />
    </div>
  );
}
