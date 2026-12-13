import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, MapPin, Search, X } from 'lucide-react';
import {
  getLibyanCityById,
  LIBYAN_CITIES,
  LIBYAN_REGIONS,
  LibyanCity,
  LibyanRegionId,
} from '../utils/libyaTime';
import {
  formatDigits,
  matchesArabicTokens,
  normalizeArabicSearch,
  tokenizeArabicQuery,
} from '../utils/themeAndDigits';

export interface LibyanCityPickerProps {
  readonly cityId: string;
  readonly useArabicDigits: boolean;
  readonly variant?: 'header' | 'settings';
  readonly onSelectCity: (city: LibyanCity) => void;
}

const INDEXED_LIBYAN_CITIES = LIBYAN_CITIES.map((city) => ({
  city,
  normalizedName: normalizeArabicSearch(city.name),
}));

export const LibyanCityPicker = memo(function LibyanCityPicker({
  cityId,
  useArabicDigits,
  variant = 'settings',
  onSelectCity,
}: Readonly<LibyanCityPickerProps>) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedRegion, setSelectedRegion] = useState<LibyanRegionId | 'all'>('all');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const currentCity = useMemo(() => getLibyanCityById(cityId), [cityId]);
  const d = (val: string | number) => formatDigits(val, useArabicDigits);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => searchInputRef.current?.focus(), 60);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const groupedCities = useMemo(() => {
    const tokens = tokenizeArabicQuery(query);
    return LIBYAN_REGIONS.filter(
      (r) => selectedRegion === 'all' || r.id === selectedRegion
    )
      .map((region) => {
        const cities = INDEXED_LIBYAN_CITIES.filter(
          (entry) =>
            entry.city.region === region.id &&
            matchesArabicTokens(entry.normalizedName, tokens)
        ).map((entry) => entry.city);
        return { region, cities };
      })
      .filter((group) => group.cities.length > 0);
  }, [query, selectedRegion]);

  const totalMatches = useMemo(
    () => groupedCities.reduce((sum, g) => sum + g.cities.length, 0),
    [groupedCities]
  );

  const handleChoose = (city: LibyanCity) => {
    onSelectCity(city);
    setOpen(false);
    setQuery('');
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="اختيار المدينة الليبية"
        className={
          variant === 'header'
            ? 'min-h-[42px] px-3.5 rounded-xl bg-white/16 hover:bg-white/22 border border-white/25 text-white text-sm font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap'
            : 'min-h-[40px] px-3 rounded-xl bg-app-inset dark:bg-app-inset-dark border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2 hover:border-slate-300 dark:hover:border-slate-600 transition-colors whitespace-nowrap'
        }
      >
        <MapPin className="w-4 h-4 shrink-0 opacity-90" />
        <span>{currentCity.name}</span>
        <ChevronDown className="w-4 h-4 shrink-0 opacity-80" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="libya-city-picker-title"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full sm:max-w-lg max-h-[86dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-app-surface dark:bg-app-surface-dark border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 pt-5 pb-3 border-b border-slate-100 dark:border-slate-800 space-y-3 shrink-0">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2
                    id="libya-city-picker-title"
                    className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100"
                  >
                    اختر مدينتك في ليبيا
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {d(LIBYAN_CITIES.length)} مدينة ومنطقة بتوقيت ليبيا (UTC+2)
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="إغلاق اختيار المدينة"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Search Input */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="ابحث عن مدينتك (مثلاً: طرابلس، بنغازي، مصراتة، سبها، درنة...)"
                  className="w-full min-h-[42px] pr-10 pl-10 rounded-xl bg-app-inset dark:bg-app-inset-dark border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-slate-400 dark:focus:border-slate-500"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="مسح البحث"
                    className="absolute left-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Region Filter Tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                <button
                  type="button"
                  onClick={() => setSelectedRegion('all')}
                  className={`min-h-[34px] px-3 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                    selectedRegion === 'all'
                      ? 'theme-bg text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  الكل ({d(LIBYAN_CITIES.length)})
                </button>
                {LIBYAN_REGIONS.map((region) => {
                  const active = selectedRegion === region.id;
                  return (
                    <button
                      key={region.id}
                      type="button"
                      onClick={() => setSelectedRegion(region.id)}
                      className={`min-h-[34px] px-3 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                        active
                          ? 'theme-bg text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {region.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Cities List */}
            <div className="flex-1 overflow-y-auto px-4 pt-3 pb-safe-sheet space-y-4">
              {totalMatches === 0 ? (
                <div className="py-10 text-center space-y-1.5">
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                    لم يتم العثور على مدينة مطابقة
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    جرّب البحث باسم مختلف أو اختر «الكل» من الأعلى
                  </p>
                </div>
              ) : (
                groupedCities.map(({ region, cities }) => (
                  <div key={region.id} className="space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400">
                        {region.name}
                      </h3>
                      <span className="text-[11px] text-slate-400 tabular-nums">
                        {d(cities.length)}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {cities.map((city) => {
                        const isSelected = city.id === currentCity.id;
                        return (
                          <button
                            key={city.id}
                            type="button"
                            onClick={() => handleChoose(city)}
                            className={`min-h-[42px] px-3 py-2 rounded-xl text-xs sm:text-sm font-bold border text-right flex items-center justify-between gap-2 transition-colors ${
                              isSelected
                                ? 'theme-bg text-white border-transparent shadow-2xs'
                                : 'bg-app-inset/80 dark:bg-app-inset-dark border-slate-200/80 dark:border-slate-800 text-slate-800 dark:text-slate-100 hover:border-slate-300 dark:hover:border-slate-700'
                            }`}
                          >
                            <span className="truncate">{city.name}</span>
                            {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
});
