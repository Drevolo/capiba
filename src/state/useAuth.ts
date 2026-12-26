import { useCallback, useEffect, useRef, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import type { AppState } from '../types';
import { limiteDeEmail, destinoConfirmacao, ehSessaoExpirada, mensagemErroAuth, supabase } from '../services/supabase';
import { carregarEstadoRemoto, iguais, mesclarEstados, salvarEstadoRemoto } from '../services/sync';
import { cofre } from '../services/sessaoAndroid';
import {
  importarEstado,
  salvarEstado,
  carregarBaseSincronizacao,
  salvarBaseSincronizacao,
} from '../storage/db';

export type StatusSync = 'desligada' | 'sincronizado' | 'sincronizando' | 'pendente' | 'erro';

export interface ResultadoAuth {
  ok: boolean;
  mensagem?: string;
  limiteEmail?: boolean;
}

function ehConflito(erro: unknown): boolean {
  const msg =
    erro instanceof Error
      ? erro.message
      : erro && typeof erro === 'object' && 'message' in erro && typeof erro.message === 'string'
        ? erro.message
        : String(erro);
  return /CONFLITO_SINCRONIZACAO/i.test(msg);
}

export function useSessao() {
  const [user, setUser] = useState<User | null>(null);
  const [restaurando, setRestaurando] = useState(Boolean(cofre && supabase));
  const encerrarSessaoExpirada = useCallback((erro: unknown): boolean => {
    if (!ehSessaoExpirada(erro)) return false;
    void supabase?.auth.signOut({ scope: 'local' });
    setUser(null);
    return true;
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let ativo = true;
    let recebeuEvento = false;
    let temporizador: number | undefined;
    let expiraEm = 0;

    function verificarValidade() {
      window.clearTimeout(temporizador);
      if (!ativo || !expiraEm) return;
      const restante = expiraEm - Date.now();
      if (restante <= 0) {
        expiraEm = 0;
        encerrarSessaoExpirada(new Error('JWT expired'));
        return;
      }
      temporizador = window.setTimeout(verificarValidade, Math.min(restante, 2147483647));
    }

    function aplicarSessao(sessao: Session | null) {
      if (!ativo) return;
      // O SDK renova a sessão no Android, inclusive ao retornar do segundo plano.
      expiraEm = cofre ? 0 : (sessao?.expires_at ?? 0) * 1000;
      setRestaurando(false);
      setUser(sessao?.user ?? null);
      verificarValidade();
    }

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      recebeuEvento = true;
      aplicarSessao(session);
    });
    void supabase.auth.getSession().then(({ data }) => {
      if (!recebeuEvento) aplicarSessao(data.session);
    }).catch(() => {
      if (!recebeuEvento) aplicarSessao(null);
    });
    document.addEventListener('visibilitychange', verificarValidade);
    window.addEventListener('pageshow', verificarValidade);
    return () => {
      ativo = false;
      window.clearTimeout(temporizador);
      document.removeEventListener('visibilitychange', verificarValidade);
      window.removeEventListener('pageshow', verificarValidade);
      listener.subscription.unsubscribe();
    };
  }, [encerrarSessaoExpirada]);

  return { user, setUser, encerrarSessaoExpirada, restaurando };
}

