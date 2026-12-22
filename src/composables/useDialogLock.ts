import {
  nextTick,
  onBeforeUnmount,
  onMounted,
  readonly,
  shallowRef,
  toValue,
  watch,
  type MaybeRefOrGetter,
} from 'vue';

export type ActiveDialogKind = 'project' | 'about' | 'scroll' | 'cauldron' | null;

export const DEFAULT_DIALOG_FALLBACK_SELECTORS =
  '.key-dossier, .remote-collapsed-pill, .topbar-nav a, .topbar-mark, .tv-off-prompt';

function isUsableFocusTarget(el: HTMLElement | null): el is HTMLElement {
  if (!el || !el.isConnected) return false;
  if (el === document.body || el === document.documentElement) return false;
  if (el.hasAttribute('disabled') || el.getAttribute('aria-hidden') === 'true') {
    return false;
  }
  return el.offsetParent !== null || el.classList.contains('sr-rig-btn');
}

function setAppInert(inert: boolean): void {
  if (typeof document === 'undefined') return;
  const appEl = document.getElementById('app');
  // A dialog handoff keeps the existing lock without rewriting the attribute.
  if (!appEl || (appEl.inert === inert && appEl.hasAttribute('inert') === inert)) return;
  appEl.inert = inert;
  if (inert) {
    appEl.setAttribute('inert', '');
  } else {
    appEl.removeAttribute('inert');
  }
}

/**
 * Sole owner of `#app.inert`, `document.body.style.overflow`, and `focusOriginEl`
 * across all teleported portfolio dialogs so modal-to-modal handoffs never unlock
 * `#app` or overwrite the original trigger element.
 */
export function useDialogLock(
  activeDialogKind: MaybeRefOrGetter<ActiveDialogKind>,
  fallbackSelectors: MaybeRefOrGetter<string> = DEFAULT_DIALOG_FALLBACK_SELECTORS
) {
  const locked = shallowRef(false);
  let focusOriginEl: HTMLElement | null = null;

  function applyLockState(): void {
    if (typeof document === 'undefined') return;
    setAppInert(true);
    document.body.style.overflow = 'hidden';
  }

  function clearLockState(): void {
    if (typeof document === 'undefined') return;
    setAppInert(false);
    document.body.style.overflow = '';
  }

  function restoreFocus(originEl: HTMLElement | null): void {
    if (typeof document === 'undefined') return;
    if (isUsableFocusTarget(originEl)) {
      originEl.focus({ preventScroll: true });
      return;
    }

    const selectors = toValue(fallbackSelectors);
    if (!selectors) return;

    const candidates = document.querySelectorAll<HTMLElement>(selectors);
    for (const candidate of candidates) {
      if (isUsableFocusTarget(candidate)) {
        candidate.focus({ preventScroll: true });
        break;
      }
    }
  }

  watch(
    () => toValue(activeDialogKind),
    (nextKind, prevKind) => {
      if (typeof document === 'undefined') return;

      const wasOpen = prevKind !== null && prevKind !== undefined;
      const isOpen = nextKind !== null;

      if (!wasOpen && isOpen) {
        const active = document.activeElement;
        focusOriginEl =
          active instanceof HTMLElement &&
          active !== document.body &&
          active !== document.documentElement
            ? active
            : null;
        locked.value = true;
        applyLockState();
        return;
      }

      if (wasOpen && isOpen) {
        // Atomic modal-to-modal handoff (e.g. about -> project):
        // Keep #app inert and body scroll locked without touching focusOriginEl.
        locked.value = true;
        applyLockState();
        return;
      }

      if (wasOpen && !isOpen) {
        const originToRestore = focusOriginEl;
        focusOriginEl = null;
        locked.value = false;
        clearLockState();

        void nextTick(() => {
          if (toValue(activeDialogKind) !== null) return;
          restoreFocus(originToRestore);
        });
      }
    },
    { immediate: true }
  );

  onMounted(() => {
    if (toValue(activeDialogKind) !== null) {
      locked.value = true;
      applyLockState();
    }
  });

  onBeforeUnmount(() => {
    if (locked.value) {
      locked.value = false;
      focusOriginEl = null;
      clearLockState();
    }
  });

  return {
    isLocked: readonly(locked),
  };
}
