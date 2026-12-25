export type UnidadeReferencia = 'g' | 'ml';

export interface Equivalencia {
  rotulo: string;
  /** Quantidade na unidade de referência do alimento (g ou ml). */
  quantidadeBase: number;
}

export type FonteDado = 'TACO' | 'USDA' | 'IBGE' | 'Referência';

export interface Food {
  id: string;
  nome: string;
  categoria: string;
  unidade_referencia: UnidadeReferencia;
  /** Base de cálculo, normalmente 100. */
  base: number;
  kcal: number;
  proteina_g: number;
  carboidrato_g: number;
  gordura_g: number;
  fibra_g: number;
  sodio_mg: number;
  equivalencias: Equivalencia[];
  fonte: FonteDado;
  versao: number;
}

export interface Nutrients {
  kcal: number;
  proteina_g: number;
  carboidrato_g: number;
  gordura_g: number;
  fibra_g: number;
  sodio_mg: number;
}

export type TipoRefeicao = 'cafe' | 'almoco' | 'lanche' | 'jantar';

export type OrigemItem = 'catalogo' | 'ia';

export interface MealItem {
  id: string;
  foodId: string;
  /** Snapshot preserva o nome mesmo se o catálogo for atualizado depois. */
  nome: string;
  categoria: string;
  fonte: FonteDado;
  quantidade: number;
  /** 'g' | 'ml' | rótulo da equivalência (ex.: "xícara (chá)"). */
  unidade: string;
  /** Quantidade convertida para a unidade de referência do alimento. */
  quantidadeBase: number;
  nutrients: Nutrients;
  origem: OrigemItem;
  confianca?: number;
  editado?: boolean;
}

export interface Meal {
  id: string;
  date: string; // YYYY-MM-DD
  tipo: TipoRefeicao;
  items: MealItem[];
  createdAt: string;
}

export interface Measurement {
  id: string;
  date: string; // YYYY-MM-DD
  peso_kg: number;
}

export type Objetivo = 'lose' | 'gain' | 'maintain' | 'light';
export type Sexo = 'f' | 'm';
export type Atividade = 'sedentario' | 'leve' | 'moderado' | 'ativo' | 'muito_ativo';

export interface MetaCalculada {
  kcal: number;
  proteina_g: number;
  carboidrato_g: number;
  gordura_g: number;
  fibra_g: number;
  tdee: number;
  tmb: number;
  limiteSeguroAplicado: boolean;
}

export interface JanelaJejum {
  inicio: number;
  horas: 12 | 14 | 16;
  encerradoEm?: number;
}

export interface UserProfile {
  jejuns?: JanelaJejum[];
  habitos?: { dia: string; feitos: string[] };
  nome: string;
  idade: number;
  sexo: Sexo;
  altura_cm: number;
  peso_atual_kg: number;
  peso_desejado_kg: number;
  atividade: Atividade;
  objetivo: Objetivo;
  riscoFlags: string[];
  /** Ajuste manual opcional da meta calculada. */
  metaOverride: Partial<Pick<MetaCalculada, 'kcal' | 'proteina_g'>> | null;
  revisaoEm: string; // YYYY-MM-DD
  onboarded: boolean;
  metaAguaMl: number;
  mostrarContador: boolean;
  mostrarAgua: boolean;
  /** Minutos de atividade moderada por semana (referência OMS: 150). */
  metaMinutosSemana: number;
  /** Se true, soma o gasto de treino registrado à meta calórica do dia. */
  somarTreinoNaMeta: boolean;
}

export type Intensidade = 'leve' | 'moderada' | 'intensa';

export interface TipoExercicio {
  id: string;
  nome: string;
  categoria: string;
  met: Record<Intensidade, number>;
  /** Atividades com distância opcional (ex.: caminhada, corrida). */
  aceitaDistancia?: boolean;
}

export interface Workout {
  id: string;
  date: string; // YYYY-MM-DD
  tipoId: string;
  nome: string;
  intensidade: Intensidade;
  duracaoMin: number;
  distanciaKm?: number;
  kcal: number;
  /** Quando o usuário ajustou as kcal manualmente. */
  kcalManual?: boolean;
  observacoes?: string;
}

export interface HydrationEntry {
  date: string; // YYYY-MM-DD
  ml: number;
}

export interface CompanionState {
  xp: number;
  diasConsistentes: number;
  conquistas: string[];
}

export interface CorrectionRecord {
  id: string;
  createdAt: string;
  /** Opt-in: registro rotulado para treinar futura LLM de visão. */
  fotoUri?: string;
  alimentoPrevistoId?: string;
  alimentoCorretoId: string;
  quantidadeBase: number;
  confianca?: number;
}

export interface AppState {
  version: number;
  /** ISO UTC da última alteração local; usado para resolver conflitos na sincronização. */
  atualizadoEm: string;
  profile: UserProfile | null;
  meals: Meal[];
  measurements: Measurement[];
  hydration: HydrationEntry[];
  workouts: Workout[];
  companion: CompanionState;
  favoritos: string[];
  corrections: CorrectionRecord[];
}

export interface FoodCandidate {
  foodId?: string;
  nomeLivre?: string;
  quantidadeBase: number;
  confianca: number;
}

/** Fronteira plugável: a v1 usa apenas o catálogo; uma LLM futura implementa esta interface. */
export interface FoodVisionAnalyzer {
  readonly nome: string;
  readonly disponivel: boolean;
  analyze(imagem: Uint8Array): Promise<FoodCandidate[]>;
}
