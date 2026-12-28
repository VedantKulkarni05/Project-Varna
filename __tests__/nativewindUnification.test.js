'use strict';
/* global __dirname */

require('ts-node/register/transpile-only');

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const tailwindConfig = require('../tailwind.config.js');
const { COLORS, FONTS } = require('../src/theme/theme.ts');

const ROOT_DIR = path.resolve(__dirname, '..');
const APP_DIR = path.join(ROOT_DIR, 'app');
const COMPONENTS_DIR = path.join(ROOT_DIR, 'components');
const SRC_DIR = path.join(ROOT_DIR, 'src');

/**
 * Recursively retrieves all files matching the given extension in a directory.
 */
function getAllFiles(dir, extensions = ['.ts', '.tsx']) {
  const results = [];
  if (!fs.existsSync(dir)) return results;

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...getAllFiles(fullPath, extensions));
    } else if (extensions.some(ext => entry.name.endsWith(ext))) {
      results.push(fullPath);
    }
  }
  return results;
}

/**
 * Converts camelCase to kebab-case (e.g. 'primaryLight' -> 'primary-light')
 */
function camelToKebab(str) {
  return str.replace(/([a-z0-9]|(?=[A-Z]))([A-Z])/g, '$1-$2').toLowerCase();
}

describe('NativeWind Style Unification & Migration Audit', () => {
  describe('Tailwind Configuration Integrity', () => {
    test('defines required content scan paths for app and components', () => {
      assert.ok(Array.isArray(tailwindConfig.content), 'tailwindConfig.content must be an array');
      assert.ok(
        tailwindConfig.content.includes('./app/**/*.{js,jsx,ts,tsx}'),
        'Must include ./app/**/*.{js,jsx,ts,tsx}',
      );
      assert.ok(
        tailwindConfig.content.includes('./src/**/*.{js,jsx,ts,tsx}'),
        'Must include ./src/**/*.{js,jsx,ts,tsx}',
      );
      assert.ok(
        tailwindConfig.content.includes('./components/**/*.{js,jsx,ts,tsx}'),
        'Must include ./components/**/*.{js,jsx,ts,tsx}',
      );
    });

    test('configures nativewind/preset', () => {
      assert.ok(Array.isArray(tailwindConfig.presets), 'presets must be an array');
      // nativewind/preset returns an object or function when required
      assert.ok(tailwindConfig.presets.length > 0, 'Must have at least one preset (nativewind/preset)');
    });

    test('defines custom extended font families', () => {
      const fonts = tailwindConfig.theme?.extend?.fontFamily;
      assert.ok(fonts, 'theme.extend.fontFamily must be defined');
      assert.ok(fonts.heading?.includes(FONTS.boldItalic), 'heading must map to boldItalic');
      assert.ok(fonts['heading-medium']?.includes(FONTS.medium), 'heading-medium must map to medium');
      assert.ok(fonts.body?.includes(FONTS.regular), 'body must map to regular');
      assert.ok(fonts['body-semibold']?.includes(FONTS.semiBold), 'body-semibold must map to semiBold');
    });

    test('defines custom extended font sizes and card border radii', () => {
      const fontSizes = tailwindConfig.theme?.extend?.fontSize;
      assert.ok(fontSizes, 'theme.extend.fontSize must be defined');
      assert.ok(fontSizes.hero, 'hero font size must be defined');
      assert.ok(fontSizes['title-lg'], 'title-lg font size must be defined');
      assert.ok(fontSizes['title-md'], 'title-md font size must be defined');
      assert.ok(fontSizes['title-sm'], 'title-sm font size must be defined');
      assert.ok(fontSizes.sublabel, 'sublabel font size must be defined');
      assert.ok(fontSizes.caption, 'caption font size must be defined');
      assert.ok(fontSizes.micro, 'micro font size must be defined');

      const radii = tailwindConfig.theme?.extend?.borderRadius;
      assert.ok(radii, 'theme.extend.borderRadius must be defined');
      assert.ok(radii['card-sm'], 'card-sm radius must be defined');
      assert.ok(radii['card-md'], 'card-md radius must be defined');
      assert.ok(radii.card, 'card radius must be defined');
      assert.ok(radii['card-lg'], 'card-lg radius must be defined');
      assert.ok(radii['card-xl'], 'card-xl radius must be defined');
      assert.ok(radii['card-2xl'], 'card-2xl radius must be defined');
    });
  });

  describe('Design Token 1:1 Parity (src/theme/theme.ts <-> tailwind.config.js)', () => {
    test('every COLORS entry in theme.ts exists in tailwind.config.js with identical value', () => {
      const twColors = tailwindConfig.theme?.extend?.colors || {};

      // Manual alias mapping for colors where camelToKebab slightly differs
      const keyOverrides = {
        cyan: 'cyan',
        accent: 'accent',
        black: 'black',
        white: 'white',
        warning: 'warning',
        danger: 'danger',
        success: 'success',
      };

      for (const [key, value] of Object.entries(COLORS)) {
        // Exclude internal overlay backdrops that aren't background utility classes
        if (key === 'backdrop' || key === 'backdropDark') continue;

        const kebabKey = keyOverrides[key] || camelToKebab(key);
        const twValue = twColors[kebabKey];

        assert.ok(
          twValue !== undefined,
          `Expected tailwind color "${kebabKey}" (from COLORS.${key}) to exist in tailwind.config.js`,
        );

        // Normalize color strings for comparison (remove spaces, lowercase)
        const normalize = (c) => c.replace(/\s+/g, '').toLowerCase();
        assert.equal(
          normalize(twValue),
          normalize(value),
          `Color mismatch for key "${kebabKey}": theme.ts=${value}, tailwind=${twValue}`,
        );
      }
    });
  });

  describe('Legacy Style Sheet Decoupling Audit', () => {
    const LEGACY_STYLE_NAMES = [
      'compareScansStyles',
      'dashboardStyles',
      'findDermatologistStyles',
      'historyStyles',
      'learnStyles',
      'profileStyles',
      'remindersStyles',
      'scanDetailStyles',
      'scanStyles',
      'setReminderModalStyles',
      'symptomCheckerStyles',
      'urgentResultStyles',
    ];

    const targetFiles = [
      ...getAllFiles(APP_DIR),
      ...getAllFiles(path.join(SRC_DIR, 'features')),
      ...getAllFiles(path.join(SRC_DIR, 'components')),
      ...getAllFiles(COMPONENTS_DIR),
    ];

    test('no app or components files import from @/styles/*.styles', () => {
      const violatingFiles = [];

      for (const filePath of targetFiles) {
        const content = fs.readFileSync(filePath, 'utf-8');
        if (/from\s+['"][^'"]*styles\/[^'"]+\.styles['"]/.test(content)) {
          violatingFiles.push(path.relative(ROOT_DIR, filePath));
        }
      }

      assert.deepEqual(
        violatingFiles,
        [],
        `Found files still importing from legacy styles: ${violatingFiles.join(', ')}`,
      );
    });

    test('no app or components files reference legacy style sheet identifiers', () => {
      const violatingFiles = [];

      for (const filePath of targetFiles) {
        const content = fs.readFileSync(filePath, 'utf-8');
        for (const styleName of LEGACY_STYLE_NAMES) {
          if (content.includes(styleName)) {
            violatingFiles.push({ file: path.relative(ROOT_DIR, filePath), identifier: styleName });
          }
        }
      }

      assert.deepEqual(
        violatingFiles,
        [],
        `Found files referencing legacy style identifiers: ${JSON.stringify(violatingFiles)}`,
      );
    });

    test('no app or components files have orphaned styles. property accesses', () => {
      const violatingFiles = [];

      for (const filePath of targetFiles) {
        const content = fs.readFileSync(filePath, 'utf-8');
        // Match styles.<property> (e.g. styles.container, styles.screen), ignoring comments
        const lines = content.split('\n');
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i].trim();
          if (line.startsWith('//') || line.startsWith('*')) continue;
          if (/\bstyles\.[a-zA-Z0-9_]+/.test(line) && !line.includes('//')) {
            violatingFiles.push({
              file: path.relative(ROOT_DIR, filePath),
              line: i + 1,
              content: line,
            });
          }
        }
      }

      assert.deepEqual(
        violatingFiles,
        [],
        `Found orphaned styles. references: ${JSON.stringify(violatingFiles, null, 2)}`,
      );
    });
  });

  describe('NativeWind Adoption on All Screens', () => {
    const screens = [
      'src/features/dashboard/screens/DashboardScreen.tsx',
      'src/features/history/screens/HistoryScreen.tsx',
      'src/features/learn/screens/LearnScreen.tsx',
      'src/features/profile/screens/ProfileScreen.tsx',
      'app/(tabs)/scan/index.tsx',
      'components/scan/UrgentResult.tsx',
      'app/compare-scans.tsx',
      'src/features/dermatologist/components/FindDermatologistView.tsx',
      'src/features/dermatologist/components/FinderResources.tsx',
      'src/features/reminders/screens/RemindersScreen.tsx',
      'app/scan/[id].tsx',
      'src/features/symptom-checker/screens/SymptomCheckerScreen.tsx',
    ];

    for (const screenRelPath of screens) {
      test(`screen ${screenRelPath} actively uses NativeWind className attributes`, () => {
        const fullPath = path.join(ROOT_DIR, screenRelPath);
        assert.ok(fs.existsSync(fullPath), `Screen file must exist: ${screenRelPath}`);
        const content = fs.readFileSync(fullPath, 'utf-8');
        const hasClassName = content.includes('className="') || content.includes('className={`') || content.includes('className={');
        assert.ok(hasClassName, `Screen ${screenRelPath} must contain NativeWind className attributes`);
      });
    }
  });

  describe('Zero `as any` Invariant Audit', () => {
    test('zero occurrences of `as any` in app/, src/, and components/', () => {
      const allSourceFiles = [
        ...getAllFiles(APP_DIR),
        ...getAllFiles(SRC_DIR),
        ...getAllFiles(COMPONENTS_DIR),
      ];

      const violations = [];
      for (const filePath of allSourceFiles) {
        const content = fs.readFileSync(filePath, 'utf-8');
        const lines = content.split('\n');
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (line.includes('as any')) {
            violations.push({
              file: path.relative(ROOT_DIR, filePath),
              line: i + 1,
              content: line.trim(),
            });
          }
        }
      }

      assert.deepEqual(
        violations,
        [],
        `Found forbidden 'as any' casts: ${JSON.stringify(violations, null, 2)}`,
      );
    });
  });
});
