import type { AppState, CompanionState } from '../types';

const CHAVE = 'capiba.state.v1';
export const VERSAO_ESTADO = 2;

const DATA_RE = /^\d{4}-\d{2}-\d{2}$/;
const SEXOS = new Set(['f', 'm']);
const ATIVIDADES = new Set(['sedentario', 'leve', 'moderado', 'ativo', 'muito_ativo']);
const OBJETIVOS = new Set(['lose', 'gain', 'maintain', 'light']);
const TIPOS_REF = new Set(['cafe', 'almoco', 'lanche', 'jantar']);
const INTENSIDADES = new Set(['leve', 'moderada', 'intensa']);

function ehObjeto(v: unknown): v is Record<string, unknown> {
  return v != null && typeof v === 'object' && !Array.isArray(v);
}

function falhar(mensagem: string): never {
  throw new Error(`Arquivo inválido: ${mensagem}`);
}

function numero(v: unknown, min: number, max: number, campo: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) {
    falhar(`${campo} deve ser um número entre ${min} e ${max}.`);
  }
  return v;
}

function texto(v: unknown, campo: string, maxLen = 300): string {
  if (typeof v !== 'string' || v.length > maxLen) falhar(`${campo} deve ser um texto válido.`);
  return v;
}

function data(v: unknown, campo: string): string {
  if (typeof v !== 'string' || !DATA_RE.test(v)) falhar(`${campo} deve estar no formato AAAA-MM-DD.`);
  return v;
}

function bool(v: unknown, campo: string): boolean {
  if (typeof v !== 'boolean') falhar(`${campo} deve ser verdadeiro ou falso.`);
  return v;
}

function array(v: unknown, campo: string): unknown[] {
  if (!Array.isArray(v)) falhar(`${campo} deve ser uma lista.`);
  if (v.length > 20000) falhar(`${campo} excede o limite suportado.`);
  return v;
}

function validarNutrientes(v: unknown): void {
  if (!ehObjeto(v)) falhar('nutrientes de um item inválidos.');
  for (const campo of ['kcal', 'proteina_g', 'carboidrato_g', 'gordura_g', 'fibra_g', 'sodio_mg']) {
    numero(v[campo], 0, 100000, `nutrientes.${campo}`);
  }
}

function validarPerfil(v: unknown): void {
  if (!ehObjeto(v)) falhar('perfil inválido.');
  texto(v.nome, 'perfil.nome', 100);
  numero(v.idade, 10, 100, 'perfil.idade');
  if (typeof v.sexo !== 'string' || !SEXOS.has(v.sexo)) falhar('perfil.sexo inválido.');
  numero(v.altura_cm, 100, 250, 'perfil.altura_cm');
  numero(v.peso_atual_kg, 25, 300, 'perfil.peso_atual_kg');
  numero(v.peso_desejado_kg, 25, 300, 'perfil.peso_desejado_kg');
  if (typeof v.atividade !== 'string' || !ATIVIDADES.has(v.atividade)) falhar('perfil.atividade inválida.');
  if (typeof v.objetivo !== 'string' || !OBJETIVOS.has(v.objetivo)) falhar('perfil.objetivo inválido.');
  array(v.riscoFlags, 'perfil.riscoFlags').forEach((f) => texto(f, 'perfil.riscoFlags[]', 100));
  if (v.metaOverride != null) {
    if (!ehObjeto(v.metaOverride)) falhar('perfil.metaOverride inválido.');
    if (v.metaOverride.kcal != null) numero(v.metaOverride.kcal, 0, 20000, 'metaOverride.kcal');
    if (v.metaOverride.proteina_g != null) numero(v.metaOverride.proteina_g, 0, 2000, 'metaOverride.proteina_g');
  }
  data(v.revisaoEm, 'perfil.revisaoEm');
  bool(v.onboarded, 'perfil.onboarded');
  numero(v.metaAguaMl, 0, 10000, 'perfil.metaAguaMl');
  bool(v.mostrarContador, 'perfil.mostrarContador');
  bool(v.mostrarAgua, 'perfil.mostrarAgua');
  if (v.metaMinutosSemana != null) numero(v.metaMinutosSemana, 0, 10000, 'perfil.metaMinutosSemana');
  if (v.somarTreinoNaMeta != null) bool(v.somarTreinoNaMeta, 'perfil.somarTreinoNaMeta');
}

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

