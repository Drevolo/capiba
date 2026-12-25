import type { SupabaseClient } from '@supabase/supabase-js';
import type { AppState, Meal, MealItem, UserProfile } from '../types';
import { importarEstado, VERSAO_ESTADO } from '../storage/db';

// jsonb reordena as propriedades dos objetos. A ordem das listas continua significativa.
export function iguais(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length &&
    keys.every(k => Object.prototype.hasOwnProperty.call(b, k) && iguais(Reflect.get(a, k), Reflect.get(b, k)));
}

/** Empate favorece o estado local (comportamento compatível com estados legados sem timestamp). */
function maisRecente(tsLocal: string, tsRemoto: string): 'local' | 'remoto' {
  if (!tsLocal && tsRemoto) return 'remoto';
  if (!tsRemoto && tsLocal) return 'local';
  return tsRemoto > tsLocal ? 'remoto' : 'local';
}

/** Mesclagem de três vias por chave: alterações de um lado, exclusões e conflitos por timestamp. */
type Resolver = (grupo: string, chave: string, local: unknown, remoto: unknown) => 'local' | 'remoto';

function mesclarMapa<T>(
  grupo: string,
  resolver: Resolver | undefined,
  local: T[],
  remoto: T[],
  base: T[] | null,
  chave: (item: T) => string,
  tsLocal: string,
  tsRemoto: string,
  comparar: (a: T | undefined, b: T | undefined) => boolean = iguais,
): Map<string, T> {
  const L = new Map(local.map((i) => [chave(i), i]));
  const R = new Map(remoto.map((i) => [chave(i), i]));
  const B = new Map((base ?? []).map((i) => [chave(i), i]));
  const resultado = new Map<string, T>();

  for (const k of new Set([...R.keys(), ...L.keys(), ...B.keys()])) {
    const l = L.get(k);
    const r = R.get(k);
    const b = B.get(k);
    const lNaBase = comparar(l, b);
    const rNaBase = comparar(r, b);

    let escolhido: T | undefined;
    if (lNaBase && rNaBase) escolhido = l ?? r;
    else if (rNaBase) escolhido = l; // somente o local mudou ou removeu
    else if (lNaBase) escolhido = r; // somente o remoto mudou ou removeu
    else if (l !== undefined && r !== undefined && comparar(l, r)) escolhido = l;
    else escolhido = (resolver?.(grupo, k, l, r) ?? maisRecente(tsLocal, tsRemoto)) === 'local' ? l : r;

    if (escolhido !== undefined) resultado.set(k, escolhido);
  }
  return resultado;
}

function mesclarFavoritos(local: string[], remoto: string[], base: string[] | null): string[] {
  if (!base) return [...new Set([...remoto, ...local])];
  const B = new Set(base);
  const L = new Set(local);
  const R = new Set(remoto);
  const removidos = new Set([...B].filter((f) => !L.has(f) || !R.has(f)));
  const adicionados = new Set([...L, ...R].filter((f) => !B.has(f)));
  return [...new Set([...B, ...adicionados].filter((f) => !removidos.has(f)))];
}

function mesclarPerfil(local: AppState, remoto: AppState, base: AppState | null, resolver?: Resolver): UserProfile | null {
  const l = local.profile;
  const r = remoto.profile;
  const b = base ? base.profile : undefined;
  if (iguais(l, b)) return r ?? null;
  if (iguais(r, b)) return l ?? null;
  if (l && r && b) {
    const perfil = { ...l };
    for (const campo of Object.keys({ ...l, ...r }) as (keyof UserProfile)[]) {
      if (iguais(l[campo], r[campo]) || iguais(r[campo], b[campo])) continue;
      if (iguais(l[campo], b[campo]) ||
          (resolver?.('Perfil', campo, l[campo], r[campo]) ?? maisRecente(local.atualizadoEm, remoto.atualizadoEm)) === 'remoto') {
        Reflect.set(perfil, campo, r[campo]);
      }
    }
    return perfil;
  }
  if (!iguais(l, r) && (b || (l && r)) && resolver) return resolver('Perfil', 'dados', l, r) === 'local' ? l : r;
  if (l && r && !iguais(l, r)) {
    return maisRecente(local.atualizadoEm, remoto.atualizadoEm) === 'local' ? l : r;
  }
  return l ?? r ?? null;
}

