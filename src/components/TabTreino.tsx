import { CalendarDays, History } from 'lucide-react';
import { useState } from 'react';
import type { AppState, Workout } from '../types';
import type { CapibaActions } from '../state/useCapiba';
import { addDays, formatarDataBR, hojeISO } from '../domain/dates';
import {
  INTENSIDADE_LABEL,
  diasComTreino,
  resumirTreinos,
  treinosDaSemana,
} from '../domain/exercise';
import { WorkoutEditor, workoutFromDados, type DadosWorkout } from './WorkoutEditor';
import { Modal } from './Modal';

interface Props {
  state: AppState;
  actions: CapibaActions;
  onComerDeVolta: (kcal: number) => void;
}

export function TabTreino({ state, actions, onComerDeVolta }: Props) {
  const hoje = hojeISO();
  const [editando, setEditando] = useState<Workout | null>(null);
  const [criando, setCriando] = useState(false);
  const [dataInicial, setDataInicial] = useState(hoje);

  const semana = treinosDaSemana(state.workouts, hoje);
  const resumo = resumirTreinos(semana);
  const dias = diasComTreino(state.workouts, hoje);
  const objetivo = state.profile?.objetivo;
  const metaMin = objetivo === 'light' ? 0 : state.profile?.metaMinutosSemana ?? 150;
  const pct = metaMin > 0 ? Math.min(100, (resumo.minutosEquivalentes / metaMin) * 100) : 0;
  const recentes = [...state.workouts].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));

  function salvarNovo(dados: DadosWorkout, date: string) {
    const workout = workoutFromDados(dados, date);
    actions.adicionarWorkout(workout);
    setCriando(false);
    if (date === hoje) onComerDeVolta(workout.kcal);
  }

  return (
    <div>
      <div className="header">
        <div>
          <p className="muted small">SUA ROTINA DE MOVIMENTO</p>
          <h1>Treino</h1>
        </div>
      </div>

      <div className="card stack">
        <div className="row-between">
          <h2><CalendarDays size={21} /> Últimos 7 dias</h2>
          <span className="pill">{resumo.quantidade} {resumo.quantidade === 1 ? 'atividade' : 'atividades'}</span>
        </div>
        <div className="row-between small muted">
          <span>{resumo.minutos} min registrados</span>
          <span>{resumo.kcal} kcal estimadas</span>
        </div>
        {metaMin > 0 ? (
          <>
            <div className="bar-track">
              <div className="bar-fill" style={{ width: `${pct}%` }} />
            </div>
            <p className="muted small">
              {resumo.minutosEquivalentes} de {metaMin} min equivalentes (referência OMS: 150 min
              moderados ou 75 intensos por semana).
            </p>
          </>
        ) : (
          <p className="muted small">No Modo Leve, sem meta de minutos — movimento é só cuidado.</p>
        )}
        <div className="progress-grid">
          {dias.map((tem, i) => {
            const d = addDays(hoje, -(6 - i));
            return (
              <div
                key={d}
                className={`progress-day ${tem ? 'ok' : ''}`}
                title={formatarDataBR(d)}
              >
                {formatarDataBR(d).split(' ')[0].slice(0, 2)}
              </div>
            );
          })}
        </div>
        <button className="btn btn-block" onClick={() => { setDataInicial(hoje); setCriando(true); }} type="button">
          ＋ Registrar atividade
        </button>
      </div>

      <div className="card stack" style={{ marginTop: 12 }}>
        <h2><History size={21} /> Histórico</h2>
        {recentes.length === 0 ? (
          <p className="muted small">
            Nenhuma atividade ainda. Caminhada, dança, musculação ou tarefas ativas — tudo conta.
          </p>
        ) : (
          recentes.slice(0, 30).map((w) => (
            <div className="workout-row" key={w.id}>
              <div className="grow">
                <p className="small bold">{w.nome}</p>
                <p className="muted small">
                  {formatarDataBR(w.date)} · {INTENSIDADE_LABEL[w.intensidade]} · {w.duracaoMin} min
                </p>
              </div>
              <div className="row">
                <span className="pill accent">{w.kcal} kcal</span>
                <button className="icon-btn" aria-label={`Editar ${w.nome}`} onClick={() => setEditando(w)}>✎</button>
                <button className="icon-btn" aria-label={`Remover ${w.nome}`} onClick={() => actions.removerWorkout(w.id)}>🗑</button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="notice" style={{ marginTop: 12 }}>
        Movimento é cuidado, não moeda: não precisa “compensar” comida nem se cobrar por dias
        parados. Dor, lesão ou condição cardíaca? Converse com um profissional antes de intensificar.
      </div>

      {criando && (
        <Modal label="Registrar atividade" onFechar={() => setCriando(false)}>
          <WorkoutEditor
            pesoKg={state.profile?.peso_atual_kg ?? 70}
            dataInicial={dataInicial}
            onSalvar={salvarNovo}
            onCancelar={() => setCriando(false)}
          />
        </Modal>
      )}

      {editando && (
        <Modal label="Editar atividade" onFechar={() => setEditando(null)}>
          <WorkoutEditor
            pesoKg={state.profile?.peso_atual_kg ?? 70}
            workout={editando}
            onSalvar={(dados, date) => {
              actions.editarWorkout(editando.id, { ...editando, ...dados, date });
              setEditando(null);
            }}
            onCancelar={() => setEditando(null)}
          />
        </Modal>
      )}
    </div>
  );
}
