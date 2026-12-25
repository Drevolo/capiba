// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  VERSAO_ESTADO,
  carregarBaseSincronizacao,
  carregarEstado,
  carregarEstadoComAviso,
  exportarEstado,
  importarEstado,
  limparBaseSincronizacao,
  salvarBaseSincronizacao,
  salvarEstado,
} from './db';

beforeEach(() => {
  localStorage.clear();
});

describe('migração e persistência', () => {
  it('migra estado v1 preservando refeições, peso, água, perfil e favoritos', () => {
    const v1 = {
      version: 1,
      profile: {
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
      },
      meals: [
        {
          id: 'm1',
          date: '2026-12-25',
          tipo: 'almoco',
          items: [],
          createdAt: '2026-12-25T12:00:00.000Z',
        },
      ],
      measurements: [{ id: 'p1', date: '2026-12-25', peso_kg: 70 }],
      hydration: [{ date: '2026-12-25', ml: 500 }],
      companion: { xp: 10, diasConsistentes: 0, conquistas: [] },
      favoritos: ['arroz_branco_cozido'],
      corrections: [],
    };
    localStorage.setItem('capiba.state.v1', JSON.stringify(v1));

    const migrado = carregarEstado();
    expect(migrado.version).toBe(VERSAO_ESTADO);
    expect(migrado.profile?.nome).toBe('Gabi');
    expect(migrado.profile?.metaMinutosSemana).toBe(150);
    expect(migrado.profile?.somarTreinoNaMeta).toBe(false);
    expect(migrado.meals).toHaveLength(1);
    expect(migrado.measurements).toHaveLength(1);
    expect(migrado.hydration[0].ml).toBe(500);
    expect(migrado.favoritos).toEqual(['arroz_branco_cozido']);
    expect(migrado.workouts).toEqual([]);
    expect(salvarEstado(migrado)).toBe(true);
    expect(carregarEstado().workouts).toEqual([]);
  });

  it('exporta e importa incluindo treinos e preservando versão atual', () => {
    const estado = carregarEstado();
    estado.workouts = [
      {
        id: 'w1',
        date: '2026-12-25',
        tipoId: 'caminhada',
        nome: 'Caminhada',
        intensidade: 'moderada',
        duracaoMin: 30,
        kcal: 123,
      },
    ];
    const importado = importarEstado(exportarEstado(estado));
    expect(importado.workouts[0].kcal).toBe(123);
    expect(importado.version).toBe(2);
  });

  it('rejeita arquivos inválidos sem corromper o estado salvo', () => {
    const atual = carregarEstado();
    atual.favoritos = ['banana_prata'];
    atual.profile = {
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
    atual.profile.jejuns = [{ inicio: Date.now(), horas: 12 }];
    atual.profile.habitos = { dia: '2026-12-25', feitos: ['sono'] };
    salvarEstado(atual);
    expect(importarEstado(exportarEstado(atual)).profile).toEqual(atual.profile);
    for (const patch of [
      { jejuns: [{ inicio: 1000, horas: 22 }] },
      { jejuns: [{ inicio: 1000, horas: 12, encerradoEm: 999 }] },
      { habitos: { dia: '2026-12-25', feitos: ['inexistente'] } },
    ]) {
      expect(() => importarEstado(JSON.stringify({ ...atual, profile: { ...atual.profile, ...patch } }))).toThrow();
    }

    expect(() => importarEstado('{ nao é json')).toThrow(/JSON válido/);
    expect(() => importarEstado('[]')).toThrow(/objeto JSON/);
    expect(() => importarEstado('{"version": 99}')).toThrow(/versão mais recente/);
    expect(() => importarEstado('{"version": 2, "meals": "não é lista"}')).toThrow(/meals/);
    expect(() =>
      importarEstado(
        JSON.stringify({
          version: 2,
          profile: { ...atual.profile, idade: 500 },
        }),
      ),
    ).toThrow(/perfil.idade/);
    expect(() =>
      importarEstado(
        JSON.stringify({
          version: 2,
          workouts: [{ id: 'w', date: '2026-12-25', nome: 'X', intensidade: 'moderada', duracaoMin: -5, kcal: 10 }],
        }),
      ),
    ).toThrow(/duracaoMin/);

    expect(carregarEstado().favoritos).toEqual(['banana_prata']);
  });

  it('rejeita datas inexistentes e timestamps inválidos na importação', () => {
    expect(() => importarEstado('{"version":2,"meals":[{"id":"m","date":"2026-02-31","tipo":"almoco","items":[]}]}')).toThrow(
      /data válida/,
    );
    expect(() => importarEstado('{"version":2,"atualizadoEm":"ontology","meals":[]}')).toThrow(
      /atualizadoEm/,
    );
  });

  it('sinaliza estado corrompido e preserva cópia antes de reiniciar', () => {
    localStorage.setItem('capiba.state.v1', '{"version":2,"meals":"invalido"}');

    const resultado = carregarEstadoComAviso();
    expect(resultado.corrompido).toBe(true);
    expect(resultado.state.meals).toEqual([]);
    expect(localStorage.getItem('capiba.estado.corrompido.v1')).toBe('{"version":2,"meals":"invalido"}');
  });

  it('guarda a base de sincronização apenas para o usuário da conta ativa', () => {
    const estado = { ...carregarEstado(), favoritos: ['banana_prata'] };
    salvarBaseSincronizacao('user-a', estado);

    expect(carregarBaseSincronizacao('user-a')?.favoritos).toEqual(['banana_prata']);
    expect(carregarBaseSincronizacao('user-b')).toBeNull();

    limparBaseSincronizacao('user-a');
    expect(carregarBaseSincronizacao('user-a')).toBeNull();
  });
});


it('impede importar um backup vazio ou com registros duplicados', () => {
  expect(() => importarEstado('{}')).toThrow(/incompleto/);
  const h = { date: '2026-12-25', ml: 250 };
  expect(() => importarEstado(JSON.stringify({ ...carregarEstado(), hydration: [h, h] }))).toThrow(/duplicado/);
});
