import { expect, it } from 'vitest';
import { FOODS_BY_ID } from '../data/catalog';
import { nomes, referencias, resumirMapa } from './rede';

it('mantém a ordem das classes e só sugere referências existentes', () => {
  expect(nomes).toHaveLength(103);
  for (const id of Object.values(referencias)) expect(FOODS_BY_ID.has(id), id).toBe(true);
  expect(nomes[66]).toBe('Arroz');
  expect(nomes[48]).toBe('Frango ou pato');
  expect(nomes[84]).toBe('Cenoura');
});

it('detecta vários alimentos sem exemplos e ignora áreas pequenas, incertas e fundo', () => {
  const classe = new Uint8Array(128*128);
  const peso = new Float32Array(classe.length).fill(0.9);
  classe.fill(66,0,3000).fill(48,3000,5500).fill(25,5500,5600).fill(30,5600,8000).fill(103,8000);
  peso.fill(0.4,5600,8000);
  const itens = resumirMapa(classe,peso);
  expect(itens.map(i => i.id)).toEqual([66,48]);
  for (const i of itens) expect(classe[Math.floor(128*i.y)*128 + Math.floor(128*i.x)]).toBe(i.id);
  expect(resumirMapa(classe,peso.fill(0))).toEqual([]);
});
