# Supabase — banco multi-usuário do Capiba

O Capiba exige login e sincronização inicial pelo Supabase. O diário fica bloqueado na interface
após logout, recarga ou expiração de sessão. Durante uma sessão válida, o diário funciona offline.

## Configuração (uma vez, plano gratuito)

1. Crie um projeto em https://supabase.com/dashboard (Free tier).
2. Em **Authentication → Providers → Email**, habilite o provedor e a confirmação por email.
   Em **Authentication → URL Configuration**, configure **Site URL** com
   `https://drevolo.github.io/capiba/` e adicione esse mesmo endereço em **Redirect URLs**.
   Para testes locais, adicione separadamente a URL exata do Vite, por exemplo
   `http://localhost:5173/`. O cadastro envia o endereço do app em `emailRedirectTo`.
   O modelo de confirmação deve usar o link de verificação `{{ .ConfirmationURL }}`.
   Ao retornar ao Capiba, entre com email e senha. Uma resposta sem sessão por si só
   não confirma a criação de outra conta.
3. Em **SQL Editor**, rode o conteúdo de `supabase/schema.sql`. Ele cria as 8 tabelas, índices,
   políticas RLS e as funções `capiba_load_state()` / `capiba_save_state(jsonb, timestamptz)`.
4. Em **Project Settings → API**, copie `Project URL` e `anon public key`.
5. No repositório, crie `.env.local` (não versionado):

```env
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=sua-anon-public-key
```

6. No GitHub, adicione as mesmas duas variáveis em **Settings → Secrets and variables → Actions →
   Variables** (`VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`) para que o build publicado no GitHub
   Pages também habilite a configuração de conta. A anon key é pública por design; a proteção é o
   RLS. Sem as duas variáveis o aplicativo bloqueia o acesso.

## Atualização e sincronização

Faça um backup do banco e dos diários com alterações pendentes. Aplique o arquivo completo
`supabase/schema.sql` pelo SQL Editor em homologação e depois no banco de destino antes
de publicar a nova interface. O arquivo roda em uma transação e pode ser reaplicado.
A mudança de assinatura exige atualização coordenada dos clientes. Recarregue as abas antigas.

- O cliente lê a conta no login, na reconexão, no comando manual e após alterações locais.
- `revisaoServidor` é a versão de gravação. O cliente devolve o valor original com os
  microssegundos. Somente a primeira gravação admite uma revisão nula. A função serializa
  gravações da mesma conta. Uma revisão desatualizada provoca nova leitura, até três tentativas.
- O navegador guarda o último estado confirmado em uma chave por conta. Com essa base,
  a mesclagem diferencia remoções de inclusões. Sem base, preserva registros dos dois lados.
  Conflitos no mesmo campo do perfil ou no mesmo registro aguardam escolha na tela da conta.
- Sair preserva o diário e o vínculo local com a conta. O login fica na memória da aba.
  Cada conta nova usa chaves locais com o ID do usuário como sufixo. Os registros antigos
  continuam disponíveis para a conta identificada pelo vínculo ou pela base de sincronização.
  Registros sem dono identificado são preservados em separado e não entram no novo cadastro.
- As tabelas têm RLS e acesso direto revogado para os papéis da aplicação. As funções
  `security definer` usam caminhos de busca vazios, nomes qualificados e `auth.uid()`.
  O cliente usa somente a chave pública. Nunca inclua uma chave administrativa no build.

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
