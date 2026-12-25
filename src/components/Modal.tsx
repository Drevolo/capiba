import { useRef, type ReactNode } from 'react';
import { useModalA11y } from './useModalA11y';

interface Props {
  label: string;
  onFechar: () => void;
  children: ReactNode;
}

export function Modal({ label, onFechar, children }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useModalA11y(true, ref, onFechar);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={label}
      ref={ref}
      tabIndex={-1}
    >
      <div className="modal stack">{children}</div>
    </div>
  );
}
