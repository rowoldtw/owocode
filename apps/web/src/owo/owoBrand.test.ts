import { describe, expect, it } from "vite-plus/test";

import { owoBrandPlugin } from "../../vite/owoBrand";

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
});
