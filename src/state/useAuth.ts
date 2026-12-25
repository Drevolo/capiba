import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import type { AppState } from '../types';
import { ehSessaoExpirada, mensagemErroAuth, supabase } from '../services/supabase';
import { carregarEstadoRemoto, mesclarEstados, salvarEstadoRemoto } from '../services/sync';

export type StatusSync = 'desligada' | 'sincronizado' | 'sincronizando' | 'pendente' | 'erro';

export interface ResultadoAuth {
  ok: boolean;
  mensagem?: string;
}

/** Sessão + sincronização híbrida: convidado offline ou conta no Supabase. */
export function useAuth(state: AppState, substituirEstado: (novo: AppState) => void) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<StatusSync>('desligada');
  const [erroSync, setErroSync] = useState('');
  const [sincronizando, setSincronizando] = useState(false);

  const stateRef = useRef(state);
  stateRef.current = state;
  const ultimoSalvoRef = useRef('');
  const aplicandoRemotoRef = useRef(false);
  const contaAtivaRef = useRef<string | null>(null);

  const encerrarSessaoExpirada = useCallback((erro: unknown): boolean => {
    if (!ehSessaoExpirada(erro)) return false;
    void supabase?.auth.signOut();
    setUser(null);
    return true;
  }, []);

  const sincronizarAgora = useCallback(async (estado?: AppState) => {
    if (!supabase || !contaAtivaRef.current) return;
    const alvo = estado ?? stateRef.current;
    if (!navigator.onLine) {
      setStatus('pendente');
      return;
    }
    setSincronizando(true);
    setStatus('sincronizando');
    try {
      await salvarEstadoRemoto(supabase, alvo);
      ultimoSalvoRef.current = JSON.stringify(alvo);
      setErroSync('');
      setStatus('sincronizado');
    } catch (e) {
      if (encerrarSessaoExpirada(e)) return;
      setErroSync(mensagemErroAuth(e));
      setStatus(navigator.onLine ? 'erro' : 'pendente');
    } finally {
      setSincronizando(false);
    }
  }, [encerrarSessaoExpirada]);

  /** Baixa o estado da conta, mescla com o local e grava o resultado. */
  const carregarEMesclar = useCallback(
    async (aindaAtivo: () => boolean = () => true) => {
      if (!supabase || !contaAtivaRef.current) return;
      setSincronizando(true);
      setStatus('sincronizando');
      try {
        const remoto = await carregarEstadoRemoto(supabase);
        if (!aindaAtivo()) return;
        const mesclado = mesclarEstados(stateRef.current, remoto);
        aplicandoRemotoRef.current = true;
        substituirEstado(mesclado);
        ultimoSalvoRef.current = JSON.stringify(mesclado);
        await salvarEstadoRemoto(supabase, mesclado);
        if (!aindaAtivo()) return;
        setErroSync('');
        setStatus('sincronizado');
      } catch (e) {
        if (!aindaAtivo()) return;
        if (encerrarSessaoExpirada(e)) return;
        setErroSync(mensagemErroAuth(e));
        setStatus('pendente');
      } finally {
        aplicandoRemotoRef.current = false;
        if (aindaAtivo()) setSincronizando(false);
      }
    },
    [substituirEstado, encerrarSessaoExpirada],
  );

  useEffect(() => {
    if (!supabase) return;
    let ativo = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (ativo) setUser(data.session?.user ?? null);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (ativo) setUser(session?.user ?? null);
    });
    return () => {
      ativo = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // Ao entrar: mescla dados locais + remotos sem perder nada e sobe o resultado.
  useEffect(() => {
    if (!supabase || !user) {
      contaAtivaRef.current = null;
      ultimoSalvoRef.current = '';
      setStatus('desligada');
      return;
    }
    let ativo = true;
    contaAtivaRef.current = user.id;
    void carregarEMesclar(() => ativo);
    return () => {
      ativo = false;
    };
  }, [user, carregarEMesclar]);

  // Qualquer alteração no estado local é enviada após um pequeno debounce.
  useEffect(() => {
    if (!supabase || !user || aplicandoRemotoRef.current) return;
    const serializado = JSON.stringify(state);
    if (serializado === ultimoSalvoRef.current) return;
    if (!navigator.onLine) {
      setStatus('pendente');
      return;
    }
    setStatus('sincronizando');
    const timer = window.setTimeout(() => {
      void sincronizarAgora(state);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [state, user, sincronizarAgora]);

  useEffect(() => {
    function aoVoltarOnline() {
      if (!contaAtivaRef.current) return;
      // Se a entrada aconteceu offline, mescla primeiro para não sobrescrever a conta.
      if (ultimoSalvoRef.current) void sincronizarAgora();
      else void carregarEMesclar();
    }
    window.addEventListener('online', aoVoltarOnline);
    return () => window.removeEventListener('online', aoVoltarOnline);
  }, [sincronizarAgora, carregarEMesclar]);

  const entrar = useCallback(async (email: string, senha: string): Promise<ResultadoAuth> => {
    if (!supabase) return { ok: false, mensagem: 'Sincronização não está configurada neste build.' };
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
      if (error) return { ok: false, mensagem: mensagemErroAuth(error) };
      return { ok: true };
    } catch (e) {
      return { ok: false, mensagem: mensagemErroAuth(e) };
    }
  }, []);

  const cadastrar = useCallback(async (email: string, senha: string): Promise<ResultadoAuth> => {
    if (!supabase) return { ok: false, mensagem: 'Sincronização não está configurada neste build.' };
    try {
      const { data, error } = await supabase.auth.signUp({ email, password: senha });
      if (error) return { ok: false, mensagem: mensagemErroAuth(error) };
      if (!data.session) {
        return { ok: true, mensagem: 'Conta criada! Confirme seu email para entrar e sincronizar.' };
      }
      return { ok: true };
    } catch (e) {
      return { ok: false, mensagem: mensagemErroAuth(e) };
    }
  }, []);

  const sair = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setUser(null);
    setStatus('desligada');
    setErroSync('');
  }, []);

  return {
    user,
    status,
    erroSync,
    sincronizando,
    entrar,
    cadastrar,
    sair,
    sincronizarAgora,
  };
}

export type AuthActions = ReturnType<typeof useAuth>;
