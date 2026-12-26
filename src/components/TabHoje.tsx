import { Passos } from './Passos';
import { Apple, ChevronLeft, ChevronRight, Coffee, Droplets, Dumbbell, Moon, Pencil, Plus, Sun, Trash2, type LucideIcon } from 'lucide-react';
import type { CSSProperties } from 'react';
import type { AppState, MealItem, MetaCalculada, TipoRefeicao } from '../types';
import type { CapibaActions } from '../state/useCapiba';
import { addDays, formatarDataBR, hojeISO } from '../domain/dates';
import { somarNutrientes, fmtG, fmtKcal, fmtQuantidade } from '../domain/nutrition';
import { avaliarRevisao } from '../domain/goals';
import { estadoCompanheiro } from '../domain/companion';
import { resumirTreinos, treinosDoDia } from '../domain/exercise';

import { Rotina } from './Rotina';

const TIPOS: { id: TipoRefeicao; label: string; icone: LucideIcon }[] = [
  { id: 'cafe', label: 'Café da manhã', icone: Coffee },
  { id: 'almoco', label: 'Almoço', icone: Sun },
  { id: 'lanche', label: 'Lanche', icone: Apple },
  { id: 'jantar', label: 'Jantar', icone: Moon },
];

interface Props {
  state: AppState;
  actions: CapibaActions;
  meta: MetaCalculada | null;
  data: string;
  onChangeData: (data: string) => void;
  onEditarItem: (mealId: string, item: MealItem) => void;
  onAbrirRegistrar: (tipo?: TipoRefeicao) => void;
  onIrParaCapiba: () => void;
  onIrParaTreino: () => void;
  onComerDeVolta: (kcal: number) => void;
  sincronizado?: boolean;
}

