import { describe, expect, it } from 'vitest';
import { emCurso, fim, HORA, permiteJejum, relogio } from './jejum';

describe('Janela de jejum', () => {
  const inicio = Date.parse('2026-12-25T21:00:00-03:00');
  const janela = { inicio, horas: 12 as const };

  it('retoma pelo relógio e termina sem reiniciar após a meia-noite', () => {
    expect(emCurso(janela, inicio - 1)).toBe(false);
    expect(emCurso(janela, inicio)).toBe(true);
    expect(emCurso(janela, inicio + 11 * HORA)).toBe(true);
    expect(emCurso(janela, inicio + 12 * HORA)).toBe(false);
    expect(relogio(fim(janela) - inicio - 1000)).toBe('11:59:59');
    expect(relogio(-1)).toBe('00:00:00');
  });

  it('respeita o encerramento manual', () => {
    const encerrada = { ...janela, encerradoEm: inicio + HORA };
    expect(fim(encerrada)).toBe(inicio + HORA);
    expect(emCurso(encerrada, inicio + 2 * HORA)).toBe(false);
  });

  it('restringe a oferta conforme o perfil', () => {
    const perfil = { idade: 30, riscoFlags: [], objetivo: 'lose' as const, peso_atual_kg: 80, altura_cm: 175 };
    expect(permiteJejum(perfil)).toBe(true);
    expect(permiteJejum({ ...perfil, idade: 17 })).toBe(false);
    expect(permiteJejum({ ...perfil, riscoFlags: ['diabetes'] })).toBe(false);
    expect(permiteJejum({ ...perfil, peso_atual_kg: 45 })).toBe(false);
    expect(permiteJejum({ ...perfil, objetivo: 'light' })).toBe(false);
    expect(permiteJejum({ ...perfil, objetivo: 'gain' })).toBe(false);
  });
});
