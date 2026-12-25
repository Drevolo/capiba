import rawExercises from './exercises.json';
import type { TipoExercicio } from '../types';

/** Catálogo local de atividades com METs por intensidade — disponível offline. */
export const EXERCICIOS: TipoExercicio[] = rawExercises as TipoExercicio[];

export const EXERCICIOS_BY_ID: ReadonlyMap<string, TipoExercicio> = new Map(
  EXERCICIOS.map((e) => [e.id, e]),
);

export const CATEGORIAS_EXERCICIO: string[] = Array.from(
  new Set(EXERCICIOS.map((e) => e.categoria)),
);

export function buscarExercicios(termo: string, categoria?: string): TipoExercicio[] {
  const normalizar = (s: string) =>
    s
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  const q = normalizar(termo);
  return EXERCICIOS.filter((e) => {
    if (categoria && e.categoria !== categoria) return false;
    return !q || normalizar(e.nome).includes(q);
  }).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}
