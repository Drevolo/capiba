import { ContextoPassos, type usePassos } from './Passos';
import { useContext, useEffect, useState } from 'react';
import { LayoutGrid } from 'lucide-react';
import { hojeISO } from '../domain/dates';
import { calcularMeta } from '../domain/goals';
import { resumirTreinos, treinosDoDia } from '../domain/exercise';
import { somarNutrientes } from '../domain/nutrition';
import { sequenciaAtiva } from '../domain/companion';
import type { AppState } from '../types';

interface Config { campos: string[]; escuro: boolean; circular: boolean }
interface Indicador { nome: string; valor: string; unidade: string; meta?: number; passos?: boolean }
const chave = (usuario: string) => 'capiba.widget.v1.' + usuario;

function ler(usuario: string): Config {
  try {
    const valor = JSON.parse(localStorage.getItem(chave(usuario)) || 'null');
    if (Array.isArray(valor?.campos)) {
      const campos = valor.campos.filter((id: unknown): id is string => typeof id === 'string') as string[];
      return { campos: [...new Set(campos)], escuro: valor.escuro === true, circular: valor.circular === true };
    }
  } catch { /* Se a preferência estiver indisponível, ocultar o resumo. */ }
  return { campos: [], escuro: false, circular: false };
}

type Leitura = Pick<ReturnType<typeof usePassos>, 'ativo' | 'total' | 'meta'>;
export function indicadores(state: AppState, dia: string, passos?: Leitura | null) {
  const p = state.profile;
  const opcoes: Record<string, Indicador> = {};
  if (!p?.onboarded) return opcoes;
  const refeicoes = state.meals.filter(m => m.date === dia && m.items.length);
  const treino = resumirTreinos(treinosDoDia(state.workouts, dia));
  const meta = calcularMeta(p, treino.kcal);
  const total = somarNutrientes(refeicoes.flatMap(m => m.items.map(i => i.nutrients)));
  function valor(nome: string, qtd: number, unidade: string, alvo?: number) {
    return { nome, valor: String(Math.round(qtd)), unidade, meta: alvo && alvo > 0 ? Math.round(alvo) : undefined };
  }
  if (p.mostrarAgua) {
    opcoes.agua = valor('Água', state.hydration.find(h => h.date === dia)?.ml ?? 0, 'ml', p.metaAguaMl);
  }
  if (meta && p.mostrarContador) {
    opcoes.kcal = valor('Calorias', total.kcal, 'kcal', meta.kcal);
    opcoes.proteina = valor('Proteína', total.proteina_g, 'g', meta.proteina_g);
    opcoes.carbo = valor('Carboidrato', total.carboidrato_g, 'g', meta.carboidrato_g);
    opcoes.gordura = valor('Gordura', total.gordura_g, 'g', meta.gordura_g);
    opcoes.fibra = valor('Fibra', total.fibra_g, 'g', meta.fibra_g);
  }
  if (passos?.ativo) opcoes.passos = {
    nome: 'Passos', valor: passos.total == null ? '—' : String(passos.total),
    unidade: '', meta: passos.meta || undefined, passos: true,
  };
  opcoes.refeicoes = valor('Refeições', refeicoes.length, refeicoes.length === 1 ? 'registrada' : 'registradas');
  opcoes.treino = valor('Treino', treino.minutos, 'min');
  opcoes.habitos = valor('Hábitos', p.habitos?.dia === dia ? p.habitos.feitos.length : 0, 'concluídos');
  return opcoes;
}

function resumoSequencia(state: AppState, dia: string) {
  const { dias, hojeAtivo } = sequenciaAtiva(state, dia);
  return { dias, hojeAtivo };
}

export function useResumoWidget(state: AppState, usuario: string, { ativo, total, meta }: Leitura) {
  useEffect(() => {
    const app = window.CapibaAndroid;
    if (!usuario || !app?.resumo) return;
    function enviar() {
      const dia = hojeISO();
      const config = ler(usuario);
      const opcoes = indicadores(state, dia, { ativo, total, meta });
      const itens = config.campos.filter(id => Object.keys(opcoes).includes(id)).map(id => opcoes[id]);
      app?.resumo?.(state.profile?.onboarded ? JSON.stringify({ dia, escuro: config.escuro, circular: config.circular, itens, ...resumoSequencia(state, dia) }) : '');
    }
    let timer: number;
    function atualizarDia() {
      window.clearTimeout(timer);
      enviar();
      const proximo = new Date();
      proximo.setHours(24, 0, 0, 0);
      timer = window.setTimeout(atualizarDia, proximo.getTime() - Date.now() + 100);
    }
    atualizarDia();
    window.addEventListener('capiba:widget', enviar);
    document.addEventListener('visibilitychange', atualizarDia);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('capiba:widget', enviar);
      document.removeEventListener('visibilitychange', atualizarDia);
    };
  }, [state, usuario, ativo, total, meta]);
}

