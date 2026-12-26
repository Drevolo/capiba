export interface Cofre {
  ler(projeto: string): string | null;
  gravar(projeto: string, sessao: string): boolean;
  apagar(): void;
}

declare global {
  interface Window {
    CapibaSessao?: Cofre;
  }
}

export const origemAndroid = 'https://appassets.androidplatform.net';
export const cofre = typeof window !== 'undefined' && window.location.origin === origemAndroid
  ? window.CapibaSessao : undefined;

export function opcoesSessao(projeto: string, nativo?: Cofre) {
  if (!nativo) return { persistSession: false, autoRefreshToken: false };
  const storageKey = 'capiba-android-auth';
  const temporarios = new Map<string, string>();
  return {
    storageKey,
    persistSession: true,
    autoRefreshToken: true,
    storage: {
      getItem(key: string) {
        return key === storageKey ? nativo.ler(projeto) : temporarios.get(key) ?? null;
      },
      setItem(key: string, value: string) {
        if (key !== storageKey) {
          temporarios.set(key, value);
          return;
        }
        if (!nativo.gravar(projeto, value)) {
          nativo.apagar();
          throw new Error('Não foi possível proteger a sessão neste celular. Tente entrar novamente.');
        }
      },
      removeItem(key: string) {
        if (key === storageKey) nativo.apagar();
        else temporarios.delete(key);
      },
    },
  };
}
