import { describe, expect, it } from 'vitest';
import { FOODS, FOODS_BY_ID, buscarFoods } from '../data/catalog';
import {
  arredondarNutrientes,
  calcularNutrientes,
  resolverQuantidadeBase,
  somarNutrientes,
} from './nutrition';

const arroz = FOODS_BY_ID.get('arroz_branco_cozido')!;
const leite = FOODS_BY_ID.get('leite_integral')!;

describe('catálogo', () => {
  it('contém 50 alimentos com ids únicos e base 100', () => {
    expect(FOODS).toHaveLength(50);
    expect(new Set(FOODS.map((f) => f.id)).size).toBe(50);
    expect(FOODS.every((f) => f.base === 100)).toBe(true);
  });

  it('busca sem considerar acentos ou maiúsculas', () => {
    expect(buscarFoods('ARROZ').map((f) => f.id)).toContain('arroz_branco_cozido');
    expect(buscarFoods('feijao').map((f) => f.id)).toContain('feijao_carioca_cozido');
  });
});

describe('motor de cálculo nutricional', () => {
  it('calcula 100 g de arroz branco cozido', () => {
    const n = arredondarNutrientes(calcularNutrientes(arroz, 100));
    expect(n).toEqual({
      kcal: 128,
      proteina_g: 2.5,
      carboidrato_g: 28.1,
      gordura_g: 0.3,
      fibra_g: 0.4,
      sodio_mg: 1,
    });
  });

  it('calcula 199 g de arroz proporcionalmente (fator 1,99)', () => {
    const n = arredondarNutrientes(calcularNutrientes(arroz, 199));
    expect(n).toEqual({
      kcal: 255,
      proteina_g: 5,
      carboidrato_g: 55.9,
      gordura_g: 0.6,
      fibra_g: 0.8,
      sodio_mg: 2,
    });
  });

  it('converte equivalências caseiras antes de calcular', () => {
    expect(calcularNutrientes(arroz, 1, 'xícara (chá)').kcal).toBeCloseTo(192);
    expect(calcularNutrientes(arroz, 2, 'colher (sopa)').kcal).toBeCloseTo(51.2);
    expect(resolverQuantidadeBase(arroz, 3, 'xícara (chá)')).toBe(450);
  });

  it('funciona com alimentos medidos em ml', () => {
    const n = arredondarNutrientes(calcularNutrientes(leite, 199));
    expect(n.kcal).toBe(121);
    expect(n.proteina_g).toBe(6.4);
    expect(calcularNutrientes(leite, 2, 'xícara (chá)').kcal).toBeCloseTo(244);
  });

  it('soma valores brutos sem erro de arredondamento acumulado', () => {
    const um = calcularNutrientes(arroz, 199); // 254,72 kcal
    const total = somarNutrientes([um, um, um]); // 764,16 -> 764
    expect(total.kcal).toBe(764);
    expect(total.proteina_g).toBe(14.9); // 14,925 -> 14,9
  });

  it('rejeita quantidade negativa ou unidade desconhecida', () => {
    expect(() => calcularNutrientes(arroz, -1)).toThrow(/Quantidade inválida/);
    expect(() => calcularNutrientes(arroz, 100, 'lata')).toThrow(/não encontrada/);
  });
});
