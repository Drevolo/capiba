import { Leaf, Scale, TrendingDown, TrendingUp } from 'lucide-react';

import { useMemo, useState, useRef, useEffect } from 'react';
import type { Atividade, Objetivo, Sexo, UserProfile } from '../types';
import type { AuthActions } from '../state/useAuth';
import { addDays, hojeISO } from '../domain/dates';
import { LABEL_OBJETIVO, calcularMeta, flagsDeRisco } from '../domain/goals';

const iconesObjetivo = { lose: TrendingDown, gain: TrendingUp, maintain: Scale, light: Leaf };
function IconeObjetivo({ objetivo }: { objetivo: Objetivo }) {
  const Icone = iconesObjetivo[objetivo];
  return <span className="goal-mark"><Icone size={22} /></span>;
}

const CONDICOES = [
  { id: 'gravidez', label: 'Gravidez ou gestante' },
  { id: 'lactacao', label: 'Amamentando' },
  { id: 'tca', label: 'Histórico de transtorno alimentar' },
  { id: 'diabetes', label: 'Diabetes ou doença renal' },
];

const ATIVIDADES: { id: Atividade; label: string; desc: string }[] = [
  { id: 'sedentario', label: 'Sedentário', desc: 'Pouco movimento no dia' },
  { id: 'leve', label: 'Leve', desc: 'Caminha 1–3x por semana' },
  { id: 'moderado', label: 'Moderado', desc: 'Exercita 3–5x por semana' },
  { id: 'ativo', label: 'Ativo', desc: 'Treina 6–7x por semana' },
  { id: 'muito_ativo', label: 'Muito ativo', desc: 'Trabalho físico ou 2 treinos/dia' },
];

interface Props {
  onConcluir: (profile: UserProfile) => void;
  auth: AuthActions;
}

