"""Referência experimental para sólidos com foto superior e área anotada."""
import csv
import json
import math
import sys
from collections import defaultdict
from pathlib import Path
from statistics import median


def carregar(caminho):
    raiz = Path(__file__).resolve().parents[2]
    catalogo = json.loads((raiz / 'src/data/foods.json').read_text(encoding='utf-8'))
    solidos = {f['id'] for f in catalogo if f['unidade_referencia'] == 'g'}
    grupos, regioes = {}, set()
    with open(caminho, encoding='utf-8-sig', newline='') as arquivo:
        for linha, r in enumerate(csv.DictReader(arquivo), 2):
            grupo, parte, alimento = r['grupo'], r['parte'], r['food_id']
            regiao = (r['prato'], r['regiao'])
            if not all(x.strip() for x in (grupo, *regiao)) or regiao in regioes:
                raise ValueError(f'Linha {linha} com região repetida ou ID vazio')
            regioes.add(regiao)
            if parte not in ('treino', 'validacao', 'teste') or alimento not in solidos:
                raise ValueError(f'Linha {linha} com divisão ou alimento inválido')
            for chave in [('grupo', grupo), ('prato', r['prato'])]:
                if grupos.setdefault(chave, parte) != parte:
                    raise ValueError(f'Linha {linha} mistura divisões')
            d, fracao, peso = (float(r[k]) for k in ('diametro_cm', 'fracao_area', 'peso_g'))
            if not (0 < d <= 100 and 0 < fracao <= 1 and 0 < peso <= 100000):
                raise ValueError(f'Linha {linha} com medida inválida')
            area = math.pi * (d / 2) ** 2 * fracao
            yield parte, alimento, area, peso


def treinar(caminho, avaliar):
    dados = defaultdict(list)
    for parte, alimento, area, peso in carregar(caminho):
        dados[parte, alimento].append((area, peso))
    resultado = {}
    for alimento in sorted({a for _, a in dados}):
        treino = dados['treino', alimento]
        amostra = dados[avaliar, alimento]
        if not treino:
            raise ValueError(f'Sem treino para {alimento}')
        coef = median(p / a for a, p in treino)
        fixo = median(p for _, p in treino)
        item = dict(n_treino=len(treino), g_por_cm2=coef, mediana_g=fixo, n_avaliacao=len(amostra))
        if amostra:
            item['mae_area_g'] = sum(abs(a * coef - p) for a, p in amostra) / len(amostra)
            item['mae_fixo_g'] = sum(abs(fixo - p) for _, p in amostra) / len(amostra)
        resultado[alimento] = item
    if not any(x['n_avaliacao'] for x in resultado.values()):
        raise ValueError('Sem amostras para avaliação')
    return {'avaliacao': avaliar, 'alimentos': resultado}


if __name__ == '__main__':
    if len(sys.argv) != 3 or sys.argv[2] not in ('validacao', 'teste'):
        sys.exit('Uso: python treinar.py dados.csv validacao|teste')
    print(json.dumps(treinar(sys.argv[1], sys.argv[2]), indent=2, allow_nan=False))
