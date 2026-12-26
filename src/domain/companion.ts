import { hojeISO, addDays } from './dates';
import { resumirTreinos, treinosDaSemana } from './exercise';
import type { AppState, MetaCalculada, Nutrients } from '../types';

export interface EstadoCompanheiro {
  xp: number;
  nivel: number;
  diasConsistentes: number;
  sequencia: ReturnType<typeof sequenciaAtiva>;
  conquistas: { id: string; titulo: string; descricao: string }[];
  humor: string;
}

// A sequência usa datas locais e é recalculada após edições, exclusões e sincronização.
export function sequenciaAtiva(state: Pick<AppState, 'meals' | 'hydration' | 'workouts'>, hoje = hojeISO()) {
  const ativos = new Set<string>();
  for (const m of state.meals) if (m.items.length) ativos.add(m.date);
  for (const h of state.hydration) if (h.ml > 0) ativos.add(h.date);
  for (const t of state.workouts) if (t.duracaoMin > 0) ativos.add(t.date);
  const hojeAtivo = ativos.has(hoje);
  let cursor = hojeAtivo ? hoje : addDays(hoje, -1);
  let dias = 0;
  while (ativos.has(cursor)) {
    dias++;
    cursor = addDays(cursor, -1);
  }
  const semana = Array.from({ length: 7 }, (_, i) => {
    const dia = addDays(hoje, i - 6);
    return { dia, ativo: ativos.has(dia) };
  });
  return { dias, hojeAtivo, semana };
}

export function estadoCompanheiro(
  state: AppState,
  totalHoje: Nutrients,
  meta: MetaCalculada | null,
): EstadoCompanheiro {
  const itens = state.meals.reduce((acc, m) => acc + m.items.length, 0);
  const xp = itens * 10 + state.hydration.length * 2 + state.workouts.length * 15;
  const nivel = Math.floor(xp / 100) + 1;
  const sequencia = sequenciaAtiva(state);
  const diasConsistentes = sequencia.dias;

  const conquistas: EstadoCompanheiro['conquistas'] = [];
  if (itens >= 1) {
    conquistas.push({ id: 'primeiro', titulo: 'Primeiro registro', descricao: 'Você começou.' });
  }
  if (diasConsistentes >= 3) {
    conquistas.push({ id: 'tres_dias', titulo: 'Ritmo leve', descricao: '3 dias seguidos registrando.' });
  }
  if (diasConsistentes >= 7) {
    conquistas.push({ id: 'sete_dias', titulo: 'Semana consistente', descricao: '7 dias seguidos.' });
  }
  if (meta && totalHoje.proteina_g >= meta.proteina_g) {
    conquistas.push({ id: 'proteina', titulo: 'Proteína no ponto', descricao: 'Meta de proteína do dia batida.' });
  }
  const aguaHoje = state.hydration.find((h) => h.date === hojeISO())?.ml ?? 0;
  if (state.profile && aguaHoje >= state.profile.metaAguaMl) {
    conquistas.push({ id: 'agua', titulo: 'Hidratado', descricao: 'Meta de água do dia batida.' });
  }

  const semana = resumirTreinos(treinosDaSemana(state.workouts));
  if (state.workouts.length >= 1) {
    conquistas.push({ id: 'primeiro_treino', titulo: 'Primeiro movimento', descricao: 'Você registrou uma atividade.' });
  }
  if (semana.quantidade >= 3) {
    conquistas.push({ id: 'tres_treinos', titulo: '3 na semana', descricao: 'Três atividades registradas nos últimos 7 dias.' });
  }
  const metaMin = state.profile?.metaMinutosSemana ?? 150;
  if (state.profile?.objetivo !== 'light' && metaMin > 0 && semana.minutosEquivalentes >= metaMin) {
    conquistas.push({ id: 'meta_movimento', titulo: 'Semana em movimento', descricao: 'Meta semanal de atividade alcançada.' });
  }

  let humor = 'Tô por aqui, no seu ritmo. Qual foi o primeiro registro de hoje?';
  if (totalHoje.kcal > 0 && meta) {
    if (state.profile?.objetivo === 'lose') {
      humor = 'Boa! Cada registro ajuda a entender seu dia — sem pressa e sem culpa.';
    } else if (state.profile?.objetivo === 'gain') {
      humor = 'Ótimo! Constância no superávit é o que constrói resultado.';
    } else {
      humor = 'Registro feito! Equilíbrio também é cuidado.';
    }
  }
  if (conquistas.some((c) => c.id === 'proteina')) {
    humor = 'Proteína no alvo hoje! O Capiba tá orgulhoso 🐾';
  }
  if (totalHoje.kcal === 0) {
    humor = 'Dia novo, sem cobrança. Quando comer algo, me chama 📷';
  }

  return { xp, nivel, diasConsistentes, sequencia, conquistas, humor };
}
