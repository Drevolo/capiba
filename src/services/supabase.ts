import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { cofre, opcoesSessao, origemAndroid } from './sessaoAndroid';

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

/**
 * Por segurança, nenhum token de sessão fica persistido no navegador.
 * No APK, somente o cofre nativo pode guardar a sessão.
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

export function destinoConfirmacao(origem = window.location.origin, base = import.meta.env.BASE_URL) {
  if (origem === origemAndroid) return 'https://drevolo.github.io/capiba/';
  return new URL(base, origem).href;
}

// A confirmação é processada pelo Supabase. O Capiba exige login por senha
// e descarta as credenciais do link antes de inicializar o cliente.
function tratarRetornoEmail(): string {
  if (typeof window === 'undefined') return '';
  const url = new URL(window.location.href);
  const fragmento = new URLSearchParams(url.hash.slice(1));
  const tem = (campo: string) => fragmento.has(campo) || url.searchParams.has(campo);
  if (!['access_token', 'refresh_token', 'error', 'error_code', 'code'].some(tem)) return '';
  window.history.replaceState(window.history.state, '', url.pathname);
  if (tem('error') || tem('error_code')) {
    return 'O link de confirmação expirou ou é inválido. Se você já confirmou o email, entre com sua senha. Caso contrário, solicite um novo link.';
  }
  return 'Entre com seu email e senha para continuar no Capiba.';
}

export const avisoRetornoEmail = tratarRetornoEmail();

/** Sem as variáveis, o acesso permanece bloqueado. */
export const sincronizacaoConfigurada = Boolean(url && anonKey);

export const supabase: SupabaseClient | null = sincronizacaoConfigurada
  ? createClient(url, anonKey, {
      auth: {
        ...opcoesSessao(url, cofre),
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

export function limiteDeEmail(erro: unknown): boolean {
  const codigo = erro && typeof erro === 'object' && 'code' in erro ? erro.code : null;
  return codigo === 'over_email_send_rate_limit' ||
    /email rate limit exceeded|over_email_send_rate_limit/i.test(mensagemDe(erro));
}

export function mensagemErroAuth(erro: unknown): string {
  if (limiteDeEmail(erro)) {
    return 'O limite de envio de emails foi atingido. Confira sua caixa de entrada e o spam. Se já confirmou o email, entre com sua senha. Para pedir outro envio, tente mais tarde.';
  }
  const msg = mensagemDe(erro);
  if (/invalid login credentials|invalid_credentials/i.test(msg)) return 'Email ou senha incorretos.';
  if (/user already registered|user_already_exists|email_exists|email already exists/i.test(msg)) {
    return 'Este email já possui uma conta. Entre com sua senha.';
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
