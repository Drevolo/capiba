# Supabase — banco multi-usuário do Capiba

O Capiba funciona **sem conta e 100% offline** por padrão (`localStorage`). A conta de usuário é
opcional e serve para sincronizar os dados entre dispositivos, com isolamento por pessoa via
Row Level Security (RLS).

## Configuração (uma vez, plano gratuito)

1. Crie um projeto em https://supabase.com/dashboard (Free tier).
2. Em **Authentication → Providers → Email**, deixe Email habilitado. Para testar sem confirmar
   email, desative *Confirm email* em *Auth → Settings* (ou configure o SMTP para produção).
3. Em **SQL Editor**, rode o conteúdo de `supabase/schema.sql`. Ele cria as 8 tabelas, índices,
   políticas RLS e as funções `capiba_load_state()` / `capiba_save_state(jsonb)`.
4. Em **Project Settings → API**, copie `Project URL` e `anon public key`.
5. No repositório, crie `.env.local` (não versionado):

```env
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=sua-anon-public-key
```

6. No GitHub, adicione as mesmas duas variáveis em **Settings → Secrets and variables → Actions →
   Variables** (`VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`) para que o build publicado no GitHub
   Pages também habilite a configuração de conta. A anon key é pública por design; a proteção é o
   RLS. Sem elas, o app continua funcionando como convidado e a tela de conta informa que a
   sincronização não está configurada.

## Como a sincronização funciona

- **Convidado**: dados só neste dispositivo, sem alteração de comportamento da v1.
- **Entrar / Criar conta**: o estado local é **mesclado** com o estado da conta (união por id/data;
  em conflito, o dado local prevalece) e enviado ao banco em uma única transação. Nada é perdido.
- **Uso logado**: cada alteração no app dispara um salvamento automático debounced (~1,5 s) via
  `capiba_save_state`. Sem internet, o app continua funcionando offline e mostra *alterações
  pendentes*; ao voltar a conexão, sincroniza automaticamente.
- **Sair**: encerra a sessão e mantém os dados no dispositivo; nada é apagado.
- **Sessão sem persistência**: `persistSession: false` e `autoRefreshToken: false` no cliente;
  nenhum token fica em `localStorage`/`sessionStorage`. Abrir ou recarregar o app pede login
  novamente, e tokens antigos (`sb-*-auth-token`) são removidos na inicialização.
- **Segurança**: todas as tabelas têm RLS (`user_id = auth.uid()`); as funções de sincronização
  exigem sessão autenticada e operam somente sobre `auth.uid()`. A chave `anon` é pública por
  design — a proteção é o RLS, não o segredo da chave.

## Modelo de dados

| Tabela | Conteúdo |
| --- | --- |
| `capiba_user_settings` | `profile`, `companion`, `favoritos`, `versao_estado`, `atualizado_em` |
| `capiba_meals` | refeições (`id`, `date`, `tipo`, `created_at`) |
| `capiba_meal_items` | itens com snapshot nutricional, quantidade, unidade e equivalência |
| `capiba_measurements` | peso por data |
| `capiba_hydration` | água (ml) por data |
| `capiba_workouts` | atividade, intensidade, duração, distância, kcal |
| `capiba_corrections` | correções rotuladas (opt-in para dataset futuro) |
| `capiba_sync_state` | última sincronização por usuário |

Todas têm `user_id uuid references auth.users(id) on delete cascade`: apagar a conta no Supabase
remove todos os dados daquela pessoa.
