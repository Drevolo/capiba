import { House, CirclePlus, Dumbbell, ChartNoAxesCombined, CircleUserRound, type LucideIcon } from 'lucide-react';
import { BoasVindas, Marca } from './components/Marca';
import { useEffect, useRef, useState } from 'react';
import type { MealItem, TipoRefeicao } from './types';
import { FOODS_BY_ID } from './data/catalog';
import { hojeISO } from './domain/dates';
import { calcularMeta } from './domain/goals';
import { resumirTreinos, treinosDoDia } from './domain/exercise';
import { useCapiba, type CapibaActions } from './state/useCapiba';
import { useAuth, useSessao, type AuthActions } from './state/useAuth';
import { Onboarding } from './components/Onboarding';
import { TabHoje } from './components/TabHoje';
import { TabRegistrar, type PedidoRegistro } from './components/TabRegistrar';
import { TabTreino } from './components/TabTreino';
import { TabInsights } from './components/TabInsights';
import { TabCapiba } from './components/TabCapiba';
import { TabConta } from './components/TabConta';
import { ItemEditor } from './components/ItemEditor';

type Aba = 'hoje' | 'registrar' | 'treino' | 'insights' | 'capiba' | 'conta';

const ABAS: { id: Exclude<Aba, 'conta'>; label: string; icon: LucideIcon }[] = [
  { id: 'hoje', label: 'Hoje', icon: House },
  { id: 'registrar', label: 'Registrar', icon: CirclePlus },
  { id: 'treino', label: 'Treino', icon: Dumbbell },
  { id: 'insights', label: 'Insights', icon: ChartNoAxesCombined },
  { id: 'capiba', label: 'Capiba', icon: CircleUserRound },
];

export default function App() {
  const sessao = useSessao();
  return <Conta key={sessao.user?.id ?? 'login'} sessao={sessao} />;
}

function Conta({ sessao }: { sessao: ReturnType<typeof useSessao> }) {
  const actions = useCapiba(sessao.user?.id);
  const { state } = actions;
  const auth = useAuth(state, actions.substituirEstado, sessao);
  if (!auth.user) return <BoasVindas><TabConta auth={auth} /></BoasVindas>;
  if (!auth.acessoLiberado) {
    return (
      <div className="app-shell">
        <main className="main">
          <TabConta key={auth.user?.id ?? 'login'} auth={auth} />
        </main>
      </div>
    );
  }

  return <Diario key={auth.user.id} actions={actions} auth={auth} />;
}

