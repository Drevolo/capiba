import { DURACOES, HABITOS, HORA, LIMITE_JANELAS } from '../domain/jejum';
import type { AppState, CompanionState } from '../types';

const CHAVE = 'capiba.state.v1';
const DONO = 'capiba.conta.v1';

const CHAVE_BASE = 'capiba.sync-base.v1';
const RECUPERACAO = 'capiba.recuperacao.v1';
const CHAVE_CORROMPIDO = 'capiba.estado.corrompido.v1';
export const VERSAO_ESTADO = 2;

/** Timestamp UTC ISO usado para ordenar alterações entre dispositivos. */
export function agoraISO(): string {
  return new Date().toISOString();
}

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
  const [ano, mes, dia] = v.split('-').map(Number);
  const d = new Date(ano, mes - 1, dia);
  if (d.getFullYear() !== ano || d.getMonth() !== mes - 1 || d.getDate() !== dia) {
    falhar(`${campo} não é uma data válida.`);
  }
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

function validarRotina(v: Record<string, unknown>) {
  if (v.jejuns !== undefined) {
    const lista = array(v.jejuns, 'perfil.jejuns');
    if (lista.length > LIMITE_JANELAS) falhar('Histórico de jejum muito longo.');
    let anterior = Infinity;
    for (const j of lista) {
      if (!ehObjeto(j) || !DURACOES.some(h => j.horas === h)) falhar('Duração de jejum inválida.');
      const inicio = numero(j.inicio, 0, 8640000000000000 - 16 * HORA, 'jejum.inicio');
      const previsto = inicio + Number(j.horas) * HORA;
      const fim = j.encerradoEm === undefined ? previsto : numero(j.encerradoEm, inicio, previsto, 'jejum.encerradoEm');
      if (fim > anterior) falhar('Janelas de jejum sobrepostas.');
      anterior = inicio;
    }
  }
  if (v.habitos !== undefined) {
    if (!ehObjeto(v.habitos)) falhar('Hábitos inválidos.');
    data(v.habitos.dia, 'habitos.dia');
    const feitos = array(v.habitos.feitos, 'habitos.feitos');
    if (new Set(feitos).size !== feitos.length || feitos.some(h => typeof h !== 'string' || !Object.keys(HABITOS).includes(h))) {
      falhar('Lista de hábitos inválida.');
    }
  }
}

