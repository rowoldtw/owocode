import { describe, expect, it } from "vite-plus/test";

import { render } from "../../../test/render";
import { SubagentGlide } from "./SubagentGlide";
import { PARENT_GLIDE_KEY } from "./glideTarget";
import "../owo.css";
import "./subagents.css";

// The markup SidebarThreadRow and SubagentGroup render, with the styles that shape it inline.
function Group(props: { readonly target: string }) {
  const parentCurrent = props.target !== "none";
  return (
    <ul style={{ listStyle: "none", margin: 0, padding: 0, width: 240 }}>
      <li data-thread-item="parent" style={{ contentVisibility: "auto" }}>
        <div
          data-sidebar-row="parent"
          aria-current={parentCurrent ? "page" : undefined}
          style={{ position: "relative", overflow: "hidden", height: 36 }}
        >
          Parent
        </div>
        <ul data-owo-subagent-group="">
          {["a", "b"].map((id) => (
            // Held open: unhovered, owo.css folds rows that aren't current.
            <li key={id} style={{ height: "auto", opacity: 1, transition: "none" }}>
              <button
                type="button"
                data-owo-subagent=""
                data-owo-subagent-id={id}
                aria-current={props.target === id ? "page" : undefined}
                style={{ height: id === "a" ? 40 : 52 }}
              >
                {id}
              </button>
            </li>
          ))}
          {parentCurrent ? <SubagentGlide targetKey={props.target} /> : null}
        </ul>
      </li>
    </ul>
  );
}

const rectOf = (element: Element) => {
  const { top, left, width, height } = element.getBoundingClientRect();
  return { top, left, width, height };
};

const query = (container: HTMLElement, selector: string) => container.querySelector(selector)!;

const expectRectClose = (
  actual: ReturnType<typeof rectOf>,
  expected: ReturnType<typeof rectOf>,
) => {
  expect(actual.top).toBeCloseTo(expected.top, 1);
  expect(actual.left).toBeCloseTo(expected.left, 1);
  expect(actual.width).toBeCloseTo(expected.width, 1);
  expect(actual.height).toBeCloseTo(expected.height, 1);
};

// The macOS window's look, where owo.css paints current rows with !important.
function vibrancy(): Disposable {
  document.documentElement.dataset.owoVibrancy = "";
  return { [Symbol.dispose]: () => void delete document.documentElement.dataset.owoVibrancy };
}

describe("SubagentGlide", () => {
  it("sits under the current row and slides to the next one", async () => {
    using _vibrancy = vibrancy();
    await using screen = await render(<Group target={PARENT_GLIDE_KEY} />, { router: false });
    const glide = query(screen.container, "[data-owo-subagent-glide]");
    const parent = query(screen.container, "[data-sidebar-row]");
    const rowB = query(screen.container, '[data-owo-subagent-id="b"]');
    expect(rectOf(glide)).toEqual(rectOf(parent));
    expect(glide.getAnimations()).toHaveLength(0);
    // owo.css paints current rows with !important; the highlight takes over from them.
    expect(getComputedStyle(parent).backgroundColor).toBe("rgba(0, 0, 0, 0)");
    expect(getComputedStyle(parent).boxShadow).toBe("none");

    // The parent stays current while it stands in for the open sub-agent, which wins.
    await screen.rerender(<Group target="b" />);
    expect(getComputedStyle(rowB).backgroundColor).toBe("rgba(0, 0, 0, 0)");
    expect(getComputedStyle(rowB).boxShadow).toBe("none");
    const [slide] = glide.getAnimations();
    expect(slide).toBeDefined();
    // It starts drawn over the old row.
    slide!.pause();
    slide!.currentTime = 0;
    expectRectClose(rectOf(glide), rectOf(parent));
    slide!.finish();
    expect(rectOf(glide)).toEqual(rectOf(rowB));
  });

  it("continues an interrupted slide from where it is drawn", async () => {
    using _vibrancy = vibrancy();
    await using screen = await render(<Group target={PARENT_GLIDE_KEY} />, { router: false });
    const glide = query(screen.container, "[data-owo-subagent-glide]");
    await screen.rerender(<Group target="b" />);
    const [toB] = glide.getAnimations();
    toB!.pause();
    toB!.currentTime = 110;
    const drawn = rectOf(glide);

    await screen.rerender(<Group target="a" />);
    const animations = glide.getAnimations();
    expect(animations).toHaveLength(1);
    animations[0]!.pause();
    animations[0]!.currentTime = 0;
    expectRectClose(rectOf(glide), drawn);
  });

  it("does not slide on mount", async () => {
    using _vibrancy = vibrancy();
    await using screen = await render(<Group target="a" />, { router: false });
    const glide = query(screen.container, "[data-owo-subagent-glide]");
    expect(glide.getAnimations()).toHaveLength(0);
    expect(rectOf(glide)).toEqual(rectOf(query(screen.container, '[data-owo-subagent-id="a"]')));
  });
});