function Diario({ actions, auth }: { actions: CapibaActions; auth: AuthActions }) {
  const { state } = actions;
  const [aba, setAba] = useState<Aba>('hoje');
  const inicio = useRef<HTMLDivElement>(null);
  useEffect(() => {
    inicio.current?.scrollIntoView?.({ block: 'start' });
  }, [aba]);
  const [dataSelecionada, setDataSelecionada] = useState(hojeISO());
  const [pedidoRegistro, setPedidoRegistro] = useState<PedidoRegistro>({
    seq: 0,
    tipo: 'almoco',
    data: hojeISO(),
  });
  const [edicao, setEdicao] = useState<{ mealId: string; item: MealItem } | null>(null);

  const avisos = (
    <>
      {actions.estadoCorrompido && (
        <div role="alert" className="notice">
          Não foi possível ler o diário local. Antes de registrar novos dados, recupere seu
          backup JSON em Capiba → Seus dados. Se houver espaço, o app guarda uma cópia separada no navegador.
        </div>
      )}
      {actions.erroPersistencia && (
        <div role="alert" className="notice">
          Falha ao salvar neste navegador. Exporte um backup na aba Capiba antes de sair.
        </div>
      )}
    </>
  );

  if (!state.profile?.onboarded) {
    return (
      <div className="app-shell">
        {avisos}
        <div className="setup-logo"><Marca /></div>
        <Onboarding onConcluir={actions.salvarPerfil} auth={auth} />
      </div>
    );
  }

  const metaBase = calcularMeta(state.profile);
  const gastoTreinoDia = resumirTreinos(treinosDoDia(state.workouts, dataSelecionada)).kcal;
  const metaDoDia = calcularMeta(state.profile, gastoTreinoDia);
  const foodEdicao = edicao ? FOODS_BY_ID.get(edicao.item.foodId) : undefined;

  function abrirRegistrar(tipo?: TipoRefeicao) {
    setPedidoRegistro((p) => ({ seq: p.seq + 1, tipo: tipo ?? p.tipo, data: dataSelecionada }));
    setAba('registrar');
  }

  function comerDeVolta(kcal: number) {
    if (state.profile?.objetivo === 'light' || kcal <= 0) return;
    setPedidoRegistro((p) => ({
      seq: p.seq + 1,
      tipo: 'lanche',
      data: hojeISO(),
      sugestaoKcal: kcal,
    }));
    setDataSelecionada(hojeISO());
    setAba('registrar');
  }

  function dispensarSugestao() {
    setPedidoRegistro((p) => ({ ...p, sugestaoKcal: undefined }));
  }

  return (
    <div ref={inicio} className="app-shell diary">
      <main className="main" key={aba}>
        {avisos}
        {auth.status === 'erro' && aba !== 'conta' && (
          <div role="alert" className="notice">
            <p>Sincronização interrompida. {auth.erroSync}</p>
            <button className="btn btn-secondary" type="button" onClick={() => setAba('conta')}>
              Revisar sincronização
            </button>
          </div>
        )}

        {aba === 'hoje' && (
          <TabHoje
            state={state}
            actions={actions}
            meta={metaDoDia}
            data={dataSelecionada}
            onChangeData={setDataSelecionada}
            onEditarItem={(mealId, item) => setEdicao({ mealId, item })}
            onAbrirRegistrar={abrirRegistrar}
            onIrParaCapiba={() => setAba('capiba')}
            onIrParaTreino={() => setAba('treino')}
            onComerDeVolta={comerDeVolta}
            sincronizado={Boolean(auth.user)}
          />
        )}

        {aba === 'registrar' && (
          <TabRegistrar
            state={state}
            actions={actions}
            pedido={pedidoRegistro}
            onDispensarSugestao={dispensarSugestao}
          />
        )}

        {aba === 'treino' && <TabTreino state={state} actions={actions} onComerDeVolta={comerDeVolta} />}

        {aba === 'insights' && <TabInsights state={state} actions={actions} meta={metaBase} />}

        {aba === 'capiba' && (
          <TabCapiba
            state={state}
            actions={actions}
            meta={metaBase}
            auth={auth}
            onAbrirConta={() => setAba('conta')}
          />
        )}

        {aba === 'conta' && <TabConta auth={auth} onVoltar={() => setAba('capiba')} />}
      </main>

      <nav className="bottom-nav" aria-label="Navegação principal">
        <Marca />
        {ABAS.map((a) => (
          <button
            key={a.id}
            className={aba === a.id ? 'active' : ''}
            onClick={() => setAba(a.id)}
            type="button"
            aria-current={aba === a.id ? 'page' : undefined}
          >
            <a.icon size={23} aria-hidden="true" />
            <span>{a.label}</span>
          </button>
        ))}
      </nav>

      {edicao && foodEdicao && (
        <ItemEditor
          food={foodEdicao}
          quantidadeInicial={edicao.item.quantidade}
          unidadeInicial={edicao.item.unidade}
          onCancelar={() => setEdicao(null)}
          onSalvar={(dados) => {
            actions.editarItem(edicao.mealId, edicao.item.id, {
              ...edicao.item,
              quantidade: dados.quantidade,
              unidade: dados.unidade,
              quantidadeBase: dados.quantidadeBase,
              nutrients: dados.nutrients,
              editado: true,
            });
            setEdicao(null);
          }}
        />
      )}
    </div>
  );
}
