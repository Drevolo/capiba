import { useEffect, useMemo, useState } from 'react';
import type { AppState, Food, MealItem, TipoRefeicao } from '../types';
import type { CapibaActions } from '../state/useCapiba';
import { CATEGORIAS, buscarFoods, FOODS } from '../data/catalog';
import { fmtKcal, fmtQuantidade } from '../domain/nutrition';
import { ItemEditor } from './ItemEditor';

const TIPOS: { id: TipoRefeicao; label: string }[] = [
  { id: 'cafe', label: 'Café' },
  { id: 'almoco', label: 'Almoço' },
  { id: 'lanche', label: 'Lanche' },
  { id: 'jantar', label: 'Jantar' },
];

export interface PedidoRegistro {
  seq: number;
  tipo: TipoRefeicao;
  data: string;
}

interface Props {
  state: AppState;
  actions: CapibaActions;
  pedido: PedidoRegistro;
}

export function TabRegistrar({ state, actions, pedido }: Props) {
  const [termo, setTermo] = useState('');
  const [categoria, setCategoria] = useState<string | null>(null);
  const [soFavoritos, setSoFavoritos] = useState(false);
  const [selecionado, setSelecionado] = useState<Food | null>(null);
  const [tipo, setTipo] = useState<TipoRefeicao>(pedido.tipo);
  const [dataRegistro, setDataRegistro] = useState(pedido.data);
  const [aviso, setAviso] = useState('');

  // Sincroniza o tipo/data ao chegar pelo botão "+" de uma refeição do Hoje.
  useEffect(() => {
    setTipo(pedido.tipo);
    setDataRegistro(pedido.data);
  }, [pedido.seq]);

  const lista = useMemo(() => {
    const base = buscarFoods(termo, categoria ?? undefined);
    return soFavoritos ? base.filter((f) => state.favoritos.includes(f.id)) : base;
  }, [termo, categoria, soFavoritos, state.favoritos]);

  function salvar(dados: {
    quantidade: number;
    unidade: string;
    quantidadeBase: number;
    nutrients: MealItem['nutrients'];
  }) {
    if (!selecionado) return;
    const item: MealItem = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      foodId: selecionado.id,
      nome: selecionado.nome,
      categoria: selecionado.categoria,
      fonte: selecionado.fonte,
      quantidade: dados.quantidade,
      unidade: dados.unidade,
      quantidadeBase: dados.quantidadeBase,
      nutrients: dados.nutrients,
      origem: 'catalogo',
    };
    actions.adicionarItem(dataRegistro, tipo, item);
    setAviso(`${selecionado.nome} adicionado (${fmtQuantidade(dados.quantidade)} ${dados.unidade}).`);
    setSelecionado(null);
  }

  return (
    <div>
      <div className="header">
        <div>
          <p className="muted small">CATÁLOGO LOCAL · {FOODS.length} ALIMENTOS</p>
          <h1>Registrar</h1>
        </div>
      </div>

      <div className="notice info">
        <strong>Foto por IA: em breve.</strong> O MVP usa o catálogo por 100 g com cálculo
        proporcional exato. A interface para plugar sua própria LLM de visão já está pronta — e suas
        correções de quantidade alimentarão o dataset de treino.
      </div>

      {aviso && (
        <div className="card" style={{ marginTop: 12, background: 'var(--primary-soft)', borderColor: 'transparent' }}>
          <div className="row-between">
            <span className="small bold">✓ {aviso}</span>
            <button className="icon-btn" onClick={() => setAviso('')} aria-label="Fechar aviso">
              ✕
            </button>
          </div>
        </div>
      )}

      <div className="spacer" />

      <input
        type="search"
        placeholder="Buscar alimento (ex.: arroz, banana, frango)"
        value={termo}
        onChange={(e) => setTermo(e.target.value)}
        aria-label="Buscar alimento"
      />

      <div className="row wrap" style={{ marginTop: 10 }}>
        <button
          className={`chip ${soFavoritos ? 'active' : ''}`}
          onClick={() => setSoFavoritos(!soFavoritos)}
          type="button"
        >
          ★ Favoritos
        </button>
        {CATEGORIAS.map((c) => (
          <button
            key={c}
            className={`chip ${categoria === c ? 'active' : ''}`}
            onClick={() => setCategoria(categoria === c ? null : c)}
            type="button"
          >
            {c}
          </button>
        ))}
      </div>

      <div className="food-list">
        {lista.map((food) => (
          <div className="row" key={food.id} style={{ gap: 6 }}>
            <button
              className="icon-btn"
              aria-label={state.favoritos.includes(food.id) ? 'Remover favorito' : 'Favoritar'}
              onClick={() => actions.alternarFavorito(food.id)}
              style={{ color: state.favoritos.includes(food.id) ? 'var(--accent)' : 'var(--muted)' }}
            >
              {state.favoritos.includes(food.id) ? '★' : '☆'}
            </button>
            <button className="food-row grow" onClick={() => setSelecionado(food)} type="button">
              <div>
                <p className="nome">{food.nome}</p>
                <p className="info">
                  {food.base} {food.unidade_referencia} · {food.fonte}
                </p>
              </div>
              <span className="pill">{fmtKcal(food.kcal)}</span>
            </button>
          </div>
        ))}
        {lista.length === 0 && (
          <div className="card center">
            <p className="muted">Nenhum alimento encontrado.</p>
          </div>
        )}
      </div>

      {selecionado && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal stack">
            <div className="card stack">
              <div className="field">
                <label>Refeição</label>
                <div className="row wrap">
                  {TIPOS.map((t) => (
                    <button
                      key={t.id}
                      className={`chip ${tipo === t.id ? 'active' : ''}`}
                      onClick={() => setTipo(t.id)}
                      type="button"
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="field">
                <label htmlFor="regData">Data</label>
                <input
                  id="regData"
                  type="date"
                  max={new Date().toLocaleDateString('en-CA')}
                  value={dataRegistro}
                  onChange={(e) => setDataRegistro(e.target.value)}
                />
              </div>
            </div>

            <ItemEditor
              food={selecionado}
              quantidadeInicial={100}
              inline
              onSalvar={salvar}
              onCancelar={() => setSelecionado(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
