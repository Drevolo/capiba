import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

/** Sem variáveis configuradas, o app permanece 100% offline como convidado. */
export const sincronizacaoConfigurada = Boolean(url && anonKey);

export const supabase: SupabaseClient | null = sincronizacaoConfigurada
  ? createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null;

export function mensagemErroAuth(erro: unknown): string {
  const msg = erro instanceof Error ? erro.message : String(erro);
  if (/invalid login credentials|invalid_credentials/i.test(msg)) return 'Email ou senha incorretos.';
  if (/user already registered|already exists|duplicate key/i.test(msg)) {
    return 'Este email já possui uma conta. Entre ou recupere sua senha.';
  }
  if (/password should be at least/i.test(msg)) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (/unable to validate email|invalid email/i.test(msg)) return 'Informe um email válido.';
  if (/email not confirmed/i.test(msg)) {
    return 'Confirme seu email antes de entrar (ou desative a confirmação no Supabase para testes).';
  }
  if (/failed to fetch|network|fetch failed|timeout/i.test(msg)) {
    return 'Sem conexão com o servidor de contas. Seus dados continuam salvos neste dispositivo.';
  }
  return `Não foi possível concluir: ${msg}`;
}
