import { FOODS_BY_ID } from '../data/catalog';

// k-NN incremental. Cada exemplo representa uma região confirmada, nunca uma foto.
export type Exemplo = { vetor: number[]; foodId: string; quantidadeBase: number };
const dimensoes = 64;
const limite = 600;
const chave = (usuario: string) => 'capiba.visao.v1.' + usuario;

// Histogramas de matiz/saturação, brilho e contraste local. A região central
// recebe peso maior para reduzir interferência da borda do prato.
export function descrever(rgba: Uint8ClampedArray, lado = 64): number[] {
  if (lado < 4 || rgba.length !== lado * lado * 4) throw Error('Recorte inválido.');
  const hist = Array<number>(dimensoes).fill(0);
  const luz = new Float32Array(lado * lado);
  let soma = 0;
  for (let i = 0; i < luz.length; i++) {
    const r = rgba[4*i], g = rgba[4*i+1], b = rgba[4*i+2];
    luz[i] = 0.299*r + 0.587*g + 0.114*b;
    const x = ((i % lado) + 0.5) * 2 / lado - 1;
    const y = (Math.floor(i / lado) + 0.5) * 2 / lado - 1;
    const peso = Math.max(0, 1 - x*x - y*y);
    if (!peso) continue;
    soma += peso;
    const max = Math.max(r,g,b), delta = max - Math.min(r,g,b);
    const sat = delta / (max || 1);
    const matiz = !delta ? 0 : max === r ? (g-b)/delta : max === g ? 2+(b-r)/delta : 4+(r-g)/delta;
    const h = ((matiz + 6) % 6) * 3;
    const forte = Math.min(1, Math.max(0, (sat - 0.32) / 0.32));
    const cor = Math.min(1, Math.max(0, (sat - 0.06) * 5));
    // Distribui entre faixas adjacentes para suavizar pequenas mudanças de iluminação.
    for (const base of [0, 18]) {
      const parcela = peso * cor * (base ? forte : 1-forte);
      hist[base + Math.floor(h)] += parcela * (1 - h % 1);
      hist[base + (Math.floor(h)+1)%18] += parcela * (h % 1);
    }
    for (const base of [36, 40]) {
      const pos = luz[i] / 255 * (base === 36 ? 3 : 15);
      const parcela = peso * (base === 36 ? 1-cor : 1);
      hist[base + Math.floor(pos)] += parcela * (1 - pos % 1);
      hist[base + Math.ceil(pos)] += parcela * (pos % 1);
    }
    const contraste = Math.abs(luz[i]-luz[i%lado ? i-1 : i]) + Math.abs(luz[i]-luz[i>=lado ? i-lado : i]);
    hist[56 + Math.min(7, Math.floor(Math.log2(1+contraste)))] += peso;
  }
  return hist.map(n => Math.round(255 * Math.sqrt(n / soma)));
}

function distancia(a: number[], b: number[]) {
  let soma = 0;
  for (let i=0; i<dimensoes; i++) {
    soma += (i<40 ? 0.55 : i<56 ? 0.25 : 0.20) * (a[i]-b[i])**2;
  }
  return Math.sqrt(soma / (2 * 255**2));
}

export function reconhecer(base: Exemplo[], vetor: number[]) {
  const vizinhos = base.map(e => ({ ...e, d: distancia(e.vetor, vetor) }))
    .filter(e => e.d < 0.46).sort((a,b) => a.d-b.d).slice(0, 7);
  const grupos = new Map<string, { foodId: string; voto: number; porcoes: number[] }>();
  for (const v of vizinhos) {
    const grupo = grupos.get(v.foodId) ?? { foodId: v.foodId, voto: 0, porcoes: [] as number[] };
    grupo.voto += 1 / (0.01 + v.d*v.d);
    grupo.porcoes.push(v.quantidadeBase);
    grupos.set(v.foodId, grupo);
  }
  return [...grupos.values()].sort((a,b) => b.voto-a.voto).slice(0,3).map(g => {
    const p = g.porcoes.sort((a,b) => a-b);
    const mediana = (p[Math.floor((p.length-1)/2)] + p[Math.floor(p.length/2)]) / 2;
    return { foodId: g.foodId, habitual: p.length >= 3 ? Math.round(mediana*100)/100 : undefined };
  });
}

function valido(e: Exemplo) {
  return e && FOODS_BY_ID.has(e.foodId) && Number.isFinite(e.quantidadeBase) &&
    e.quantidadeBase > 0 && e.quantidadeBase <= 100000 && Array.isArray(e.vetor) &&
    e.vetor.length === dimensoes && e.vetor.every(n => Number.isInteger(n) && n>=0 && n<=255);
}

export function lerExemplos(usuario: string): Exemplo[] {
  if (!usuario) throw Error('Conta ausente.');
  const dados = JSON.parse(localStorage.getItem(chave(usuario)) ?? '[]');
  if (!Array.isArray(dados) || dados.length > limite || !dados.every(valido)) throw Error('Modelo inválido.');
  return dados;
}

export function ensinar(usuario: string, exemplo: Exemplo) {
  if (!valido(exemplo)) throw Error('Exemplo inválido.');
  // Uma correção da mesma região substitui o rótulo anterior.
  const base = lerExemplos(usuario).filter(e => distancia(e.vetor, exemplo.vetor) > 0);
  base.push(exemplo);
  localStorage.setItem(chave(usuario), JSON.stringify(base.slice(-limite)));
}

export function apagarExemplos(usuario: string) {
  localStorage.removeItem(chave(usuario));
}
