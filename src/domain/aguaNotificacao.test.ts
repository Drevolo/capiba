import { expect, it } from 'vitest';
import { aplicarAgua } from './aguaNotificacao';

const a = '12345678-1111-1111-1111-123456789012:2026-12-26:250';
const b = '22345678-1111-1111-1111-123456789012:2026-12-26:500';

it('combina os toques válidos com o diário e não repete um toque após reabrir', () => {
  const inicio = [{ date: '2026-12-26', ml: 250 }];
  const dados = aplicarAgua(inicio, [a,b,a].join(','));
  expect(dados[0].ml).toBe(1000);
  expect(inicio[0].ml).toBe(250);
  expect(aplicarAgua(dados, a)).toBe(dados);
  expect(aplicarAgua(JSON.parse(JSON.stringify(dados)), b)).toEqual(dados);
});

it('mantém o dia da notificação e ignora volumes inválidos', () => {
  const dados = aplicarAgua([], [a,b.replace('26:', '27:'),a.replace('250','900')].join(','));
  expect(dados.map(h => [h.date,h.ml])).toEqual([['2026-12-26',250],['2026-12-27',500]]);
});
