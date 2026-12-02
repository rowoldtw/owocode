import { THEME_COLOR_ROLES } from "@t3tools/shared/themePalettes";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { readAppearanceModePreference, readThemePreference } from "../hooks/useTheme";
import {
  getThemeDefinition,
  getThemeModes,
  invalidateCustomThemes,
  isReservedThemeId,
  resolveDesktopTheme,
  resolveThemeAppearance,
} from "../themePalette";
import { OWO_LISTED_THEMES, OWO_THEME } from "./theme";

function stubStorage(entries: Record<string, string>) {
  const store = new Map(Object.entries(entries));
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    },
  });
  invalidateCustomThemes();
}

afterEach(() => {
  vi.unstubAllGlobals();
  invalidateCustomThemes();
});

describe("OwO theme", () => {
  it("defines every color role in both modes", () => {
    expect(Object.keys(OWO_THEME.colors)).toEqual([...THEME_COLOR_ROLES]);
    expect(Object.keys(OWO_THEME.variants?.light ?? {})).toEqual([...THEME_COLOR_ROLES]);
    expect(getThemeModes(OWO_THEME)).toEqual(["light", "dark"]);
  });

  it("is the only listed built-in, while hidden upstream built-ins still resolve", () => {
    expect(OWO_LISTED_THEMES.map((theme) => theme.id)).toEqual(["owo"]);
    expect(getThemeDefinition("owo")).toBe(OWO_THEME);
    for (const id of ["t3-chat", "grove", "ocean", "ember", "iris", "t3-grove"]) {
      expect(getThemeDefinition(id)).not.toBeNull();
    }
    expect(isReservedThemeId("owo")).toBe(true);
  });

  it("is the default and follows the system appearance when nothing is stored", () => {
    stubStorage({});
    const theme = readThemePreference();
    expect(theme).toBe("owo");
    expect(readAppearanceModePreference(theme)).toBe("system");
    expect(resolveThemeAppearance(theme, true, true, "system")).toBe("dark");
    expect(resolveThemeAppearance(theme, false, true, "system")).toBe("light");
    expect(resolveDesktopTheme(theme, true, "system")).toBe("system");
  });

  it("keeps a stored pick, including the stock look and hidden upstream themes", () => {
    stubStorage({ "t3code:theme": "system", "t3code:theme-appearance-mode": "dark" });
    expect(readThemePreference()).toBe("system");
    expect(readAppearanceModePreference("system")).toBe("dark");

    stubStorage({ "t3code:theme": "grove" });
    expect(readThemePreference()).toBe("grove");

    stubStorage({ "t3code:theme": "owo", "t3code:theme-appearance-mode": "light" });
    expect(readAppearanceModePreference(readThemePreference())).toBe("light");
  });
});
