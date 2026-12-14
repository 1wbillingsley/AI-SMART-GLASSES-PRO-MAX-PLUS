/**
 * Semantic design tokens for the mobile app.
 *
 * These tokens mirror the naming conventions used in web artifacts (index.css)
 * so that multi-artifact projects share a cohesive visual identity.
 *
 * Replace the placeholder values below with values that match the project's
 * brand. If a sibling web artifact exists, read its index.css and convert the
 * HSL values to hex so both artifacts use the same palette.
 *
 * To add dark mode, add a `dark` key with the same token names.
 * The useColors() hook will automatically pick it up.
 */

const colors = {
  light: {
    // Legacy aliases (kept for backward compatibility)
    text: '#12212f',
    tint: '#0aa9c7',

    // Core surfaces
    background: '#f3f7f8',
    foreground: '#12212f',

    // Cards / elevated surfaces
    card: '#ffffff',
    cardForeground: '#12212f',

    // Primary action color (buttons, links, active states)
    primary: '#087f9a',
    primaryForeground: '#ffffff',

    // Secondary / less-emphasis interactive surfaces
    secondary: '#e2f0f2',
    secondaryForeground: '#174551',

    // Muted / subdued elements (dividers, timestamps, placeholders)
    muted: '#e8eff0',
    mutedForeground: '#60747b',

    // Accent highlights (badges, selected items, focus rings)
    accent: '#c9f3f6',
    accentForeground: '#07586a',

    // Destructive actions (delete, error states)
    destructive: '#ef4444',
    destructiveForeground: '#ffffff',

    // Borders and input outlines
    border: '#d7e2e4',
    input: '#d7e2e4',
  },
  dark: {
    text: '#edf8fa',
    tint: '#49c9d8',
    background: '#0e1b21',
    foreground: '#edf8fa',
    card: '#16282f',
    cardForeground: '#edf8fa',
    primary: '#49c9d8',
    primaryForeground: '#06232a',
    secondary: '#223941',
    secondaryForeground: '#d6f0f3',
    muted: '#22343a',
    mutedForeground: '#9cb2b8',
    accent: '#1b434b',
    accentForeground: '#bbf6fa',
    destructive: '#ef6c68',
    destructiveForeground: '#ffffff',
    border: '#294149',
    input: '#294149',
  },

  // Border radius (in px). Sync from the sibling web artifact's --radius
  // CSS variable. This value applies to cards, buttons, inputs, and modals.
  radius: 8,
};

export default colors;
