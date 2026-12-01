import { describe, expect, it } from "vite-plus/test";

import { owoBrandPlugin } from "../../vite/owoBrand";
import sidebarChrome from "../components/sidebar/SidebarChrome.tsx?raw";
import standalonePage from "../components/ui/standalone-page.tsx?raw";

// The plugin is skipped while tests run (upstream tests assert upstream copy), so these call
// its hooks directly against the real upstream files it depends on.
const webSrc = new URL("../", import.meta.url).pathname;

type TransformResult = { code: string } | null;
function transform(code: string, file: string): TransformResult {
  const plugin = owoBrandPlugin();
  const hook = plugin.transform as (this: unknown, code: string, id: string) => TransformResult;
  const context = {
    error: (message: string) => {
      throw new Error(message);
    },
  };
  return hook.call(context, code, file);
}

describe("owoBrandPlugin", () => {
  it("rebrands T3 Code in app sources", () => {
    const result = transform('const label = "T3 Code could not start";', `${webSrc}lib/x.ts`);
    expect(result?.code).toBe('const label = "owo code could not start";');
  });

  it("leaves files outside the app alone", () => {
    expect(transform('"T3 Code"', "/elsewhere/node_modules/pkg/index.ts")).toBeNull();
  });

  it.each([
    ["components/sidebar/SidebarChrome.tsx", sidebarChrome],
    ["components/ui/standalone-page.tsx", standalonePage],
  ])("still finds its snippet in upstream %s", (relative: string, source: string) => {
    const result = transform(source, `${webSrc}${relative}`);
    expect(result?.code).toMatch(/"code"|>code</);
  });
});
