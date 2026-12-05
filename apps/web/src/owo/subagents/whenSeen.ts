// owo: runs a callback the first time an element comes near its scroll area's view, so a long
// sidebar asks for a row's family only once the row is about to show. One observer per scroll
// area, shared by every row in it.
const SCROLL_AREA = '[data-slot="scroll-area-viewport"]';
const observers = new WeakMap<Element | Document, IntersectionObserver>();
const callbacks = new WeakMap<Element, () => void>();

function observerFor(root: Element | null): IntersectionObserver {
  const key = root ?? document;
  let observer = observers.get(key);
  if (observer === undefined) {
    const created = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          created.unobserve(entry.target);
          const callback = callbacks.get(entry.target);
          callbacks.delete(entry.target);
          callback?.();
        }
      },
      // A screen ahead, so a group is there by the time its row scrolls in.
      { root, rootMargin: "100% 0px" },
    );
    observer = created;
    observers.set(key, observer);
  }
  return observer;
}

/** Calls `callback` once, when `element` first nears view. Returns a function that gives up. */
export function whenSeen(element: Element, callback: () => void): () => void {
  const observer = observerFor(element.closest(SCROLL_AREA));
  callbacks.set(element, callback);
  observer.observe(element);
  return () => {
    observer.unobserve(element);
    callbacks.delete(element);
  };
}
