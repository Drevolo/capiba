import { useState } from 'react';
import type { MealItem, TipoRefeicao } from './types';
import { FOODS_BY_ID } from './data/catalog';
import { hojeISO } from './domain/dates';
import { calcularMeta } from './domain/goals';
import { resumirTreinos, treinosDoDia } from './domain/exercise';
import { useCapiba } from './state/useCapiba';
import { useAuth } from './state/useAuth';
import { sincronizacaoConfigurada } from './services/supabase';
import { Onboarding } from './components/Onboarding';
import { TabHoje } from './components/TabHoje';
import { TabRegistrar, type PedidoRegistro } from './components/TabRegistrar';
import { TabTreino } from './components/TabTreino';
import { TabInsights } from './components/TabInsights';
import { TabCapiba } from './components/TabCapiba';
import { TabConta } from './components/TabConta';
import { ItemEditor } from './components/ItemEditor';

type Aba = 'hoje' | 'registrar' | 'treino' | 'insights' | 'capiba' | 'conta';

const ABAS: { id: Aba; label: string; icon: string }[] = [
  { id: 'hoje', label: 'Hoje', icon: '🏠' },
  { id: 'registrar', label: 'Registrar', icon: '➕' },
  { id: 'treino', label: 'Treino', icon: '🚶' },
  { id: 'insights', label: 'Insights', icon: '📈' },
  { id: 'capiba', label: 'Capiba', icon: '🦫' },
  { id: 'conta', label: 'Entrar', icon: '🔐' },
];

export default function App() {
  const actions = useCapiba();
  const { state } = actions;
  const auth = useAuth(state, actions.substituirEstado);
  const [aba, setAba] = useState<Aba>('hoje');
  const [mostrarLoginNoOnboarding, setMostrarLoginNoOnboarding] = useState(false);
  const [dataSelecionada, setDataSelecionada] = useState(hojeISO());
  const [pedidoRegistro, setPedidoRegistro] = useState<PedidoRegistro>({
    seq: 0,
    tipo: 'almoco',
    data: hojeISO(),
  });
  const [edicao, setEdicao] = useState<{ mealId: string; item: MealItem } | null>(null);

  if (!state.profile?.onboarded) {
    return (
      <div className="app-shell">
        {mostrarLoginNoOnboarding ? (
          <div className="main">
            <TabConta
              auth={auth}
              onVoltar={() => {
                setMostrarLoginNoOnboarding(false);
                if (auth.user) setAba('hoje');
              }}
            />
          </div>
        ) : (
          <Onboarding
            onConcluir={actions.salvarPerfil}
            onEntrar={sincronizacaoConfigurada ? () => setMostrarLoginNoOnboarding(true) : undefined}
          />
        )}
      </div>
    );
  }

  const metaBase = calcularMeta(state.profile);
  const gastoTreinoDia = resumirTreinos(treinosDoDia(state.workouts, dataSelecionada)).kcal;
  const metaDoDia = calcularMeta(state.profile, gastoTreinoDia);
  const foodEdicao = edicao ? FOODS_BY_ID.get(edicao.item.foodId) : undefined;

  function abrirRegistrar(tipo?: TipoRefeicao) {
    setPedidoRegistro((p) => ({ seq: p.seq + 1, tipo: tipo ?? p.tipo, data: hojeISO() }));
    setDataSelecionada(hojeISO());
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
    <div className="app-shell">
      <main className="main">
        {actions.erroPersistencia && (
          <div className="notice" style={{ marginBottom: 12 }}>
            Não foi possível salvar neste navegador (modo privado ou armazenamento cheio). Exporte
            seu backup na aba Capiba.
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

        {aba === 'capiba' && <TabCapiba state={state} actions={actions} meta={metaBase} />}

        {aba === 'conta' && <TabConta auth={auth} />}
      </main>

      <nav className="bottom-nav" aria-label="Navegação principal">
        {ABAS.map((a) => (
          <button
            key={a.id}
            className={aba === a.id ? 'active' : ''}
            onClick={() => setAba(a.id)}
            type="button"
            aria-current={aba === a.id ? 'page' : undefined}
          >
            <span className="icon" aria-hidden="true">{a.icon}</span>
            <span>{a.id === 'conta' ? (auth.user ? 'Conta' : 'Entrar') : a.label}</span>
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
