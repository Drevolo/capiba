import type { AppState, CompanionState } from '../types';

const CHAVE = 'capiba.state.v1';
export const VERSAO_ESTADO = 1;

export function estadoInicial(): AppState {
  const companion: CompanionState = { xp: 0, diasConsistentes: 0, conquistas: [] };
  return {
    version: VERSAO_ESTADO,
    profile: null,
    meals: [],
    measurements: [],
    hydration: [],
    companion,
    favoritos: [],
    corrections: [],
  };
}

export function carregarEstado(): AppState {
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (!bruto) return estadoInicial();
    const parsed = JSON.parse(bruto) as Partial<AppState>;
    if (parsed.version !== VERSAO_ESTADO) return estadoInicial();
    return {
      ...estadoInicial(),
      ...parsed,
      companion: { ...estadoInicial().companion, ...parsed.companion },
    };
  } catch {
    return estadoInicial();
  }
}

export function salvarEstado(state: AppState): boolean {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function limparEstado(): void {
  try {
    localStorage.removeItem(CHAVE);
  } catch {
    // ignorado
  }
}

export function exportarEstado(state: AppState): string {
  return JSON.stringify(state, null, 2);
}

export function importarEstado(json: string): AppState {
  const parsed = JSON.parse(json) as Partial<AppState>;
  if (parsed.version !== VERSAO_ESTADO) {
    throw new Error('Arquivo incompatível com esta versão do Capiba.');
  }
  return { ...estadoInicial(), ...parsed };
}
