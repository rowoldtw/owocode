// owo: the built-in themes the pickers list. A hidden upstream built-in shows only while it is
// in use, so a saved pick stays visible and switchable.
import { BUILT_IN_THEMES } from "@t3tools/shared/themePalettes";

import { getThemeDefinition, type ThemeHalves } from "../themePalette";
import { OWO_LISTED_THEMES } from "./theme";

export function owoPickerThemes(theme: string, halves: ThemeHalves | null) {
  const baseId = getThemeDefinition(theme)?.id;
  const inUse = new Set([halves?.light ?? baseId, halves?.dark ?? baseId]);
  return [
    ...OWO_LISTED_THEMES,
    ...BUILT_IN_THEMES.filter((definition) => inUse.has(definition.id)),
  ];
}
