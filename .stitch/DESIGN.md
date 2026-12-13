---
name: أذكار التائبين (Azkar Al-Taibeen)
colors:
  background: '#F7F8FA'
  on-background: '#111827'
  surface: '#FFFFFF'
  surface-dim: '#F1F5F9'
  surface-bright: '#FFFFFF'
  surface-container-lowest: '#FFFFFF'
  surface-container-low: '#F8FAFC'
  surface-container: '#F1F5F9'
  surface-container-high: '#E2E8F0'
  surface-container-highest: '#CBD5E1'
  on-surface: '#111827'
  on-surface-variant: '#64748B'
  outline: '#94A3B8'
  outline-variant: '#E2E8F0'
  primary: '#6B21A8'
  on-primary: '#FFFFFF'
  primary-container: '#F3E8FF'
  on-primary-container: '#581C87'
  inverse-primary: '#C084FC'
  secondary: '#581C87'
  on-secondary: '#FFFFFF'
  secondary-container: '#F8FAFC'
  on-secondary-container: '#334155'
  tertiary: '#059669'
  on-tertiary: '#FFFFFF'
  tertiary-container: '#ECFDF5'
  on-tertiary-container: '#065F46'
  error: '#E11D48'
  on-error: '#FFFFFF'
  error-container: '#FFE4E6'
  on-error-container: '#9F1239'
  accent-amber: '#FDE68A'
  dark-background: '#0D1117'
  dark-surface: '#161D24'
  dark-surface-inset: '#11171D'
  dark-on-surface: '#F1F5F9'
typography:
  display-lg:
    fontFamily: Amiri
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 42px
    letterSpacing: '0'
  headline-md:
    fontFamily: Tajawal
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 32px
    letterSpacing: '0'
  title-sm:
    fontFamily: Tajawal
    fontSize: 16px
    fontWeight: '700'
    lineHeight: 24px
    letterSpacing: '0'
  sacred-body:
    fontFamily: Amiri
    fontSize: 23px
    fontWeight: '400'
    lineHeight: 52px
    letterSpacing: '0'
  body-base:
    fontFamily: Tajawal
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 22px
    letterSpacing: '0'
  caption-xs:
    fontFamily: Tajawal
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 18px
    letterSpacing: '0'
rounded:
  sm: 0.75rem
  DEFAULT: 1rem
  md: 1rem
  lg: 1.5rem
  xl: 1.5rem
  full: 9999px
spacing:
  unit: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  gutter: 14px
  margin-mobile: 16px
---

# Design System: أذكار التائبين (Azkar Al-Taibeen)

## 1. Visual Theme & Atmosphere
**أذكار التائبين (Azkar Al-Taibeen)** is a serene, offline-first Arabic Islamic companion mobile application (`dir="rtl"`, `390×844` mobile baseline) built for daily Hisn al-Muslim adhkar, Libya prayer & Qiyam al-Layl schedules, White Days fasting alerts, electronic tasbeeh, and Qibla navigation. The aesthetic balances calm devotional focus with modern mobile clarity: generous whitespace around vocalized Arabic script (`Tashkeel`), curved atmospheric headers anchored by a subtle white mosque silhouette, and crisp elevated cards resting over a soft cool-mist canvas.

The primary showcase uses **Light Mode** anchored by **Royal Purple (`#6B21A8`)**, while supporting **Dark Mode (`#0D1117` / `#161D24`)** and six user-selectable accent themes (Purple, Blue, Teal, Orange, Red, Pink). Interactive surfaces communicate feedback gently through scale micro-pulses, translucent glass cards inside colored headers, and serene emerald completion states (`#ECFDF5` / `#059669`).

## 2. Color Palette & Roles

### Primary Foundation
- **Soft Mist (`#F7F8FA`)** — Main page canvas background in Light Mode.
- **Pure White (`#FFFFFF`)** — Elevated content cards, search input, sheets, and alert modals.
- **Cool Slate Tint (`#F8FAFC`)** — Secondary inset panels (Qiyam time preview, live sacred text preview, manual compass slider box, modal Quranic verse box).
- **Hairline Slate (`#E2E8F0`)** — 1px card borders (`slate-200/80`) and subtle row dividers (`#F1F5F9`).
- **Frosted White (`rgba(255, 255, 255, 0.95)`)** — Fixed bottom navigation bar with `backdrop-blur-md`.

