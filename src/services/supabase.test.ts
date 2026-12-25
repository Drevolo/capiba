import { describe, expect, it } from 'vitest';
import { mensagemErroAuth } from './supabase';

describe('mensagens de erro de autenticação', () => {
  it('traduz erros comuns do Supabase sem jargão', () => {
    expect(mensagemErroAuth(new Error('Invalid login credentials'))).toContain('Email ou senha');
    expect(mensagemErroAuth(new Error('User already registered'))).toContain('já possui uma conta');
    expect(mensagemErroAuth(new Error('Password should be at least 6 characters'))).toContain('6 caracteres');
    expect(mensagemErroAuth(new Error('Email not confirmed'))).toContain('Confirme seu email');
    expect(mensagemErroAuth(new Error('Failed to fetch'))).toContain('Sem conexão');
  });
});
