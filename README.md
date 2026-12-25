# Capiba 🦫 v1.1

App de registro alimentar e movimento com catálogo determinístico por 100 g / 100 ml, metas
adaptáveis (emagrecer, ganhar peso, manter ou acompanhamento leve) e gamificação sem culpa.

O acesso exige **login com email e senha** pelo Supabase. A primeira sincronização de cada
sessão requer conexão. Depois, o diário aceita alterações offline enquanto a sessão estiver válida.
Publicado em https://drevolo.github.io/capiba/

## Como rodar

```bash
npm install
npm run dev        # abre o servidor local (use o IP da rede para testar no celular)
npm test           # testes unitários + integração da interface
npm run build      # typecheck + build de produção em dist/
npm run preview    # serve o build de produção
```

O deploy no GitHub Pages é automático a cada push em `main` (`.github/workflows/pages.yml`),
executando `npm ci`, `npm test`, `npm run build` e publicando `dist/`.

## Funcionalidades

- **Configuração após o login** em três passos com objetivo, dados corporais e revisão da meta.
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
  segurança, ajuste fino, preferências, exportação/importação de backup JSON e apagamento de dados.
- **Monitoramento de exercícios**: catálogo local de 20 atividades com METs por intensidade
  (Compendium of Physical Activities), cálculo `MET × peso × horas` (caminhada moderada 70 kg ×
  30 min = 123 kcal), duração/distância/ritmo, ajuste manual de kcal e resumo semanal. O treino
  **não altera a meta automaticamente** (evitando dupla contagem com o nível de atividade): ao
  salvar, aparece o convite opcional **"Comer de volta"** com sugestões do catálogo. Há um toggle
  desligado por padrão em *Capiba → Movimento* para somar o gasto à meta do dia, sempre
  respeitando o piso calórico. Meta semanal de movimento editável (referência OMS: 150 min
  moderados / 75 intensos; desligada no Modo Leve).

## Conta e banco multi-usuário

O Supabase é obrigatório. Sem configuração, a tela de entrada informa que o login está indisponível.
O diário continua armazenado em `localStorage` após sair, mas a interface só é liberada após
autenticar a mesma conta e concluir a sincronização inicial.

1. Crie um projeto gratuito no Supabase e habilite **Email + senha** em Authentication.
2. Execute `supabase/schema.sql` no SQL Editor: cria 8 tabelas (`capiba_user_settings`,
   `capiba_meals`, `capiba_meal_items`, `capiba_measurements`, `capiba_hydration`,
   `capiba_workouts`, `capiba_corrections`, `capiba_sync_state`), índices, **RLS por usuário** e as
   funções atômicas `capiba_load_state()` / `capiba_save_state(jsonb, timestamptz)`.
3. Copie `.env.example` para `.env.local` com `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`. No
   GitHub, defina as mesmas duas variáveis em *Settings → Secrets and variables → Actions →
   Variables* para o build do Pages. Detalhes em `supabase/README.md`.

A tela inicial oferece login e cadastro. Se o Supabase exigir confirmação por email, confirme
o endereço e entre. Contas sem perfil respondem às perguntas sobre objetivo, nome, idade,
sexo, altura, peso e atividade. O peso desejado só é solicitado para ganho ou perda de peso.
A confirmação do resumo salva o perfil e a primeira pesagem. Contas com perfil vão direto ao diário.
 Após entrar, use **Capiba → Conta e sincronização**
para conferir a sincronização ou sair. A recarga da página exige novo login.
Ao entrar, o app compara o diário local e o remoto com a última versão confirmada.
Alterações independentes são combinadas. Se houver conflito no mesmo registro, a tela da conta
permite escolher a versão a manter. Ao reconectar, o app consulta o servidor novamente.
Cada conta tem seu próprio diário no navegador. Sair mantém os dados da conta para o próximo login. O bloqueio da interface não criptografa os dados locais.

**Atualização do banco** — aplique o esquema atualizado antes de publicar o cliente.
A versão anterior da função de gravação é substituída. Consulte `supabase/README.md`.

**Segurança da sessão:** o login fica apenas na memória da aba (`persistSession: false`,
`autoRefreshToken: false`); nenhum token é gravado em `localStorage` ou `sessionStorage`, e tokens
deixados por versões anteriores são apagados ao abrir o app. A cada abertura/recarregamento é
necessário entrar novamente; se a sessão expirar, o app pede login de novo antes de sincronizar.
A chave `anon` é pública por design — o isolamento entre pessoas é garantido pelo RLS
(`user_id = auth.uid()`), não por segredo de chave. Nenhuma telemetria é enviada.

## Backup

Ao limpar dados do navegador ou trocar de aparelho, use **Capiba → Seus dados →
Exportar JSON**. Importações passam por validação estrita e substituem o estado atual (com
confirmação prévia). O formato é estável e documentado em `src/types.ts` (`AppState`).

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
├── storage/db.ts              # persistência localStorage versionada (v2), validação + backup
├── services/supabase.ts       # cliente do Supabase + mensagens de erro
├── services/sync.ts           # mesclagem local ↔ remoto e chamadas RPC
├── state/useCapiba.ts         # ações e estado da aplicação
├── state/useAuth.ts           # sessão, sync automático e modo offline
├── components/                # Onboarding, abas (inclui login), editor de porção e de treino
└── *.test.ts / *.test.tsx     # testes (Vitest + Testing Library)

supabase/
├── schema.sql                 # tabelas, índices, RLS e funções de sincronização
└── README.md                  # passo a passo de configuração do projeto gratuito
```

`src/vision/analyzer.ts` mantém a fronteira `FoodVisionAnalyzer` isolada do resto do app: uma
implementação futura devolve candidatos para revisão no catálogo, sem gravar direto no diário.

## Aviso

Valores nutricionais e gastos calóricos são estimativas de referência e servem para consciência
alimentar; não substituem nutricionista ou médico. O app não prescreve dietas clínicas nem metas
restritivas para menores, grávidas, lactantes ou pessoas com histórico de transtorno alimentar.
