# Project Varna Design Notes

This file is the working design reference for Project Varna. It starts with the onboarding screen and is intended to grow as more Figma screens are added.

## Colors

### Backgrounds

- `#FFFFFF` - main page background
- `rgba(73, 203, 235, 0.4)` - soft cyan glow behind the feature tag cluster

### Text

- `#191C1D` - primary display text, tag text, and CTA label
- `#3D494D` - onboarding subtitle/body copy
- `rgba(61, 73, 77, 0.7)` - small disclaimer text
- `#00687B` - secondary link text for existing account access
- `#FFFFFF` - CTA text on the dark button

### Buttons and Surfaces

- `#1D1D1D` - primary CTA background
- `#1B1B1B` - bottom tab bar background
- `rgba(255, 255, 255, 0.6)` - glass tag backgrounds
- `rgba(255, 255, 255, 0.8)` - strongest glass tag background used for the center pill

### Borders and Shadows

- `#BCC9CD` - dashed tag border and light outline tone
- `rgba(0, 0, 0, 0.1)` - soft shadow used on tags and CTA button
- `rgba(0, 0, 0, 0.25)` - deeper shadow used on the backdrop shadow layer

## Typography

### Font Families

- `Cormorant Garamond` - used for the hero heading, tag labels, and CTA label
- `Plus Jakarta Sans` - used for supporting body copy, the account link, and the footer disclaimer
- `FreeSerif` - appears only for the lightbulb emoji glyph inside the feature tags

### Type Scale Seen On Screen

- `40px / 50px line height / bold italic` - hero heading
- `24px / 32px line height / bold italic` - CTA label
- `20px / 28px line height / bold italic` - feature tag labels and icon/text tag content
- `10px / 14px line height / bold` - bottom tab labels
- `16px / 24px line height / regular` - onboarding subtitle body text
- `14px / 20px line height / semibold` - secondary account link
- `12px / 16px line height / regular` - footer disclaimer

### Weight and Style Notes

- The primary display treatment is italic and high-contrast serif styling.
- Supporting text stays in a clean sans-serif with moderate contrast.
- The CTA uses the same serif family as the headline to keep the screen visually consistent.

## Spacing

### Observed Layout Spacing

- `p-8` (`32px`) - outer main container padding
- `pt-12` (`48px`) - top section offset before the logo and headline
- `pb-6` (`24px`) - spacing below the logo before the headline
- `pt-4` (`16px`) - spacing above the subtitle
- `py-12` (`48px`) - feature cluster vertical padding
- `px-8` / `py-4` (`32px` / `16px`) - primary CTA padding
- `gap-4` (`16px`) - vertical spacing between CTA, link, and disclaimer
- `gap-3` (`12px`) - CTA text and arrow icon spacing
- `gap-2` (`8px`) - icon/text spacing inside the tag pills

### NativeWind Scale Mapping

- `xs` = `4px`
- `sm` = `8px`
- `md` = `16px`
- `lg` = `24px`
- `xl` = `32px`
- `2xl` = `48px`
- `tab-gap` = `26px` - spacing between bottom tab items in the exported design

### Positioning Notes

- The screen is centered in a narrow mobile frame with a max content width around `448px`.
- The middle tag cluster uses absolute positioning and rotation to create a scattered layout.
- The main CTA sits pinned near the bottom of the content stack with a full-width pill shape.

## Components

### Brand Mark / Logo

- Small leaf-like icon at the top of the screen.
- Approximate size: `30px` square.
- Teal stroke/fill treatment that matches the accent palette.

### Hero Heading

- Serif italic headline split across two lines: "Beyond the surface."
- Center-aligned, high contrast, and visually dominant.

### Supporting Copy

- Two-line body text under the headline.
- Center-aligned, smaller sans-serif text used to explain the value proposition.

### Feature Tag Pills

