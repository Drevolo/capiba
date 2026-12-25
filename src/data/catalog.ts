import rawFoods from './foods.json';
import type { Food } from '../types';

/** Catálogo local verificado por base por 100 g / 100 ml — disponível offline. */
export const FOODS: Food[] = rawFoods as Food[];

export const FOODS_BY_ID: ReadonlyMap<string, Food> = new Map(FOODS.map((f) => [f.id, f]));

export const CATEGORIAS: string[] = Array.from(new Set(FOODS.map((f) => f.categoria)));

export function buscarFoods(termo: string, categoria?: string): Food[] {
  const q = termo
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return FOODS.filter((f) => {
    if (categoria && f.categoria !== categoria) return false;
    if (!q) return true;
    const nome = f.nome
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    return nome.includes(q);
  }).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}
