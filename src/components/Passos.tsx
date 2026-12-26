import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Footprints } from 'lucide-react';
import { hojeISO } from '../domain/dates';

let contador = 0;
export function usePassos(usuario: string, dia: string) {
  const chave = 'capiba.passos.' + usuario;
  const [ativo, ativar] = useState(() => localStorage.getItem(chave) === 'sim');
  const [meta, definir] = useState(() => Number(localStorage.getItem(chave + '.meta')) || 0);
  const [estado, mudar] = useState({ dia: '', valor: '' });
  const pedido = useRef(0);
  function consultar(solicitar = false) {
    if (document.hidden || !window.CapibaAndroid?.passos) return;
    pedido.current = ++contador;
    window.CapibaAndroid.passos(solicitar, pedido.current);
  }
  useEffect(() => {
    if (!window.CapibaAndroid?.passos) return;
    function receber(evento: Event) {
      const dados = (evento as CustomEvent<{pedido: number; valor: string}>).detail;
      if (dados.pedido !== pedido.current || hojeISO() !== dia) return;
      mudar({ dia, valor: dados.valor });
      if (/^\d+$/.test(dados.valor) || dados.valor === 'vazio') {
        localStorage.setItem(chave, 'sim');
        ativar(true);
      }
    }
    function atualizar() { if (ativo) consultar(); }
    window.addEventListener('capiba:passos', receber);
    document.addEventListener('visibilitychange', atualizar);
    atualizar();
    const timer = window.setInterval(atualizar, 60000);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('capiba:passos', receber);
      document.removeEventListener('visibilitychange', atualizar);
    };
  }, [ativo, chave, dia]);
  function desconectar() {
    pedido.current = 0;
    ativar(false);
    mudar({ dia: '', valor: '' });
    localStorage.removeItem(chave);
  }
  function salvarMeta(n: number) {
    const nova = Math.max(0, Math.min(99999, Math.floor(n || 0)));
    definir(nova);
    localStorage.setItem(chave + '.meta', String(nova));
  }
  const valor = estado.dia === dia ? estado.valor : '';
  const total = /^\d+$/.test(valor) ? Number(valor) : null;
  return { ativo, valor, total, meta, salvarMeta, consultar, desconectar };
}
export const ContextoPassos = createContext<ReturnType<typeof usePassos> | null>(null);

export function Passos() {
  const p = useContext(ContextoPassos);
  if (!p || !window.CapibaAndroid?.passos) return null;
  return <section className="card stack passos" aria-label="Passos de hoje">
    <div className="row-between">
      <h3><Footprints size={19} /> Passos</h3>
      {p.total != null && <strong>{p.total.toLocaleString('pt-BR')}{p.meta > 0 && ' de ' + p.meta.toLocaleString('pt-BR')}</strong>}
    </div>
    {p.meta > 0 && p.total != null && <progress aria-label="Passos de hoje" max={p.meta} value={Math.min(p.meta, p.total)} />}
    <p className="small muted" role="status">
      {p.valor === 'indisponivel' ? 'A integração do Capiba requer Android 14 ou superior com Health Connect.'
        : p.valor === 'negado' ? 'Permita a leitura de passos para o Capiba no Health Connect.'
        : p.valor === 'erro' ? 'Não foi possível consultar o Health Connect. Tente novamente.'
        : p.valor === 'vazio' ? 'Sem registros hoje. Confira se o celular ou um app conectado envia passos ao Health Connect.'
        : p.ativo ? 'Health Connect · Atualizado enquanto o Capiba está aberto.'
        : 'Conecte o Health Connect para ler os passos de hoje. O total fica apenas neste aparelho.'}
    </p>
    {p.ativo && <div className="field"><label htmlFor="metaPassos">Meta diária de passos (opcional)</label>
      <input id="metaPassos" type="number" inputMode="numeric" min="0" max="99999" placeholder="Sem meta"
        value={p.meta || ''} onChange={e => p.salvarMeta(Number(e.target.value))} /></div>}
    <div className="row wrap">
      {p.valor !== 'indisponivel' && <button className="chip" type="button" onClick={() => p.consultar(true)}>
        {p.ativo ? 'Atualizar passos' : 'Conectar Health Connect'}</button>}
      {['negado', 'vazio', 'erro'].includes(p.valor) && <button className="chip" type="button"
        onClick={() => window.CapibaAndroid?.ajustesPassos?.()}>Abrir Health Connect</button>}
      {p.ativo && <button className="chip" type="button" onClick={p.desconectar}>Desconectar</button>}
    </div>
  </section>;
}
