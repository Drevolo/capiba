import { describe, expect, it } from 'vitest';
import { calcularConsumoRevisado, validarAnalise } from './porcoes';

const arroz = {
  regiao: 'r1', nome: 'Arroz', foodId: 'arroz_branco_cozido', confiancaIdentificacao: 0.9,
  porcao: { unidade: 'g', inferior: 90, estimativa: 120, superior: 150 },
};
const resposta = (...itens: unknown[]) => ({ versaoModelo: 'teste', itens });

describe('Revisão por foto', () => {
  it('preserva a faixa e descarta calorias propostas pelo modelo', () => {
    expect(validarAnalise(resposta({ ...arroz, kcal: 999 })).itens).toEqual([arroz]);
  });
  it('mantém itens desconhecidos para revisão sem atribuir peso', () => {
    expect(validarAnalise(resposta({ ...arroz, foodId: 'desconhecido' })).itens[0])
      .toMatchObject({ foodId: null, porcao: null });
    expect(validarAnalise(resposta({ ...arroz, porcao: null })).itens[0].porcao).toBeNull();
  });
  it('recusa duplicatas, unidades incorretas, faixas e escores inválidos', () => {
    expect(() => validarAnalise(resposta(arroz, arroz))).toThrow();
    for (const patch of [{ inferior: 160 }, { unidade: 'ml' }, { estimativa: NaN }]) {
      expect(() => validarAnalise(resposta({ ...arroz, porcao: { ...arroz.porcao, ...patch } }))).toThrow();
    }
    expect(() => validarAnalise(resposta({ ...arroz, confiancaIdentificacao: 2 }))).toThrow();
  });
  it('desconta sobras, ignora porção intacta e rejeita sobras impossíveis', () => {
    const consumo = (sobra: number) => calcularConsumoRevisado(arroz.foodId, 'g', 120, sobra);
    expect(consumo(20)?.quantidadeBase).toBe(100);
    expect(consumo(20)?.nutrients.kcal).toBeGreaterThan(0);
    expect(consumo(120)).toBeNull();
    expect(() => consumo(121)).toThrow();
    expect(() => consumo(-1)).toThrow();
  });
});
