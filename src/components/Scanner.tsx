import { detectar, referencia, type Deteccao } from '../vision/rede';
import { Camera, ImagePlus, ScanLine, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { buscarFoods, FOODS_BY_ID } from '../data/catalog';
import { descrever, lerExemplos, reconhecer, type Exemplo } from '../vision/analyzer';
import type { Food } from '../types';

export interface Leitura {
  vetor?: number[];
  habitual?: number;
  maisItens?: boolean;
}
interface Props {
  usuario: string;
  revisao: number;
  aoEscolher: (food: Food, leitura: Leitura) => void;
  aoFechar: () => void;
}

export function Scanner({ usuario, revisao, aoEscolher, aoFechar }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const arquivo = useRef<HTMLInputElement>(null);
  const imagem = useRef<HTMLCanvasElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const cancelar = useRef<(() => void) | null>(null);
  const [rede, definirRede] = useState<'analisando' | 'pronta' | 'falhou'>('pronta');
  const [itens, listar] = useState<Deteccao[]>([]);
  const escolhido = useRef<number | null>(null);
  const tarefa = useRef(0);
  const [foto, mostrar] = useState(false);
  const [camera, filmar] = useState(false);
  const [aviso, avisar] = useState('');
  const [busca, buscar] = useState('');
  const [alternativas, sugerir] = useState<ReturnType<typeof reconhecer>>([]);
  const [base, definir] = useState<Exemplo[] | null>(() => {
    try { return lerExemplos(usuario); } catch { return null; }
  });
  useEffect(() => {
    if (!revisao) return;
    try { definir(lerExemplos(usuario)); } catch { definir(null); }
    buscar('');
    const salvo = escolhido.current;
    listar(anteriores => anteriores.filter(i => i.id !== salvo));
    escolhido.current = null;
    sugerir([]);
  }, [revisao, usuario]);
  const resultados = busca.trim() ? buscarFoods(busca) : [];
  function parar() {
    cancelar.current?.();
    cancelar.current = null;
    tarefa.current++;
    stream.current?.getTracks().forEach(t => t.stop());
    stream.current = null;
  }
  useEffect(() => {
    function ocultar() { if (document.hidden && stream.current) { parar(); filmar(false); } }
    document.addEventListener('visibilitychange', ocultar);
    return () => { parar(); document.removeEventListener('visibilitychange', ocultar); };
  }, []);
  async function abrirCamera() {
    parar();
    avisar('');
    mostrar(false);
    filmar(true);
    const id = tarefa.current;
    try {
      const nova = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      if (id !== tarefa.current || !video.current) {
        nova.getTracks().forEach(t => t.stop());
        return;
      }
      stream.current = nova;
      video.current.srcObject = nova;
      await video.current.play();
    } catch {
      if (id !== tarefa.current) return;
      parar();
      filmar(false);
      avisar('Câmera indisponível. Confira a permissão ou escolha uma foto da galeria.');
    }
  }
  // A rede vê a foto inteira. O histórico pessoal associa cada exemplo ao alimento detectado.
  function assinatura(item?: Deteccao) {
    const tela = imagem.current!;
    const amostra = document.createElement('canvas');
    amostra.width = amostra.height = 64;
    const ctx = amostra.getContext('2d')!;
    if (item) {
      const lado = Math.min(tela.width, tela.height) * item.tamanho;
      const x = Math.max(0, Math.min(tela.width-lado, item.x*tela.width-lado/2));
      const y = Math.max(0, Math.min(tela.height-lado, item.y*tela.height-lado/2));
      ctx.drawImage(tela, x, y, lado, lado, 0, 0, 64, 64);
    } else ctx.drawImage(tela, 0, 0, 64, 64);
    return descrever(ctx.getImageData(0,0,64,64).data);
  }
  function exibir(fonte: CanvasImageSource, w: number, h: number) {
    if (!w || !h) return;
    const tela = imagem.current!;
    const escala = Math.min(1, 1080/Math.max(w,h));
    tela.width = Math.max(1, Math.round(w*escala));
    tela.height = Math.max(1, Math.round(h*escala));
    tela.getContext('2d')!.drawImage(fonte, 0, 0, tela.width, tela.height);
    parar();
    filmar(false);
    mostrar(true);
    avisar('');
    listar([]);
    sugerir([]);
    escolhido.current = null;
    buscar('');
    definirRede('analisando');
    const id = tarefa.current;
    function receber(resultado: Deteccao[] | null) {
      if (id !== tarefa.current) return;
      definirRede(resultado ? 'pronta' : 'falhou');
      listar(resultado ?? []);
      if (!resultado?.length && base) sugerir(reconhecer(base, assinatura()));
    }
    try { cancelar.current = detectar(tela, receber); }
    catch { receber(null); }
  }
  async function carregar(file: File) {
    parar();
    filmar(false);
    mostrar(false);
    const id = tarefa.current;
    avisar('Abrindo a imagem…');
    if (file.size > 20*1024*1024 || !/^image\/(jpeg|png|webp)$/i.test(file.type)) {
      avisar('Use uma imagem JPG, PNG ou WebP de até 20 MB.');
      return;
    }
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      if (id === tarefa.current) exibir(img, img.naturalWidth, img.naturalHeight);
    } catch { if (id === tarefa.current) avisar('Não foi possível ler essa foto. Tente outra.'); }
    finally { URL.revokeObjectURL(url); }
  }
  function escolher(food: Food, item?: Deteccao) {
    escolhido.current = item?.id ?? null;
    const vetor = base && (item || !itens.length) ? assinatura(item) : undefined;
    const habitual = vetor ? reconhecer(base ?? [], vetor).find(s => s.foodId === food.id)?.habitual : undefined;
    aoEscolher(food, { vetor, habitual, maisItens: itens.some(i => i.id !== item?.id && !!referencia(i)) });
  }
  return <section className="card stack visor" aria-label="Reconhecimento por foto">
    <div className="row-between">
      <h3><ScanLine size={20}/> Capiba Visão</h3>
      <button type="button" className="icon-btn" aria-label="Fechar câmera e foto" onClick={aoFechar}><X/></button>
    </div>
    <p className="small muted">Fotografe o prato inteiro. O Capiba identifica os alimentos no aparelho e você confere as porções.</p>
    <div className="row wrap">
      <button type="button" className="chip" onClick={abrirCamera}><Camera size={16}/> Câmera</button>
      <button type="button" className="chip" onClick={() => arquivo.current?.click()}><ImagePlus size={16}/> Galeria</button>
      <input hidden ref={arquivo} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Escolher foto"
        onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void carregar(f); }}/>
    </div>
    <video ref={video} muted playsInline hidden={!camera} />
    {camera && <button type="button" className="btn" onClick={() => {
      const v = video.current!;
      exibir(v, v.videoWidth, v.videoHeight);
    }}>Fotografar</button>}
    {aviso && <p role="alert">{aviso}</p>}
    <canvas className="foto-prato" ref={imagem} hidden={!foto} aria-label="Foto da refeição" />
    {foto && <>
      {rede === 'analisando' ? <p role="status" className="notice info">Analisando os alimentos do prato…</p> : <>
      {itens.length > 0 ? <div className="stack detectados">
        <strong role="status">Sugestões da foto</strong>
        {itens.map(item => {
          const food = referencia(item);
          return food ? <button type="button" className="food-row" key={item.id} onClick={() => escolher(food, item)}>
            <span><b>{item.nome}</b><small>{food.nome}</small></span>
            <span>Revisar</span>
          </button> : <p key={item.id}>{item.nome} · Sem referência no catálogo</p>;
        })}
        <p className="small muted">Confira o preparo sugerido. A foto não distingue todos os cortes e variedades.</p>
      </div> : <p role="status" className="small">{rede === 'falhou'
        ? 'A rede não carregou. Tente outra vez ou use o catálogo.'
        : revisao ? 'Você pode incluir mais alimentos pelo catálogo.' : 'Sem identificação segura. Tente uma foto mais próxima e bem iluminada.'}</p>}
      {alternativas.length > 0 && <>
        <strong>Dos seus exemplos</strong>
        <div className="row wrap">{alternativas.map(s => {
          const f = FOODS_BY_ID.get(s.foodId)!;
          return <button type="button" className="chip active" key={s.foodId} onClick={() => escolher(f)}>{f.nome}</button>;
        })}</div>
      </>}
      <input type="search" placeholder="Corrigir ou adicionar pelo catálogo" aria-label="Identificar alimento na foto"
        value={busca} onChange={e => buscar(e.target.value)}/>
      {busca.trim() && <div className="resultados-foto">
        {resultados.map(f => <button type="button" key={f.id} className="food-row" onClick={() => escolher(f, itens.length === 1 ? itens[0] : undefined)}>{f.nome}</button>)}
        {!resultados.length && <p>Nenhum alimento encontrado. Tente outro nome.</p>}
      </div>}
      </>}
    </>}
    {!base && <p role="alert">Não foi possível ler o modelo. O aprendizado está pausado.</p>}
  </section>;
}
