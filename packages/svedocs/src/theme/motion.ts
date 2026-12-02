let supportsDisplayTransition: boolean | undefined;

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** Probe actual discrete `display` transitions instead of trusting CSS.supports alone. */
export function canTransitionDisplay(): boolean {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (
    typeof window === 'undefined'
    || typeof document === 'undefined'
    || !window.CSS?.supports?.('transition-behavior', 'allow-discrete')
    || !document.body
  ) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  void getComputedStyle(probe).display;
  probe.style.display = 'none';
  supportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDisplayTransition;
}

export function supportsTopLayerExit(): boolean {
  return (
    typeof window !== 'undefined'
    && Boolean(window.CSS?.supports?.('overlay', 'auto'))
    && canTransitionDisplay()
  );
}

export function getFiniteAnimations(node: Element, subtree = false): Animation[] {
  if (typeof node.getAnimations !== 'function') return [];
  return node.getAnimations({ subtree }).filter((animation) => (
    animation.playState !== 'finished'
    && animation.effect?.getComputedTiming().endTime !== Infinity
  ));
}

export async function waitForAnimations(
  node: Element,
  options: { subtree?: boolean; timeoutMs?: number } = {}
): Promise<void> {
  if (prefersReducedMotion()) return;
  const animations = getFiniteAnimations(node, options.subtree ?? false);
  if (animations.length === 0) return;
  const maxEnd = animations.reduce((max, animation) => {
    const end = animation.effect?.getComputedTiming().endTime;
    return typeof end === 'number' && Number.isFinite(end) ? Math.max(max, end) : max;
  }, 0);
  const timeoutMs = options.timeoutMs ?? Math.min(5000, Math.max(250, Math.ceil(maxEnd) + 100));
  await Promise.race([
    Promise.allSettled(animations.map((animation) => animation.finished)),
    new Promise<void>((resolve) => setTimeout(resolve, timeoutMs))
  ]);
}

export async function animateExpand(
  node: HTMLElement,
  heightVar: string,
  fromHeight?: number
): Promise<void> {
  if (fromHeight === undefined && getComputedStyle(node).animationName !== 'none') {
    await waitForAnimations(node);
    return;
  }
  node.style.transition = 'none';
  node.style.removeProperty(heightVar);
  const targetHeight = node.offsetHeight;
  if (fromHeight === undefined) {
    node.dataset.starting = '';
  }
  node.style.setProperty(heightVar, `${fromHeight ?? targetHeight}px`);
  void node.offsetHeight;
  node.style.removeProperty('transition');
  if (fromHeight === undefined) {
    delete node.dataset.starting;
  } else {
    node.style.setProperty(heightVar, `${targetHeight}px`);
  }
  await waitForAnimations(node);
}

export async function animateCollapse(
  node: HTMLElement,
  heightVar: string,
  setClosing: () => Promise<void> | void
): Promise<void> {
  node.style.setProperty(heightVar, `${node.offsetHeight}px`);
  delete node.dataset.starting;
  void node.offsetHeight;
  await setClosing();
  await waitForAnimations(node);
}
