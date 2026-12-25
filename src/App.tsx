import { useState } from 'react';
import type { MealItem, TipoRefeicao } from './types';
import { FOODS_BY_ID } from './data/catalog';
import { hojeISO } from './domain/dates';
import { calcularMeta } from './domain/goals';
import { useCapiba } from './state/useCapiba';
import { Onboarding } from './components/Onboarding';
import { TabHoje } from './components/TabHoje';
import { TabRegistrar, type PedidoRegistro } from './components/TabRegistrar';
import { TabInsights } from './components/TabInsights';
import { TabCapiba } from './components/TabCapiba';
import { ItemEditor } from './components/ItemEditor';

type Aba = 'hoje' | 'registrar' | 'insights' | 'capiba';

const ABAS: { id: Aba; label: string; icon: string }[] = [
  { id: 'hoje', label: 'Hoje', icon: '🏠' },
  { id: 'registrar', label: 'Registrar', icon: '➕' },
  { id: 'insights', label: 'Insights', icon: '📈' },
  { id: 'capiba', label: 'Capiba', icon: '🦫' },
];

export default function App() {
  const actions = useCapiba();
  const { state } = actions;
  const [aba, setAba] = useState<Aba>('hoje');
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
        <Onboarding onConcluir={actions.salvarPerfil} />
      </div>
    );
  }

  const meta = calcularMeta(state.profile);
  const foodEdicao = edicao ? FOODS_BY_ID.get(edicao.item.foodId) : undefined;

  function abrirRegistrar(tipo?: TipoRefeicao) {
    setPedidoRegistro((p) => ({ seq: p.seq + 1, tipo: tipo ?? p.tipo, data: hojeISO() }));
    setDataSelecionada(hojeISO());
    setAba('registrar');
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
            meta={meta}
            data={dataSelecionada}
            onChangeData={setDataSelecionada}
            onEditarItem={(mealId, item) => setEdicao({ mealId, item })}
            onAbrirRegistrar={abrirRegistrar}
            onIrParaCapiba={() => setAba('capiba')}
          />
        )}

        {aba === 'registrar' && (
          <TabRegistrar state={state} actions={actions} pedido={pedidoRegistro} />
        )}

        {aba === 'insights' && <TabInsights state={state} actions={actions} meta={meta} />}

        {aba === 'capiba' && <TabCapiba state={state} actions={actions} meta={meta} />}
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