export function TabHoje({
  state,
  actions,
  meta,
  data,
  onChangeData,
  onEditarItem,
  onAbrirRegistrar,
  onIrParaCapiba,
  onIrParaTreino,
  onComerDeVolta,
  sincronizado = false,
}: Props) {
  const mealsDoDia = state.meals.filter((m) => m.date === data);
  const total = somarNutrientes(mealsDoDia.flatMap((m) => m.items.map((i) => i.nutrients)));
  const movimento = resumirTreinos(treinosDoDia(state.workouts, data));
  const agua = state.hydration.find((h) => h.date === data)?.ml ?? 0;
  const metaAgua = state.profile?.metaAguaMl ?? 2000;
  const companheiro = estadoCompanheiro(state, total, meta);
  const { dias, hojeAtivo, semana } = companheiro.sequencia;
  const hoje = hojeISO();
  const objetivo = state.profile?.objetivo;
  const mostrarContador = state.profile?.mostrarContador ?? true;
  const mostrarAgua = state.profile?.mostrarAgua ?? true;
  const revisao = data === hoje ? avaliarRevisao(state.profile!, state.measurements, hoje) : null;

  const pct = meta && meta.kcal > 0 ? Math.min(100, (total.kcal / meta.kcal) * 100) : 0;
  const restante = meta ? meta.kcal - total.kcal : null;
  const excedeu = meta != null && restante! < 0;

  const ROTULO_MACRO: Record<string, string> = {
    proteina: 'Proteína',
    carboidrato: 'Carboidrato',
    gordura: 'Gordura',
    fibra: 'Fibra',
  };

  function barra(valor: number, alvo: number, cls: string) {
    const p = alvo > 0 ? Math.min(100, (valor / alvo) * 100) : 0;
    return (
      <div className="macro-row">
        <div className="macro-label">
          <span>{ROTULO_MACRO[cls] ?? cls}</span>
          <span>
            {fmtG(valor)} <span className="muted">/ {fmtG(alvo)}</span>
          </span>
        </div>
        <div className="bar-track">
          <div className={`bar-fill ${cls}`} style={{ width: `${p}%` }} />
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="header">
        <div>
          <p className="muted small">{data === hoje ? 'Hoje · ' : ''}{formatarDataBR(data)}</p>
          <h1>Olá, {state.profile?.nome}!</h1>
        </div>
        <div className="row" style={{ gap: 4 }}>
          <button
            className="icon-btn"
            aria-label="Dia anterior"
            onClick={() => onChangeData(addDays(data, -1))}
          >
            <ChevronLeft size={21} />
          </button>
          {data !== hoje && (
            <button className="chip" onClick={() => onChangeData(hoje)} type="button">
              Hoje
            </button>
          )}
          <button
            className="icon-btn"
            aria-label="Próximo dia"
            disabled={data >= hoje}
            style={{ opacity: data >= hoje ? 0.3 : 1 }}
            onClick={() => onChangeData(addDays(data, 1))}
          >
            <ChevronRight size={21} />
          </button>
        </div>
      </div>

      {data === hoje && (
        <details className="fogo">
          <summary>
            <span className={hojeAtivo ? 'chama acesa' : 'chama'} aria-hidden="true">🔥</span>
            <span>
              <strong>{dias ? dias === 1 ? '1 dia ativo' : dias + ' dias seguidos' : 'Comece sua sequência'}</strong>
              <small>{hojeAtivo ? 'Hoje já contou!' : mostrarAgua ? 'Registre uma refeição, água ou treino.' : 'Registre uma refeição ou treino.'}</small>
            </span>
            <ChevronRight size={18} />
          </summary>
          <ol aria-label="Últimos sete dias">
            {semana.map(({ dia, ativo }) => (
              <li key={dia} className={ativo ? 'ativo' : ''} aria-label={formatarDataBR(dia) + (ativo ? ', ativo' : ', sem registro')}>
                {dia === hoje ? 'Hoje' : formatarDataBR(dia).slice(0, 3)}
                <span aria-hidden="true">{ativo ? '✓' : '·'}</span>
              </li>
            ))}
          </ol>
          <p className="small">Um registro por dia já acende a chama. Se passar um dia inteiro sem registrar, a sequência recomeça no próximo registro.</p>
        </details>
      )}

      {revisao && (
        <div className="card stack" style={{ marginBottom: 12, background: 'var(--accent-soft)', borderColor: 'transparent' }}>
          <p className="small bold">🐾 Hora de revisar</p>
          <p className="small">{revisao.mensagem}</p>
          <div className="row">
            <button className="btn btn-sm btn-secondary" onClick={onIrParaCapiba} type="button">
              Ver objetivo
            </button>
            <button
              className="btn btn-sm"
              onClick={() =>
                actions.atualizarPerfil({ revisaoEm: addDays(hoje, 28) })
              }
              type="button"
            >
              Revisão feita
            </button>
          </div>
        </div>
      )}

      <div className="card nutrition-summary">
        {mostrarContador ? (
          <div className="ring-wrap">
            <div
              className={`ring ${excedeu && objetivo !== 'gain' ? 'over' : ''}`}
              style={{ '--pct': `${pct}%` } as CSSProperties}
            >
              <div className="ring-inner">
                <span className="ring-big">{fmtKcal(total.kcal)}</span>
                <span className="ring-label">
                  {meta ? `de ${fmtKcal(meta.kcal)}` : 'registradas hoje'}
                </span>
              </div>
            </div>
            {meta && restante != null && (
              <span className="muted small">
                {restante >= 0
                  ? objetivo === 'gain'
                    ? `faltam ${fmtKcal(restante)} para a meta`
                    : `restam ${fmtKcal(restante)}`
                  : `${fmtKcal(Math.abs(restante))} acima da meta — sem culpa, amanhã é novo dia`}
              </span>
            )}
          </div>
        ) : (
          <div className="center">
            <h2>Seu dia</h2>
            <p className="muted small">Contador oculto por escolha sua</p>
          </div>
        )}

        {meta && (
          <div className="macros">
            {barra(total.proteina_g, meta.proteina_g, 'proteina')}
            {barra(total.carboidrato_g, meta.carboidrato_g, 'carboidrato')}
            {barra(total.gordura_g, meta.gordura_g, 'gordura')}
            {barra(total.fibra_g, meta.fibra_g, 'fibra')}
          </div>
        )}
      </div>

      <button className="btn btn-block add-meal" onClick={() => onAbrirRegistrar()} type="button">
        <Plus size={21} /> Registrar refeição
      </button>
      {state.profile && data === hoje && (
        <Rotina perfil={state.profile} salvar={actions.atualizarPerfil} />
      )}
      {data === hoje && <Passos />}
      {mostrarAgua && (
        <div className="card row-between water">
          <div>
            <h3><Droplets size={19} /> Água</h3>
            <p className="muted small">
              {agua} / {metaAgua} ml
            </p>
          </div>
          <div className="row" style={{ gap: 6 }}>
            <button className="chip" title="Retirar 250 ml" onClick={() => actions.ajustarAgua(data, -250)} type="button">
              −250
            </button>
            <button
              className="chip active"
              onClick={() => actions.ajustarAgua(data, 250)}
              type="button"
            >
              +250
            </button>
            <button className="chip" onClick={() => actions.ajustarAgua(data, 500)} type="button">
              +500
            </button>
          </div>
          {metaAgua > 0 && <progress aria-label="Água consumida" value={Math.min(agua, metaAgua)} max={metaAgua} />}
        </div>
      )}

      <div className="card stack" style={{ marginTop: 12 }}>
        <div className="row-between">
          <div>
            <h3><Dumbbell size={19} /> Movimento</h3>
            <p className="muted small" style={{ marginTop: 2 }}>
              {movimento.quantidade === 0
                ? 'Nenhuma atividade registrada neste dia'
                : `${movimento.quantidade} ${movimento.quantidade === 1 ? 'atividade' : 'atividades'} · ${movimento.minutos} min · ${movimento.kcal} kcal`}
            </p>
          </div>
          <button className="btn btn-sm btn-secondary" onClick={onIrParaTreino} type="button">
            Treino
          </button>
        </div>
        {movimento.kcal > 0 && objetivo !== 'light' && (
          <button
            className="btn btn-sm btn-ghost"
            onClick={() => onComerDeVolta(movimento.kcal)}
            type="button"
          >
            🍎 Comer de volta (opcional)
          </button>
        )}
      </div>

      <div className="companion" style={{ marginTop: 12 }}>
        <div className="avatar" aria-hidden="true">
          🦫
        </div>
        <div>
          <p className="small bold">Capiba · nível {companheiro.nivel}</p>
          <p className="small" style={{ marginTop: 3 }}>
            {companheiro.humor}
          </p>
        </div>
      </div>

      <div className="card stack" style={{ marginTop: 12 }}>
        <div className="row-between">
          <h2>Refeições</h2>
          <span className="muted small">{mealsDoDia.reduce((a, m) => a + m.items.length, 0)} itens</span>
        </div>

        {TIPOS.map((tipo) => {
          const grupo = mealsDoDia.filter((m) => m.tipo === tipo.id);
          const itens = grupo.flatMap(meal => meal.items.map(item => ({ meal, item })));
          const kcal = somarNutrientes(itens.map(({ item }) => item.nutrients)).kcal;
          return (
            <div className="meal-block" key={tipo.id}>
              <div className="meal-head">
                <div className="row" style={{ gap: 6 }}>
                  <tipo.icone size={20} />
                  <h3>{tipo.label}</h3>
                </div>
                <div className="row" style={{ gap: 4 }}>
                  {kcal > 0 && <span className="muted small bold">{fmtKcal(kcal)}</span>}
                  <button
                    className="icon-btn"
                    aria-label={`Adicionar em ${tipo.label}`}
                    onClick={() => onAbrirRegistrar(tipo.id)}
                  >
                    ＋
                  </button>
                </div>
              </div>
              {itens.map(({ meal, item }) => (
                <div className="meal-item" key={item.id}>
                  <div className="grow">
                    <p className="small bold">{item.nome}</p>
                    <p className="muted small">
                      {fmtQuantidade(item.quantidade)} {item.unidade} · {fmtKcal(item.nutrients.kcal)}
                    </p>
                  </div>
                  <div className="row" style={{ gap: 2 }}>
                    <button
                      className="icon-btn"
                      aria-label={`Editar ${item.nome}`}
                      onClick={() => onEditarItem(meal.id, item)}
                    ><Pencil size={18} /></button>
                    <button
                      className="icon-btn"
                      aria-label={`Remover ${item.nome}`}
                      onClick={() => actions.removerItem(meal.id, item.id)}
                    ><Trash2 size={18} /></button>
                  </div>
                </div>
              ))}
              {!itens.length && (
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => onAbrirRegistrar(tipo.id)}
                  type="button"
                >
                  + Registrar {tipo.label.toLowerCase()}
                </button>
              )}
            </div>
          );
        })}
      </div>

      <p className="muted small center" style={{ marginTop: 8 }}>
        {sincronizado
          ? 'Seus dados ficam neste dispositivo e são sincronizados com sua conta.'
          : 'Confira o estado da sincronização em Capiba.'}
      </p>
    </div>
  );
}
