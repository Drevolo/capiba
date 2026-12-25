import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../storage/db';
import type { AppState, Meal, MealItem, UserProfile } from '../types';
import { mesclarEstados } from './sync';

const perfil: UserProfile = {
  nome: 'Gabi',
  idade: 30,
  sexo: 'f',
  altura_cm: 165,
  peso_atual_kg: 70,
  peso_desejado_kg: 62,
  atividade: 'leve',
  objetivo: 'lose',
  riscoFlags: [],
  metaOverride: null,
  revisaoEm: '2026-12-31',
  onboarded: true,
  metaAguaMl: 2000,
  mostrarContador: true,
  mostrarAgua: true,
  metaMinutosSemana: 150,
  somarTreinoNaMeta: false,
};

const item = (id: string, kcal: number): MealItem => ({
  id,
  foodId: 'banana_prata',
  nome: 'Banana prata',
  categoria: 'Frutas',
  fonte: 'TACO',
  quantidade: 100,
  unidade: 'g',
  quantidadeBase: 100,
  nutrients: {
    kcal,
    proteina_g: 1,
    carboidrato_g: 23,
    gordura_g: 0.1,
    fibra_g: 2,
    sodio_mg: 1,
  },
  origem: 'catalogo',
});

const refeicao = (id: string, date: string, itens: MealItem[], tipo: Meal['tipo'] = 'almoco'): Meal => ({
  id,
  date,
  tipo,
  items: itens,
  createdAt: `${date}T12:00:00.000Z`,
});

describe('mesclagem de estado local e remoto', () => {
  it('preserva dados locais e remotos sem duplicar registros', () => {
    const remoto: AppState = {
      ...estadoInicial(),
      profile: perfil,
      meals: [refeicao('r1', '2026-12-24', [item('i1', 89)])],
      measurements: [{ id: 'm1', date: '2026-12-24', peso_kg: 70 }],
      hydration: [{ date: '2026-12-24', ml: 1500 }],
      workouts: [
        {
          id: 'w1',
          date: '2026-12-24',
          tipoId: 'caminhada',
          nome: 'Caminhada',
          intensidade: 'moderada',
          duracaoMin: 30,
          kcal: 123,
        },
      ],
      favoritos: ['banana_prata'],
      companion: { xp: 40, diasConsistentes: 2, conquistas: ['primeiro_registro'] },
    };
    const local: AppState = {
      ...estadoInicial(),
      profile: perfil,
      meals: [
        refeicao('r1', '2026-12-24', [item('i2', 255)]),
        refeicao('l1', '2026-12-25', [item('i3', 89)], 'cafe'),
      ],
      measurements: [{ id: 'm2', date: '2026-12-25', peso_kg: 69.8 }],
      hydration: [{ date: '2026-12-25', ml: 500 }],
      workouts: [
        {
          id: 'w2',
          date: '2026-12-25',
          tipoId: 'musculacao',
          nome: 'Musculação',
          intensidade: 'moderada',
          duracaoMin: 45,
          kcal: 300,
        },
      ],
      favoritos: ['arroz_branco_cozido'],
      companion: { xp: 25, diasConsistentes: 1, conquistas: ['moveu'] },
    };

    const mesclado = mesclarEstados(local, remoto);

    expect(mesclado.meals).toHaveLength(2);
    expect(mesclado.meals.find((m) => m.id === 'r1')?.items.map((i) => i.id)).toEqual(['i1', 'i2']);
    expect(mesclado.measurements).toHaveLength(2);
    expect(mesclado.hydration).toHaveLength(2);
    expect(mesclado.workouts).toHaveLength(2);
    expect(mesclado.favoritos).toEqual(['banana_prata', 'arroz_branco_cozido']);
    expect(mesclado.companion).toEqual({
      xp: 40,
      diasConsistentes: 2,
      conquistas: ['primeiro_registro', 'moveu'],
    });
  });

  it('adota o perfil da conta quando o dispositivo ainda não fez onboarding', () => {
    const local = estadoInicial();
    const remoto: AppState = { ...estadoInicial(), profile: perfil };
    const mesclado = mesclarEstados(local, remoto);
    expect(mesclado.profile).toEqual(perfil);
    expect(mesclado.version).toBe(2);
  });

  it('em conflito de mesmo id/data, o dado local prevalece', () => {
    const remoto: AppState = {
      ...estadoInicial(),
      hydration: [{ date: '2026-12-25', ml: 1000 }],
      measurements: [{ id: 'm1', date: '2026-12-25', peso_kg: 71 }],
    };
    const local: AppState = {
      ...estadoInicial(),
      hydration: [{ date: '2026-12-25', ml: 1750 }],
      measurements: [{ id: 'm2', date: '2026-12-25', peso_kg: 69.5 }],
    };
    const mesclado = mesclarEstados(local, remoto);
    expect(mesclado.hydration).toEqual([{ date: '2026-12-25', ml: 1750 }]);
    expect(mesclado.measurements).toEqual([{ id: 'm2', date: '2026-12-25', peso_kg: 69.5 }]);
  });
});
