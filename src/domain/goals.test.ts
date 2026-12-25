import { describe, expect, it } from 'vitest';
import type { Measurement, UserProfile } from '../types';
import { addDays, hojeISO } from './dates';
import { avaliarRevisao, calcularMeta, calcularTMB, calcularTDEE, flagsDeRisco } from './goals';

const perfilBase: UserProfile = {
  nome: 'Teste',
  idade: 30,
  sexo: 'm',
  altura_cm: 175,
  peso_atual_kg: 80,
  peso_desejado_kg: 72,
  atividade: 'moderado',
  objetivo: 'lose',
  riscoFlags: [],
  metaOverride: null,
  revisaoEm: addDays(hojeISO(), 28),
  onboarded: true,
  metaAguaMl: 2000,
  mostrarContador: true,
  mostrarAgua: true,
  metaMinutosSemana: 150,
  somarTreinoNaMeta: false,
};

describe('motor de metas', () => {
  it('calcula TMB e TDEE por Mifflin-St Jeor', () => {
    expect(calcularTMB(perfilBase)).toBeCloseTo(1748.75);
    expect(calcularTDEE(perfilBase)).toBeCloseTo(1748.75 * 1.55);
  });

  it('aplica déficit de ~18% sem furar o piso de segurança', () => {
    const meta = calcularMeta(perfilBase)!;
    expect(meta.kcal).toBe(Math.round(calcularTDEE(perfilBase) * 0.82));
    expect(meta.limiteSeguroAplicado).toBe(false);
    expect(meta.proteina_g).toBe(112);
  });

  it('respeita piso de 1200 kcal para mulheres no modo emagrecer', () => {
    const perfil: UserProfile = {
      ...perfilBase,
      sexo: 'f',
      idade: 30,
      altura_cm: 150,
      peso_atual_kg: 50,
      atividade: 'sedentario',
    };
    const meta = calcularMeta(perfil)!;
    expect(meta.kcal).toBe(1200);
    expect(meta.limiteSeguroAplicado).toBe(true);
  });

  it('não permite ajuste manual abaixo do piso', () => {
    const perfil: UserProfile = { ...perfilBase, metaOverride: { kcal: 900 } };
    expect(calcularMeta(perfil)!.kcal).toBe(1500);
  });

  it('cria superávit e proteína maior no modo ganhar', () => {
    const perfil: UserProfile = { ...perfilBase, objetivo: 'gain' };
    const meta = calcularMeta(perfil)!;
    expect(meta.kcal).toBe(Math.round(calcularTDEE(perfilBase) + 300));
    expect(meta.proteina_g).toBe(144);
  });

  it('não retorna meta calórica no modo leve', () => {
    expect(calcularMeta({ ...perfilBase, objetivo: 'light' }, 500)).toBeNull();
  });

  it('só soma gasto de treino à meta quando o toggle está ligado, respeitando o piso', () => {
    const base = calcularMeta(perfilBase)!.kcal;
    expect(calcularMeta(perfilBase, 300)!.kcal).toBe(base);
    const ligado = calcularMeta({ ...perfilBase, somarTreinoNaMeta: true }, 300)!;
    expect(ligado.kcal).toBe(base + 300);
    const piso = calcularMeta(
      { ...perfilBase, objetivo: 'lose', somarTreinoNaMeta: true, metaOverride: { kcal: 900 } },
      100,
    )!;
    expect(piso.kcal).toBe(1600); // piso 1500 + 100 do treino
  });

  it('identifica flag de risco para menores e condições clínicas', () => {
    expect(flagsDeRisco(16, [])).toContain('Menor de 18 anos');
    expect(flagsDeRisco(30, ['Gravidez', 'Diabetes'])).toHaveLength(2);
  });
});

describe('reavaliação e plateau', () => {
  it('sugere pausa de manutenção quando o peso estagna por 2 semanas', () => {
    const hoje = hojeISO();
    const measurements: Measurement[] = [
      { id: '1', date: addDays(hoje, -25), peso_kg: 80 },
      { id: '2', date: addDays(hoje, -18), peso_kg: 80 },
      { id: '3', date: addDays(hoje, -7), peso_kg: 80 },
      { id: '4', date: hoje, peso_kg: 80 },
    ];
    const revisao = avaliarRevisao(perfilBase, measurements, hoje);
    expect(revisao?.tipo).toBe('plateau');
    expect(revisao?.mensagem).toMatch(/manutenção/);
  });

  it('solicita recálculo quando completa 4 semanas', () => {
    const perfil = { ...perfilBase, revisaoEm: hojeISO() };
    const revisao = avaliarRevisao(perfil, [], hojeISO());
    expect(revisao?.tipo).toBe('revisao');
  });
});