export function Widget({ state, usuario }: { state: AppState; usuario: string }) {
  const [config, definir] = useState(() => ler(usuario));
  const [limite, simular] = useState(3);
  const [aviso, informar] = useState('');
  const dia = hojeISO();
  const { dias } = resumoSequencia(state, dia);
  const opcoes = indicadores(state, dia, useContext(ContextoPassos));
  const campos = config.campos.filter(id => Object.keys(opcoes).includes(id));
  function mudar(nova: Config) {
    definir(nova);
    informar('');
  }
  function salvar() {
    try {
      localStorage.setItem(chave(usuario), JSON.stringify({ ...config, campos }));
      window.dispatchEvent(new Event('capiba:widget'));
      informar('Resumo salvo para a tela inicial.');
      return true;
    } catch { informar('Não foi possível salvar. Verifique o espaço no celular.'); }
  }
  return <section className="card stack celular" aria-label="Widget do Capiba">
    <h3><LayoutGrid size={19} /> Widget do Capiba</h3>
    <p className="small muted">A sequência aparece sempre abaixo da data. Escolha os outros indicadores em ordem de prioridade. Ao esticar o widget na tela inicial, aparecem mais itens na ordem escolhida.</p>
    <div className="row wrap" role="group" aria-label="Formato do widget">
      {['Valor e meta', 'Progresso circular'].map((texto, i) => <button type="button" key={texto}
        aria-pressed={config.circular === Boolean(i)} className={'chip' + (config.circular === Boolean(i) ? ' active' : '')}
        onClick={() => mudar({ ...config, circular: Boolean(i) })}>{texto}</button>)}
    </div>
    <p className="small muted">O círculo mostra a porcentagem da meta e o número no centro mostra o valor atual. Itens sem meta diária ficam em texto.</p>
    <div className="row wrap" role="group" aria-label="Simular espaço disponível">
      {[1, 3, 6, 10].map(n => <button type="button" key={n}
        aria-pressed={limite === n} className={'chip' + (limite === n ? ' active' : '')}
        onClick={() => simular(n)}>{n === 1 ? '1 item' : n + ' itens'}</button>)}
    </div>
    <div className={'amostra-widget' + (config.escuro ? ' escuro' : '') + (limite === 1 ? ' mini' : '')}>
      <div aria-label="Capiba">
        <span>{dia.slice(8)}/{dia.slice(5, 7)}</span>
        <strong aria-label={`Sequência de ${dias} ${dias === 1 ? 'dia' : 'dias'}`}>🔥 {dias}</strong>
      </div>
      {campos.length > 0 && <div>{campos.slice(0, limite).map(id => {
        const { nome, valor, unidade, meta } = opcoes[id];
        const fracao = meta && valor !== '—' ? Math.min(1, Number(valor) / meta) : null;
        return <div key={id}>
          <span>{nome}</span>
          {config.circular && fracao != null
            ? <strong className="anel-widget" style={{ background: `conic-gradient(currentColor ${fracao * 360}deg, #86a99844 0)` }}>
              <span>{valor}</span></strong>
            : <strong>{valor} {unidade}</strong>}
          {meta && <span>de {meta} {unidade}</span>}
        </div>;
      })}</div>}
    </div>
    <p className="small muted">Prévia de {Math.min(limite, campos.length)} de {campos.length} selecionados. Os dados ficam visíveis na tela inicial.</p>
    <div className="row wrap">
      {Object.entries(opcoes).map(([id, item]) => {
        const ativo = campos.includes(id);
        return <button type="button" className={'chip' + (ativo ? ' active' : '')} key={id}
          aria-label={item.nome} aria-pressed={ativo}
          onClick={() => mudar({ ...config, campos: ativo ? campos.filter(c => c !== id) : [...campos, id] })}>
          {ativo && <span aria-hidden="true">{campos.indexOf(id) + 1} · </span>}{item.nome}
        </button>;
      })}
    </div>
    {window.CapibaAndroid?.passos && <p className="small muted">{opcoes.passos
      ? 'Passos mostra a última leitura do Health Connect feita com o Capiba aberto.'
      : 'Para incluir passos, conecte o Health Connect na aba Hoje.'}</p>}
    <label><input type="checkbox" checked={config.escuro} onChange={e => mudar({ ...config, campos, escuro: e.target.checked })} />Tema escuro no widget</label>
    <button className="btn" type="button" onClick={salvar}>Salvar resumo</button>
    {aviso && <p className="small" role="status">{aviso}</p>}
    <button className="btn btn-secondary" type="button" onClick={() => { if (salvar()) window.CapibaAndroid?.widget(); }}>Adicionar widget</button>
  </section>;
}
