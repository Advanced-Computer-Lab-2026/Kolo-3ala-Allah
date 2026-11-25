import { useLayoutEffect, type RefObject } from "react";

/*
 * One entrance for every workspace page. When the route changes, the page's blocks
 * (panels, cards, headers, list items) rise in row by row: whatever sits highest
 * arrives first, blocks side by side on the same row arrive together with a small
 * left-to-right offset. Blocks that render later while the page loads its data
 * (for example content replacing a loading state) get the same treatment, so a
 * page never pops in half animated. After the settle window nothing animates on
 * its own, so filtering, typing and sorting stay instant.
 */

const settleWindow = 2400;
const rowGap = 12;
const rowDelay = 70;
const columnDelay = 35;
const maxRows = 7;
const maxDepth = 5;

const animated = new WeakSet<Element>();

function isBoxed(style: CSSStyleDeclaration) {
  const bordered =
    style.borderTopStyle !== "none" &&
    style.borderLeftStyle !== "none" &&
    parseFloat(style.borderTopWidth) > 0 &&
    parseFloat(style.borderLeftWidth) > 0;
  const filled =
    style.backgroundColor !== "rgba(0, 0, 0, 0)" && style.backgroundColor !== "transparent";
  return bordered || filled || style.boxShadow !== "none";
}

/** Collects the page's visual blocks: boxed elements whole, wrappers broken into children. */
function collectBlocks(node: Element, depth: number, blocks: HTMLElement[]) {
  for (const child of Array.from(node.children)) {
    if (!(child instanceof HTMLElement) || child.closest("dialog")) continue;
    const style = getComputedStyle(child);
    if (style.display === "none" || style.position === "fixed" || style.position === "absolute")
      continue;
    const atomic =
      isBoxed(style) ||
      ["TABLE", "FORM", "LI", "P", "H1", "H2", "H3", "A", "BUTTON", "IMG", "SVG"].includes(
        child.tagName.toUpperCase(),
      ) ||
      child.children.length === 0 ||
      depth >= maxDepth;
    if (atomic) blocks.push(child);
    else collectBlocks(child, depth + 1, blocks);
  }
}

function animateBlocks(blocks: HTMLElement[]) {
  const fresh = blocks.filter((block) => !animated.has(block));
  if (!fresh.length) return;
  const viewport = window.innerHeight;
  const placed = fresh
    .map((block) => ({ block, rect: block.getBoundingClientRect() }))
    .filter(({ rect }) => rect.height > 0 && rect.top < viewport + 40 && rect.bottom > -40)
    .sort((a, b) => a.rect.top - b.rect.top || a.rect.left - b.rect.left);
  fresh.forEach((block) => animated.add(block));
  let row = -1;
  let rowTop = -Infinity;
  let column = 0;
  for (const { block, rect } of placed) {
    if (rect.top - rowTop > rowGap) {
      row += 1;
      rowTop = rect.top;
      column = 0;
    } else column += 1;
    block.animate(
      [
        { opacity: 0, transform: "translateY(10px)" },
        { opacity: 1, transform: "none" },
      ],
      {
        duration: 340,
        delay: Math.min(row, maxRows) * rowDelay + Math.min(column, 3) * columnDelay,
        easing: "cubic-bezier(0.23, 1, 0.32, 1)",
        fill: "backwards",
      },
    );
  }
}

export function usePageEntrance(root: RefObject<HTMLElement | null>, routeKey: string) {
  // Layout effect: hide the first blocks before the browser paints the new page.
  useLayoutEffect(() => {
    const element = root.current;
    if (!element || typeof element.animate !== "function") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const run = () => {
      const blocks: HTMLElement[] = [];
      collectBlocks(element, 0, blocks);
      animateBlocks(blocks);
    };
    run();
    let frame = 0;
    const observer = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(run);
    });
    observer.observe(element, { childList: true, subtree: true });
    const stop = window.setTimeout(() => observer.disconnect(), settleWindow);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(stop);
      observer.disconnect();
    };
  }, [root, routeKey]);
}