function validarPerfil(v: unknown): void {
  if (!ehObjeto(v)) falhar('perfil inválido.');
  validarRotina(v);
  texto(v.nome, 'perfil.nome', 100);
  if (!Number.isInteger(numero(v.idade, 10, 100, 'perfil.idade'))) falhar('perfil.idade deve ser inteira.');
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
    atualizadoEm: '',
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
  if (parsed.atualizadoEm != null) {
    const ts = texto(parsed.atualizadoEm, 'atualizadoEm', 40);
    if (ts && !Number.isFinite(Date.parse(ts))) falhar('atualizadoEm inválida.');
  }
  if (parsed.profile != null) validarPerfil(parsed.profile);

  const chaves = new Set<string>();
  function unica(grupo: string, valor: unknown) {
    const id = texto(valor, grupo, 100);
    if (!id.trim() || chaves.has(grupo + ':' + id)) falhar(grupo + ' vazio ou duplicado.');
    chaves.add(grupo + ':' + id);
  }

  for (const meal of array(parsed.meals ?? [], 'meals')) {
    if (!ehObjeto(meal)) falhar('refeição inválida.');
    data(meal.date, 'meals[].date');
    unica('meals.id', meal.id);
    if (!Number.isFinite(Date.parse(texto(meal.createdAt, 'meals.createdAt', 40)))) falhar('meals.createdAt inválido.');
    if (typeof meal.tipo !== 'string' || !TIPOS_REF.has(meal.tipo)) falhar('meals[].tipo inválido.');
    for (const item of array(meal.items, 'meals[].items')) {
      if (!ehObjeto(item)) falhar('item de refeição inválido.');
      unica('items.id', item.id);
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
    unica('measurements.id', m.id);
    unica('measurements.date', m.date);
    numero(m.peso_kg, 25, 300, 'measurements[].peso_kg');
  }

  for (const h of array(parsed.hydration ?? [], 'hydration')) {
    if (!ehObjeto(h)) falhar('registro de água inválido.');
    data(h.date, 'hydration[].date');
    unica('hydration.date', h.date);
    numero(h.ml, 0, 100000, 'hydration[].ml');
    if (h.avisos !== undefined && (!Array.isArray(h.avisos) ||
        !h.avisos.every(id => typeof id === 'string' && /^[a-f0-9-]{36}$/.test(id)))) falhar('Avisos de água inválidos.');
  }

  for (const w of array(parsed.workouts ?? [], 'workouts')) {
    if (!ehObjeto(w)) falhar('treino inválido.');
    unica('workouts.id', w.id);
    data(w.date, 'workouts[].date');
    texto(w.nome, 'workouts[].nome');
    if (typeof w.intensidade !== 'string' || !INTENSIDADES.has(w.intensidade)) {
      falhar('workouts[].intensidade inválida.');
    }
    numero(w.duracaoMin, 1, 1440, 'workouts[].duracaoMin');
    numero(w.kcal, 0, 20000, 'workouts[].kcal');
    texto(w.tipoId, 'workouts.tipoId', 100);
    if (w.observacoes != null) texto(w.observacoes, 'workouts.observacoes', 5000);
    if (w.kcalManual != null) bool(w.kcalManual, 'workouts.kcalManual');
    if (w.distanciaKm != null) numero(w.distanciaKm, 0, 1000, 'workouts[].distanciaKm');
  }

  array(parsed.favoritos ?? [], 'favoritos').forEach((f) => texto(f, 'favoritos[]', 100));
  array(parsed.corrections ?? [], 'corrections').forEach((c) => {
    if (!ehObjeto(c)) falhar('correção inválida.');
    unica('corrections.id', c.id);
    if (!Number.isFinite(Date.parse(texto(c.createdAt, 'corrections.createdAt', 40)))) falhar('corrections.createdAt inválido.');
    texto(c.alimentoCorretoId, 'corrections[].alimentoCorretoId', 100);
    numero(c.quantidadeBase, 0, 100000, 'corrections[].quantidadeBase');
  });

  if (parsed.companion != null) {
    if (!ehObjeto(parsed.companion)) falhar('companheiro inválido.');
    if (parsed.companion.xp != null) numero(parsed.companion.xp, 0, 100000000, 'companion.xp');
    if (parsed.companion.diasConsistentes != null) {
      numero(parsed.companion.diasConsistentes, 0, 100000, 'companion.diasConsistentes');
    }
    array(parsed.companion.conquistas, 'companion.conquistas').forEach(c => texto(c, 'conquista'));
  }

  if (!Number.isInteger(versao) || !Array.isArray(parsed.meals) ||
      !Array.isArray(parsed.measurements) || !Array.isArray(parsed.hydration) ||
      !Array.isArray(parsed.favoritos) || !('profile' in parsed) ||
      (versao === 2 && !Array.isArray(parsed.workouts))) falhar('backup incompleto.');
  return parsed as Partial<AppState>;
}

/** Migra estados v1 -> v2 preservando todos os dados já registrados. */
function normalizar(parsed: Partial<AppState>): AppState {
  const base = estadoInicial();
  const profile = parsed.profile
    ? {
        ...parsed.profile,
        ...(parsed.profile.idade < 18 || parsed.profile.riscoFlags.length
          ? { objetivo: 'light' as const, metaOverride: null } : {}),
        metaMinutosSemana: parsed.profile.metaMinutosSemana ?? 150,
        somarTreinoNaMeta: parsed.profile.somarTreinoNaMeta ?? false,
      }
    : null;
  return {
    ...base,
    ...parsed,
    version: VERSAO_ESTADO,
    atualizadoEm:
      typeof parsed.atualizadoEm === 'string' && Number.isFinite(Date.parse(parsed.atualizadoEm))
        ? new Date(parsed.atualizadoEm).toISOString()
        : '',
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

// As chaves antigas continuam acessíveis somente ao dono identificado.
// Um diário antigo sem vínculo não é atribuído automaticamente a um novo cadastro.
function chave(nome: string, userId?: string): string {
  if (!userId) return nome;
  const dono = localStorage.getItem(DONO);
  if (dono === userId) return nome;
  if (!dono) {
    const base = localStorage.getItem(CHAVE_BASE);
    if (base) {
      try {
        if (JSON.parse(base)?.userId === userId) return nome;
      } catch { /* Não associar uma base ilegível. */ }
    }
  }
  return nome + '.' + userId;
}

/** Carrega o estado local e sinaliza se o conteúdo salvo estava corrompido (preservando cópia). */
export function carregarEstadoComAviso(userId?: string): { state: AppState; corrompido: boolean } {
  try {
    const bruto = localStorage.getItem(chave(CHAVE, userId));
    if (bruto === null) {
      if (localStorage.getItem(chave(CHAVE_BASE, userId))) localStorage.setItem(chave(RECUPERACAO, userId), '1');
      return { state: estadoInicial(), corrompido: false };
    }
    return { state: normalizar(validar(JSON.parse(bruto))), corrompido: false };
  } catch {
    try {
      const bruto = localStorage.getItem(chave(CHAVE, userId));
      // Um diário ilegível nunca representa exclusões intencionais.
      localStorage.setItem(chave(RECUPERACAO, userId), '1');
      if (bruto !== null && localStorage.getItem(chave(CHAVE_CORROMPIDO, userId)) !== bruto) {
        localStorage.setItem(chave(CHAVE_CORROMPIDO, userId), bruto);
      }
    } catch {
      // armazenamento bloqueado: nada a preservar
    }
    return { state: estadoInicial(), corrompido: true };
  }
}

export function carregarEstado(): AppState {
  return carregarEstadoComAviso().state;
}

/** Último estado confirmado pela conta, usado como base para mesclagem de três vias. */
export function salvarBaseSincronizacao(userId: string, state: AppState): void {
  try {
    localStorage.setItem(chave(CHAVE_BASE, userId), JSON.stringify({ userId, state }));
    localStorage.removeItem(chave(RECUPERACAO, userId));
  } catch {
    throw new Error('Sem espaço para guardar a base da sincronização. Exporte um backup e libere espaço.');
  }
}

export function carregarBaseSincronizacao(userId: string): AppState | null {
  try {
    if (localStorage.getItem(chave(RECUPERACAO, userId))) return null;
    const bruto = localStorage.getItem(chave(CHAVE_BASE, userId));
    if (!bruto) return null;
    const parsed: unknown = JSON.parse(bruto);
    if (!ehObjeto(parsed) || parsed.userId !== userId) return null;
    return normalizar(validar(parsed.state));
  } catch {
    throw new Error('A base da sincronização está ilegível. Exporte um backup antes de continuar.');
  }
}

export function limparBaseSincronizacao(userId: string): void {
  try {
    localStorage.removeItem(chave(CHAVE_BASE, userId));
  } catch {
    // ignorado
  }
}

export function salvarEstado(state: AppState, userId?: string): boolean {
  try {
    validar(state);
    const anterior = localStorage.getItem(chave(CHAVE, userId));
    if (anterior !== null) {
      try { validar(JSON.parse(anterior)); }
      catch {
        if (!localStorage.getItem(chave(RECUPERACAO, userId)) || localStorage.getItem(chave(CHAVE_CORROMPIDO, userId)) !== anterior) return false;
      }
    }
    localStorage.setItem(chave(CHAVE, userId), JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function limparEstado(userId?: string): void {
  try {
    localStorage.removeItem(chave(CHAVE, userId));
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
