import { preloadData } from '$app/navigation';

/** A visible Next link predicts a single destination, including on touchscreens. */
export function preloadNext(node: HTMLAnchorElement, href: string) {
  if (typeof IntersectionObserver === 'undefined') return;
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry?.isIntersecting || !node.isConnected) return;
    observer.unobserve(node);
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const policy = node.closest('[data-sveltekit-preload-data]')?.getAttribute('data-sveltekit-preload-data');
    const reload = node.closest('[data-sveltekit-reload]')?.getAttribute('data-sveltekit-reload');
    if (connection?.saveData || (policy !== 'hover' && policy !== '') || reload === '' || reload === 'true') return;
    if (node.origin !== location.origin || node.hasAttribute('download') || node.relList.contains('external')) return;
    // A failed speculative request leaves the ordinary link available for retry.
    void preloadData(node.href).catch(() => {});
  });
  observer.observe(node);
  return {
    update(nextHref: string) {
      if (nextHref === href) return;
      href = nextHref;
      observer.unobserve(node);
      observer.takeRecords();
      observer.observe(node);
    },
    destroy() { observer.disconnect(); }
  };
}
