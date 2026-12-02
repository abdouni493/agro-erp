import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';

const query = '(prefers-reduced-motion: reduce)';
function subscribe(listener: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
}
export function useReducedMotion() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
}

/** Keep the last open frame while CSS plays its exit. Reopening cancels removal. */
export function Presence({ open, children }: { open: boolean; children: ReactNode }) {
  const reduced = useReducedMotion();
  const [retained, setRetained] = useState(open);
  const last = useRef(children);
  useLayoutEffect(() => {
    if (open) {
      last.current = children;
      setRetained(true);
    }
  }, [open, children]);
  useEffect(() => {
    if (open || !retained) return;
    // Must outlast the longest exit animation in tokens.css (dialog-out, 190ms).
    const timer = setTimeout(() => setRetained(false), reduced ? 0 : 210);
    return () => clearTimeout(timer);
  }, [open, retained, reduced]);
  if (!open && (!retained || reduced)) return null;
  return (
    <div className="contents" data-presence={open ? 'enter' : 'exit'}>
      {open ? children : last.current}
    </div>
  );
}

// A modal owns the top layer. Keep notifications visible and accessible inside it.
export const ToastHostContext = createContext<HTMLElement | null>(null);

/** The browser manages focus containment and restores focus to the opener. */
export function ModalLayer({
  label,
  onClose,
  children,
  className = '',
}: {
  label: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const toastHost = useContext(ToastHostContext);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    const previousHost = toastHost?.parentElement;
    if (toastHost) dialog?.append(toastHost);
    return () => {
      if (toastHost && previousHost) previousHost.append(toastHost);
      dialog?.close();
    };
  }, [toastHost]);
  return (
    <dialog
      ref={ref}
      className={`modal-layer ${className}`}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="overlay-backdrop absolute inset-0" onClick={onClose} />
      {children}
    </dialog>
  );
}
