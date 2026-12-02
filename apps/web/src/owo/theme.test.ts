import { THEME_COLOR_ROLES } from "@t3tools/shared/themePalettes";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import indexHtml from "../../index.html?raw";
import { STANDARD_THEME_CARDS } from "../components/settings/ThemePreviewCircles";
import { readAppearanceModePreference, readThemePreference } from "../hooks/useTheme";
import {
  getThemeDefinition,
  getThemeModes,
  invalidateCustomThemes,
  isReservedThemeId,
  resolveDesktopTheme,
  resolveThemeAppearance,
} from "../themePalette";
import { owoPickerThemes } from "./pickerThemes";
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

// Runs index.html's pre-hydration script against fake globals and reports what it painted.
function runBootScript(storage: Record<string, string>, prefersDark: boolean) {
  const script = indexHtml.match(/<script>([\s\S]*?)<\/script>/)?.[1] ?? "";
  const classes = new Set<string>();
  const bootVariables: Record<string, string> = {};
  const documentElement = {
    dataset: {} as Record<string, string | undefined>,
    classList: {
      toggle: (name: string, force: boolean) =>
        void (force ? classes.add(name) : classes.delete(name)),
    },
    style: {
      backgroundColor: "",
      setProperty: (name: string, value: string) => void (bootVariables[name] = value),
    },
  };
  const fakeWindow = {
    localStorage: { getItem: (key: string) => storage[key] ?? null },
    matchMedia: () => ({ matches: prefersDark }),
  };
  const fakeDocument = { documentElement, querySelectorAll: () => [] };
  const fakeCss = { supports: () => true };
  new Function("window", "document", "CSS", script)(fakeWindow, fakeDocument, fakeCss);
  return {
    isDark: classes.has("dark"),
    themeId: documentElement.dataset.themeId,
    background: bootVariables["--boot-background"],
    chrome: documentElement.style.backgroundColor,
  };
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

  it("names the stock look Classic", () => {
    expect(STANDARD_THEME_CARDS.map((card) => card.label)).toEqual(["Classic"]);
  });

  it("lists a hidden upstream built-in only while it is in use", () => {
    expect(owoPickerThemes("owo", null).map((theme) => theme.id)).toEqual(["owo"]);
    expect(owoPickerThemes("system", null).map((theme) => theme.id)).toEqual(["owo"]);
    expect(owoPickerThemes("t3-grove", null).map((theme) => theme.id)).toEqual(["owo", "grove"]);
    expect(owoPickerThemes("owo", { dark: "iris" }).map((theme) => theme.id)).toEqual([
      "owo",
      "iris",
    ]);
    expect(
      owoPickerThemes("grove", { light: "owo", dark: "owo" }).map((theme) => theme.id),
    ).toEqual(["owo"]);
  });

  it("paints OwO before hydration when nothing or owo is stored", () => {
    for (const prefersDark of [false, true]) {
      const colors = prefersDark ? OWO_THEME.colors : OWO_THEME.variants!.light!;
      for (const storage of [{}, { "t3code:theme": "owo" }]) {
        const boot = runBootScript(storage, prefersDark);
        expect(boot).toEqual({
          isDark: prefersDark,
          themeId: "owo",
          background: colors.canvas,
          chrome: colors.chrome,
        });
      }
    }
    expect(runBootScript({ "t3code:theme": "system" }, true).themeId).toBeUndefined();
  });
});
