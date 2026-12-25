import type { FoodCandidate, FoodVisionAnalyzer } from '../types';

/**
 * Adaptador padrão do MVP: sem IA, custo zero, 100% offline.
 *
 * Para conectar sua LLM própria de identificação de fotos no futuro, basta
 * implementar `FoodVisionAnalyzer` e trocar o retorno de `criarAnalisador`:
 *
 *   class MinhaLLMAnalyzer implements FoodVisionAnalyzer {
 *     nome = 'Minha LLM'; disponivel = true;
 *     async analyze(imagem: Uint8Array): Promise<FoodCandidate[]> { ... }
 *   }
 *
 * O retorno sempre passa pela mesma tela de revisão do catálogo — a IA nunca
 * grava diretamente no diário. Correções do usuário ficam em `state.corrections`
 * (com opt-in) como dataset rotulado para treinar o modelo.
 */
export class CatalogOnlyAnalyzer implements FoodVisionAnalyzer {
  readonly nome = 'Catálogo local';
  readonly disponivel = false;

  async analyze(_imagem: Uint8Array): Promise<FoodCandidate[]> {
    throw new Error(
      'Identificação por foto ainda não está ativa neste MVP. Use o catálogo local.',
    );
  }
}

export function criarAnalisador(): FoodVisionAnalyzer {
  return new CatalogOnlyAnalyzer();
}
