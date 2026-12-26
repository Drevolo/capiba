import { Scanner, type Leitura } from './Scanner';
import { ensinar } from '../vision/analyzer';
import { ScanLine } from 'lucide-react';
import { Search, Star, Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { AppState, Food, MealItem, TipoRefeicao } from '../types';
import type { CapibaActions } from '../state/useCapiba';
import { CATEGORIAS, buscarFoods, FOODS, FOODS_BY_ID } from '../data/catalog';
import { hojeISO } from '../domain/dates';
import { fmtKcal, fmtQuantidade } from '../domain/nutrition';
import { ItemEditor } from './ItemEditor';
import { Modal } from './Modal';

const TIPOS: { id: TipoRefeicao; label: string }[] = [
  { id: 'cafe', label: 'Café' },
  { id: 'almoco', label: 'Almoço' },
  { id: 'lanche', label: 'Lanche' },
  { id: 'jantar', label: 'Jantar' },
];

export interface PedidoRegistro {
  seq: number;
  foto?: boolean;
  tipo: TipoRefeicao;
  data: string;
  /** Quando > 0, mostra a sugestão opcional de "comer de volta" após um treino. */
  sugestaoKcal?: number;
}

const LANCHES_SUGERIDOS = ['banana_prata', 'iogurte_grego_natural', 'maca', 'queijo_minas'];

interface Props {
  usuario: string;
  state: AppState;
  actions: CapibaActions;
  pedido: PedidoRegistro;
  aoAbrirFoto: () => void;
  onDispensarSugestao: () => void;
}

export function TabRegistrar({ usuario, state, actions, pedido, aoAbrirFoto, onDispensarSugestao }: Props) {
  const [revisao, revisar] = useState(0);
  const [scanner, abrirScanner] = useState(false);
  const [leitura, definirLeitura] = useState<Leitura | null>(null);
  const [termo, setTermo] = useState('');
  const [categoria, setCategoria] = useState<string | null>(null);
  const [soFavoritos, setSoFavoritos] = useState(false);
  const [selecionado, setSelecionado] = useState<Food | null>(null);
  const [quantidadeSugestao, setQuantidadeSugestao] = useState<number | undefined>(undefined);
  const [tipo, setTipo] = useState<TipoRefeicao>(pedido.tipo);
  const [dataRegistro, setDataRegistro] = useState(pedido.data);
  const dataInvalida = !dataRegistro || dataRegistro > hojeISO() || dataRegistro.length !== 10;
  const [aviso, setAviso] = useState('');

  // Sincroniza o tipo/data ao chegar pelo botão "+" de uma refeição do Hoje
  // ou pelo "Comer de volta" de um treino.
  useEffect(() => {
    abrirScanner(!!pedido.foto);
    if (pedido.foto) { revisar(0); aoAbrirFoto(); }
    definirLeitura(null);
    setSelecionado(null);
    setTipo(pedido.tipo);
    setDataRegistro(pedido.data);
    setTermo('');
    setCategoria(null);
    setSoFavoritos(false);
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
    if (!selecionado || dataInvalida) return;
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
      origem: leitura ? 'ia' : 'catalogo',
    };
    actions.adicionarItem(dataRegistro, tipo, item);
    let mensagem = `${selecionado.nome} adicionado (${fmtQuantidade(dados.quantidade)} ${dados.unidade}).`;
    if (leitura?.vetor) {
      try {
        ensinar(usuario, { vetor: leitura.vetor, foodId: selecionado.id, quantidadeBase: dados.quantidadeBase });
      } catch { mensagem += ' O modelo não pôde guardar este exemplo.'; }
    }
    setAviso(mensagem);
    definirLeitura(null);
    if (leitura?.maisItens) revisar(n => n + 1);
    else abrirScanner(false);
    setSelecionado(null);
    setQuantidadeSugestao(undefined);
    if (pedido.sugestaoKcal) onDispensarSugestao();
  }

  const sugestao = pedido.sugestaoKcal ?? 0;
  const mensagemReposicao =
    state.profile?.objetivo === 'gain'
      ? `Seu treino estimou ~${sugestao} kcal. Repor ajuda a manter o superávit — sem exagero.`
      : `Seu treino estimou ~${sugestao} kcal. Repor é opcional e neutro: está tudo bem não repor.`;

  return (
    <div>
      <div className="header">
        <div>
          <p className="muted small">CATÁLOGO LOCAL · {FOODS.length} ALIMENTOS</p>
          <h1>Registrar</h1>
        </div>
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

      {sugestao > 0 && (
        <div className="card stack" style={{ marginTop: 12, background: 'var(--primary-soft)', borderColor: 'transparent' }}>
          <div className="row-between">
            <h3>🍎 Comer de volta?</h3>
            <button className="icon-btn" onClick={onDispensarSugestao} aria-label="Sem reposição">✕</button>
          </div>
          <p className="small">{mensagemReposicao}</p>
          <p className="muted small">A meta do dia não muda. Escolha um lanche ou siga seu plano:</p>
          <div className="row wrap">
            {LANCHES_SUGERIDOS.map((id) => {
              const food = FOODS_BY_ID.get(id);
              if (!food || food.kcal <= 0) return null;
              const qtd = Math.min(400, Math.max(20, Math.round((sugestao / food.kcal) * food.base / 10) * 10));
              return (
                <button
                  key={id}
                  type="button"
                  className="chip"
                  onClick={() => { setQuantidadeSugestao(qtd); setSelecionado(food); }}
                >
                  + {food.nome} (~{Math.round(food.kcal * qtd / food.base)} kcal)
                </button>
              );
            })}
          </div>
        </div>
      )}

      {scanner ? <Scanner usuario={usuario} revisao={revisao} aoFechar={() => abrirScanner(false)}
        aoEscolher={(food, dados) => {
          definirLeitura(dados);
          setSelecionado(food);
          setQuantidadeSugestao(dados.habitual);
        }} /> : <button className="btn btn-secondary abrir-foto" type="button"
          onClick={() => { revisar(0); abrirScanner(true); setAviso(''); }}><ScanLine size={19}/> Identificar por foto</button>}

      <div className="control">
        <Search size={21} />
        <input
        type="search"
        placeholder="Buscar arroz, banana, frango…"
        value={termo}
        onChange={(e) => setTermo(e.target.value)}
        aria-label="Buscar alimento"
        />
      </div>

      <div className="row wrap food-filters" style={{ marginTop: 10 }}>
        <button
          aria-pressed={soFavoritos} className={`chip ${soFavoritos ? 'active' : ''}`}
          onClick={() => setSoFavoritos(!soFavoritos)}
          type="button"
        >
          ★ Favoritos
        </button>
        {CATEGORIAS.map((c) => (
          <button
            key={c}
            aria-pressed={categoria === c} className={`chip ${categoria === c ? 'active' : ''}`}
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
              <Star size={19} fill={state.favoritos.includes(food.id) ? 'currentColor' : 'none'} />
            </button>
            <button
              className="food-row grow"
              onClick={() => { setQuantidadeSugestao(undefined); setSelecionado(food); }}
              type="button"
            >
              <div>
                <p className="nome">{food.nome}</p>
                <p className="info">
                  {food.base} {food.unidade_referencia} · {food.fonte}
                </p>
              </div>
              <span className="pill">{fmtKcal(food.kcal)}</span><Plus size={20} />
            </button>
          </div>
        ))}
        {lista.length === 0 && (
          <div className="card center">
            <p className="muted">{soFavoritos ? 'Use a estrela ao lado de um alimento para adicioná-lo aos favoritos.' : 'Nenhum alimento encontrado.'}</p>
            <button className="btn btn-ghost" type="button" onClick={() => { setTermo(''); setCategoria(null); setSoFavoritos(false); }}>Mostrar todos os alimentos</button>
          </div>
        )}
      </div>

      {selecionado && (
        <Modal label="Registrar alimento" onFechar={() => { setSelecionado(null); definirLeitura(null); setQuantidadeSugestao(undefined); }}>
            <div className="card stack">
              <div className="field">
                <label>Refeição</label>
                <div className="row wrap">
                  {TIPOS.map((t) => (
                    <button
                      key={t.id}
                      aria-pressed={tipo === t.id} className={`chip ${tipo === t.id ? 'active' : ''}`}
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
                  id="regData" required aria-invalid={dataInvalida}
                  type="date"
                  max={hojeISO()}
                  value={dataRegistro}
                  onChange={(e) => setDataRegistro(e.target.value)}
                />
                {dataInvalida && <small role="alert">Informe uma data até hoje.</small>}
              </div>
            </div>

            {leitura && <p className="notice info">
              {leitura.habitual ? 'Porção habitual sugerida com base nos seus registros.' : 'A quantidade inicial é apenas uma referência.'}
              {' '}Confira a porção real. A foto não mede o peso.
            </p>}
            <ItemEditor
              food={selecionado}
              quantidadeInicial={quantidadeSugestao ?? 100}
              inline
              bloqueado={dataInvalida}
              onSalvar={salvar}
              onCancelar={() => { setSelecionado(null); definirLeitura(null); setQuantidadeSugestao(undefined); }}
            />
        </Modal>
      )}
    </div>
  );
}
