# Capiba 🦫

MVP do **Capiba**: app de registro alimentar com catálogo determinístico por 100 g / 100 ml,
metas adaptáveis (emagrecer, ganhar peso, manter ou acompanhamento leve) e gamificação sem culpa.

Roda **100% offline, sem conta e sem custo** como PWA instalável no celular pelo navegador.

## Como rodar

```bash
npm install
npm run dev        # abre o servidor local (use o IP da rede para testar no celular)
npm test           # 31 testes unitários + integração da interface
npm run build      # typecheck + build de produção em dist/
npm run preview    # serve o build de produção
```

## O que está implementado no MVP

- **Onboarding em 3 passos**: objetivo, dados corporais, cálculo transparente da meta + ajuste manual.
  Triagem de risco (menor de 18, gravidez, lactação, TCA, diabetes/renal) ativa o *Modo Leve* sem
  meta calórica restritiva.
- **Catálogo local de 50 alimentos** (`src/data/foods.json`): valores por 100 g/100 ml com fonte
  (TACO / USDA / IBGE / Referência) e equivalências caseiras (xícara, colher, unidade, filé...).
- **Cálculo proporcional exato**: editar 100 g → 199 g de arroz recalcula energia, proteína,
  carboidrato, gordura, fibra e sódio (255 kcal, 5,0 g P, 55,9 g C, 0,6 g G, 0,8 g fibra, 2 mg Na).
  Somas diárias usam valores brutos e arredondam só na exibição.
- **Registro e edição ilimitados e gratuitos**: café, almoço, lanche e jantar, em qualquer data
  (inclusive ontem), com edição posterior de quantidade/unidade.
- **Hoje**: anel de energia, macros, água, humor do Capiba, opção de ocultar o contador.
- **Insights**: gráfico de peso com média móvel de 7 dias, consistência semanal sem streak punitivo,
  detecção de plateau e reavaliação periódica da meta.
- **Capiba**: conquistas por consistência, troca de objetivo preservando histórico, piso calórico de
  segurança, ajuste fino, exportação/importação de backup JSON e apagamento de dados.
- **Monitoramento de exercícios**: catálogo local de 20 atividades com METs por intensidade
  (Compendium of Physical Activities), cálculo `MET × peso × horas` (caminhada moderada 70 kg ×
  30 min = 123 kcal), duração/distância/ritmo, ajuste manual de kcal e resumo semanal. O treino
  **não altera a meta automaticamente** (evitando dupla contagem com o nível de atividade): ao
  salvar, aparece o convite opcional **"Comer de volta"** com sugestões do catálogo. Há um toggle
  desligado por padrão em *Capiba → Movimento* para somar o gasto à meta do dia, sempre
  respeitando o piso calórico. Meta semanal de movimento editável (referência OMS: 150 min
  moderados / 75 intensos; desligada no Modo Leve).

## Arquitetura

```
src/
├── data/foods.json            # catálogo (50 alimentos, base 100)
├── data/catalog.ts            # índice e busca sem acento
├── data/exercises.json        # catálogo (20 atividades, METs por intensidade)
├── data/exerciseCatalog.ts    # índice e busca de atividades
├── domain/nutrition.ts        # motor proporcional + arredondamento
├── domain/exercise.ts         # cálculo por MET, equivalentes OMS, resumos semanais
├── domain/goals.ts            # Mifflin-St Jeor, TDEE, metas, pisos, plateau
├── domain/dates.ts            # datas locais e média móvel 7d
├── domain/companion.ts        # XP, nível, conquistas, humor
├── storage/db.ts              # persistência localStorage versionada (v2) + backup
├── vision/analyzer.ts         # interface FoodVisionAnalyzer (ponto de extensão da LLM)
├── state/useCapiba.ts         # ações e estado da aplicação
├── components/                # Onboarding, abas, editor de porção e editor de treino
└── *.test.ts / *.test.tsx     # 31 testes (Vitest + Testing Library)
```

## Próximo passo: sua LLM própria de fotos

`src/vision/analyzer.ts` define `FoodVisionAnalyzer`:

```ts
export interface FoodVisionAnalyzer {
  readonly nome: string;
  readonly disponivel: boolean;
  analyze(imagem: Uint8Array): Promise<FoodCandidate[]>;
}
```

Para plugar o modelo (local via Ollama/Qwen2.5-VL ou sua LLM treinada), implemente essa interface
e troque o retorno de `criarAnalisador()`. O resultado **nunca grava direto** no diário: vira
candidatos na mesma tela de revisão do catálogo, sempre editável. As correções do usuário são
guardadas em `state.corrections` (com opt-in) como dataset rotulado para treino futuro.

## Aviso

Valores nutricionais são de referência e servem para consciência alimentar; não substituem
nutricionista ou médico. O app não prescreve dietas clínicas nem metas restritivas para menores,
grávidas, lactantes ou pessoas com histórico de transtorno alimentar.
