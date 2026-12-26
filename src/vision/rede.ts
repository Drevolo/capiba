import { FOODS_BY_ID } from '../data/catalog';

// Ordem das classes do FoodSeg103. Fundo e "outros ingredientes" são descartados.
export const nomes = [
  '', 'Bala', 'Torta de ovo', 'Batata frita', 'Chocolate', 'Biscoito', 'Pipoca', 'Pudim', 'Sorvete',
  'Queijo ou manteiga', 'Bolo', 'Vinho', 'Milk-shake', 'Café', 'Suco', 'Leite', 'Chá', 'Amêndoa',
  'Feijão vermelho', 'Castanha de caju', 'Cranberry seca', 'Soja', 'Noz', 'Amendoim', 'Ovo', 'Maçã',
  'Tâmara', 'Damasco', 'Abacate', 'Banana', 'Morango', 'Cereja', 'Mirtilo', 'Framboesa', 'Manga',
  'Azeitona', 'Pêssego', 'Limão', 'Pera', 'Figo', 'Abacaxi', 'Uva', 'Kiwi', 'Melão', 'Laranja',
  'Melancia', 'Bife', 'Carne suína', 'Frango ou pato', 'Linguiça', 'Carne frita', 'Cordeiro', 'Molho',
  'Caranguejo', 'Peixe', 'Moluscos', 'Camarão', 'Sopa', 'Pão', 'Milho', 'Hambúrguer', 'Pizza',
  'Pão no vapor', 'Guioza', 'Massa', 'Macarrão', 'Arroz', 'Torta', 'Tofu', 'Berinjela', 'Batata',
  'Alho', 'Couve-flor', 'Tomate', 'Alga kombu', 'Alga', 'Cebolinha', 'Couve chinesa', 'Gengibre',
  'Quiabo', 'Alface', 'Abóbora', 'Pepino', 'Nabo', 'Cenoura', 'Aspargo', 'Broto de bambu', 'Brócolis',
  'Aipo', 'Coentro ou hortelã', 'Ervilha-torta', 'Repolho', 'Broto de feijão', 'Cebola', 'Pimentão',
  'Feijão verde', 'Vagem', 'Cogumelo eryngui', 'Shiitake', 'Enoki', 'Cogumelo ostra', 'Champignon', 'Salada',
];

// A rede não identifica o preparo nem a variedade. O usuário revisa a referência nutricional.
export const referencias: Record<number, string> = {
  4: 'chocolate_meio_amargo', 13: 'cafe_preto', 15: 'leite_integral', 23: 'amendoim_torrado',
  24: 'ovo_coorto', 25: 'maca', 29: 'banana_prata', 30: 'morango', 34: 'manga', 37: 'limao',
  38: 'pera', 40: 'abacaxi', 41: 'uva', 44: 'laranja', 46: 'carne_patinho_grelhada',
  47: 'porco_lombo_grelhado', 48: 'frango_peito_grelhado', 54: 'tilapia_grelhada', 58: 'pao_frances',
  64: 'macarrao_cozido', 65: 'macarrao_cozido', 66: 'arroz_branco_cozido', 68: 'tofu_firme',
  70: 'batata_inglesa_cozida', 73: 'tomate', 80: 'alface', 81: 'abobora_cabotia_cozida',
  84: 'cenoura', 87: 'brocolis',
};

export interface Deteccao {
  id: number;
  nome: string;
  x: number;
  y: number;
  tamanho: number;
}

export function resumirMapa(classe: Uint8Array, peso: Float32Array): Deteccao[] {
  const n = 128 * 128;
  if (classe.length !== n || peso.length !== n) throw Error('Mapa incompatível');
  const grupos = nomes.map(() => ({ soma: 0, qtd: 0, x: 0, y: 0, melhor: -Infinity, ponto: 0 }));
  for (let i=0; i<n; i++) {
    const g = grupos[classe[i]];
    if (!g || !classe[i]) continue;
    g.soma += peso[i];
    g.qtd++;
    g.x += (i%128) * peso[i];
    g.y += (i>>7) * peso[i];
  }
  // Escolha dentro da máscara mesmo quando o centro cai entre duas partes do alimento.
  for (let i=0; i<n; i++) {
    const g = grupos[classe[i]];
    if (!g?.soma) continue;
    const d = Math.hypot(i%128 - g.x/g.soma, (i>>7) - g.y/g.soma);
    const nota = peso[i] - d/64;
    if (nota > g.melhor) { g.melhor = nota; g.ponto = i; }
  }
  return grupos.map((g,id) => ({ ...g, id }))
    .filter(g => g.qtd >= 0.025*n && g.soma/g.qtd >= 0.60)
    .sort((a,b) => b.soma-a.soma).slice(0,6)
    .map(g => ({ id: g.id, nome: nomes[g.id], x: (g.ponto%128 + 0.5)/128,
      y: ((g.ponto>>7) + 0.5)/128, tamanho: Math.min(0.55, Math.max(0.15, Math.sqrt(g.qtd/n)*0.78)) }));
}

export function referencia(d: Deteccao) {
  return FOODS_BY_ID.get(referencias[d.id]);
}

let sequencial = 0;

export function detectar(tela: HTMLCanvasElement, concluir: (resultado: Deteccao[] | null) => void) {
  const entrada = document.createElement('canvas');
  entrada.width = entrada.height = 512;
  const ctx = entrada.getContext('2d')!;
  ctx.drawImage(tela, 0, 0, 512, 512);
  if (window.CapibaAndroid?.identificar) {
    const id = ++sequencial;
    const limite = window.setTimeout(() => { limpar(); concluir(null); }, 45000);
    function limpar() {
      window.clearTimeout(limite);
      window.removeEventListener('capiba:mapa', receber);
    }
    function receber(evento: Event) {
      const resposta = (evento as CustomEvent<{id: number; mapa: string}>).detail;
      if (resposta.id !== id) return;
      limpar();
      const bytes = atob(resposta.mapa);
      const n = 128 * 128;
      if (bytes.length !== 2*n) return concluir(null);
      const classe = new Uint8Array(n), peso = new Float32Array(n);
      for (let i=0; i<n; i++) {
        classe[i] = bytes.charCodeAt(i);
        peso[i] = bytes.charCodeAt(i+n)/255;
      }
      concluir(resumirMapa(classe, peso));
    }
    window.addEventListener('capiba:mapa', receber);
    window.CapibaAndroid.identificar(entrada.toDataURL('image/jpeg', 0.96).split(',')[1], id);
    return limpar;
  }
  const dados = ctx.getImageData(0,0,512,512).data;
  const worker = new Worker(import.meta.env.BASE_URL + 'visao/segmentar.js');
  const timer = window.setTimeout(() => finalizar(null), 45000);
  function parar() {
    window.clearTimeout(timer);
    worker.terminate();
  }
  function finalizar(resultado: Deteccao[] | null) {
    parar();
    concluir(resultado);
  }
  worker.onerror = () => finalizar(null);
  worker.onmessage = ({ data }) => {
    if (data.falha) return finalizar(null);
    finalizar(resumirMapa(data.classe, data.peso));
  };
  worker.postMessage(dados, [dados.buffer]);
  return parar;
}
