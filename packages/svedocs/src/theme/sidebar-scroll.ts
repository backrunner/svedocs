import { tick } from 'svelte';
import { getFiniteAnimations } from './motion.js';

/** Reveal the current page without scrolling the document or moving focus. */
export function revealSidebarPage(node: HTMLElement, currentPath: string) {
  let generation = 0;
  let visible = false;

  function findScrollContainer(): HTMLElement | undefined {
    for (let container = node.parentElement; container && container !== document.body && container !== document.documentElement; container = container.parentElement) {
      if (/(auto|scroll|overlay)/.test(getComputedStyle(container).overflowY)) return container;
    }
    return undefined;
  }

  function reveal() {
    const active = node.querySelector<HTMLElement>('a[aria-current="page"]');
    if (!active || !active.getClientRects().length) return;

    const container = findScrollContainer();
    if (!container || container.scrollHeight <= container.clientHeight) return;
    const bounds = container.getBoundingClientRect();
    const target = active.getBoundingClientRect();
    const top = bounds.top + container.clientTop;
    const bottom = top + container.clientHeight;
    // Leave room for the active outline and fractional scroll rounding.
    const offset = target.top < top ? target.top - top - 4 : target.bottom > bottom ? target.bottom - bottom + 4 : 0;
    if (offset) container.scrollBy({ top: offset, behavior: 'instant' });
  }

  async function schedule() {
    const version = ++generation;
    await tick();
    if (version !== generation) return;
    const active = node.querySelector<HTMLElement>('a[aria-current="page"]');
    // A user may have closed the current branch before navigating into it.
    for (let parent = active?.parentElement; parent && node.contains(parent); parent = parent.parentElement) {
      if (parent instanceof HTMLDetailsElement && !parent.open) parent.open = true;
    }
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    if (version !== generation) return;
    reveal();
    // Expanding details or dropdown containers can change the target's position during transition.
    const container = findScrollContainer();
    const expansions = [
      ...node.getAnimations({ subtree: true }).filter((animation) =>
        animation.effect instanceof KeyframeEffect
        && animation.effect.target instanceof HTMLDetailsElement
        && animation.effect.getComputedTiming().endTime !== Infinity
      ),
      ...(container ? getFiniteAnimations(container) : [])
    ];
    if (expansions.length === 0) return;
    await Promise.allSettled(expansions.map((animation) => animation.finished));
    if (version === generation) reveal();
  }

  const observer = new ResizeObserver(([entry]) => {
    const nextVisible = (entry?.contentRect.height ?? 0) > 0;
    if (nextVisible && !visible) void schedule();
    visible = nextVisible;
  });
  observer.observe(node);

  return {
    update(path: string) {
      if (path === currentPath) return;
      currentPath = path;
      if (visible) void schedule();
    },
    destroy() {
      generation++;
      observer.disconnect();
    }
  };
}
