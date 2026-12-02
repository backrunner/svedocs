export interface SmoothSearchSizeOptions {
  enabled?: boolean;
  freeze?: boolean;
}

function normalizeOptions(value: boolean | SmoothSearchSizeOptions | undefined): Required<SmoothSearchSizeOptions> {
  if (typeof value === 'object' && value !== null) {
    return {
      enabled: value.enabled ?? true,
      freeze: value.freeze ?? false
    };
  }
  return {
    enabled: value ?? true,
    freeze: false
  };
}

/** Keep the centered dialog steady while its results grow or shrink. */
export function smoothSearchSize(node: HTMLElement, initial: boolean | SmoothSearchSizeOptions = true) {
  const content = node.querySelector<HTMLElement>(':scope > .sd-search-content');
  if (!content || typeof ResizeObserver === 'undefined') return {};

  let options = normalizeOptions(initial);
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const measure = () => Number.parseFloat(getComputedStyle(content).height) || 0;
  let height = 0;
  let animation: Animation | undefined;
  let observer: ResizeObserver | undefined;

  function syncObserver() {
    if (options.enabled && !observer) {
      height = measure();
      if (height > 0) node.style.height = `${height}px`;
      observer = new ResizeObserver(() => {
        if (!options.enabled || options.freeze) return;
        const nextHeight = measure();
        if (nextHeight === height) return;
        const initialized = height > 0;
        // Retarget from the displayed height, including an unfinished transition.
        const previousHeight = Number.parseFloat(getComputedStyle(node).height);
        height = nextHeight;
        animation?.cancel();
        node.style.height = `${height}px`;
        if (initialized && !motion.matches) {
          animation = node.animate(
            [{ height: `${previousHeight}px` }, { height: `${height}px` }],
            { id: 'svedocs-search-resize', duration: 180, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
          );
        }
      });
      observer.observe(content!);
    } else if (!options.enabled && observer) {
      observer.disconnect();
      observer = undefined;
      animation?.cancel();
      animation = undefined;
      height = 0;
      node.style.removeProperty('height');
    }
  }

  function stopMotion() {
    if (motion.matches) animation?.cancel();
  }

  syncObserver();
  motion.addEventListener('change', stopMotion);

  return {
    update(next: boolean | SmoothSearchSizeOptions = true) {
      const normalized = normalizeOptions(next);
      if (normalized.enabled === options.enabled && normalized.freeze === options.freeze) return;
      options = normalized;
      syncObserver();
    },
    destroy() {
      observer?.disconnect();
      animation?.cancel();
      motion.removeEventListener('change', stopMotion);
      node.style.removeProperty('height');
    }
  };
}
