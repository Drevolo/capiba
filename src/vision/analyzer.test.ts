// @vitest-environment jsdom
import { beforeEach, expect, it } from 'vitest';
import { apagarExemplos, descrever, ensinar, lerExemplos, reconhecer } from './analyzer';

const arroz = 'arroz_branco_cozido';
function amostra(r: number, g: number, b: number, textura = 0) {
  const pixels = new Uint8ClampedArray(64*64*4);
  for (let i=0; i<64*64; i++) {
    const v = i % 2 ? textura : 0;
    pixels.set([r-v,g-v,b-v,255], i*4);
  }
  return descrever(pixels);
}
const claro = amostra(230,229,225);
const vermelho = amostra(215,31,24);
beforeEach(() => localStorage.clear());

it('começa sem palpites, distingue padrões e rejeita uma região distante', () => {
  expect(reconhecer([], claro)).toEqual([]);
  ensinar('a', { vetor: claro, foodId: arroz, quantidadeBase: 80 });
  expect(reconhecer(lerExemplos('a'), vermelho)).toEqual([]);
  ensinar('a', { vetor: vermelho, foodId: 'maca', quantidadeBase: 90 });
  expect(reconhecer(lerExemplos('a'), amostra(210,32,23))[0].foodId).toBe('maca');
  expect(reconhecer(lerExemplos('a'), amostra(231,230,224))[0].foodId).toBe(arroz);
});

it('substitui rótulos corrigidos, isola contas e permite excluir o aprendizado', () => {
  ensinar('a', { vetor: claro, foodId: 'maca', quantidadeBase: 80 });
  ensinar('a', { vetor: claro, foodId: arroz, quantidadeBase: 120 });
  expect(lerExemplos('a')).toEqual([{ vetor: claro, foodId: arroz, quantidadeBase: 120 }]);
  expect(lerExemplos('b')).toEqual([]);
  apagarExemplos('a');
  expect(lerExemplos('a')).toEqual([]);
});

it('só sugere porção habitual com três exemplos próximos e distintos', () => {
  for (const [r, quantidadeBase] of [[232,80],[235,120],[237,350]]) {
    ensinar('a', { vetor: amostra(r,229,225), foodId: arroz, quantidadeBase });
    if (r<237) expect(reconhecer(lerExemplos('a'), claro)[0].habitual).toBeUndefined();
  }
  expect(reconhecer(lerExemplos('a'), claro)[0].habitual).toBe(120);
});

it('diferencia textura e não sobrescreve um modelo corrompido', () => {
  expect(amostra(230,229,225,30)).not.toEqual(claro);
  expect(() => ensinar('a',{ vetor: [], foodId: arroz, quantidadeBase: 1 })).toThrow();
  localStorage.setItem('capiba.visao.v1.a','inválido');
  expect(() => ensinar('a',{ vetor: claro, foodId: arroz, quantidadeBase: 1 })).toThrow();
  expect(localStorage.getItem('capiba.visao.v1.a')).toBe('inválido');
});
