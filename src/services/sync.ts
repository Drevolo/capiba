import type { SupabaseClient } from '@supabase/supabase-js';
import type { AppState, Meal, MealItem } from '../types';
import { importarEstado, VERSAO_ESTADO } from '../storage/db';

/** União determinística de dois estados: em conflito, o estado local prevalece. */
export function mesclarEstados(local: AppState, remoto: AppState | null): AppState {
  if (!remoto) return { ...local, version: VERSAO_ESTADO };

  const refeicoes = new Map<string, Meal>(remoto.meals.map((m) => [m.id, m]));
  for (const m of local.meals) {
    const existente = refeicoes.get(m.id);
    if (!existente) {
      refeicoes.set(m.id, m);
      continue;
    }
    const itens = new Map<string, MealItem>(existente.items.map((i) => [i.id, i]));
    for (const i of m.items) itens.set(i.id, i);
    refeicoes.set(m.id, { ...existente, ...m, items: [...itens.values()] });
  }

  const porData = <T extends { date: string }>(itens: T[]): Map<string, T> =>
    new Map(itens.map((i) => [i.date, i]));
  const pesos = porData(remoto.measurements);
  for (const m of local.measurements) pesos.set(m.date, m);
  const agua = porData(remoto.hydration);
  for (const h of local.hydration) agua.set(h.date, h);

  const porId = <T extends { id: string }>(itens: T[]): Map<string, T> =>
    new Map(itens.map((i) => [i.id, i]));
  const treinos = porId(remoto.workouts);
  for (const w of local.workouts) treinos.set(w.id, w);
  const correcoes = porId(remoto.corrections);
  for (const c of local.corrections) correcoes.set(c.id, c);

  return {
    version: VERSAO_ESTADO,
    profile: local.profile ?? remoto.profile,
    meals: [...refeicoes.values()].sort((a, b) => a.date.localeCompare(b.date)),
    measurements: [...pesos.values()].sort((a, b) => a.date.localeCompare(b.date)),
    hydration: [...agua.values()].sort((a, b) => a.date.localeCompare(b.date)),
    workouts: [...treinos.values()].sort(
      (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id),
    ),
    companion: {
      xp: Math.max(local.companion.xp, remoto.companion.xp),
      diasConsistentes: Math.max(local.companion.diasConsistentes, remoto.companion.diasConsistentes),
      conquistas: [...new Set([...remoto.companion.conquistas, ...local.companion.conquistas])],
    },
    favoritos: [...new Set([...remoto.favoritos, ...local.favoritos])],
    corrections: [...correcoes.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  };
}

export async function carregarEstadoRemoto(client: SupabaseClient): Promise<AppState | null> {
  const { data, error } = await client.rpc('capiba_load_state');
  if (error) throw new Error(error.message);
  if (!data) return null;
  return importarEstado(JSON.stringify(data));
}

export async function salvarEstadoRemoto(client: SupabaseClient, state: AppState): Promise<void> {
  const { error } = await client.rpc('capiba_save_state', { p_state: state });
  if (error) throw new Error(error.message);
}