export function useAuth(
  state: AppState,
  substituirEstado: (novo: AppState) => void,
  { user, setUser, encerrarSessaoExpirada }: ReturnType<typeof useSessao>,
) {
  const [contaLiberada, setContaLiberada] = useState<string | null>(null);
  const [status, setStatus] = useState<StatusSync>('desligada');
  const [erroSync, setErroSync] = useState('');
  const [sincronizando, setSincronizando] = useState(false);

  const stateRef = useRef(state);
  stateRef.current = state;
  const ultimoSalvoRef = useRef('');
  const perfilConfirmado = useRef(false);
  const contaAtivaRef = useRef<string | null>(null);
  const geracao = useRef(0);
  const ocupado = useRef(false);
  const repetir = useRef(false);
  type Escolha = 'local' | 'remoto';
  const escolhas = useRef(new Map<string, Escolha>());
  const [conflito, setConflito] = useState<{
    id: string; grupo: string; chave: string; local: unknown; remoto: unknown;
  } | null>(null);

  /**
   * Ciclo único de sincronização (login, edição, botão manual e reconexão):
   * baixa o remoto, mescla de três vias com a última base conhecida e grava de forma atômica.
   * Nunca sobrescreve o banco às cegas, mesmo quando outro dispositivo editou antes.
   */
  const sincronizar = useCallback(
    async (forcar = false): Promise<void> => {
      const userId = contaAtivaRef.current;
      const ciclo = geracao.current;
      if (!supabase || !userId) return;
      if (ocupado.current) {
        repetir.current = true;
        return;
      }
      if (!forcar && JSON.stringify(stateRef.current) === ultimoSalvoRef.current) return;
      if (!navigator.onLine) {
        setStatus('pendente');
        return;
      }

      ocupado.current = true;
      setSincronizando(true);
      setStatus('sincronizando');
      setErroSync('');
      setConflito(null);
      try {
        for (let tentativa = 0; tentativa < 3; tentativa++) {
          try {
            const base = carregarBaseSincronizacao(userId);
            const leitura = await carregarEstadoRemoto(supabase);
            if (geracao.current !== ciclo) return;
            const remoto = leitura?.estado ?? null;
            const local = stateRef.current;
            const combinado = mesclarEstados(local, remoto, base, (grupo, chave, l, r) => {
              const id = JSON.stringify([grupo, chave, l, r]);
              const escolha = escolhas.current.get(id);
              if (escolha) return escolha;
              setConflito({ id, grupo, chave, local: l, remoto: r });
              throw new Error('Escolha qual versão manter para continuar a sincronização.');
            });
            // Verifica o estado inteiro antes de substituir dados no servidor.
            const mesclado = importarEstado(JSON.stringify(combinado));
            const confirmado = remoto && iguais(mesclado, remoto)
              ? remoto
              : await salvarEstadoRemoto(supabase, mesclado, leitura?.revisao ?? null);
            if (geracao.current !== ciclo) return;

            const atual = stateRef.current;
            const proximo = atual === local ? confirmado
              : mesclarEstados(atual, confirmado, local, () => 'local');
            // A base nunca deve avançar além do diário que sobrevive à recarga.
            if (!salvarEstado(proximo, userId)) throw new Error('Não foi possível salvar o diário neste aparelho.');
            salvarBaseSincronizacao(userId, confirmado);
            perfilConfirmado.current = !!confirmado.profile?.onboarded;
            ultimoSalvoRef.current = JSON.stringify(confirmado);
            escolhas.current.clear();
            if (!iguais(proximo, atual)) {
              stateRef.current = proximo;
              substituirEstado(proximo);
            } else if (iguais(proximo, confirmado)) {
              ultimoSalvoRef.current = JSON.stringify(atual);
            }
            repetir.current = !iguais(proximo, confirmado);
            setContaLiberada(userId);
            setStatus(repetir.current ? 'pendente' : 'sincronizado');
            return;
          } catch (e) {
            if (geracao.current !== ciclo) return;
            if (cofre && tentativa === 0 && ehSessaoExpirada(e)) {
              const renovacao = await supabase.auth.refreshSession();
              if (geracao.current !== ciclo) return;
              if (renovacao.error) throw renovacao.error;
              if (renovacao.data.session?.user.id === userId) continue;
            }
            if (tentativa < 2 && ehConflito(e)) continue;
            throw e;
          }
        }
      } catch (e) {
        if (geracao.current !== ciclo || encerrarSessaoExpirada(e)) return;
        setErroSync(mensagemErroAuth(e));
        setStatus(navigator.onLine ? 'erro' : 'pendente');
      } finally {
        if (geracao.current === ciclo) {
          ocupado.current = false;
          setSincronizando(false);
          if (repetir.current) {
            repetir.current = false;
            void sincronizar(true);
          }
        }
      }
    },
    [substituirEstado, encerrarSessaoExpirada],
  );

  const userId = user?.id;
  useEffect(() => {
    setContaLiberada(null);
    contaAtivaRef.current = userId ?? null;
    ultimoSalvoRef.current = '';
    perfilConfirmado.current = false;
    escolhas.current.clear();
    setConflito(null);
    setErroSync('');
    setSincronizando(false);
    if (userId) void sincronizar(true);
    else setStatus('desligada');
    return () => {
      geracao.current++;
      contaAtivaRef.current = null;
      ocupado.current = repetir.current = false;
    };
  }, [userId, sincronizar]);

  // Qualquer alteração local é enviada após um pequeno debounce (sempre passando pelo merge).
  useEffect(() => {
    if (!supabase || !user) return;
    const serializado = JSON.stringify(state);
    if (serializado === ultimoSalvoRef.current) return;
    if (!navigator.onLine) {
      setStatus('pendente');
      return;
    }
    if (!ocupado.current) setStatus('pendente');
    // Confirma o perfil recém-criado sem aguardar a pausa entre edições.
    if (contaLiberada === user.id && state.profile?.onboarded && !perfilConfirmado.current) {
      void sincronizar();
      return;
    }
    const timer = window.setTimeout(() => {
      void sincronizar();
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [state, user, sincronizar, contaLiberada]);

  useEffect(() => {
    function aoVoltarOnline() {
      if (!contaAtivaRef.current) return;
      void sincronizar(true);
    }
    window.addEventListener('online', aoVoltarOnline);
    return () => window.removeEventListener('online', aoVoltarOnline);
  }, [sincronizar]);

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
      const { data, error } = await supabase.auth.signUp({
        email,
        password: senha,
        options: { emailRedirectTo: destinoConfirmacao() },
      });
      if (error) throw error;
      if (!data.session) {
        // Um cadastro repetido também pode retornar sucesso sem sessão.
        return {
          ok: true,
          mensagem: 'Se você já tem conta, entre com sua senha. Para um novo cadastro, confira sua caixa de entrada e a pasta de spam. Confirme seu email antes de entrar.',
        };
      }
      return { ok: true };
    } catch (e) {
      return { ok: false, limiteEmail: limiteDeEmail(e), mensagem: mensagemErroAuth(e) };
    }
  }, []);

  const sair = useCallback(async () => {
    window.CapibaAndroid?.resumo?.('');
    window.CapibaAndroid?.desligarLembretes?.();
    if (!supabase) return;
    contaAtivaRef.current = null;
    geracao.current++;
    setUser(null);
    setContaLiberada(null);
    setStatus('desligada');
    setErroSync('');
    await supabase.auth.signOut({ scope: 'local' });
  }, []);

  return {
    user,
    acessoLiberado: !!user && contaLiberada === user.id,
    status,
    erroSync,
    sincronizando,
    entrar,
    cadastrar,
    sair,
    conflito,
    resolverConflito: (escolha: Escolha) => {
      if (!conflito) return;
      escolhas.current.set(conflito.id, escolha);
      void sincronizar(true);
    },
    sincronizarAgora: () => sincronizar(true),
  };
}

export type AuthActions = ReturnType<typeof useAuth>;
