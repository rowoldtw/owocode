// owo: rebrands at build time so upstream files stay untouched: "T3 Code" -> "OwO Code", and
// the T3Wordmark component -> src/owo/OwoWordmark.tsx (which pairs with upstream's "Code").
// Skipped under vitest so upstream tests keep asserting upstream copy.
import * as NodeModule from "node:module";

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

const CATALOGS = inRepo("apps/web/src/i18n/translations/");

const cleanId = (id: string) => id.split("?")[0] ?? id;

// A translation is looked up by a hash of its English text, which the rename changes. GT's own
// hash (a dependency of gt-react, the runtime that looks the keys up) gives the renamed text's key.
type CatalogValue = string | ReadonlyArray<unknown>;
const requireFromWeb = NodeModule.createRequire(import.meta.url);
const { hashSource } = NodeModule.createRequire(requireFromWeb.resolve("gt-react"))(
  "generaltranslation/id",
) as { hashSource: (input: { source: unknown; dataFormat: "ICU" | "JSX" }) => string };

const rename = <Value extends CatalogValue>(value: Value) =>
  JSON.parse(JSON.stringify(value).replaceAll("T3 Code", OWO_APP_NAME)) as Value;

/**
 * The key an English text has once renamed, or null when its own key can't be reproduced (the
 * catalog doesn't say whether a text is a `gt()`/`msg()` string or `<T>` children, so the format
 * is whichever gives the key it has).
 */
export function owoRenamedKey(key: string, english: CatalogValue): string | null {
  for (const dataFormat of ["ICU", "JSX"] as const) {
    if (hashSource({ source: english, dataFormat }) === key)
      return hashSource({ source: rename(english), dataFormat });
  }
  return null;
}

let englishCatalog: Record<string, CatalogValue> | undefined;
const english = () =>
  (englishCatalog ??= requireFromWeb(`${CATALOGS}en.json`) as Record<string, CatalogValue>);

/** OwO's own texts' translations for a locale (src/owo/translations), if it has any. */
function owoTranslations(locale: string): Record<string, CatalogValue> {
  try {
    return requireFromWeb(`${OWO_DIR}translations/${locale}.json`) as Record<string, CatalogValue>;
  } catch {
    return {};
  }
}

/**
 * A locale's catalog with every renamed text's translation also under the renamed text's key, and
 * with OwO's own translations added.
 */
function renameCatalog(code: string, locale: string): string {
  const catalog = JSON.parse(code) as Record<string, CatalogValue>;
  for (const [key, text] of Object.entries(english())) {
    const translation = catalog[key];
    if (translation === undefined || !JSON.stringify(text).includes("T3 Code")) continue;
    const renamed = owoRenamedKey(key, text);
    if (renamed !== null) catalog[renamed] = translation;
  }
  const renamed = JSON.parse(JSON.stringify(catalog).replaceAll("T3 Code", OWO_APP_NAME)) as Record<
    string,
    CatalogValue
  >;
  return JSON.stringify({ ...renamed, ...owoTranslations(locale) });
}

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
      if (file.startsWith(CATALOGS)) {
        const locale = file.slice(CATALOGS.length).replace(/\.json$/, "");
        return { code: renameCatalog(code, locale), map: null };
      }
      return { code: code.replaceAll("T3 Code", OWO_APP_NAME), map: null };
    },
  };
}
