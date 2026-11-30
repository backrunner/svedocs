import { afterNavigate, onNavigate, type OnNavigate } from '$app/navigation';
import { onDestroy } from 'svelte';

// A newer navigation can supersede one from a layout that has since unmounted.
let restoringScroll: Promise<void> | undefined;

function restorePageScroll({ from, to, complete }: OnNavigate) {
  if (!from || !to || from.url.pathname === to.url.pathname) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const root = document.documentElement;
  root.classList.add('sd-restoring-scroll');
  restoringScroll = complete;
  const finish = () => {
    if (restoringScroll === complete) {
      root.classList.remove('sd-restoring-scroll');
      restoringScroll = undefined;
    }
  };
  void complete.then(finish, finish);
}

export function usePageNavigation(animate: () => boolean) {
  let animation: Animation | undefined;
  onNavigate(restorePageScroll);
  afterNavigate(({ from, to }) => {
    animation?.cancel();
    if (!animate() || !from || !to || from.url.pathname === to.url.pathname) return;
    if (!window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
    // Kit has already restored scroll and focus. Only animate the incoming content.
    animation = document.getElementById('content')?.animate?.(
      [{ opacity: 0.72 }, { opacity: 1 }],
      { id: 'svedocs-page', duration: 140, easing: 'ease-out' }
    );
  });
  onDestroy(() => animation?.cancel());
}
