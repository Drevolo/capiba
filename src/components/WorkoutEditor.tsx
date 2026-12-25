import { useMemo, useState } from 'react';
import type { Intensidade, TipoExercicio, Workout } from '../types';
import { Modal } from './Modal';
import { CATEGORIAS_EXERCICIO, EXERCICIOS_BY_ID, buscarExercicios } from '../data/exerciseCatalog';
import { INTENSIDADE_LABEL, calcularKcalTreino, formatarRitmo } from '../domain/exercise';
import { hojeISO } from '../domain/dates';

const INTENSIDADES: Intensidade[] = ['leve', 'moderada', 'intensa'];

export interface DadosWorkout {
  tipoId: string;
  nome: string;
  intensidade: Intensidade;
  duracaoMin: number;
  distanciaKm?: number;
  kcal: number;
  kcalManual?: boolean;
  observacoes?: string;
}

interface Props {
  pesoKg: number;
  dataInicial?: string;
  workout?: Workout;
  inline?: boolean;
  onSalvar: (dados: DadosWorkout, date: string) => void;
  onCancelar: () => void;
}

function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function WorkoutEditor({
  pesoKg,
  dataInicial = hojeISO(),
  workout,
  inline = false,
  onSalvar,
  onCancelar,
}: Props) {
  const [termo, setTermo] = useState('');
  const [categoria, setCategoria] = useState<string | null>(null);
  const [tipo, setTipo] = useState<TipoExercicio | null>(
    workout ? EXERCICIOS_BY_ID.get(workout.tipoId) ?? null : null,
  );
  const [intensidade, setIntensidade] = useState<Intensidade>(workout?.intensidade ?? 'moderada');
  const [duracao, setDuracao] = useState(workout ? String(workout.duracaoMin) : '30');
  const [distancia, setDistancia] = useState(workout?.distanciaKm != null ? String(workout.distanciaKm) : '');
  const [kcalManual, setKcalManual] = useState(workout?.kcalManual ?? false);
  const [kcalManualTexto, setKcalManualTexto] = useState(workout ? String(workout.kcal) : '');
  const [data, setData] = useState(workout?.date ?? dataInicial);
  const [obs, setObs] = useState(workout?.observacoes ?? '');

  const lista = useMemo(() => buscarExercicios(termo, categoria ?? undefined), [termo, categoria]);
  const duracaoMin = Math.max(0, Math.round(Number(duracao.replace(',', '.')) || 0));
  const distanciaKm = Number(distancia.replace(',', '.')) || 0;
  const estimada = tipo
    ? calcularKcalTreino(tipo.met[intensidade], pesoKg, duracaoMin)
    : 0;
  const kcal = kcalManual
    ? Math.max(0, Math.round(Number(kcalManualTexto.replace(',', '.')) || 0))
    : estimada;
  const ritmo = tipo?.aceitaDistancia ? formatarRitmo(distanciaKm, duracaoMin) : null;

  const conteudo = (
    <>
      {!tipo ? (
        <>
          <div className="row-between">
            <h2>Qual atividade?</h2>
            <button className="icon-btn" aria-label="Fechar" onClick={onCancelar}>✕</button>
          </div>
          <p className="muted small">Gasto estimado por MET + seu peso — editável como a comida.</p>
          <input
            type="search"
            placeholder="Buscar atividade (ex.: caminhada, musculação)"
            value={termo}
            onChange={(e) => setTermo(e.target.value)}
            aria-label="Buscar atividade"
            style={{ marginTop: 12 }}
          />
          <div className="row wrap" style={{ marginTop: 10 }}>
            {CATEGORIAS_EXERCICIO.map((c) => (
              <button
                key={c}
                type="button"
                className={`chip ${categoria === c ? 'active' : ''}`}
                onClick={() => setCategoria(categoria === c ? null : c)}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="food-list">
            {lista.map((e) => (
              <button
                className="food-row"
                key={e.id}
                type="button"
                onClick={() => setTipo(e)}
              >
                <div>
                  <p className="nome">{e.nome}</p>
                  <p className="info">{e.categoria} · MET {e.met.moderada.toFixed(1).replace('.', ',')} (moderada)</p>
                </div>
                <span className="pill">›</span>
              </button>
            ))}
            {lista.length === 0 && <div className="card center"><p className="muted">Nenhuma atividade encontrada.</p></div>}
          </div>
        </>
      ) : (
        <div className="stack">
          <div className="row-between">
            <div>
              <p className="muted small">ATIVIDADE</p>
              <h2>{tipo.nome}</h2>
            </div>
            <button
              className="btn btn-sm btn-secondary"
              type="button"
              onClick={() => { setTipo(null); setKcalManual(false); }}
            >
              Trocar
            </button>
          </div>

          <div className="card stack">
            <div className="field">
              <label>Intensidade</label>
              <div className="row wrap">
                {INTENSIDADES.map((i) => (
                  <button
                    key={i}
                    type="button"
                    className={`chip ${intensidade === i ? 'active' : ''}`}
                    onClick={() => setIntensidade(i)}
                  >
                    {INTENSIDADE_LABEL[i]} · MET {tipo.met[i].toFixed(1).replace('.', ',')}
                  </button>
                ))}
              </div>
            </div>

            <div className="row">
              <div className="field grow">
                <label htmlFor="wkDuracao">Duração (min)</label>
                <input
                  id="wkDuracao"
                  type="number"
                  min="1"
                  value={duracao}
                  onChange={(e) => setDuracao(e.target.value)}
                />
              </div>
              <div className="field grow">
                <label htmlFor="wkData">Data</label>
                <input
                  id="wkData"
                  type="date"
                  max={hojeISO()}
                  value={data}
                  onChange={(e) => setData(e.target.value)}
                />
              </div>
            </div>

            {tipo.aceitaDistancia && (
              <div className="field">
                <label htmlFor="wkDistancia">Distância (km, opcional — só para ritmo)</label>
                <input
                  id="wkDistancia"
                  type="number"
                  step="0.1"
                  placeholder="Ex.: 3,5"
                  value={distancia}
                  onChange={(e) => setDistancia(e.target.value)}
                />
                {ritmo && <p className="muted small">Ritmo: {ritmo}</p>}
              </div>
            )}

            <div className="field">
              <label htmlFor="wkObs">Observações (opcional)</label>
              <input
                id="wkObs"
                value={obs}
                onChange={(e) => setObs(e.target.value)}
                placeholder="Como você se sentiu?"
              />
            </div>
          </div>

          <div className="card stack">
            <div className="row-between">
              <div>
                <p className="muted small">GASTO ESTIMADO</p>
                <h2>{kcal} kcal</h2>
              </div>
              <span className="pill accent">
                {tipo.met[intensidade].toFixed(1).replace('.', ',')} MET × {pesoKg} kg × {duracaoMin} min
              </span>
            </div>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={kcalManual}
                onChange={(e) => {
                  setKcalManual(e.target.checked);
                  if (e.target.checked) setKcalManualTexto(String(estimada));
                }}
              />
              Ajustar kcal manualmente
            </label>
            {kcalManual && (
              <div className="field">
                <label htmlFor="wkKcal">Kcal da atividade</label>
                <input
                  id="wkKcal"
                  type="number"
                  value={kcalManualTexto}
                  onChange={(e) => setKcalManualTexto(e.target.value)}
                />
              </div>
            )}
            <p className="muted small">
              Estimativa aproximada: varia com condicionamento, terreno e biologia. O registro é
              informativo — não é meta nem forma de compensar refeições.
            </p>
          </div>

          <div className="row">
            <button className="btn btn-secondary grow" onClick={onCancelar} type="button">
              Cancelar
            </button>
            <button
              className="btn grow"
              type="button"
              disabled={duracaoMin <= 0 || duracaoMin > 1440 || kcal <= 0 || kcal > 20000 ||
                distanciaKm < 0 || distanciaKm > 1000 || data.length !== 10 || data > hojeISO() || obs.length > 5000}
              onClick={() =>
                onSalvar(
                  {
                    tipoId: tipo.id,
                    nome: tipo.nome,
                    intensidade,
                    duracaoMin,
                    ...(distanciaKm > 0 ? { distanciaKm } : {}),
                    kcal,
                    ...(kcalManual ? { kcalManual: true } : {}),
                    ...(obs.trim() ? { observacoes: obs.trim() } : {}),
                  },
                  data,
                )
              }
            >
              {workout ? 'Salvar alterações' : 'Salvar atividade'}
            </button>
          </div>
        </div>
      )}
    </>
  );

  if (inline) return conteudo;

  return (
    <Modal label={workout ? 'Editar atividade' : 'Registrar atividade'} onFechar={onCancelar}>
      {conteudo}
    </Modal>
  );
}

export function workoutFromDados(dados: DadosWorkout, date: string): Workout {
  return { id: uid(), date, ...dados };
}