### Accent & Interactive
- **Royal Purple (`#6B21A8`)** — Primary brand color: curved screen headers, primary CTA buttons, active bottom-nav pill, active progress rings, active toggle switches, and the featured "جميع الأذكار" card.
- **Deep Plum (`#581C87`)** — Header gradient depth anchor and pressed primary accent surfaces.
- **Lavender Mist (`#F3E8FF`)** — Soft tinted icon badges (`40×40px`), selected preset chips, and active category/chapter number badges.
- **Midnight Plum (`#2E1065`)** — Night/Fajr atmospheric header anchor.
- **Soft Violet (`#C084FC`)** — Subtle header glow and Dark Mode primary accent text.
- **Header Frosted Glass (`rgba(255, 255, 255, 0.16)` with `rgba(255, 255, 255, 0.22)` border)** — Nested cards, search inputs, and icon buttons inside colored headers.

### Typography & Text Hierarchy
- **Deep Ink (`#111827`)** — Primary headings, sacred dhikr text, and key numeric values.
- **Muted Slate (`#64748B`)** — Subtitles, source attributions, helper hints, and secondary labels.
- **Cool Gray (`#94A3B8`)** — Inactive bottom-navigation icons and disabled states.

### Functional States & Variants
- **Serene Emerald (`#059669`) & Mint Whisper (`#ECFDF5`, border `#A7F3D0`)** — Completed dhikr cards, Qibla aligned status, and granted notification badges.
- **Warm Gold (`#FDE68A`)** — High-contrast live prayer countdown digits and daily progress ring highlight inside purple headers.
- **Rose Crimson (`#E11D48` / `#F43F5E`)** — Favorite heart active state, North (`ش`) compass marker, and destructive reset links.
- **Dark Mode Mapping:** Canvas `#0D1117`, Card `#161D24`, Inset `#11171D`, Bottom Nav `rgba(19, 25, 32, 0.95)`, Border `#1E293B`, Text Primary `#F1F5F9`, Text Secondary `#94A3B8`.
- **6 Accent Themes:** Purple (`#6B21A8`), Blue (`#1D4ED8`), Teal (`#0F766E`), Orange (`#EA580C`), Red (`#DC2626`), Pink (`#DB2777`).

## 3. Typography Rules
### Hierarchy & Weights
- **UI Sans-Serif (`Tajawal` — 400, 500, 700, 800):** Screen titles (`20px–24px` Bold), section headings (`16px–18px` Bold), card titles (`14px–16px` Bold), and metadata (`12px` Regular/Medium).
- **Sacred Reading Serif (`Amiri` default, `Scheherazade New` optional):** App title (`30px–36px` Bold) and all vocalized Arabic adhkar/Quranic verses (`23px` base, user-scalable `80%–160%`).
- **Numeric Discipline:** All clocks, live `HH:MM:SS` countdowns, tasbeeh counters (`60px` ExtraBold), and progress percentages use `tabular-nums`, supporting both Western (`0–9`) and Arabic-Indic (`٠–٩`) digits.

### Spacing Principles
- Sacred reading text uses a generous `line-height: 2.25` (configurable `1.75–2.85`) with OpenType ligatures (`"liga" 1, "calt" 1`) so Arabic diacritics (`Tashkeel`) never collide across lines.

## 4. Component Stylings
### Buttons
- Primary CTAs use solid Royal Purple (`#6B21A8`) with white bold Tajawal text, `rounded-2xl` (`16px`), and `44px–48px` minimum height.
- Header utility buttons use translucent white glass (`bg-white/15`, `border-white/20`), `rounded-xl` or `rounded-2xl`, minimum `42×42px`.

### Cards & Containers
- Standard cards use `Pure White (#FFFFFF)`, `rounded-2xl` (`16px`), `1px` `#E2E8F0` border, and `shadow-2xs` with `16px–20px` internal padding.
- Feature hero cards (Qibla Compass dial, Alarm Alert Modal) use `rounded-3xl` (`24px`).

### Navigation
- Fixed bottom bar (`64px` height + safe area) in Frosted White (`rgba(255, 255, 255, 0.95)`) with `backdrop-blur-md` and top hairline border.
- **5 RTL tabs (right-to-left):** `الأذكار` (BookOpen), `الصلاة` (Clock), `السبحة` (Sparkles), `القبلة` (Compass), `إعدادات` (Settings).
- Active tab sits inside a solid `#6B21A8` pill (`rounded-full px-4 py-2`) with white icon + bold label; inactive tabs show icon only in `#94A3B8`.

