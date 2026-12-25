import type { Intensidade, Workout } from '../types';
import { addDays, hojeISO } from './dates';

export const INTENSIDADE_LABEL: Record<Intensidade, string> = {
  leve: 'Leve',
  moderada: 'Moderada',
  intensa: 'Intensa',
};

/** Fator de equivalência para a meta semanal (OMS: 150 min moderados ou 75 min intensos). */
const FATOR_EQUIVALENTE: Record<Intensidade, number> = {
  leve: 0.5,
  moderada: 1,
  intensa: 2,
};

/** gasto (kcal) ≈ MET × peso(kg) × horas. */
export function calcularKcalTreino(met: number, pesoKg: number, duracaoMin: number): number {
  if (!Number.isFinite(met) || !Number.isFinite(pesoKg) || !Number.isFinite(duracaoMin)) return 0;
  if (met <= 0 || pesoKg <= 0 || duracaoMin <= 0) return 0;
  return Math.round(met * pesoKg * (duracaoMin / 60));
}

export function minutosEquivalentes(workout: Workout): number {
  return Math.round(workout.duracaoMin * FATOR_EQUIVALENTE[workout.intensidade]);
}

export function formatarRitmo(distanciaKm: number, duracaoMin: number): string | null {
  if (!Number.isFinite(distanciaKm) || distanciaKm <= 0 || !Number.isFinite(duracaoMin) || duracaoMin <= 0) {
    return null;
  }
  const minPorKm = duracaoMin / distanciaKm;
  const totalSegs = Math.round(minPorKm * 60);
  const mins = Math.floor(totalSegs / 60);
  const segs = totalSegs % 60;
  return `${mins}:${String(segs).padStart(2, '0')} /km`;
}

export interface ResumoTreino {
  quantidade: number;
  minutos: number;
  minutosEquivalentes: number;
  kcal: number;
}

export function resumirTreinos(workouts: Workout[]): ResumoTreino {
  return workouts.reduce<ResumoTreino>(
    (acc, w) => {
      acc.quantidade += 1;
      acc.minutos += w.duracaoMin;
      acc.minutosEquivalentes += minutosEquivalentes(w);
      acc.kcal += w.kcal;
      return acc;
    },
    { quantidade: 0, minutos: 0, minutosEquivalentes: 0, kcal: 0 },
  );
}

/** Janela de 7 dias encerrando em `ateISO` (padrão: hoje). */
export function treinosDaSemana(workouts: Workout[], ateISO: string = hojeISO()): Workout[] {
  const inicio = addDays(ateISO, -6);
  return workouts.filter((w) => w.date >= inicio && w.date <= ateISO);
}

export function treinosDoDia(workouts: Workout[], date: string): Workout[] {
  return workouts.filter((w) => w.date === date);
}

export function diasComTreino(workouts: Workout[], ateISO: string = hojeISO()): boolean[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(ateISO, -(6 - i));
    return workouts.some((w) => w.date === d);
  });
}
