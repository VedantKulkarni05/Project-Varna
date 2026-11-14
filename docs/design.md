> Visual design reference. Some sections describe intended layouts or illustrative code rather than the current implementation. Use [styling rules](styling.md) for new work and [current status](current-status.md) for feature availability.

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

### Bottom Tab Navigation (Figma Node: 6:118)

- **Figma Selection Link**: `https://www.figma.com/design/Wu18Ep3JemzWVhR9hNR2fQ/Project-Verna?node-id=6-118&t=59WpOcsWDmYDRIva-4`
- Reusable five-tab bottom navigation bar with icon + label pairs.
- **Container**: Floating pill-shaped dark surface with `#1B1B1B` background, fully rounded corners (`borderRadius: 9999`), and a soft elevation shadow (`shadowColor: '#000'`, `shadowOpacity: 0.25`, `shadowRadius: 10`).
- **Padding & Dimensions**: Approximately `37px` horizontal (`px-9`) and `16px` vertical (`py-4`).
- **Positioning**: Floating pill centered horizontally above screen bottom, with margin for safe area (`bottom: 24px` or `useSafeAreaInsets()`). Fixed/compact width feel rather than edge-to-edge full width.

#### Tab Items & Order

1. **Home** (`index` / `home`) - Icon: Home (`home` / `home-outline`)
2. **Scan** (`scan`) - Icon: Camera Scan (`scan` / `scan-outline`)
3. **History** (`history`) - Icon: Clock Log (`time` / `time-outline`)
4. **Learn** (`learn`) - Icon: Knowledge Book (`book` / `book-outline`)
5. **Profile** (`profile`) - Icon: User Profile (`person-circle` / `person-circle-outline`)

#### Typography & Color System

- **Font Family**: `Plus Jakarta Sans` (`PlusJakartaSans_600SemiBold` / `PlusJakartaSans_700Bold`)
- **Type Scale**: `10px` size, `14px` line height, `0.8px` letter spacing (uppercase/bold feel).
- **Active State (`#49CBEB`)**:
  - Active Tab Icon: `#49CBEB` (Teal Cyan)
  - Active Tab Label: `#49CBEB` (Teal Cyan)
- **Inactive State (`rgba(255, 255, 255, 0.6)`)**:
  - Inactive Tab Icon: `rgba(255, 255, 255, 0.6)` (60% White)
  - Inactive Tab Label: `rgba(255, 255, 255, 0.6)` (60% White)
- **Interaction**: Haptic feedback on selection via `Haptics.selectionAsync()` on `tabPress`.

#### Implementation Reference for Expo Router (`(tabs)/_layout.tsx`)

To properly match Figma node `6:118` in code:
```tsx
<Tabs
  screenOptions={{
    headerShown: false,
    tabBarActiveTintColor: '#49CBEB',
    tabBarInactiveTintColor: 'rgba(255, 255, 255, 0.6)',
    tabBarStyle: {
      backgroundColor: '#1B1B1B',
      borderTopWidth: 0,
      elevation: 8,
      height: 64,
      borderRadius: 32,
      marginHorizontal: 16,
      marginBottom: 20,
      position: 'absolute',
    },
    tabBarLabelStyle: {
      fontSize: 10,
      fontFamily: 'PlusJakartaSans_600SemiBold',
      marginBottom: 4,
    },
  }}
  screenListeners={{
    tabPress: () => {
      Haptics.selectionAsync();
    },
  }}
>
```

## Figma Reference & Selection Links

- **Main Design Canvas**: `https://www.figma.com/design/Wu18Ep3JemzWVhR9hNR2fQ/Project-Verna`
- **Bottom Tab Navigation Node**: `https://www.figma.com/design/Wu18Ep3JemzWVhR9hNR2fQ/Project-Verna?node-id=6-118&t=59WpOcsWDmYDRIva-4`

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

## Screens

### Onboarding

- Mobile-first onboarding screen with a centered hero treatment.
- Structure: top logo, bold headline, short explanatory subtitle, floating feature tag cluster, primary CTA, secondary account link, and footer disclaimer.
- Visual language: clean white canvas, serif display typography, glassmorphism feature chips, and a dark pill CTA.
- Key reusable pieces: logo mark, serif headline block, dashed glass pill tags, primary button, secondary link, and disclaimer text.

