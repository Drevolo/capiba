import { FOODS_BY_ID } from '../data/catalog';
import { calcularNutrientes } from '../domain/nutrition';
import type { UnidadeReferencia } from '../types';

export interface CapturaPrato {
  superior: Uint8Array;
  inclinada?: Uint8Array;
  diametroPratoCm?: number;
}

export interface FaixaPorcao {
  unidade: UnidadeReferencia;
  inferior: number;
  estimativa: number;
  superior: number;
}

export interface SugestaoVisual {
  regiao: string;
  nome: string;
  foodId: string | null;
  confiancaIdentificacao: number;
  porcao: FaixaPorcao | null;
}

export interface AnalisePrato {
  versaoModelo: string;
  itens: SugestaoVisual[];
}

export interface AnalisadorPorcoes {
  analisar(captura: CapturaPrato): Promise<AnalisePrato>;
}

function objeto(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function texto(v: unknown): string {
  if (typeof v !== 'string' || !v.trim() || v.length > 120) throw new Error('Texto inválido.');
  return v.trim();
}

function quantidade(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0 || v > 100000) {
    throw new Error('Quantidade inválida.');
  }
  return v;
}

// Uma região desconhecida pode ser revisada, mas não recebe uma porção automática.
export function validarAnalise(dados: unknown): AnalisePrato {
  if (!objeto(dados) || !Array.isArray(dados.itens) || dados.itens.length > 50) {
    throw new Error('Análise inválida.');
  }
  const regioes = new Set<string>();
  const itens = dados.itens.map((item: unknown): SugestaoVisual => {
    if (!objeto(item)) throw new Error('Item inválido.');
    const regiao = texto(item.regiao);
    if (regioes.has(regiao)) throw new Error('Região repetida.');
    regioes.add(regiao);
    const c = item.confiancaIdentificacao;
    if (typeof c !== 'number' || !Number.isFinite(c) || c < 0 || c > 1) {
      throw new Error('Confiança inválida.');
    }
    const food = item.foodId === null ? undefined : FOODS_BY_ID.get(texto(item.foodId));
    const p = item.porcao;
    let porcao: FaixaPorcao | null = null;
    if (food && p !== null) {
      if (!objeto(p) || p.unidade !== food.unidade_referencia) throw new Error('Unidade incompatível.');
      const inferior = quantidade(p.inferior);
      const estimativa = quantidade(p.estimativa);
      const superior = quantidade(p.superior);
      if (inferior > estimativa || estimativa > superior) throw new Error('Faixa inválida.');
      porcao = { unidade: food.unidade_referencia, inferior, estimativa, superior };
    }
    return { regiao, nome: texto(item.nome), foodId: food?.id ?? null, confiancaIdentificacao: c, porcao };
  });
  return { versaoModelo: texto(dados.versaoModelo), itens };
}

// Apenas após revisão. A sobra deve ser informada explicitamente, inclusive se for zero.
export function calcularConsumoRevisado(foodId: string, unidade: UnidadeReferencia, servido: number, sobra: number) {
  const food = FOODS_BY_ID.get(foodId);
  if (!food || unidade !== food.unidade_referencia) throw new Error('Confira o alimento e a unidade.');
  quantidade(servido);
  if (!Number.isFinite(sobra) || sobra < 0 || sobra > servido) throw new Error('Confira a sobra.');
  const quantidadeBase = servido - sobra;
  if (quantidadeBase === 0) return null;
  return { foodId, quantidadeBase, unidade, nutrients: calcularNutrientes(food, quantidadeBase, unidade) };
}
