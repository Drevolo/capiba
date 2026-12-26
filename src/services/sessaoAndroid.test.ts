// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { opcoesSessao } from './sessaoAndroid';

describe('Sessão do aplicativo', () => {
  it('mantém o site sem persistência ou renovação', () => {
    expect(opcoesSessao('projeto')).toEqual({ persistSession: false, autoRefreshToken: false });
  });

  it('restaura apenas a sessão principal e a remove ao sair', () => {
    const dados = new Map<string, string>();
    const cofre = {
      gravar: (id: string, valor: string) => { dados.set(id, valor); return true; },
      ler: (id: string) => dados.get(id) ?? null,
      apagar: () => dados.clear(),
    };
    const { storage, storageKey, autoRefreshToken } = opcoesSessao('projeto', cofre);
    expect(autoRefreshToken).toBe(true);
    storage!.setItem(storageKey!, 'sessão');
    storage!.setItem('temporario', 'temporário');
    const novo = opcoesSessao('projeto', cofre).storage!;
    expect(novo.getItem(storageKey!)).toBe('sessão');
    expect(novo.getItem('temporario')).toBeNull();
    expect(opcoesSessao('outro', cofre).storage!.getItem(storageKey!)).toBeNull();
    expect(localStorage.getItem(storageKey!)).toBeNull();
    expect(sessionStorage.getItem(storageKey!)).toBeNull();
    novo.removeItem(storageKey!);
    expect(storage!.getItem(storageKey!)).toBeNull();
  });

  it('não usa o armazenamento do navegador se o cofre falhar', () => {
    const cofre = { gravar: () => false, apagar: vi.fn(), ler: () => null };
    const { storage, storageKey } = opcoesSessao('projeto', cofre);
    expect(() => storage!.setItem(storageKey!, 'sessão')).toThrow(/proteger/);
    expect(cofre.apagar).toHaveBeenCalled();
    expect(localStorage.getItem(storageKey!)).toBeNull();
  });
});
