import { Scale, CalendarCheck, Dumbbell, Target } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { AppState, MetaCalculada } from '../types';
import type { CapibaActions } from '../state/useCapiba';
import { addDays, formatarDataBR, hojeISO, mediaMovel7, ultimoPeso } from '../domain/dates';
import { resumirTreinos, treinosDaSemana, treinosDoDia } from '../domain/exercise';

interface Props {
  state: AppState;
  actions: CapibaActions;
  meta: MetaCalculada | null;
}

function GraficoPeso({ state }: { state: AppState }) {
  const pontos = useMemo(() => {
    const inicio = addDays(hojeISO(), -45);
    return [...state.measurements]
      .filter((m) => m.date >= inicio)
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [state.measurements]);

  if (pontos.length === 0) {
    return <p className="muted small">Registre seu peso para ver a tendência.</p>;
  }

  const W = 320;
  const H = 120;
  const pad = 12;
  const pesos = pontos.map((p) => p.peso_kg);
  const min = Math.min(...pesos) - 0.6;
  const max = Math.max(...pesos) + 0.6;
  const span = Math.max(max - min, 1);
  const x = (i: number) => pad + (i / Math.max(pontos.length - 1, 1)) * (W - pad * 2);
  const y = (v: number) => H - pad - ((v - min) / span) * (H - pad * 2);

  const linhaPesos = pontos.map((p, i) => `${x(i)},${y(p.peso_kg)}`).join(' ');
  const medias = pontos.map((p, i) => ({ i, media: mediaMovel7(pontos, p.date) }));
  const linhaMedia = medias
    .filter((m): m is { i: number; media: number } => m.media != null)
    .map((m) => `${x(m.i)},${y(m.media)}`)
    .join(' ');

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Gráfico de peso">
      <line x1={pad} y1={H - pad} x2={W - pad} y2={H - pad} stroke="var(--border)" />
      {linhaMedia && (
        <polyline
          points={linhaMedia}
          fill="none"
          stroke="var(--primary)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      <polyline
        points={linhaPesos}
        fill="none"
        stroke="var(--accent)"
        strokeWidth="1.5"
        strokeDasharray="3 3"
      />
      {pontos.map((p, i) => (
        <circle key={p.id} cx={x(i)} cy={y(p.peso_kg)} r="3" fill="var(--accent)" />
      ))}
    </svg>
  );
}

export function TabInsights({ state, actions, meta }: Props) {
  const hoje = hojeISO();
  const [dataPeso, setDataPeso] = useState(hoje);
  const [pesoTexto, setPesoTexto] = useState('');

  const media7 = mediaMovel7(state.measurements, hoje);
  const ultimo = ultimoPeso(state.measurements);
  const desejado = state.profile?.peso_desejado_kg;
  const dias = Array.from({ length: 7 }, (_, i) => addDays(hoje, -(6 - i)));
  const itensPorDia = dias.map((d) => state.meals.filter((m) => m.date === d).reduce((a, m) => a + m.items.length, 0));
  const diasConsistentes = itensPorDia.filter((n) => n >= 2).length;
  const minPorDia = dias.map((d) => resumirTreinos(treinosDoDia(state.workouts, d)).minutos);
  const semanaTreino = resumirTreinos(treinosDaSemana(state.workouts, hoje));
  const maxMin = Math.max(...minPorDia, 30);

  function salvarPeso() {
    const v = Number(pesoTexto.replace(',', '.'));
    if (!Number.isFinite(v) || v < 25 || v > 300) return;
    actions.registrarPeso(dataPeso, v);
    setPesoTexto('');
  }

  return (
    <div>
      <div className="header">
        <div>
          <p className="muted small">SUA EVOLUÇÃO</p>
          <h1>Insights</h1>
        </div>
      </div>

      <div className="card stack">
        <div className="row-between">
          <h2><Scale size={21} /> Peso</h2>
          {media7 != null && <span className="pill">média 7d: {media7.toFixed(1).replace('.', ',')} kg</span>}
        </div>
        <p className="muted small">
          Usamos a média móvel de 7 dias — o peso oscila por água, sal, sono e horário.
        </p>
        <GraficoPeso state={state} />
        <div className="row-between small muted">
          <span>Último registro: {ultimo != null ? `${ultimo.toFixed(1).replace('.', ',')} kg` : '—'}</span>
          <span>
            Objetivo: {desejado != null ? `${desejado.toFixed(1).replace('.', ',')} kg` : '—'}
          </span>
        </div>
        <div className="divider" />
        <div className="row">
          <div className="field grow">
            <label htmlFor="dataPeso">Data</label>
            <input
              id="dataPeso"
              type="date"
              max={hoje}
              value={dataPeso}
              onChange={(e) => setDataPeso(e.target.value)}
            />
          </div>
          <div className="field grow">
            <label htmlFor="pesoNovo">Peso (kg)</label>
            <input
              id="pesoNovo"
              type="number"
              step="0.1"
              placeholder={ultimo != null ? String(ultimo) : '70,0'}
              value={pesoTexto}
              onChange={(e) => setPesoTexto(e.target.value)}
            />
          </div>
        </div>
        <button
          className="btn btn-block"
          disabled={!pesoTexto.trim() || dataPeso.length !== 10 || dataPeso > hoje}
          onClick={salvarPeso}
          type="button"
        >
          Registrar peso
        </button>
      </div>

      <div className="card">
        <div className="row-between">
          <h2><CalendarCheck size={21} /> Consistência</h2>
          <span className="pill accent">{diasConsistentes}/7 dias</span>
        </div>
        <p className="muted small" style={{ marginTop: 4 }}>
          Um dia conta quando você registra 2 ou mais itens. Esquecer um dia não zera nada.
        </p>
        <div className="progress-grid">
          {dias.map((d, i) => (
            <div
              key={d}
              className={`progress-day ${itensPorDia[i] >= 2 ? 'ok' : ''}`}
              title={`${formatarDataBR(d)}: ${itensPorDia[i]} itens`}
            >
              {formatarDataBR(d).split(' ')[0].slice(0, 2)}
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="row-between">
          <h2><Dumbbell size={21} /> Movimento da semana</h2>
          <span className="pill accent">{semanaTreino.minutos} min</span>
        </div>
        <p className="muted small" style={{ marginTop: 4 }}>
          {semanaTreino.quantidade} atividades · ~{semanaTreino.kcal} kcal estimadas. O peso
          também oscila com treino, sal e sono — use a média de 7 dias como referência.
        </p>
        <div className="chart-bars" aria-label="Minutos de atividade por dia nos últimos 7 dias">
          {dias.map((d, i) => (
            <div className="chart-col" key={d} title={`${formatarDataBR(d)}: ${minPorDia[i]} min`}>
              <div
                className="chart-bar"
                style={{ height: `${Math.max(minPorDia[i] > 0 ? 8 : 2, (minPorDia[i] / maxMin) * 100)}%` }}
              />
              <span className="muted small">{formatarDataBR(d).split(' ')[0].slice(0, 2)}</span>
            </div>
          ))}
        </div>
      </div>

      {meta && (
        <div className="card">
          <h2><Target size={21} /> Sua meta atual</h2>
          <div className="row-between small" style={{ marginTop: 10 }}>
            <span className="muted">Energia</span>
            <span className="bold">{meta.kcal} kcal</span>
          </div>
          <div className="row-between small" style={{ marginTop: 6 }}>
            <span className="muted">Proteína</span>
            <span className="bold">{meta.proteina_g} g</span>
          </div>
          <div className="row-between small" style={{ marginTop: 6 }}>
            <span className="muted">Gasto estimado (TDEE)</span>
            <span className="bold">{meta.tdee} kcal</span>
          </div>
          <p className="muted small" style={{ marginTop: 10 }}>
            Reavaliação automática em {formatarDataBR(state.profile!.revisaoEm)}.
          </p>
        </div>
      )}
    </div>
  );
}
