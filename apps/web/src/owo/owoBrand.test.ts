import { describe, expect, it } from "vite-plus/test";

import { owoBrandPlugin, owoRenamedKey } from "../../vite/owoBrand";
import german from "../i18n/translations/de.json" with { type: "json" };
import english from "../i18n/translations/en.json" with { type: "json" };
import owoGerman from "./translations/de.json" with { type: "json" };

// The plugin is skipped while tests run (upstream tests assert upstream copy), so these call
// its transform hook directly.
const webSrc = new URL("../", import.meta.url).pathname;

function transform(code: string, file: string): { code: string } | null {
  const hook = owoBrandPlugin().transform as (code: string, id: string) => { code: string } | null;
  return hook(code, file);
}

describe("owoBrandPlugin", () => {
  it("rebrands T3 Code in app sources", () => {
    const result = transform('const label = "T3 Code could not start";', `${webSrc}lib/x.ts`);
    expect(result?.code).toBe('const label = "OwO Code could not start";');
  });

  it("leaves files outside the app alone", () => {
    expect(transform('"T3 Code"', "/elsewhere/node_modules/pkg/index.ts")).toBeNull();
  });

  it("leaves owo's own files alone", () => {
    expect(transform('"T3 Code"', `${webSrc}owo/index.ts`)).toBeNull();
  });

  // A text whose key can't be reproduced would lose its translation; a GT upgrade that changes
  // how keys are made shows up here.
  it("finds the renamed key of every text that names the app", () => {
    const named = Object.entries(english).filter(([, text]) =>
      JSON.stringify(text).includes("T3 Code"),
    );
    expect(named.length).toBeGreaterThan(0);
    expect(named.filter(([key, text]) => owoRenamedKey(key, text) === null)).toEqual([]);
  });

  it("keeps translations of renamed texts reachable", () => {
    const [key, source] =
      Object.entries(english).find(
        ([, text]) => text === "{organization} manages T3 Code updates.",
      ) ?? [];
    const translated = (german as Record<string, unknown>)[key ?? ""];
    expect(translated).toEqual(expect.stringContaining("T3 Code"));

    const result = transform(JSON.stringify(german), `${webSrc}i18n/translations/de.json`);
    const catalog = JSON.parse(result?.code ?? "{}") as Record<string, unknown>;
    expect(catalog[owoRenamedKey(key ?? "", source ?? "") ?? ""]).toBe(
      (translated as string).replace("T3 Code", "OwO Code"),
    );
    expect(JSON.stringify(catalog)).not.toContain("T3 Code");
  });

  it("adds OwO's own translations to a language's catalog", () => {
    const result = transform(JSON.stringify(german), `${webSrc}i18n/translations/de.json`);
    const catalog = JSON.parse(result?.code ?? "{}") as Record<string, unknown>;
    expect(Object.entries(owoGerman).filter(([key, text]) => catalog[key] !== text)).toEqual([]);
  });
});
