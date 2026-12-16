import React, { createContext, useContext } from 'react';

const ThemeContext = createContext('dark');

export function ThemeProvider({ theme, children }) {
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}

/**
 * Read active Silicon CSS variable values for Chart.js canvases (no hardcoded colors).
 * Returns computed style values whenever theme changes.
 */
export function getChartThemeColors() {
  if (typeof document === 'undefined') {
    return {};
  }
  const styles = getComputedStyle(document.documentElement);
  const readVar = (name) => styles.getPropertyValue(name).trim();

  return {
    text: readVar('--si-text'),
    muted: readVar('--si-muted'),
    grid: readVar('--si-grid'),
    accent: readVar('--si-accent'),
    winner: readVar('--si-winner'),
    memory: readVar('--si-memory'),
    calculating: readVar('--si-calculating'),
    success: readVar('--si-success'),
    danger: readVar('--si-danger'),
    border: readVar('--si-border'),
    surface: readVar('--si-surface'),
  };
}