/** Valida a estrutura de um arquivo importado antes de substituir o estado local. */
function validar(parsed: unknown): Partial<AppState> {
  if (!ehObjeto(parsed)) falhar('o conteúdo não é um objeto JSON.');
  const versao = parsed.version != null ? numero(parsed.version, 1, 100000, 'version') : null;
  if (versao != null && versao > VERSAO_ESTADO) {
    throw new Error('Arquivo de uma versão mais recente do Capiba.');
  }
  if (parsed.profile != null) validarPerfil(parsed.profile);

  for (const meal of array(parsed.meals ?? [], 'meals')) {
    if (!ehObjeto(meal)) falhar('refeição inválida.');
    data(meal.date, 'meals[].date');
    if (typeof meal.tipo !== 'string' || !TIPOS_REF.has(meal.tipo)) falhar('meals[].tipo inválido.');
    for (const item of array(meal.items, 'meals[].items')) {
      if (!ehObjeto(item)) falhar('item de refeição inválido.');
      texto(item.id, 'meals[].items[].id', 100);
      texto(item.foodId, 'meals[].items[].foodId', 100);
      texto(item.nome, 'meals[].items[].nome');
      texto(item.unidade, 'meals[].items[].unidade', 100);
      numero(item.quantidade, 0.001, 100000, 'meals[].items[].quantidade');
      numero(item.quantidadeBase, 0.001, 100000, 'meals[].items[].quantidadeBase');
      validarNutrientes(item.nutrients);
    }
  }

  for (const m of array(parsed.measurements ?? [], 'measurements')) {
    if (!ehObjeto(m)) falhar('medição de peso inválida.');
    data(m.date, 'measurements[].date');
    numero(m.peso_kg, 25, 300, 'measurements[].peso_kg');
  }

  for (const h of array(parsed.hydration ?? [], 'hydration')) {
    if (!ehObjeto(h)) falhar('registro de água inválido.');
    data(h.date, 'hydration[].date');
    numero(h.ml, 0, 100000, 'hydration[].ml');
  }

  for (const w of array(parsed.workouts ?? [], 'workouts')) {
    if (!ehObjeto(w)) falhar('treino inválido.');
    texto(w.id, 'workouts[].id', 100);
    data(w.date, 'workouts[].date');
    texto(w.nome, 'workouts[].nome');
    if (typeof w.intensidade !== 'string' || !INTENSIDADES.has(w.intensidade)) {
      falhar('workouts[].intensidade inválida.');
    }
    numero(w.duracaoMin, 1, 1440, 'workouts[].duracaoMin');
    numero(w.kcal, 0, 20000, 'workouts[].kcal');
    if (w.distanciaKm != null) numero(w.distanciaKm, 0, 1000, 'workouts[].distanciaKm');
  }

  array(parsed.favoritos ?? [], 'favoritos').forEach((f) => texto(f, 'favoritos[]', 100));
  array(parsed.corrections ?? [], 'corrections').forEach((c) => {
    if (!ehObjeto(c)) falhar('correção inválida.');
    texto(c.alimentoCorretoId, 'corrections[].alimentoCorretoId', 100);
    numero(c.quantidadeBase, 0, 100000, 'corrections[].quantidadeBase');
  });

  if (parsed.companion != null) {
    if (!ehObjeto(parsed.companion)) falhar('companheiro inválido.');
    if (parsed.companion.xp != null) numero(parsed.companion.xp, 0, 100000000, 'companion.xp');
    if (parsed.companion.diasConsistentes != null) {
      numero(parsed.companion.diasConsistentes, 0, 100000, 'companion.diasConsistentes');
    }
    if (parsed.companion.conquistas != null) array(parsed.companion.conquistas, 'companion.conquistas');
  }

  return parsed as Partial<AppState>;
}

/** Migra estados v1 -> v2 preservando todos os dados já registrados. */
function normalizar(parsed: Partial<AppState>): AppState {
  const base = estadoInicial();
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
    return normalizar(validar(JSON.parse(bruto)));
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
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('Arquivo inválido: não é um JSON válido.');
  }
  return normalizar(validar(parsed));
}
