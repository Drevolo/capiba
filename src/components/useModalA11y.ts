import { useEffect, useRef, type RefObject } from 'react';

const SELETOR_FOCAVEIS =
  'input:not([disabled]), button:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Foco inicial, armadilha de Tab, fechamento por Esc e restauração do foco ao sair. */
export function useModalA11y(aberto: boolean, ref: RefObject<HTMLElement | null>, onFechar: () => void): void {
  const fecharRef = useRef(onFechar);
  fecharRef.current = onFechar;

  useEffect(() => {
    if (!aberto) return;
    const anterior = document.activeElement as HTMLElement | null;
    const container = ref.current;

    const focoInicial = window.setTimeout(() => {
      const primeiro = container?.querySelector<HTMLElement>('[data-foco-inicial]') ??
        container?.querySelector<HTMLElement>(SELETOR_FOCAVEIS);
      (primeiro ?? container)?.focus();
    }, 0);

    function aoTeclar(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        fecharRef.current();
        return;
      }
      if (e.key !== 'Tab' || !container) return;
      const focaveis = [...container.querySelectorAll<HTMLElement>(SELETOR_FOCAVEIS)];
      if (focaveis.length === 0) {
        e.preventDefault();
        container.focus();
        return;
      }
      const primeiro = focaveis[0];
      const ultimo = focaveis[focaveis.length - 1];
      if (!container.contains(document.activeElement)) {
        e.preventDefault();
        (e.shiftKey ? ultimo : primeiro).focus();
      } else if (e.shiftKey && (document.activeElement === primeiro || document.activeElement === container)) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primeiro.focus();
      }
    }

    document.addEventListener('keydown', aoTeclar);
    return () => {
      window.clearTimeout(focoInicial);
      document.removeEventListener('keydown', aoTeclar);
      anterior?.focus?.();
    };
  }, [aberto, ref]);
}
