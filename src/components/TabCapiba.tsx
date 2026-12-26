import { Widget } from './Widget';
import { Celular } from './Celular';
import { Target, SlidersHorizontal, Settings2, Dumbbell, Cloud, Database } from 'lucide-react';
import { useRef, useState } from 'react';
import type { AppState, MetaCalculada, Objetivo } from '../types';
import type { CapibaActions } from '../state/useCapiba';
import type { AuthActions } from '../state/useAuth';
import { LABEL_OBJETIVO, PISOS_CALORICOS } from '../domain/goals';
import { estadoCompanheiro } from '../domain/companion';
import { ZERO_NUTRIENTS } from '../domain/nutrition';

interface Props {
  state: AppState;
  actions: CapibaActions;
  meta: MetaCalculada | null;
  auth: AuthActions;
  onAbrirConta: () => void;
}

const OBJETIVOS: { id: Objetivo; desc: string }[] = [
  { id: 'lose', desc: 'Déficit moderado com piso de segurança' },
  { id: 'gain', desc: 'Superávit leve + mais proteína' },
  { id: 'maintain', desc: 'Manter o peso no gasto estimado' },
  { id: 'light', desc: 'Sem meta calórica restritiva' },
];

export function TabCapiba({ state, actions, meta, auth, onAbrirConta }: Props) {
  const profile = state.profile!;
  const companheiro = estadoCompanheiro(state, ZERO_NUTRIENTS, null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [kcalOverride, setKcalOverride] = useState('');
  const [protOverride, setProtOverride] = useState('');
  const [aviso, setAviso] = useState('');

  function trocarObjetivo(o: Objetivo) {
    if (o === profile.objetivo) return;
    if (!window.confirm(`Trocar para "${LABEL_OBJETIVO[o]}"? Seu histórico será preservado.`)) return;
    actions.mudarObjetivo(o);
    setAviso(`Objetivo atualizado para ${LABEL_OBJETIVO[o]}.`);
  }

  function aplicarAjuste() {
    const kcal = Number(kcalOverride.replace(',', '.'));
    const prot = Number(protOverride.replace(',', '.'));
    if (kcalOverride.trim() && (!Number.isFinite(kcal) || kcal < 1 || kcal > 20000))
      return setAviso('Informe uma meta entre 1 e 20.000 kcal.');
    if (protOverride.trim() && (!Number.isFinite(prot) || prot < 1 || prot > 2000))
      return setAviso('Informe uma meta de proteína entre 1 e 2.000 g.');
    const piso = PISOS_CALORICOS[profile.sexo];
    const overrides: typeof profile.metaOverride = {};
    if (kcalOverride.trim() && Number.isFinite(kcal)) {
      overrides.kcal = Math.max(Math.round(kcal), piso);
    }
    if (protOverride.trim() && Number.isFinite(prot)) {
      overrides.proteina_g = Math.max(Math.round(prot), 0);
    }
    if (Object.keys(overrides).length === 0) return;
    actions.atualizarPerfil({ metaOverride: overrides });
    setKcalOverride('');
    setProtOverride('');
    setAviso('Meta ajustada (respeitando o piso de segurança).');
  }

  function exportar() {
    const dados = actions.exportar();
    if (window.CapibaAndroid) return window.CapibaAndroid.exportar(dados);
    const blob = new Blob([dados], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `capiba-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function importarArquivo(file: File | undefined) {
    if (!file) return;
    const temDados = !!state.profile || !!auth.user;
    const ok = temDados
      ? window.confirm(
          'Importar substitui o diário local e pode alterar os dados da conta ao sincronizar. Exporte um backup antes se quiser guardar o estado atual. Continuar?',
        )
      : true;
    if (!ok) return;
    try {
      actions.importar(await file.text());
      setAviso('Backup importado com sucesso.');
    } catch (e) {
      setAviso(e instanceof Error ? e.message : 'Não foi possível importar o arquivo.');
    }
  }

  return (
    <div>
      <div className="header">
        <div>
          <p className="muted small">SEU ESPAÇO</p>
          <h1>Capiba</h1>
        </div>
      </div>

      {aviso && (
        <div role="status" className="notice info" style={{ marginBottom: 12 }}>
          {aviso}
        </div>
      )}

      {auth.user && window.CapibaAndroid && <Widget state={state} usuario={auth.user.id} />}
      <Celular />
      <div className="companion">
        <div className="avatar" aria-hidden="true">🦫</div>
        <div>
          <p className="bold">Nível {companheiro.nivel} · {companheiro.xp} XP</p>
          <p className="small muted" style={{ marginTop: 2 }}>
            🔥 {companheiro.diasConsistentes} {companheiro.diasConsistentes === 1 ? 'dia ativo' : 'dias seguidos'}
          </p>
        </div>
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        <h3>Conquistas</h3>
        {companheiro.conquistas.length === 0 ? (
          <p className="muted small" style={{ marginTop: 6 }}>
            Seu primeiro registro desbloqueia a primeira conquista.
          </p>
        ) : (
          <div className="row wrap" style={{ marginTop: 10 }}>
            {companheiro.conquistas.map((c) => (
              <span key={c.id} className="pill" title={c.descricao}>
                ★ {c.titulo}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="card stack" style={{ marginTop: 12 }}>
        <h2><Target size={21} /> Objetivo</h2>
        <p className="muted small">Atual: {LABEL_OBJETIVO[profile.objetivo]}</p>
        <div className="grade-list">
          {OBJETIVOS.map((o) => (
            <button
              key={o.id}
              className={`grade-btn ${profile.objetivo === o.id ? 'active' : ''}`}
              aria-pressed={profile.objetivo === o.id}
              disabled={(profile.idade < 18 || profile.riscoFlags.length > 0) && o.id !== 'light'}
              onClick={() => trocarObjetivo(o.id)}
              type="button"
            >
              <div className="titulo">{LABEL_OBJETIVO[o.id]}</div>
              <div className="desc">{o.desc}</div>
            </button>
          ))}
        </div>
      </div>

      {meta && (
        <div className="card stack" style={{ marginTop: 12 }}>
          <h2><SlidersHorizontal size={21} /> Ajuste fino da meta</h2>
          <p className="muted small">
            Calculada: {meta.kcal} kcal · {meta.proteina_g} g proteína · piso {PISOS_CALORICOS[profile.sexo]} kcal
          </p>
          <div className="row">
            <div className="field grow">
              <label htmlFor="ajKcal">kcal/dia</label>
              <input
                id="ajKcal"
                type="number"
                placeholder={String(meta.kcal)}
                value={kcalOverride}
                onChange={(e) => setKcalOverride(e.target.value)}
              />
            </div>
            <div className="field grow">
              <label htmlFor="ajProt">Proteína (g)</label>
              <input
                id="ajProt"
                type="number"
                placeholder={String(meta.proteina_g)}
                value={protOverride}
                onChange={(e) => setProtOverride(e.target.value)}
              />
            </div>
          </div>
          <div className="row">
            <button className="btn btn-sm grow" onClick={aplicarAjuste} type="button">
              Aplicar ajuste
            </button>
            {profile.metaOverride && (
              <button
                className="btn btn-sm btn-secondary"
                onClick={() => actions.atualizarPerfil({ metaOverride: null })}
                type="button"
              >
                Restaurar calculada
              </button>
            )}
          </div>
        </div>
      )}

      <div className="card stack" style={{ marginTop: 12 }}>
        <h2><Settings2 size={21} /> Preferências</h2>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={profile.mostrarContador}
            onChange={(e) => actions.atualizarPerfil({ mostrarContador: e.target.checked })}
          />
          Mostrar contador de calorias no Hoje
        </label>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={profile.mostrarAgua}
            onChange={(e) => actions.atualizarPerfil({ mostrarAgua: e.target.checked })}
          />
          Mostrar registro de água
        </label>
        <div className="field">
          <label htmlFor="metaAgua">Meta de água (ml/dia)</label>
          <input
            id="metaAgua"
            type="number"
            step="100"
            value={profile.metaAguaMl}
            onChange={(e) =>
              actions.atualizarPerfil({ metaAguaMl: Math.min(10000, Math.max(0, Number(e.target.value) || 0)) })
            }
          />
        </div>
      </div>

      <div className="card stack" style={{ marginTop: 12 }}>
        <h2><Dumbbell size={21} /> Movimento</h2>
        {profile.objetivo === 'light' ? (
          <p className="muted small">
            No Modo Leve não definimos metas de minutos nem de gasto calórico. Você ainda pode
            registrar atividades na aba Treino, livremente.
          </p>
        ) : (
          <>
            <div className="field">
              <label htmlFor="metaMin">Meta semanal de atividade (min equivalentes)</label>
              <input
                id="metaMin"
                type="number"
                step="10"
                min="0"
                value={profile.metaMinutosSemana}
                onChange={(e) =>
                  actions.atualizarPerfil({
                    metaMinutosSemana: Math.min(10000, Math.max(0, Math.round(Number(e.target.value) || 0))),
                  })
                }
              />
              <p className="muted small">
                150 min moderados ou 75 min intensos por semana é a referência da OMS. Intensa
                conta em dobro, leve pela metade. Zero desliga a meta.
              </p>
            </div>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={profile.somarTreinoNaMeta}
                onChange={(e) => actions.atualizarPerfil({ somarTreinoNaMeta: e.target.checked })}
              />
              Somar gasto de treino à meta calórica do dia
            </label>
            <p className="muted small">
              Desligado por padrão: seu nível de atividade no onboarding já estima a rotina, e
              somar tudo pode duplicar o gasto. Ao registrar um treino, você pode usar “Comer de
              volta” só se quiser.
            </p>
          </>
        )}
      </div>

      <div className="card stack" style={{ marginTop: 12 }}>
        <h2><Cloud size={21} /> Conta e sincronização</h2>
        <p className="muted small">
          Conectado como {auth.user?.email}.
        </p>
        <button className="btn btn-sm btn-secondary" onClick={onAbrirConta} type="button">
          Gerenciar conta
        </button>
      </div>

      <div className="card stack" style={{ marginTop: 12 }}>
        <h2><Database size={21} /> Seus dados</h2>
        <p className="muted small">
          O diário também fica salvo neste navegador. Faça backup
          antes de limpar o navegador.
        </p>
        <div className="row wrap">
          <button className="btn btn-sm btn-secondary" onClick={exportar} type="button">
            Exportar JSON
          </button>
          <button
            className="btn btn-sm btn-secondary"
            onClick={() => fileRef.current?.click()}
            type="button"
          >
            Importar JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            hidden
            onChange={(e) => {
              void importarArquivo(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <button
            className="btn btn-sm btn-danger"
            onClick={() => {
              if (
                window.confirm(
                  'Apagar o diário e refazer a configuração? As exclusões podem ser sincronizadas com a conta. Exporte um backup antes — esta ação não pode ser desfeita.',
                )
              ) {
                actions.resetar();
              }
            }}
            type="button"
          >
            Apagar tudo
          </button>
        </div>
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        <h3>Sobre o Capiba</h3>
        <p className="muted small" style={{ marginTop: 6, lineHeight: 1.5 }}>
          Capiba v1.1: catálogo local de 50 alimentos e 20 atividades, com cálculo proporcional
          exato por 100 g / 100 ml e gasto estimado por MET. Valores nutricionais são de referência
          (TACO/USDA/IBGE) e servem para consciência alimentar — não substituem orientação de
          nutricionista ou médico.
        </p>
      </div>
    </div>
  );
}
