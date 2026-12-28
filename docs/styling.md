# Project Varna — Styling Guidelines

**Reviewed:** November 14, 2026

## Overview

Project Varna uses NativeWind alongside React Native inline styles. This is an intentional mixed approach; a project-wide styling migration is not planned because it would touch many screens and increase visual-regression risk. Use NativeWind for static UI styling and retain React Native styles for runtime values, animations, or component APIs that need them.

---

## 1. Single Source of Truth

Styling tokens are configured in two synchronized locations:
1. **`tailwind.config.js`**: Drives utility classes (`className="..."`) for layout, surfaces, typography, borders, and severity colors.
2. **`src/theme/theme.ts`**: Provides JavaScript token values (`COLORS` and `FONTS`) strictly for native component props that require string values (e.g., `<Ionicons color={COLORS.primary} />`, `ActivityIndicator color={COLORS.cyan}`, SVG `fill`/`stroke`).

> **Token rule**: When adding a shared color or font token, add it to both `tailwind.config.js` and `src/theme/theme.ts` with matching values. Component-specific runtime values do not need to become global tokens.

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

### Use NativeWind (`className`) for static styles

Use NativeWind for fixed presentation values such as:

- Flexbox layouts (`flex-1`, `flex-row`, `items-center`, `justify-between`, `gap-3`)
- Padding, margins, dimensions (`p-4`, `px-5`, `py-3`, `w-full`, `aspect-square`)
- Background colors, borders, and border radii (`bg-surface`, `border border-border`, `rounded-2xl`)
- Text styles, font families, and colors (`text-text-primary`, `font-body-semibold`, `text-sm`)

When adding new UI, prefer NativeWind for static styling. Do not migrate existing screens solely to eliminate their inline `style` props.

### Keep React Native `style` for runtime or API-driven values

Inline styles are appropriate when the value is computed at runtime, continuously animated, platform-dependent, or required by a native component API. Examples include:

1. **Dynamic Safe Area Insets**:
   ```tsx
   <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
   ```
2. **Animation and continuous values** (e.g., Reanimated transforms, progress widths, opacity, SVG geometry):
   ```tsx
   <View className="h-full rounded-full" style={{ width: `${percent}%`, backgroundColor: palette.accent }} />
   ```
3. **Native component requirements or platform-specific values** (for example, a camera view's layout style or platform elevation):
   ```tsx
   <View className="bg-surface shadow-sm" style={{ elevation: 2 }}>
   ```

Keep the static portion in `className` and the dynamic portion in `style` when both apply. Avoid moving a fixed value into an inline object just because a nearby dynamic value needs one.

### Existing code examples

- NativeWind-heavy screens include `src/features/auth/screens/LoginScreen.tsx`, `src/features/auth/screens/RegisterScreen.tsx`, and `src/features/onboarding/screens/OnboardingScreen.tsx`.
- Runtime/native styles remain in `src/features/scan/screens/ScanScreen.tsx` for the native camera preview and safe-area spacing, `src/features/scan/components/UrgentResult.tsx` for result palette values, `src/components/navigation/CustomTabBar.tsx` for Reanimated/platform values, and `src/features/symptom-checker/components/AnatomicalBodyMap.tsx` for animated SVG geometry.
- Many screens already combine `className` with a small number of dynamic `style` props. Preserve that pattern when making focused UI changes.

### Do not do a broad style migration

- Do not convert existing screens solely for styling consistency. Make focused changes when a screen is already being updated for another reason.
- Do not create `StyleSheet.create` for new static presentation when NativeWind expresses it clearly.
- Existing animation and native-component style props may remain where their APIs require them.
- Keep style values and component props typed; avoid `as any` casts.

