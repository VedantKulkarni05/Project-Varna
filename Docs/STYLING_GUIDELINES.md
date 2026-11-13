# Project Varna — Styling Guidelines & Architecture

## Overview

Project Varna uses **NativeWind (Tailwind CSS for React Native)** as its single unified styling system across all screens and components. This resolves **[F01]** from the codebase audit, eliminating parallel style architectures and reducing boilerplate across the application.

---

## 1. Single Source of Truth

Styling tokens are configured in two synchronized locations:
1. **`tailwind.config.js`**: Drives utility classes (`className="..."`) for layout, surfaces, typography, borders, and severity colors.
2. **`styles/theme.ts`**: Provides JavaScript token values (`COLORS` and `FONTS`) strictly for native component props that require string values (e.g., `<Ionicons color={COLORS.primary} />`, `ActivityIndicator color={COLORS.cyan}`, SVG `fill`/`stroke`).

> **Rule**: When adding a new color or token, add it to both `tailwind.config.js` and `styles/theme.ts` with matching values.

---

## 2. Core Token Catalog

### Brand & Accents
- `bg-primary` / `text-primary` (`#087C94`): Deep clinical teal — primary brand color
- `bg-primary-light` (`#DDF6FB`): Soft teal background for tags and highlights
- `bg-cyan` / `text-cyan` (`#49CBEB`): Electric cyan — primary action buttons & active state borders
- `bg-accent` (`#49CBEB`): Secondary accent

### Backgrounds & Surfaces
- `bg-background` (`#FFFFFF`): Standard screen background
- `bg-surface` (`#F7F9FA`): Card surface
- `bg-surface-alt` (`#EEF2F3`): Secondary card / input fill
- `bg-dark-background` (`#10161A`): Dark container & button backgrounds
- `bg-black` (`#000000`): Viewfinder & modal overlays

### Typography Tokens
- `font-heading`: `CormorantGaramond_700Bold_Italic` (brand titles, hero labels)
- `font-heading-medium`: `CormorantGaramond_500Medium`
- `font-body`: `PlusJakartaSans_400Regular` (standard body copy)
- `font-body-semibold`: `PlusJakartaSans_600SemiBold` (headers, buttons, bold metadata)

### Typography Scale
- `text-hero` (`40px`, lineHeight `50px`): Splash and landing titles
- `text-title-lg` (`28px`, lineHeight `34px`): Main section titles
- `text-title-md` (`22px`, lineHeight `28px`): Card headings
- `text-title-sm` (`18px`, lineHeight `24px`): Modal and card titles
- `text-sublabel` (`13px`, lineHeight `18px`): Subtitles and secondary info
- `text-caption` (`11px`, lineHeight `15px`): Fine clinical metadata
- `text-micro` (`10px`, lineHeight `14px`): Badges and tags

### Clinical Risk Severity
- `text-risk-high` / `bg-risk-high-bg` (`#EF4444` / `#FEE2E2`): High risk / urgent warning
- `text-risk-uncertain` / `bg-risk-uncertain-bg` (`#F59E0B` / `#FEF3C7`): Uncertain / moderate risk
- `text-risk-low` / `bg-risk-low-bg` (`#10B981` / `#D1FAE5`): Low / benign risk

### Borders & Radii
- `border-border` (`#E4EAEC`): Standard card border
- `rounded-card` (`16px`), `rounded-card-lg` (`18px`), `rounded-2xl` (`24px`), `rounded-full` (`9999px`)

---

## 3. Best Practices & Rules

### When to Use NativeWind (`className`)
Always prefer NativeWind utility classes for:
- Flexbox layouts (`flex-1`, `flex-row`, `items-center`, `justify-between`, `gap-3`)
- Padding, margins, dimensions (`p-4`, `px-5`, `py-3`, `w-full`, `aspect-square`)
- Background colors, borders, and border radii (`bg-surface`, `border border-border`, `rounded-2xl`)
- Text styles, font families, and colors (`text-text-primary`, `font-body-semibold`, `text-sm`)

### When to Use Inline `style` Objects
Reserve inline `style` objects strictly for:
1. **Dynamic Safe Area Insets**:
   ```tsx
   <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
   ```
2. **Continuous Dynamic Values** (e.g., animated scales, progress bar widths, opacity):
   ```tsx
   <View className="h-full rounded-full" style={{ width: `${percent}%`, backgroundColor: palette.accent }} />
   ```
3. **Platform-Specific Elevation / Shadow Nuances**:
   ```tsx
   <View className="bg-surface shadow-sm" style={{ elevation: 2 }}>
   ```

### What NOT to Do
- **Do NOT reintroduce separate `*.styles.ts` files**: All 12 legacy files were deprecated in favor of collocated NativeWind utility classes.
- **Do NOT create `StyleSheet.create` for static styles**: Express static layouts directly with utility classes.
- **Do NOT use `as any` casts**: Keep all navigation params, props, and style objects strictly typed.