### Inputs & Forms
- Search inputs inside headers use `44px–48px` height, `rounded-2xl`, right-aligned magnifying glass icon (RTL), and optional left clear `X` button.
- Custom time inputs and dropdowns sit inside `#F8FAFC` inset pills (`rounded-xl`, `1px` `#E2E8F0` border).

### Domain-Specific Components
- **Curved Atmospheric Header (`rounded-b-3xl`):** Royal Purple sky gradient (shifting across Fajr, Sunrise, Day, Sunset, Night on Adhkar Home) overlaid with a translucent white Mosque Silhouette SVG along the bottom edge.
- **SVG Progress Rings:** 68px daily header ring (`#FDE68A` → `#FFFFFF`), 52px dhikr counter ring, and 252px tasbeeh hero ring around a 212px white circular tap core.
- **Bottom Sheets:** Slide up from bottom with `rounded-t-3xl`, centered `40×6px` drag handle, scrollable body, and full-width primary CTA.

## 5. Layout Principles
### Grid & Structure
- Mobile-first single-column layout (`max-w-lg` / `max-w-4xl` centered on tablets) with `16px` horizontal padding (`px-4`) and generous bottom padding above the fixed navigation bar.
- Adhkar categories use a balanced 2-column grid (`gap-3.5` / `14px`) on mobile, expanding to 3–4 columns on wider viewports.

### Whitespace Strategy
- Base 4px/8px spatial rhythm (`16px` card padding, `20px–24px` vertical section gaps).

### Alignment & Visual Balance
- Strictly RTL (`dir="rtl"`): primary titles, icons, and reading copy align right; actions, counts, timers, and secondary controls align left.

### Responsive Behavior & Touch
- All interactive elements meet `44×44px` minimum touch target guidelines, including full-card tap zones for dhikr counting and full-screen tap zones for Tasbeeh.

## 6. Design System Notes for Stitch Generation
### Language to Use
"Serene, modern RTL Arabic Islamic mobile app UI (`dir='rtl'`, `390x844`) in Light Mode with Royal Purple (`#6B21A8`) curved mosque-silhouette headers, crisp Pure White (`#FFFFFF`) cards on a Soft Mist (`#F7F8FA`) canvas, generous vocalized Amiri sacred typography, Tajawal UI labels with tabular numerals, and a fixed 5-tab bottom navigation bar where only the active tab expands into a Royal Purple pill."

### Color References
- Background: Soft Mist (`#F7F8FA`)
- Surface: Pure White (`#FFFFFF`) with Hairline Slate border (`#E2E8F0`)
- Inset Surface: Cool Slate Tint (`#F8FAFC`)
- Primary Accent: Royal Purple (`#6B21A8`) & Deep Plum (`#581C87`)
- Soft Accent Badge: Lavender Mist (`#F3E8FF`)
- Text Primary: Deep Ink (`#111827`); Text Secondary: Muted Slate (`#64748B`)
- Completed State: Serene Emerald (`#059669`) & Mint Whisper (`#ECFDF5`)
- Highlight Gold: Warm Amber (`#FDE68A`)

### Component Prompts
- **Curved Header:** "Rounded-bottom (`24px`) Royal Purple (`#6B21A8`) header with subtle translucent white mosque silhouette along the bottom edge, glassmorphic (`bg-white/15`) nested cards, and safe-area top spacing."
- **Dhikr Card:** "Pure White (`#FFFFFF`) `rounded-2xl` card with `1px` `#E2E8F0` border, large vocalized Amiri (`23px`, line-height `2.25`) Arabic text, source footer, `52px` circular progress ring counter, copy/share buttons, and slim bottom progress bar."
- **Bottom Nav:** "Fixed frosted-white bottom bar with 5 RTL icons (`الأذكار`, `الصلاة`, `السبحة`, `القبلة`, `إعدادات`), where the active tab is a solid Royal Purple (`#6B21A8`) pill showing icon and label, and inactive tabs are muted slate icons only."

### Incremental Iteration
Keep the curved Royal Purple header, 5-tab pill bottom bar, and `rounded-2xl` card geometry consistent across every screen. Only vary the inner screen content (Adhkar Grid, Chapters List, Dhikr Reader, Prayer Schedule, Tasbeeh Ring, Qibla Dial, Settings Lists).
