import { describe, expect, it } from 'vitest';
import { sequenciaAtiva } from './companion';
import { estadoInicial } from '../storage/db';
import { ZERO_NUTRIENTS } from './nutrition';

describe('Sequência diária', () => {
  it('considera um dia uma única vez e atravessa a virada do ano', () => {
    const s = estadoInicial();
    s.meals.push({
      id: 'm', date: '2025-12-30', tipo: 'cafe', createdAt: '2025-12-30T11:00:00Z',
      items: [{ id: 'i', foodId: 'teste', nome: 'Teste', categoria: 'Teste', fonte: 'TACO',
        quantidade: 1, unidade: 'g', quantidadeBase: 1, nutrients: ZERO_NUTRIENTS, origem: 'catalogo' }],
    });
    s.hydration.push({ date: '2025-12-31', ml: 250 }, { date: '2026-01-01', ml: 500 });
    s.workouts.push({ id: 't', date: '2026-01-01', nome: 'Treino', tipoId: 't',
      intensidade: 'leve', duracaoMin: 10, kcal: 40 });
    const hoje = sequenciaAtiva(s, '2026-01-01');
    expect(hoje.dias).toBe(3);
    expect(hoje.hojeAtivo).toBe(true);
    expect(hoje.semana.map(d => d.ativo)).toEqual([false,false,false,false,true,true,true]);
    s.hydration[1].ml = 0;
    expect(sequenciaAtiva(s, '2026-01-01').dias).toBe(3);
    s.meals[0].items = [];
    expect(sequenciaAtiva(s, '2026-01-01').dias).toBe(2);
  });

  it('preserva ontem até o fim de hoje e recomeça após um dia vazio', () => {
    const s = estadoInicial();
    s.hydration.push({ date: '2026-03-01', ml: 250 }, { date: '2026-03-02', ml: 0 },
      { date: '2026-03-04', ml: 250 });
    expect(sequenciaAtiva(s, '2026-03-02')).toMatchObject({ dias: 1, hojeAtivo: false });
    expect(sequenciaAtiva(s, '2026-03-03').dias).toBe(0);
    expect(sequenciaAtiva(s, '2026-03-04').dias).toBe(1);
  });
});
