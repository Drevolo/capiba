// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ehSessaoExpirada, mensagemErroAuth } from './supabase';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.resetModules();
});

describe('mensagens de erro de autenticação', () => {
  it('traduz erros comuns do Supabase sem jargão', () => {
    expect(mensagemErroAuth(new Error('Invalid login credentials'))).toContain('Email ou senha');
    expect(mensagemErroAuth(new Error('User already registered'))).toContain('já possui uma conta');
    expect(mensagemErroAuth(new Error('Password should be at least 6 characters'))).toContain('6 caracteres');
    expect(mensagemErroAuth(new Error('Email not confirmed'))).toContain('Confirme seu email');
    expect(mensagemErroAuth(new Error('Failed to fetch'))).toContain('Sem conexão');
    expect(mensagemErroAuth(new Error('JWT expired'))).toContain('sessão expirou');
  });

  it('reconhece sessão expirada para forçar novo login sem falsos positivos', () => {
    expect(ehSessaoExpirada(new Error('JWT expired'))).toBe(true);
    expect(ehSessaoExpirada({ message: 'Auth session missing!' })).toBe(true);
    expect(ehSessaoExpirada(new Error('Invalid login credentials'))).toBe(false);
    expect(ehSessaoExpirada(new Error('Código do alimento 401 não encontrado'))).toBe(false);
    expect(mensagemErroAuth({ message: 'Invalid login credentials' })).toContain('Email ou senha');
  });
});

describe('sessão sem persistência no navegador', () => {
  it('remove tokens deixados por versões anteriores ao carregar o app', async () => {
    localStorage.setItem('sb-projeto-auth-token', '{"access_token":"segredo"}');
    sessionStorage.setItem('sb-projeto-auth-token', '{"access_token":"segredo"}');
    localStorage.setItem('supabase.auth.token', 'segredo');

    await import('./supabase');

    expect(localStorage.getItem('sb-projeto-auth-token')).toBeNull();
    expect(sessionStorage.getItem('sb-projeto-auth-token')).toBeNull();
    expect(localStorage.getItem('supabase.auth.token')).toBeNull();
  });
});

it('mantém o caminho do Capiba no GitHub Pages', async () => {
  const { destinoConfirmacao } = await import('./supabase');
  expect(destinoConfirmacao('https://appassets.androidplatform.net', '/')).toBe('https://drevolo.github.io/capiba/');
  expect(destinoConfirmacao('https://drevolo.github.io', '/capiba/')).toBe('https://drevolo.github.io/capiba/');
});

it.each([
  ['#access_token=teste&refresh_token=teste&type=signup', /Entre com seu email/],
  ['?error_code=otp_expired#error=access_denied', /expirou/],
])('limpa o retorno de email e orienta o login %s', async (sufixo, aviso) => {
  history.replaceState(null, '', '/capiba/' + sufixo);
  const { avisoRetornoEmail } = await import('./supabase');
  expect(avisoRetornoEmail).toMatch(aviso);
  expect(location.href).toBe(location.origin + '/capiba/');
  history.replaceState(null, '', '/');
});