### Dashboard (Home)

**Layout Structure:**
- Top bar: "Varna" logo (left), profile avatar (right)
- Greeting: "Good Morning" in serif italic (Cormorant Garamond)
- Stats row: Three pill cards showing metrics (24 Total Scans, 20 Last Scan, 5 Streak)
- Primary CTA card: Large dark card with "Ready to Scan?" heading and teal "Start Scan" button
- Recent Scans section: List of scan thumbnail cards with title, date, and "Low Risk" badge

**Visual Elements:**
- Background: White (`#FFFFFF`)
- Stats cards: White background, rounded corners, centered text
- Primary CTA card: Dark background (`#1D1D1D`), white text, prominent positioning
- Scan thumbnails: Small square images with rounded corners
- Risk badges: Teal pill badges ("Low Risk")

**Typography:**
- Greeting: Large serif italic
- Stats: Numbers bold, labels small
- Section headers: "Recent Scans" in medium weight sans-serif
- Scan titles: Regular sans-serif, smaller gray date text below

### Skin Scan

**Layout Structure:**
- Top bar: Back arrow (left), "Varna" logo (center), help icon (right)
- Screen title: "Skin Scan" centered
- Instructions: "Align the area of interest to begin your analysis"
- Camera preview: Large square/rounded square region with alignment guides (dashed border, crosshair overlay)
- Camera controls: Flash and flip camera icons bottom corners of preview
- Action buttons:
  - Primary: Dark pill button "Scan Now" with camera icon
  - Secondary: Teal pill button "Upload from Gallery" with image icon
- Info tip: Light blue info card with dermatologist advice at bottom

**Visual Elements:**
- Camera preview area: Light background with dashed teal border
- Alignment guide: Circular crosshair overlay in center
- Buttons: Full-width pills, stacked vertically
- Info card: Light blue/teal background with info icon

**Typography:**
- Title: Large sans-serif bold
- Instructions: Medium sans-serif regular
- Button labels: Sans-serif semibold
- Info text: Small sans-serif regular

### Symptom Checker

**Layout Structure:**
- Top bar: Back arrow, "Varna" logo, profile avatar
- Screen title: "Symptom Checker" centered
- Instructions: "Please provide details about the lesion to help us analyze it effectively before scanning."
- Multi-step form with questions:
  - Step 1: "Where is the lesion?" with body zone selector (tap interaction)
  - Step 2: "How long have you noticed it?" with time option pills (<1 week, 1-4 weeks, 1+ months)
  - Step 3: "Any changes recently?" with multi-select pills (Growing, Bleeding, Itching, Color change, None)
- Bottom CTA: Dark pill button "Analyze Symptoms + Scan"

**Visual Elements:**
- Body selector: Large illustrated body outline, tappable zones
- Option pills: Rounded pills, dark when selected, light outline when unselected
- Multi-select pills: Teal when selected
- Form steps: Numbered steps with questions and input areas

**Typography:**
- Title: Large sans-serif bold
- Step labels: Small gray "STEP 01" etc.
- Questions: Medium sans-serif semibold
- Options: Sans-serif regular

### Urgent Result

**Layout Structure:**
- Top bar: Back arrow, "Varna" logo, profile avatar
- Alert hero: Large centered alert icon (red triangle with exclamation)
- Heading: "Urgent Attention Needed" in large serif bold/italic
- Body text: Multi-line explanation of high-risk result and recommendation
- Metadata section:
  - Detection type: "Malignant Class" tag
  - Confidence level: "High" with percentage bar
- Primary CTA: Red pill button "Find Dermatologist Now" with icon
- Secondary action: White outlined pill button "Save & Continue"

**Visual Elements:**
- Background: White with light pink/red tinted top section
- Alert icon: Red circle with white exclamation
- Heading: Dark red text
- Confidence bar: Red progress bar showing risk level
- Primary button: Red background, white text
- Secondary button: White background, dark outline

**Typography:**
- Heading: Large serif bold/italic (Cormorant Garamond)
- Body text: Medium sans-serif regular
- Labels: Small sans-serif semibold uppercase
- Button text: Sans-serif semibold

