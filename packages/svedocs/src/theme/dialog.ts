import { tick } from 'svelte';
import { prefersReducedMotion, supportsTopLayerExit, waitForAnimations } from './motion.js';
import { lockDocumentScroll } from './portal.js';

export function isComposingKey(event: KeyboardEvent): boolean {
  // Safari can report the IME confirmation key as 229 with isComposing=false.
  return event.isComposing || event.keyCode === 229;
}

export interface DialogOptions {
  open?: boolean;
  animate?: boolean;
  modal: true | 'mobile';
  onClose: () => void;
}

/** Native dialogs keep focus and background interaction consistent with their mode. */
export function dialogBehavior(node: HTMLDialogElement, initial: DialogOptions) {
  let options = initial;
  const mobile = window.matchMedia('(max-width: 980px)');
  let currentModal: boolean | undefined;
  let unlock: (() => void) | undefined;
  let mounted = false;
  let destroyed = false;
  let closeGeneration = 0;

  function releaseScrollLock() {
    unlock?.();
    unlock = undefined;
  }

  async function closeDialog() {
    const token = ++closeGeneration;
    releaseScrollLock();
    currentModal = undefined;
    if (!node.open) return;

    if (options.animate === false || prefersReducedMotion() || supportsTopLayerExit()) {
      delete node.dataset.closing;
      node.close();
      return;
    }

    node.dataset.closing = '';
    await waitForAnimations(node, { subtree: true, timeoutMs: 400 });
    if (destroyed || token !== closeGeneration || options.open !== false) return;
    delete node.dataset.closing;
    if (node.open) node.close();
  }

  function sync() {
    if (!mounted || destroyed) return;
    if (options.open === false) {
      void closeDialog();
      return;
    }

    closeGeneration += 1;
    delete node.dataset.closing;

    const modal = options.modal === true || mobile.matches;
    if (modal === currentModal && node.open) return;
    const focus = document.activeElement;
    if (node.open) node.close();
    releaseScrollLock();
    currentModal = modal;
    node.setAttribute('aria-modal', String(modal));
    if (modal) {
      node.showModal();
      unlock = lockDocumentScroll();
    } else {
      node.show();
    }
    if (focus instanceof HTMLElement && node.contains(focus)) focus.focus();
  }

  function cancel(event: Event) {
    event.preventDefault();
    if (options.open !== false) options.onClose();
  }

  function click(event: MouseEvent) {
    if (options.open === false || !currentModal || event.target !== node) return;
    const bounds = node.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right
      || event.clientY < bounds.top || event.clientY > bounds.bottom) options.onClose();
  }

  // Moving an open dialog through its parent portal removes it from the native
  // top layer. Wait for the portal to mount before showing the dialog.
  void tick().then(() => { mounted = true; sync(); });
  mobile.addEventListener('change', sync);
  node.addEventListener('cancel', cancel);
  node.addEventListener('click', click);
  return {
    update(next: DialogOptions) { options = next; sync(); },
    destroy() {
      destroyed = true;
      closeGeneration += 1;
      mobile.removeEventListener('change', sync);
      node.removeEventListener('cancel', cancel);
      node.removeEventListener('click', click);
      delete node.dataset.closing;
      if (node.open) node.close();
      releaseScrollLock();
    }
  };
}