export function Onboarding({ onConcluir, auth }: Props) {
  const [passo, setPasso] = useState(0);
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    titulo.current?.focus({ preventScroll: true });
    titulo.current?.scrollIntoView?.({ block: 'start' });
  }, [passo]);
  const [objetivo, setObjetivo] = useState<Objetivo | null>(null);
  const [condicoes, setCondicoes] = useState<string[]>([]);
  const [nome, setNome] = useState('');
  const [idade, setIdade] = useState('');
  const [sexo, setSexo] = useState<Sexo | null>(null);
  const [altura, setAltura] = useState('');
  const [peso, setPeso] = useState('');
  const [pesoDesejado, setPesoDesejado] = useState('');
  const [atividade, setAtividade] = useState<Atividade | null>(null);
  const [overrideKcal, setOverrideKcal] = useState('');
  const [overrideProteina, setOverrideProteina] = useState('');
  const [erro, setErro] = useState('');

  const riscos = useMemo(() => flagsDeRisco(idade ? Number(idade) : 18, condicoes), [idade, condicoes]);
  const objetivoEfetivo: Objetivo | null = riscos.length > 0 ? 'light' : objetivo;

  const pedePeso = objetivoEfetivo === 'lose' || objetivoEfetivo === 'gain';
  const perfilPreview = useMemo<UserProfile | null>(() => {
    if (!objetivoEfetivo || !sexo || !atividade || passo !== 2) return null;
    return {
      nome: nome.trim(),
      idade: Number(idade),
      sexo,
      altura_cm: Number(altura),
      peso_atual_kg: Number(peso),
      peso_desejado_kg: pedePeso ? Number(pesoDesejado) : Number(peso),
      atividade,
      objetivo: objetivoEfetivo,
      riscoFlags: riscos,
      metaOverride: null,
      revisaoEm: addDays(hojeISO(), 28),
      onboarded: false,
      metaAguaMl: 2000,
      mostrarContador: true,
      mostrarAgua: true,
      metaMinutosSemana: 150,
      somarTreinoNaMeta: false,
    };
  }, [nome, idade, sexo, altura, peso, pesoDesejado, atividade, objetivoEfetivo, riscos, passo, pedePeso]);

  const meta = perfilPreview && calcularMeta(perfilPreview);

  function concluir(perfil: UserProfile) {
    const kcal = Number(overrideKcal.replace(',', '.'));
    const proteina = Number(overrideProteina.replace(',', '.'));
    const metaOverride =
      meta && (overrideKcal.trim() || overrideProteina.trim())
        ? {
            ...(overrideKcal.trim() && Number.isFinite(kcal) && kcal > 0 ? { kcal } : {}),
            ...(overrideProteina.trim() && Number.isFinite(proteina) && proteina > 0
              ? { proteina_g: proteina }
              : {}),
          }
        : null;
    onConcluir({ ...perfil, metaOverride, onboarded: true });
  }

  function alternarCondicao(id: string) {
    setErro('');
    setCondicoes((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  }

  function avancar() {
    setErro('');
    if (!objetivoEfetivo) {
      setPasso(0);
      return setErro('Escolha seu objetivo para continuar.');
    }
    if (passo === 1) {
      if (!nome.trim()) return setErro('Informe como podemos te chamar.');
      const i = Number(idade);
      const a = Number(altura);
      const p = Number(peso);
      const pd = Number(pesoDesejado);
      if (!Number.isInteger(i) || i < 10 || i > 100) return setErro('Informe uma idade inteira entre 10 e 100.');
      if (!sexo) return setErro('Selecione o sexo usado no cálculo.');
      if (!Number.isFinite(a) || a < 100 || a > 250) return setErro('Informe uma altura entre 100 e 250 cm.');
      if (!Number.isFinite(p) || p < 25 || p > 300) return setErro('Informe um peso entre 25 e 300 kg.');
      if (pedePeso && (!pesoDesejado.trim() || !Number.isFinite(pd) || pd < 25 || pd > 300)) {
        return setErro('Informe um peso desejado entre 25 e 300 kg.');
      }
      if (objetivoEfetivo === 'lose' && pd >= p) return setErro('Para emagrecer, escolha um peso abaixo do atual ou altere o objetivo.');
      if (objetivoEfetivo === 'gain' && pd <= p) return setErro('Para ganhar peso, escolha um peso acima do atual ou altere o objetivo.');
      if (!atividade) return setErro('Escolha seu nível de atividade física.');
    }
    if (passo === 2 && meta) {
      const ovKcal = Number(overrideKcal.replace(',', '.'));
      const ovProt = Number(overrideProteina.replace(',', '.'));
      if (overrideKcal.trim() && (!Number.isFinite(ovKcal) || ovKcal < 1 || ovKcal > 20000)) {
        return setErro('Informe uma meta de kcal entre 1 e 20.000.');
      }
      if (overrideProteina.trim() && (!Number.isFinite(ovProt) || ovProt < 1 || ovProt > 2000)) {
        return setErro('Informe uma meta de proteína entre 1 e 2.000 g.');
      }
    }
    if (passo === 2) {
      if (perfilPreview) concluir(perfilPreview);
      return;
    }
    setPasso(passo + 1);
  }

  return (
    <div className="main onboarding">
      <div className="header" aria-live="polite">
        <div>
          <p className="muted small">SEU PERFIL · ETAPA {passo + 1} DE 3</p>
          <h1 ref={titulo} tabIndex={-1}>{passo === 0 ? 'Qual é o seu objetivo?' : passo === 1 ? 'Sobre você' : 'Confira seu perfil'}</h1>
        </div>

      </div>
      <div className="step-dots" role="progressbar" aria-label="Configuração" aria-valuemin={1} aria-valuemax={3} aria-valuenow={passo + 1}>
        {[0, 1, 2].map((i) => (
          <span key={i} className={i <= passo ? 'on' : ''} />
        ))}
      </div>

      {passo === 0 && (
        <div className="stack">
          <p className="muted">Vamos montar o perfil de <strong>{auth.user?.email}</strong>. Suas respostas vão orientar o acompanhamento no Capiba.</p>
          <div className="grade-list goals">
            {(['lose', 'gain', 'maintain', 'light'] as Objetivo[]).map((o) => (
              <button
                key={o}
                aria-pressed={objetivoEfetivo === o}
                className={`grade-btn ${objetivoEfetivo === o ? 'active' : ''}`}
                disabled={riscos.length > 0 && o !== 'light'}
                onClick={() => { setObjetivo(o); setErro(''); }}
                type="button"
              >
                <IconeObjetivo objetivo={o} />
                <div className="titulo">{LABEL_OBJETIVO[o]}</div>
                <div className="desc">
                  {o === 'lose' && 'Déficit moderado, proteína e hábitos sustentáveis.'}
                  {o === 'gain' && 'Superávit leve para ganhar peso ou massa sem exagero.'}
                  {o === 'maintain' && 'Manter o peso com foco em equilíbrio e constância.'}
                  {o === 'light' && 'Sem meta calórica restritiva — só registro e consciência.'}
                </div>
              </button>
            ))}
          </div>

          <div className="card">
            <h3>Cuidado primeiro</h3>
            <p className="muted small" style={{ margin: '6px 0 10px' }}>
              Se algum item se aplica, ativamos o acompanhamento leve (sem déficit ou superávit) e
              recomendamos orientação de um profissional de saúde.
            </p>
            {CONDICOES.map((c) => (
              <label className="checkbox-row" key={c.id}>
                <input
                  type="checkbox"
                  checked={condicoes.includes(c.id)}
                  onChange={() => alternarCondicao(c.id)}
                />
                {c.label}
              </label>
            ))}
            {idade && Number(idade) < 18 && (
              <p className="notice" style={{ marginTop: 8 }}>
                Menores de 18 anos não devem usar metas calóricas restritivas sem acompanhamento de
                pediatra ou nutricionista.
              </p>
            )}
          </div>
        </div>
      )}

      {passo === 1 && (
        <div className="card stack">
          <div className="field">
            <label htmlFor="nome">Como podemos te chamar?</label>
            <input id="nome" maxLength={100} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Seu nome" />
          </div>
          <div className="row">
            <div className="field grow">
              <label htmlFor="idade">Idade</label>
              <input id="idade" min={10} max={100} step={1} type="number" value={idade} onChange={(e) => setIdade(e.target.value)} />
            </div>
            <div className="field grow">
              <label>Sexo (para a fórmula)</label>
              <div className="row">
                {(['f', 'm'] as Sexo[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={sexo === s}
                    className={`chip ${sexo === s ? 'active' : ''}`}
                    onClick={() => setSexo(s)}
                  >
                    {s === 'f' ? 'Feminino' : 'Masculino'}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="row">
            <div className="field grow">
              <label htmlFor="altura">Altura (cm)</label>
              <input id="altura" type="number" value={altura} onChange={(e) => setAltura(e.target.value)} />
            </div>
            <div className="field grow">
              <label htmlFor="peso">Peso atual (kg)</label>
              <input id="peso" type="number" step="0.1" value={peso} onChange={(e) => setPeso(e.target.value)} />
            </div>
          </div>
          {pedePeso ? <div className="field">
            <label htmlFor="pesoDesejado">Peso que você busca (kg)</label>
            <input
              id="pesoDesejado"
              type="number"
              step="0.1"
              value={pesoDesejado}
              onChange={(e) => setPesoDesejado(e.target.value)}
            />
          </div> : riscos.length > 0 && (
            <p className="notice info" role="status">O Modo Leve está ativo. Você não precisa definir um peso desejado.</p>
          )}
          <div className="field">
            <label>Como é sua rotina de atividade física?</label>
            <div className="grade-list">
              {ATIVIDADES.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  aria-pressed={atividade === a.id}
                  className={`grade-btn ${atividade === a.id ? 'active' : ''}`}
                  onClick={() => setAtividade(a.id)}
                >
                  <div className="titulo">{a.label}</div>
                  <div className="desc">{a.desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {passo === 2 && perfilPreview && (
        <div className="stack">
          <section className="card stack">
            <h2>{perfilPreview.nome}</h2>
            <p>{perfilPreview.idade} anos · {sexo === 'f' ? 'Feminino' : 'Masculino'} · {perfilPreview.altura_cm} cm</p>
            <p>Peso atual de {perfilPreview.peso_atual_kg.toLocaleString('pt-BR')} kg
              {pedePeso && <> · Meta de {perfilPreview.peso_desejado_kg.toLocaleString('pt-BR')} kg</>}
            </p>
            <p>{LABEL_OBJETIVO[perfilPreview.objetivo]} · {ATIVIDADES.find(a => a.id === atividade)?.label}</p>
          </section>
          <div className="notice info">
            {riscos.length > 0
              ? `Modo leve ativado por: ${riscos.join(', ')}. Sem meta calórica restritiva; converse com um profissional de saúde antes de mudar sua alimentação.`
              : !meta ? 'Você escolheu acompanhar seus hábitos sem meta calórica.' : `Calculamos sua meta por Mifflin-St Jeor + nível de atividade, com piso de segurança e reavaliação a cada 4 semanas.`}
          </div>

          {meta ? (
            <div className="card">
              <h3>Meta diária sugerida</h3>
              <div className="row-between" style={{ marginTop: 12 }}>
                <span className="muted">Taxa basal (TMB)</span>
                <span className="bold">{meta.tmb} kcal</span>
              </div>
              <div className="row-between" style={{ marginTop: 6 }}>
                <span className="muted">Gasto total (TDEE)</span>
                <span className="bold">{meta.tdee} kcal</span>
              </div>
              <div className="divider" />
              <div className="row-between">
                <span className="bold">Alvo de energia</span>
                <span className="pill">{meta.kcal} kcal</span>
              </div>
              <div className="row-between" style={{ marginTop: 8 }}>
                <span className="muted">Proteína / Carbo / Gordura / Fibra</span>
                <span className="bold small">
                  {meta.proteina_g}g / {meta.carboidrato_g}g / {meta.gordura_g}g / {meta.fibra_g}g
                </span>
              </div>
              {meta.limiteSeguroAplicado && (
                <p className="notice" style={{ marginTop: 10 }}>
                  Aplicamos o piso mínimo de segurança para não recomendarmos restrição extrema.
                </p>
              )}

              <div className="divider" />
              <p className="muted small" style={{ marginBottom: 10 }}>
                Quer ajustar manualmente? (opcional)
              </p>
              <div className="row">
                <div className="field grow">
                  <label htmlFor="ovKcal">kcal/dia</label>
                  <input
                    id="ovKcal"
                    type="number"
                    placeholder={String(meta.kcal)}
                    value={overrideKcal}
                    onChange={(e) => setOverrideKcal(e.target.value)}
                  />
                </div>
                <div className="field grow">
                  <label htmlFor="ovProt">Proteína (g)</label>
                  <input
                    id="ovProt"
                    type="number"
                    placeholder={String(meta.proteina_g)}
                    value={overrideProteina}
                    onChange={(e) => setOverrideProteina(e.target.value)}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="card">
              <h3>Acompanhamento leve</h3>
              <p className="muted" style={{ marginTop: 8 }}>
                Sem números de meta ou restrição. Você pode registrar refeições, água e peso livremente
                e trocar de objetivo quando quiser.
              </p>
            </div>
          )}
        </div>
      )}

      {erro && <p role="alert" className="notice" style={{ marginTop: 12 }}>{erro}</p>}

      <div className="row" style={{ marginTop: 20 }}>
        {passo > 0 && (
          <button className="btn btn-secondary" onClick={() => { setErro(''); setPasso(passo - 1); }} type="button">
            Voltar
          </button>
        )}
        <button className="btn grow" onClick={avancar} type="button">
          {passo === 2 ? 'Começar no Capiba' : 'Continuar'}
        </button>
      </div>
      <button className="btn btn-ghost btn-sm" type="button" onClick={() => void auth.sair()}>
        Sair
      </button>
    </div>
  );
}