### Scan History

**Layout Structure:**
- Top bar: Back arrow, "Scan History" title, profile avatar
- Search bar: Light gray rounded search input with magnifying glass icon
- Filter tabs: Horizontal scrolling pills (All Scans, High Risk, Follow-up, etc.)
- Scan list: Vertical scrolling list of scan cards
  - Each card: Thumbnail image (left), title, date/time, risk badge (right)
- Cards grouped by date or risk level

**Visual Elements:**
- Search bar: Light gray background, rounded corners
- Filter pills: Dark background when selected, light outline when unselected
- Scan cards: White background, subtle shadow, rounded corners
- Risk badges: Colored pills (Red = High Risk, Teal = Low Risk, Yellow = Medium)
- Thumbnails: Small rounded square lesion images

**Typography:**
- Title: Large sans-serif bold
- Search placeholder: Regular sans-serif
- Scan titles: Medium sans-serif semibold
- Dates: Small gray sans-serif regular
- Filter labels: Small sans-serif semibold

### Lesion Guide (Learn)

**Layout Structure:**
- Top bar: "Lesion Guide" title (left), profile avatar (right)
- Description: Short intro text about lesion types and early detection
- Filter tabs: Horizontal pills (All, Malignant, Benign, Pre-cancer)
- Grid layout: 2-column card grid showing lesion types
  - Each card: Large lesion image, lesion name below, category label, severity pill badge

**Visual Elements:**
- Cards: White background, rounded corners, subtle shadow
- Images: Large rounded square lesion photos
- Category labels: Small gray text (e.g., "Melanoma", "Carcinoma")
- Severity badges: Colored pills (Red = HIGH RISK, Teal = MEDIUM)
- Filter pills: Similar to Scan History filters

**Typography:**
- Title: Large sans-serif bold
- Description: Medium sans-serif regular
- Lesion names: Medium sans-serif bold
- Category labels: Small sans-serif regular
- Badge text: Small sans-serif semibold uppercase

### Profile

**Layout Structure:**
- Top bar: "Profile" title (center), settings icon (right)
- Profile header: Centered circular avatar, name, join date below
- Menu list: Vertical list of navigation items with icons and chevrons
  - Personal Information
  - Find a Dermatologist
  - Privacy & Security
  - Help & Support
  - Checkout on Github
- Sign Out action: Red text link at bottom
- Bottom tab navigation

**Visual Elements:**
- Avatar: Large circular profile photo with border
- Menu items: White background, subtle dividers between items
- Icons: Small gray icons left-aligned
- Chevrons: Gray right arrows
- Sign Out: Red text, center-aligned

**Typography:**
- Title: Large sans-serif bold
- Name: Large sans-serif semibold
- Join date: Small gray sans-serif regular
- Menu labels: Medium sans-serif regular

### Find a Dermatologist

**Layout Structure:**
- Top bar: Back arrow, "Find a Dermatologist" title, profile avatar
- Description: "Connect with certified specialists for a professional evaluation"
- Search bar: Location/zip code search with location icon
- Map view: Interactive map showing dermatologist locations with pins
- "Use Current Location" button overlaid on map
- Specialist list: Scrollable cards below map
  - Each card: Doctor photo, name, specialty, distance, rating, light badge, "Book" button

**Visual Elements:**
- Map: Full-width embedded map with teal location pins
- Search bar: White rounded input with icon
- Location button: Small white pill button with location icon
- Doctor cards: White background, horizontal layout, rounded corners
- Badges: Light teal pills ("Available Soon", "Next Avail: Tomorrow")
- Book buttons: Dark pill buttons, right-aligned
- Rating stars: Small yellow stars with numeric rating

**Typography:**
- Title: Large sans-serif bold
- Description: Medium sans-serif regular
- Doctor names: Medium sans-serif semibold
- Specialty/distance: Small gray sans-serif regular
- Badge text: Small sans-serif regular

### Bottom Tab Navigation

- Fixed five-item bottom navigation bar with icon and label pairs.
- Uses a dark pill container, teal active state, and muted inactive states.
- Suitable for React Navigation's bottom tabs with custom tabBar rendering.
- The layout is compact and centered, making it a reusable persistent navigation component rather than a page-specific element.
