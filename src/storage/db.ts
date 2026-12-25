import type { AppState, CompanionState } from '../types';

const CHAVE = 'capiba.state.v1';
export const VERSAO_ESTADO = 2;

export function estadoInicial(): AppState {
  const companion: CompanionState = { xp: 0, diasConsistentes: 0, conquistas: [] };
  return {
    version: VERSAO_ESTADO,
    profile: null,
    meals: [],
    measurements: [],
    hydration: [],
    workouts: [],
    companion,
    favoritos: [],
    corrections: [],
  };
}

/** Migra estados v1 -> v2 preservando todos os dados já registrados. */
function normalizar(parsed: Partial<AppState>): AppState {
  const base = estadoInicial();
  if (parsed.version != null && parsed.version > VERSAO_ESTADO) {
    throw new Error('Arquivo de uma versão mais recente do Capiba.');
  }
  const profile = parsed.profile
    ? {
        ...parsed.profile,
        metaMinutosSemana: parsed.profile.metaMinutosSemana ?? 150,
        somarTreinoNaMeta: parsed.profile.somarTreinoNaMeta ?? false,
      }
    : null;
  return {
    ...base,
    ...parsed,
    version: VERSAO_ESTADO,
    profile,
    meals: parsed.meals ?? [],
    measurements: parsed.measurements ?? [],
    hydration: parsed.hydration ?? [],
    workouts: parsed.workouts ?? [],
    favoritos: parsed.favoritos ?? [],
    corrections: parsed.corrections ?? [],
    companion: { ...base.companion, ...parsed.companion },
  };
}

export function carregarEstado(): AppState {
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (!bruto) return estadoInicial();
    return normalizar(JSON.parse(bruto) as Partial<AppState>);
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
  return normalizar(JSON.parse(json) as Partial<AppState>);
}