- Reusable pill-shaped tokens with dashed borders and glassmorphism fill.
- Corner radius: fully rounded / pill (`9999px`).
- Border: `4px` dashed `#BCC9CD`.
- Padding: around `22px` horizontal and `14px` vertical, with slight variation depending on the label width.
- Shadow: soft floating shadow plus a blurred cyan glow behind the cluster.
- Rotation is used to make the cluster feel organic and scattered.
- Visible labels: `Mole Tracker`, `Lesion Color`, `History Log`, `Quick AI Scan`, `Derm Finder`.
- One tag includes a lightbulb glyph before the label.

### Primary Button

- Full-width pill button with dark background.
- Background: `#1D1D1D`.
- Radius: fully rounded / pill.
- Padding: `32px` horizontal and `16px` vertical.
- Contains text plus a right arrow icon.
- Strong drop shadow makes it the main call to action.

### Secondary Link

- Text-only action: `I already have an account`.
- Styled like a quiet secondary navigation link in teal.

### Footer Disclaimer

- Small, low-contrast legal text at the bottom.
- Used for terms-of-service acknowledgement.

### Bottom Tab Navigation

- Reusable five-tab bottom navigation bar with icon + label pairs.
- Container: pill-shaped dark surface with `#1B1B1B` background, fully rounded corners, and a soft drop shadow.
- Padding: approximately `37px` horizontal and `16px` vertical.
- Overall shape is compact and centered, with a fixed-width feel rather than stretching edge-to-edge.
- Safe-area handling is not shown explicitly in the Figma frame, so the React Native implementation should still respect bottom inset padding when mounted above device gestures.

#### Tab Items

- There are 5 tabs: Home, Scan, History, Learn, Profile.
- Each item is vertically stacked with icon above label.
- Labels use `Plus Jakarta Sans`, `10px`, bold, with `14px` line height and `0.8px` tracking.
- Icon sizing varies by tab artwork, approximately `16px` to `26px` wide and `18px` to `26px` tall depending on the icon.
- The design uses evenly spaced items with about `26.8px` gap between tab groups.

#### States

- Active tab: Home.
- Active icon and label use `#49CBEB`.
- Inactive labels use `rgba(255, 255, 255, 0.6)`.
- Inactive icons are muted to match the label tone and appear as light gray/white line artwork.
- No underline, dot, or background pill is shown for the active tab; the state is communicated through color only.

#### Implementation Notes

- Best modeled as a fixed five-item bottom tab navigator in React Navigation rather than a dynamic list.
- The component is icon-plus-label, not icon-only.
- Because the labels are small and tightly tracked, the layout should preserve the original vertical stacking and avoid wrapping.
- The tab bar should stay compact and centered with pill styling instead of a full-width edge-to-edge bar.
- If the app uses safe-area insets, add bottom padding in addition to the visual `16px` vertical padding so the bar clears the home indicator.

## Screens

### Onboarding

- Mobile-first onboarding screen with a centered hero treatment.
- Structure: top logo, bold headline, short explanatory subtitle, floating feature tag cluster, primary CTA, secondary account link, and footer disclaimer.
- Visual language: clean white canvas, serif display typography, glassmorphism feature chips, and a dark pill CTA.
- Key reusable pieces: logo mark, serif headline block, dashed glass pill tags, primary button, secondary link, and disclaimer text.

### Bottom Tab Navigation

- Fixed five-item bottom navigation bar with icon and label pairs.
- Uses a dark pill container, teal active state, and muted inactive states.
- Suitable for React Navigation's bottom tabs with custom tabBar rendering.
- The layout is compact and centered, making it a reusable persistent navigation component rather than a page-specific element.

## Icons

### Icon Style

- Minimal, thin-line iconography with a soft teal brand treatment.
- The top logo is a small botanical/leaf mark.
- The CTA uses a right arrow icon to reinforce forward navigation.
- A lightbulb glyph appears inside one of the feature tags as a small accent symbol.

### Icon Sizing

- Logo: about `30px`
- CTA arrow: about `16px`
- Lightbulb glyph: text-sized, visually aligned with the `20px` tag typography
- Bottom tab icons: approximately `16px` to `26px` wide and `18px` to `26px` tall depending on the artwork
