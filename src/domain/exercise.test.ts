import { describe, expect, it } from 'vitest';
import type { Workout } from '../types';
import { EXERCICIOS, EXERCICIOS_BY_ID, buscarExercicios } from '../data/exerciseCatalog';
import {
  calcularKcalTreino,
  diasComTreino,
  formatarRitmo,
  minutosEquivalentes,
  resumirTreinos,
  treinosDaSemana,
  treinosDoDia,
} from './exercise';
import { addDays, hojeISO } from './dates';

function workout(overrides: Partial<Workout> = {}): Workout {
  return {
    id: Math.random().toString(36).slice(2),
    date: hojeISO(),
    tipoId: 'caminhada',
    nome: 'Caminhada',
    intensidade: 'moderada',
    duracaoMin: 30,
    kcal: 123,
    ...overrides,
  };
}

describe('catálogo de atividades', () => {
  it('tem 20 atividades com METs crescentes por intensidade', () => {
    expect(EXERCICIOS.length).toBe(20);
    for (const e of EXERCICIOS) {
      expect(e.met.leve).toBeLessThan(e.met.moderada);
      expect(e.met.moderada).toBeLessThan(e.met.intensa);
    }
    expect(EXERCICIOS_BY_ID.get('caminhada')?.met.moderada).toBe(3.5);
  });

  it('busca sem acento e filtra por categoria', () => {
    expect(buscarExercicios('musculacao').map((e) => e.id)).toContain('musculacao');
    expect(buscarExercicios('', 'Mobilidade').length).toBeGreaterThan(0);
  });
});

describe('cálculo e resumo de treinos', () => {
  it('caminhada moderada 70 kg × 30 min = 123 kcal', () => {
    const met = EXERCICIOS_BY_ID.get('caminhada')!.met.moderada;
    expect(calcularKcalTreino(met, 70, 30)).toBe(123);
  });

  it('musculação moderada 80 kg × 45 min = 300 kcal', () => {
    const met = EXERCICIOS_BY_ID.get('musculacao')!.met.moderada;
    expect(calcularKcalTreino(met, 80, 45)).toBe(300);
  });

  it('ignora valores inválidos ou zerados', () => {
    expect(calcularKcalTreino(3.5, 0, 30)).toBe(0);
    expect(calcularKcalTreino(3.5, 70, -10)).toBe(0);
    expect(calcularKcalTreino(Number.NaN, 70, 30)).toBe(0);
  });

  it('converte intensidade em minutos equivalentes da OMS', () => {
    expect(minutosEquivalentes(workout({ duracaoMin: 30, intensidade: 'moderada' }))).toBe(30);
    expect(minutosEquivalentes(workout({ duracaoMin: 40, intensidade: 'intensa' }))).toBe(80);
    expect(minutosEquivalentes(workout({ duracaoMin: 30, intensidade: 'leve' }))).toBe(15);
  });

  it('formata ritmo em min/km', () => {
    expect(formatarRitmo(5, 30)).toBe('6:00 /km');
    expect(formatarRitmo(0, 30)).toBeNull();
  });

  it('resume e filtra treinos da semana e do dia', () => {
    const hoje = hojeISO();
    const treinos = [
      workout({ date: hoje, duracaoMin: 30, intensidade: 'moderada', kcal: 123 }),
      workout({ date: addDays(hoje, -6), duracaoMin: 40, intensidade: 'intensa', kcal: 300 }),
      workout({ date: addDays(hoje, -10), duracaoMin: 60, intensidade: 'leve', kcal: 100 }),
    ];
    expect(resumirTreinos(treinos)).toEqual({
      quantidade: 3,
      minutos: 130,
      minutosEquivalentes: 30 + 80 + 30,
      kcal: 523,
    });
    expect(treinosDaSemana(treinos)).toHaveLength(2);
    expect(treinosDoDia(treinos, hoje)).toHaveLength(1);
    const dias = diasComTreino(treinos);
    expect(dias[6]).toBe(true);
    expect(dias[0]).toBe(true);
    expect(dias.filter(Boolean)).toHaveLength(2);
  });
});
