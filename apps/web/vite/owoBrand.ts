// owo: rebrands at build time so upstream files stay untouched: "T3 Code" -> "owo code",
// T3Wordmark -> src/owo/OwoWordmark.tsx, and the "Code" labels beside the wordmark -> "code".
// Skipped under vitest so upstream tests keep asserting upstream copy.
import type { Plugin } from "vite-plus";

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

// Exact snippets in upstream files. A missing one fails the build so a rebase can't silently
// bring the old branding back.
const FILE_REPLACEMENTS: ReadonlyMap<string, ReadonlyArray<readonly [string, string]>> = new Map([
  [inRepo("apps/web/src/components/sidebar/SidebarChrome.tsx"), [['{"Code"}', '{"code"}']]],
  [inRepo("apps/web/src/components/ui/standalone-page.tsx"), [[">Code</span>", ">code</span>"]]],
]);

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
      handler: (html) => html.replaceAll("T3 Code", "owo code"),
    },
    transform(code, id) {
      const file = cleanId(id);
      if (!/\.(tsx?|json)$/.test(file)) return null;
      if (!SCOPES.some((scope) => file.startsWith(scope)) || file.startsWith(OWO_DIR)) return null;

      let next = code;
      for (const [from, to] of FILE_REPLACEMENTS.get(file) ?? []) {
        if (!next.includes(from)) {
          this.error(
            `owo-brand: "${from}" is gone from ${file}. Upstream changed it; update vite/owoBrand.ts.`,
          );
        }
        next = next.replace(from, to);
      }
      if (next.includes("T3 Code")) next = next.replaceAll("T3 Code", "owo code");
      return next === code ? null : { code: next, map: null };
    },
  };
}
