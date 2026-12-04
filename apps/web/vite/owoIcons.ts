// owo: draws the app's Lucide icons with Phosphor glyphs (src/owo/icons/lucidePhosphor.ts, from
// scripts/owo-phosphor-icons.mjs) by resolving "lucide-react" there at build time, so upstream
// files stay untouched. Saved project icons keep Lucide: they look icons up by name.
// Skipped under vitest so upstream tests see stock Lucide.
import type { Plugin } from "vite-plus";

const WEB_SRC = import.meta.dirname.replace(/[\\/]vite$/, "/src/");
const SHIM = `${WEB_SRC}owo/icons/lucidePhosphor.ts`;
const BY_NAME = `${WEB_SRC}lib/lucideIconByName.ts`;

const cleanId = (id: string) => id.split("?")[0] ?? id;

export function owoIconsPlugin(): Plugin {
  return {
    name: "owo-icons",
    enforce: "pre",
    apply: () => !process.env.VITEST,
    resolveId(source, importer) {
      if (source !== "lucide-react" || importer === undefined) return null;
      const from = cleanId(importer);
      if (from === SHIM || from === BY_NAME) return null;
      return SHIM;
    },
  };
}
