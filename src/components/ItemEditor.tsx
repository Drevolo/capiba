import { useMemo, useState } from 'react';
import type { Food, Nutrients } from '../types';
import { Modal } from './Modal';
import {
  ZERO_NUTRIENTS,
  arredondarNutrientes,
  calcularNutrientes,
  fmtG,
  fmtKcal,
  fmtMg,
  fmtQuantidade,
  resolverQuantidadeBase,
} from '../domain/nutrition';

interface Props {
  food: Food;
  quantidadeInicial?: number;
  unidadeInicial?: string;
  /** Quando true, renderiza apenas o conteúdo (para embutir noutro modal). */
  inline?: boolean;
  bloqueado?: boolean;
  onSalvar: (dados: {
    quantidade: number;
    unidade: string;
    quantidadeBase: number;
    nutrients: Nutrients;
  }) => void;
  onCancelar: () => void;
}

function arredondar2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function ItemEditor({
  food,
  quantidadeInicial = 100,
  unidadeInicial,
  inline = false,
  bloqueado = false,
  onSalvar,
  onCancelar,
}: Props) {
  const unidadeRef = food.unidade_referencia;
  const [quantidadeTexto, setQuantidadeTexto] = useState(String(fmtQuantidade(quantidadeInicial)));
  const [unidade, setUnidade] = useState(unidadeInicial ?? unidadeRef);

  const resultado = useMemo(() => {
    const q = Number(quantidadeTexto.replace(',', '.'));
    if (!Number.isFinite(q) || q <= 0) {
      return { quantidade: 0, quantidadeBase: 0, nutrients: ZERO_NUTRIENTS, erro: '' };
    }
    try {
      const quantidadeBase = resolverQuantidadeBase(food, q, unidade);
      const nutrients = calcularNutrientes(food, q, unidade);
      if (q < 0.001 || quantidadeBase < 0.001 || q > 100000 || quantidadeBase > 100000 ||
          Object.values(nutrients).some(valor => !Number.isFinite(valor) || valor > 100000)) {
        throw new Error('Quantidade fora dos limites do diário. Revise a porção e a unidade.');
      }
      return {
        quantidade: q,
        quantidadeBase,
        nutrients,
        erro: '',
      };
    } catch (e) {
      return {
        quantidade: q,
        quantidadeBase: 0,
        nutrients: ZERO_NUTRIENTS,
        erro: e instanceof Error ? e.message : 'Quantidade inválida',
      };
    }
  }, [food, quantidadeTexto, unidade]);

  function trocarUnidade(nova: string) {
    const q = Number(quantidadeTexto.replace(',', '.'));
    if (Number.isFinite(q) && q > 0) {
      try {
        const base = resolverQuantidadeBase(food, q, unidade);
        const convertida =
          nova === unidadeRef
            ? base
            : base / food.equivalencias.find((e) => e.rotulo === nova)!.quantidadeBase;
        setQuantidadeTexto(String(fmtQuantidade(arredondar2(convertida))));
      } catch {
        // se quantidade inválida, apenas troca a unidade
      }
    }
    setUnidade(nova);
  }

  const exibido = arredondarNutrientes(resultado.nutrients);
  const fator = resultado.quantidadeBase / food.base;

  const conteudo = (
    <>
      <div className="row-between">
          <div>
            <h2>{food.nome}</h2>
            <p className="muted">
              {food.categoria} · base {food.base} {unidadeRef} · fonte {food.fonte}
            </p>
          </div>
          <button className="icon-btn" onClick={onCancelar} aria-label="Fechar">
            ✕
          </button>
        </div>

        <div className="card stack">
          <div className="field">
            <label htmlFor="qtd">Quantidade</label>
            <input
              id="qtd"
              className="qty-input"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={quantidadeTexto}
              onChange={(e) => setQuantidadeTexto(e.target.value)}
              data-foco-inicial
            />
          </div>

          <div className="row wrap">
            {[unidadeRef, ...food.equivalencias.map((e) => e.rotulo)].map((u) => (
              <button
                key={u}
                className={`chip ${unidade === u ? 'active' : ''}`}
                onClick={() => trocarUnidade(u)}
                type="button"
              >
                {u}
              </button>
            ))}
          </div>

          {unidade === unidadeRef && (
            <div className="row wrap">
              {[50, 100, 150, 199, 200].map((v) => (
                <button
                  key={v}
                  className={`chip ${quantidadeTexto === String(v) ? 'active' : ''}`}
                  onClick={() => setQuantidadeTexto(String(v))}
                  type="button"
                >
                  {v} {unidadeRef}
                </button>
              ))}
            </div>
          )}

          <p className="muted small">
            {resultado.quantidadeBase > 0
              ? `Cálculo proporcional: ${fmtQuantidade(resultado.quantidadeBase)} ${unidadeRef} (fator ×${fator.toFixed(2).replace('.', ',')})`
              : 'Informe uma quantidade maior que zero.'}
          </p>
          {resultado.erro && <p className="notice">{resultado.erro}</p>}
        </div>

        <div className="card">
          <div className="row-between" style={{ marginBottom: 8 }}>
            <h3>Tabela nutricional</h3>
            <span className="pill">{fmtKcal(exibido.kcal)}</span>
          </div>
          <table className="nutri-table">
            <thead>
              <tr className="muted small">
                <td>Nutriente</td>
                <td style={{ textAlign: 'right' }}>
                  Por {food.base} {unidadeRef}
                </td>
                <td style={{ textAlign: 'right' }}>Sua porção</td>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Energia</td>
                <td style={{ textAlign: 'right', color: 'var(--muted)' }}>{fmtKcal(food.kcal)}</td>
                <td>{fmtKcal(exibido.kcal)}</td>
              </tr>
              <tr>
                <td>Proteína</td>
                <td style={{ textAlign: 'right', color: 'var(--muted)' }}>{fmtG(food.proteina_g)}</td>
                <td>{fmtG(exibido.proteina_g)}</td>
              </tr>
              <tr>
                <td>Carboidrato</td>
                <td style={{ textAlign: 'right', color: 'var(--muted)' }}>{fmtG(food.carboidrato_g)}</td>
                <td>{fmtG(exibido.carboidrato_g)}</td>
              </tr>
              <tr>
                <td>Gordura</td>
                <td style={{ textAlign: 'right', color: 'var(--muted)' }}>{fmtG(food.gordura_g)}</td>
                <td>{fmtG(exibido.gordura_g)}</td>
              </tr>
              <tr>
                <td>Fibra</td>
                <td style={{ textAlign: 'right', color: 'var(--muted)' }}>{fmtG(food.fibra_g)}</td>
                <td>{fmtG(exibido.fibra_g)}</td>
              </tr>
              <tr>
                <td>Sódio</td>
                <td style={{ textAlign: 'right', color: 'var(--muted)' }}>{fmtMg(food.sodio_mg)}</td>
                <td>{fmtMg(exibido.sodio_mg)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="row">
          <button className="btn btn-secondary grow" onClick={onCancelar} type="button">
            Cancelar
          </button>
          <button
            className="btn grow"
            type="button"
            disabled={bloqueado || resultado.quantidade <= 0 || !!resultado.erro}
            onClick={() =>
              onSalvar({
                quantidade: resultado.quantidade,
                unidade,
                quantidadeBase: resultado.quantidadeBase,
                nutrients: resultado.nutrients,
              })
            }
          >
            Salvar alimento
          </button>
        </div>
    </>
  );

  if (inline) return conteudo;

  return (
    <Modal label={`Editar ${food.nome}`} onFechar={onCancelar}>
      {conteudo}
    </Modal>
  );
}
