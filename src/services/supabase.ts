import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

/**
 * Por segurança, nenhum token de sessão fica persistido no navegador.
 * A sessão vive apenas na memória da aba: ao recarregar ou reabrir o app, é preciso entrar de novo.
 * Remove também chaves deixadas por versões anteriores que persistiam sessão.
 */
function limparSessoesPersistidas(): void {
  for (const nome of ['localStorage', 'sessionStorage'] as const) {
    try {
      const storage = globalThis[nome];
      const chaves: string[] = [];
      for (let i = 0; i < storage.length; i++) {
        const chave = storage.key(i);
        if (
          chave &&
          ((chave.startsWith('sb-') && chave.endsWith('-auth-token')) ||
            chave === 'supabase.auth.token')
        ) {
          chaves.push(chave);
        }
      }
      for (const chave of chaves) storage.removeItem(chave);
    } catch {
      // armazenamento bloqueado (modo privado): nada a limpar
    }
  }
}

limparSessoesPersistidas();

/** Sem variáveis configuradas, o app permanece 100% offline como convidado. */
export const sincronizacaoConfigurada = Boolean(url && anonKey);

export const supabase: SupabaseClient | null = sincronizacaoConfigurada
  ? createClient(url, anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    })
  : null;

/** Supabase pode retornar objetos de erro planos (não instâncias de Error). */
function mensagemDe(erro: unknown): string {
  if (erro instanceof Error) return erro.message;
  if (erro && typeof erro === 'object' && 'message' in erro && typeof erro.message === 'string') {
    return erro.message;
  }
  return String(erro);
}

export function mensagemErroAuth(erro: unknown): string {
  const msg = mensagemDe(erro);
  if (/invalid login credentials|invalid_credentials/i.test(msg)) return 'Email ou senha incorretos.';
  if (/user already registered|already exists|duplicate key/i.test(msg)) {
    return 'Este email já possui uma conta. Entre ou recupere sua senha.';
  }
  if (/password should be at least/i.test(msg)) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (/unable to validate email|invalid email/i.test(msg)) return 'Informe um email válido.';
  if (/email not confirmed/i.test(msg)) {
    return 'Confirme seu email antes de entrar.';
  }
  if (ehSessaoExpirada(erro)) {
    return 'Sua sessão expirou. Entre novamente para continuar sincronizando.';
  }
  if (/CONFLITO_SINCRONIZACAO/i.test(msg)) {
    return 'Seus dados mudaram em outro dispositivo. Tente sincronizar novamente.';
  }
  if (/failed to fetch|network|fetch failed|timeout/i.test(msg)) {
    return 'Sem conexão com o servidor de contas. Seus dados continuam salvos neste dispositivo.';
  }
  return `Não foi possível concluir: ${msg}`;
}

/** Só reconhece erros explícitos de sessão/token — não qualquer mensagem que contenha "401". */
export function ehSessaoExpirada(erro: unknown): boolean {
  const msg = mensagemDe(erro);
  return /jwt expired|token expired|expired token|session not found|auth session missing|refresh_token_not_found|invalid refresh token/i.test(
    msg,
  );
}
