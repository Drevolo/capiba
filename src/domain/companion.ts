import { hojeISO, addDays } from './dates';
import { resumirTreinos, treinosDaSemana } from './exercise';
import type { AppState, MetaCalculada, Nutrients } from '../types';

export interface EstadoCompanheiro {
  xp: number;
  nivel: number;
  diasConsistentes: number;
  conquistas: { id: string; titulo: string; descricao: string }[];
  humor: string;
}

/** Dias consecutivos (até hoje ou ontem) com pelo menos 2 refeições registradas. */
function calcularSequencia(state: AppState): number {
  const porDia = new Map<string, number>();
  for (const m of state.meals) {
    porDia.set(m.date, (porDia.get(m.date) ?? 0) + m.items.length);
  }

  let cursor = hojeISO();
  if ((porDia.get(cursor) ?? 0) < 2) cursor = addDays(cursor, -1);
  let sequencia = 0;
  while ((porDia.get(cursor) ?? 0) >= 2) {
    sequencia++;
    cursor = addDays(cursor, -1);
  }
  return sequencia;
}

export function estadoCompanheiro(
  state: AppState,
  totalHoje: Nutrients,
  meta: MetaCalculada | null,
): EstadoCompanheiro {
  const itens = state.meals.reduce((acc, m) => acc + m.items.length, 0);
  const xp = itens * 10 + state.hydration.length * 2 + state.workouts.length * 15;
  const nivel = Math.floor(xp / 100) + 1;
  const diasConsistentes = calcularSequencia(state);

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

  return { xp, nivel, diasConsistentes, conquistas, humor };
}
