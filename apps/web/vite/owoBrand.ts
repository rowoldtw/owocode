// owo: rebrands at build time so upstream files stay untouched: "T3 Code" -> "OwO Code", and
// the T3Wordmark component -> src/owo/OwoWordmark.tsx (which pairs with upstream's "Code").
// Skipped under vitest so upstream tests keep asserting upstream copy.
import type { Plugin } from "vite-plus";

const OWO_APP_NAME = "OwO Code";

// vite configs load as plain node modules, so dirname is a real path ending in apps/web/vite
const REPO_ROOT = import.meta.dirname.replace(/[\\/]apps[\\/]web[\\/]vite$/, "");
const inRepo = (relative: string) => `${REPO_ROOT}/${relative}`;

const SCOPES = [
  inRepo("apps/web/src/"),
  inRepo("packages/client-runtime/src/"),
  inRepo("packages/shared/src/"),
];
const OWO_DIR = inRepo("apps/web/src/owo/");
const T3_WORDMARK = inRepo("apps/web/src/components/T3Wordmark.tsx");
const OWO_WORDMARK = inRepo("apps/web/src/owo/OwoWordmark.tsx");

const cleanId = (id: string) => id.split("?")[0] ?? id;

export function owoBrandPlugin(): Plugin {
  return {
    name: "owo-brand",
    enforce: "pre",
    apply: () => !process.env.VITEST,
    async resolveId(source, importer, options) {
      if (!/(^|\/)T3Wordmark(\.tsx)?$/.test(source) || importer === undefined) return null;
      if (cleanId(importer) === OWO_WORDMARK) return null;
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
      return resolved && cleanId(resolved.id) === T3_WORDMARK ? OWO_WORDMARK : null;
    },
    transformIndexHtml: {
      order: "post",
      handler: (html) => html.replaceAll("T3 Code", OWO_APP_NAME),
    },
    transform(code, id) {
      const file = cleanId(id);
      if (!/\.(tsx?|json)$/.test(file)) return null;
      if (!SCOPES.some((scope) => file.startsWith(scope)) || file.startsWith(OWO_DIR)) return null;
      if (!code.includes("T3 Code")) return null;
      return { code: code.replaceAll("T3 Code", OWO_APP_NAME), map: null };
    },
  };
}
