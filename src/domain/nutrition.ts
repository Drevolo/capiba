import type { Food, Nutrients } from '../types';

export const NUTRIENT_KEYS = [
  'kcal',
  'proteina_g',
  'carboidrato_g',
  'gordura_g',
  'fibra_g',
  'sodio_mg',
] as const;

export const ZERO_NUTRIENTS: Nutrients = {
  kcal: 0,
  proteina_g: 0,
  carboidrato_g: 0,
  gordura_g: 0,
  fibra_g: 0,
  sodio_mg: 0,
};

/**
 * Converte a quantidade informada para a unidade de referência do alimento (g ou ml).
 * - unidade igual à referência: retorna a própria quantidade (ex.: 199 g -> 199)
 * - rótulo de equivalência: multiplica pela gramatura/volume (ex.: 1 xícara de 150 g -> 150)
 */
export function resolverQuantidadeBase(
  food: Food,
  quantidade: number,
  unidade: string = food.unidade_referencia,
): number {
  if (!Number.isFinite(quantidade) || quantidade < 0) {
    throw new Error('Quantidade inválida: informe um número maior ou igual a zero.');
  }
  if (unidade === food.unidade_referencia) return quantidade;

  const equivalencia = food.equivalencias.find((e) => e.rotulo === unidade);
  if (!equivalencia) {
    throw new Error(`Unidade "${unidade}" não encontrada para "${food.nome}".`);
  }
  return quantidade * equivalencia.quantidadeBase;
}

/** Valores brutos (não arredondados) para permitir somas sem erro acumulado. */
export function calcularNutrientes(
  food: Food,
  quantidade: number,
  unidade: string = food.unidade_referencia,
): Nutrients {
  const quantidadeBase = resolverQuantidadeBase(food, quantidade, unidade);
  const fator = quantidadeBase / food.base;
  return {
    kcal: food.kcal * fator,
    proteina_g: food.proteina_g * fator,
    carboidrato_g: food.carboidrato_g * fator,
    gordura_g: food.gordura_g * fator,
    fibra_g: food.fibra_g * fator,
    sodio_mg: food.sodio_mg * fator,
  };
}

export function arredondarNutrientes(n: Nutrients): Nutrients {
  return {
    kcal: Math.round(n.kcal),
    proteina_g: arredondar1(n.proteina_g),
    carboidrato_g: arredondar1(n.carboidrato_g),
    gordura_g: arredondar1(n.gordura_g),
    fibra_g: arredondar1(n.fibra_g),
    sodio_mg: Math.round(n.sodio_mg),
  };
}

export function somarNutrientes(lista: Nutrients[]): Nutrients {
  const total = lista.reduce<Nutrients>(
    (acc, n) => {
      for (const key of NUTRIENT_KEYS) acc[key] += n[key];
      return acc;
    },
    { ...ZERO_NUTRIENTS },
  );
  return arredondarNutrientes(total);
}

export function arredondar1(valor: number): number {
  return Math.round((valor + Number.EPSILON) * 10) / 10;
}

export function fmtKcal(valor: number): string {
  return `${Math.round(valor)} kcal`;
}

export function fmtG(valor: number): string {
  return `${arredondar1(valor).toFixed(1).replace('.', ',')} g`;
}

export function fmtMg(valor: number): string {
  return `${Math.round(valor)} mg`;
}

export function fmtQuantidade(valor: number): string {
  return Number.isInteger(valor) ? String(valor) : arredondar1(valor).toString().replace('.', ',');
}
