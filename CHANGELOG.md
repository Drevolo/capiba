# Changelog

## 1.1.1

### Segurança
- Sessão de login mantida somente na memória (`persistSession: false`, `autoRefreshToken: false`):
  nenhum token é salvo em `localStorage` ou `sessionStorage`, e tokens persistidos por versões
  anteriores são removidos na inicialização. A cada abertura/recarregamento do app, o login é
  pedido novamente; sessões expiradas forçam novo login antes de sincronizar.

## 1.1.0

Suporte opcional a múltiplas pessoas, mantendo o modo convidado 100% offline.

### Incluído
- Configuração de conta no último passo do onboarding (com opção de continuar como convidado) e
  atalho **Capiba → Conta e sincronização** para entrar ou gerenciar a conta depois, sem adicionar
  uma 6ª aba à navegação. Cadastro e login por email + senha via Supabase Auth.
- Esquema PostgreSQL multi-usuário em `supabase/schema.sql`: 8 tabelas relacionais, índices,
  Row Level Security por `user_id = auth.uid()` e funções atômicas `capiba_load_state()` e
  `capiba_save_state(jsonb)`.
- Sincronização híbrida: ao entrar, dados locais e remotos são mesclados sem perda; alterações
  seguintes são enviadas automaticamente (debounce), com fila implícita quando offline e retry ao
  voltar a conexão. Sair não apaga dados locais.
- Build do GitHub Pages preparado para receber `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`;
  sem elas, a tela de conta informa que a sincronização não está configurada e o app segue como
  convidado.

## 1.0.0

Primeira versão estável do Capiba, promovida do protótipo de validação.

### Incluído
- Onboarding em 3 passos com objetivos (emagrecer, ganhar peso/massa, manter, Modo Leve), triagem
  de risco, metas por Mifflin-St Jeor, piso calórico de segurança e ajuste manual.
- Catálogo local de 50 alimentos por 100 g / 100 ml com equivalências caseiras e motor de cálculo
  proporcional exato (edição ilimitada de quantidade/unidade).
- Registro de refeições em 4 períodos e qualquer data, com edição e exclusão.
- Monitoramento de exercícios: 20 atividades com METs por intensidade, cálculo de gasto, ritmo,
  ajuste manual de kcal, resumo semanal e convite opcional "Comer de volta" sem alterar a meta.
- Insights: média móvel de 7 dias do peso, consistência semanal sem streak punitivo, detecção de
  plateau e gráfico semanal de movimento.
- Companheiro Capiba com níveis, conquistas e humor sem culpa; preferências de contador, água e
  metas; exportação/importação de backup JSON.
- Persistência offline versionada (migração automática v1 → v2) com validação estrita na
  importação e aviso antes de substituir ou apagar dados.
- Acessibilidade: foco visível, alvos de toque ampliados e respeito a `prefers-reduced-motion`.
- PWA instalável publicada no GitHub Pages via GitHub Actions.

### Não incluído nesta versão
- Identificação de alimentos por foto / LLM própria (fronteira `FoodVisionAnalyzer` reservada).
- Catálogo editável pelo usuário e sincronização entre dispositivos.