/**
 * União determinística de dois estados com base opcional do último sync.
 * - Sem base: união por id/data, em conflito o mais recente (ou o local em empate) prevalece.
 * - Com base: exclui registros removidos por um lado sem alteração do outro e preserva
 *   alterações concorrentes de ambos os lados.
 */
export function mesclarEstados(local: AppState, remoto: AppState | null, base: AppState | null = null, resolver?: Resolver): AppState {
  const tsLocal = local.atualizadoEm ?? '';
  const tsRemoto = remoto?.atualizadoEm ?? '';
  if (!remoto) return { ...local, version: VERSAO_ESTADO };

  const metaRefeicao = (m: Meal | undefined) => (m ? { date: m.date, tipo: m.tipo } : undefined);
  const candidatas = mesclarMapa(
    'Refeição', resolver,
    local.meals,
    remoto.meals,
    base?.meals ?? null,
    (m) => m.id,
    tsLocal,
    tsRemoto,
    (a, b) => iguais(metaRefeicao(a), metaRefeicao(b)),
  );
  // Remover o último item exclui a refeição. Ainda precisamos mesclar os itens
  // caso o outro dispositivo tenha acrescentado ou editado alimentos.
  for (const meal of [...local.meals, ...remoto.meals]) {
    if (!candidatas.has(meal.id)) candidatas.set(meal.id, meal);
  }
  const refeicoes = new Map<string, Meal>();
  for (const [id, meal] of candidatas) {
    const l = local.meals.find((m) => m.id === id)?.items ?? [];
    const r = remoto.meals.find((m) => m.id === id)?.items ?? [];
    const b = base?.meals.find((m) => m.id === id)?.items ?? null;
    const itens = mesclarMapa<MealItem>('Alimento', resolver, l, r, b, (i) => i.id, tsLocal, tsRemoto);
    if (itens.size > 0 || (!b && !l.length && !r.length)) refeicoes.set(id, { ...meal, items: [...itens.values()] });
  }

  const pesos = mesclarMapa('Peso', resolver, local.measurements, remoto.measurements, base?.measurements ?? null, (m) => m.date, tsLocal, tsRemoto);
  const agua = mesclarMapa('Água', resolver, local.hydration, remoto.hydration, base?.hydration ?? null, (h) => h.date, tsLocal, tsRemoto);
  const treinos = mesclarMapa('Treino', resolver, local.workouts, remoto.workouts, base?.workouts ?? null, (w) => w.id, tsLocal, tsRemoto);
  const correcoes = mesclarMapa('Correção', resolver, local.corrections, remoto.corrections, base?.corrections ?? null, (c) => c.id, tsLocal, tsRemoto);

  return {
    version: VERSAO_ESTADO,
    atualizadoEm: tsLocal > tsRemoto ? tsLocal : tsRemoto,
    profile: mesclarPerfil(local, remoto, base, resolver),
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
    favoritos: mesclarFavoritos(local.favoritos, remoto.favoritos, base?.favoritos ?? null),
    corrections: [...correcoes.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  };
}

function lerResposta(data: Record<string, unknown>) {
  const { revisaoServidor, ...conteudo } = data;
  if (typeof revisaoServidor !== 'string' || !Number.isFinite(Date.parse(revisaoServidor))) {
    throw new Error('Atualize o esquema do Capiba no Supabase antes de sincronizar.');
  }
  return { estado: importarEstado(JSON.stringify(conteudo)), revisao: revisaoServidor };
}

export async function carregarEstadoRemoto(client: SupabaseClient) {
  const { data, error } = await client.rpc('capiba_load_state');
  if (error) throw new Error(error.message);
  if (!data) return null;
  return lerResposta(data);
}

/** Envia o estado completo e devolve a versão canônica gravada no banco. */
export async function salvarEstadoRemoto(
  client: SupabaseClient,
  state: AppState,
  baseAtualizadoEm: string | null = null,
) {
  const { data, error } = await client.rpc('capiba_save_state', {
    p_state: state,
    p_base_atualizado_em: baseAtualizadoEm || null,
  });
  if (error) throw new Error(error.message);
  if (!data) throw new Error('O servidor não confirmou a gravação.');
  return lerResposta(data).estado;
}
