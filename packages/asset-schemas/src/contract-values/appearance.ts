export const THEME_MODE_PREFERENCES = ["light", "dark", "system"] as const;
export type ThemeModePreference = (typeof THEME_MODE_PREFERENCES)[number];

export const THEME_MODES = ["light", "dark"] as const satisfies readonly ThemeModePreference[];
export type ThemeMode = (typeof THEME_MODES)[number];
