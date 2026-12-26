// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { configurarPerfil } from './testPerfil';

const fake = vi.hoisted(() => ({
  session: null as { expires_at?: number; user: { id: string; email: string } } | null,
  listeners: [] as Array<(event: string, session: unknown) => void>,
  remote: null as unknown,
  getSession: vi.fn(),
  signIn: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: {
      getSession: fake.getSession,
      onAuthStateChange: (cb: (event: string, session: unknown) => void) => {
        fake.listeners.push(cb);
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
      signInWithPassword: fake.signIn,
      signUp: fake.signUp,
      signOut: fake.signOut,
    },
    rpc: fake.rpc,
  }),
}));

let AppComponent: typeof import('./App').default;

function notificar(evento: string, sessao: unknown) {
  for (const cb of fake.listeners) cb(evento, sessao);
}

beforeEach(async () => {
  localStorage.clear();
  sessionStorage.clear();
  vi.resetModules();
  fake.listeners = [];
  fake.remote = null;
  fake.session = null;
  vi.stubEnv('VITE_SUPABASE_URL', 'https://projeto.supabase.co');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-public-key');

  fake.getSession.mockImplementation(async () => ({ data: { session: fake.session } }));
  fake.signIn.mockImplementation(async ({ email }: { email: string }) => {
    fake.session = { user: { id: 'user-1', email } };
    notificar('SIGNED_IN', fake.session);
    return { error: null };
  });
  fake.signUp.mockResolvedValue({ data: { session: null }, error: null });
  fake.signOut.mockImplementation(async () => {
    fake.session = null;
    notificar('SIGNED_OUT', null);
    return { error: null };
  });
  fake.rpc.mockImplementation(async (nome: string, args?: { p_state?: unknown }) => {
    if (nome === 'capiba_load_state') return { data: fake.remote, error: null };
    if (nome === 'capiba_save_state') {
      fake.remote = { ...(args?.p_state as object), revisaoServidor: new Date().toISOString() };
      return { data: fake.remote, error: null };
    }
    return { data: null, error: null };
  });

  AppComponent = (await import('./App')).default;
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});


describe('tela de login e conta (Supabase configurado)', () => {
  it('entra com email/senha, sincroniza sem persistir token e permite sair', async () => {
    const user = userEvent.setup();
    render(<AppComponent />);

    expect(screen.getByRole('heading', { name: 'Entrar no Capiba' })).toBeTruthy();
    await user.type(screen.getByLabelText('Email'), '  Gabi@Exemplo.com ');
    await user.type(screen.getByLabelText(/Senha/), 'senha123');
    await user.click(screen.getByRole('button', { name: 'Entrar e sincronizar' }));

    expect(fake.signIn).toHaveBeenCalledWith({ email: 'gabi@exemplo.com', password: 'senha123' });
    await configurarPerfil(user);
    await waitFor(() => expect(fake.rpc).toHaveBeenCalledWith('capiba_save_state', expect.anything()));

    // Sessão permanece somente em memória: nenhum token é gravado no navegador.
    expect(localStorage.getItem('sb-projeto-auth-token')).toBeNull();
    expect(sessionStorage.getItem('sb-projeto-auth-token')).toBeNull();

    expect(screen.getByRole('navigation', { name: 'Navegação principal' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Capiba' }));
    expect(screen.getByRole('button', { name: 'Gerenciar conta' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Gerenciar conta' }));
    await user.click(screen.getByRole('button', { name: 'Sair' }));

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Entrar no Capiba' })).toBeTruthy());
    expect(fake.signOut).toHaveBeenCalled();
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('só entrega atalhos após login e permite configurar os avisos no Android', async () => {
    const user = userEvent.setup();
    const app = {
      pronto: vi.fn(), hora: vi.fn((i: number) => i === 3 ? '12:00,20:00' : ''), salvar: vi.fn(), testar: vi.fn(),
      peso: vi.fn(), desligarLembretes: vi.fn(),
      passos: vi.fn((_solicitar: boolean, pedido: number) => {
        window.dispatchEvent(new CustomEvent('capiba:passos', { detail: { pedido, valor: '3200' } }));
      }),
      ajustes: vi.fn(), widget: vi.fn(), exportar: vi.fn(), resumo: vi.fn(),
    };
    window.CapibaAndroid = app;
    try {
      render(<AppComponent />);
      expect(app.pronto).not.toHaveBeenCalled();
      await user.type(screen.getByLabelText('Email'), 'teste@example.org');
      await user.type(screen.getByLabelText(/Senha/), 'senha123');
      await user.click(screen.getByRole('button', { name: 'Entrar e sincronizar' }));
      await configurarPerfil(user);
      await waitFor(() => expect(app.pronto).toHaveBeenCalled());
      expect(app.passos).not.toHaveBeenCalled();
      await user.click(screen.getByText('Conectar Health Connect'));
      await user.type(screen.getByLabelText(/Meta diária de passos/), '6400');
      act(() => { window.dispatchEvent(new CustomEvent('capiba:atalho', { detail: 3 })); });
      expect(screen.getByText('Registrar peso')).toBeTruthy();
      expect(app.peso).toHaveBeenLastCalledWith((screen.getByLabelText('Data') as HTMLInputElement).value);
      act(() => { window.dispatchEvent(new CustomEvent('capiba:atalho', { detail: 1 })); });
      expect(screen.getByRole('button', { name: 'Registrar' }).getAttribute('aria-current')).toBe('page');
      await user.click(screen.getByRole('button', { name: 'Capiba' }));
      await user.click(screen.getByRole('checkbox', { name: 'Água' }));
      await user.click(screen.getByText('Salvar lembretes'));
      expect(app.salvar).toHaveBeenCalledWith('10:00', '', '', true, '', false);
      await user.click(screen.getByText('Enviar teste'));
      expect(app.testar).toHaveBeenCalled();
      const resumo = within(screen.getByRole('region', { name: 'Widget do Capiba' }));
      expect(JSON.parse(app.resumo.mock.calls.at(-1)![0])).toMatchObject({ dias: 0, itens: [] });
      expect(resumo.queryByRole('button', { name: /Sequência/ })).toBeNull();
      await user.click(resumo.getByText('1 item'));
      expect(resumo.getByLabelText('Sequência de 0 dias')).toBeTruthy();
      await user.click(resumo.getByText('3 itens'));
      for (const name of ['Água', 'Treino', 'Refeições']) {
        await user.click(resumo.getByRole('button', { name }));
      }
      await user.click(resumo.getByRole('button', { name: 'Hábitos' }));
      expect(resumo.getByText(/Prévia de 3 de 4/)).toBeTruthy();
      await user.click(resumo.getByRole('button', { name: '6 itens' }));
      expect(resumo.getByText(/Prévia de 4 de 4/)).toBeTruthy();
      expect(resumo.getByText('de 2000 ml')).toBeTruthy();
      await user.click(resumo.getByText('Passos'));
      await user.click(resumo.getByText('Progresso circular'));
      expect(resumo.getByText('3200')).toBeTruthy();
      await user.click(resumo.getByRole('checkbox'));
      await user.click(resumo.getByText('Salvar resumo'));
      const dados = () => JSON.parse(app.resumo.mock.calls.at(-1)![0]);
      expect(dados()).toMatchObject({ escuro: true, circular: true, itens: [
        { nome: 'Água', valor: '0' }, { nome: 'Treino' }, { nome: 'Refeições' }, { nome: 'Hábitos' },
        { nome: 'Passos', valor: '3200', meta: 6400 },
      ] });
      await user.click(screen.getByRole('button', { name: 'Hoje' }));
      await user.click(screen.getByText('+250'));
      await waitFor(() => expect(dados().itens[0].valor).toBe('250'));
      expect(dados().itens[0]).toEqual({ nome: 'Água', valor: '250', unidade: 'ml', meta: 2000 });
      expect(dados()).toMatchObject({ dias: 1, hojeAtivo: true });
      expect(screen.getByText('Hoje já contou!')).toBeTruthy();
      expect(JSON.stringify(dados())).not.toMatch(/percentual/);
      await user.click(screen.getByRole('button', { name: 'Capiba' }));
      await user.click(screen.getByText('Adicionar widget'));
      expect(app.widget).toHaveBeenCalled();
      await user.click(screen.getByRole('button', { name: 'Gerenciar conta' }));
      await user.click(screen.getByRole('button', { name: 'Sair' }));
      expect(app.desligarLembretes).toHaveBeenCalled();
      expect(app.resumo).toHaveBeenLastCalledWith('');
    } finally {
      delete window.CapibaAndroid;
    }
  }, 15000);

  it('valida email/senha no cliente e traduz credenciais inválidas', async () => {
    const user = userEvent.setup();
    render(<AppComponent />);

    await user.type(screen.getByLabelText('Email'), 'nao-e-email');
    await user.type(screen.getByLabelText(/Senha/), '123');
    await user.click(screen.getByRole('button', { name: 'Entrar e sincronizar' }));
    expect(screen.getByText('Informe um email válido.')).toBeTruthy();
    expect(fake.signIn).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText('Email'));
    await user.type(screen.getByLabelText('Email'), 'gabi@exemplo.com');
    await user.click(screen.getByRole('button', { name: 'Entrar e sincronizar' }));
    expect(screen.getByText('A senha precisa ter pelo menos 6 caracteres.')).toBeTruthy();

    fake.signIn.mockResolvedValueOnce({ error: { message: 'Invalid login credentials' } });
    await user.type(screen.getByLabelText(/Senha/), 'senha123');
    await user.click(screen.getByRole('button', { name: 'Entrar e sincronizar' }));
    expect(await screen.findByText('Email ou senha incorretos.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Entrar e sincronizar' }).hasAttribute('disabled')).toBe(false);
  });

  it('exibe confirmação de email ao criar conta sem sessão imediata', async () => {
    const user = userEvent.setup();
    render(<AppComponent />);

    await user.click(screen.getByRole('button', { name: 'Criar conta' }));
    await user.type(screen.getByLabelText('Email'), 'nova@exemplo.com');
    await user.type(screen.getByLabelText(/Senha/), 'senha123');
    await user.click(screen.getByRole('button', { name: 'Criar conta e sincronizar' }));

    expect(fake.signUp).toHaveBeenCalledWith({
      email: 'nova@exemplo.com', password: 'senha123',
      options: { emailRedirectTo: new URL(import.meta.env.BASE_URL, location.origin).href },
    });
    expect(await screen.findByText(/Confirme seu email/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Continuar' })).toBeNull();
    await user.type(screen.getByLabelText(/Senha/), 'senha123');
    await user.click(screen.getByRole('button', { name: 'Entrar e sincronizar' }));
    expect(await screen.findByRole('heading', { name: 'Qual é o seu objetivo?' })).toBeTruthy();
  });

  it('força novo login quando a sessão expira durante a sincronização', async () => {
    const user = userEvent.setup();
    render(<AppComponent />);

    await user.type(screen.getByLabelText('Email'), 'gabi@exemplo.com');
    await user.type(screen.getByLabelText(/Senha/), 'senha123');
    await user.click(screen.getByRole('button', { name: 'Entrar e sincronizar' }));
    await configurarPerfil(user);
    await user.click(screen.getByRole('button', { name: 'Capiba' }));
    await user.click(screen.getByRole('button', { name: 'Gerenciar conta' }));

    fake.rpc.mockResolvedValueOnce({ data: null, error: { message: 'JWT expired' } });
    await user.click(screen.getByRole('button', { name: 'Sincronizar agora' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Entrar e sincronizar' })).toBeTruthy());
    expect(fake.signOut).toHaveBeenCalled();
    expect(screen.queryByRole('navigation')).toBeNull();
  });
});


const sessao = { user: { id: 'user-1', email: 'teste@exemplo.com' } };
const revisaoServidor = '2026-12-25T10:00:00.123456+00:00';

it('não envia um diário vinculado a outra conta', async () => {
  localStorage.setItem('capiba.conta.v1', 'outra-conta');
  localStorage.setItem('capiba.state.v1', 'diário de outra pessoa');
  fake.session = sessao;
  render(<AppComponent />);
  expect(await screen.findByRole('heading', { name: 'Qual é o seu objetivo?' })).toBeTruthy();
  expect(localStorage.getItem('capiba.state.v1')).toBe('diário de outra pessoa');
  expect(JSON.stringify(fake.rpc.mock.calls)).not.toContain('diário de outra pessoa');
});

it('preserva a base após recarregar e exige escolha antes de gravar um conflito', async () => {
  const { estadoInicial } = await import('./storage/db');
  const estado = (ml: number) => ({ ...estadoInicial(), hydration: [{ date: '2026-12-25', ml }] });
  localStorage.setItem('capiba.sync-base.v1', JSON.stringify({ userId: 'user-1', state: estado(100) }));
  localStorage.setItem('capiba.state.v1', JSON.stringify(estado(250)));
  fake.session = sessao;
  fake.remote = { ...estado(500), revisaoServidor };
  const user = userEvent.setup();
  render(<AppComponent />);
  const escolher = await screen.findByRole('button', { name: 'Usar versão deste aparelho' });
  expect(fake.rpc).not.toHaveBeenCalledWith('capiba_save_state', expect.anything());
  await user.click(escolher);
  await waitFor(() => expect(fake.rpc).toHaveBeenCalledWith('capiba_save_state', {
    p_state: expect.objectContaining({ hydration: estado(250).hydration }),
    p_base_atualizado_em: revisaoServidor,
  }));
});

it('refaz a leitura após conflito de versão e aceita a resposta confirmada', async () => {
  const { estadoInicial } = await import('./storage/db');
  fake.session = sessao;
  fake.rpc.mockResolvedValueOnce({ data: null })
    .mockResolvedValueOnce({ error: { message: 'CONFLITO_SINCRONIZACAO' } })
    .mockResolvedValueOnce({ data: { ...estadoInicial(), favoritos: ['banana_prata'], revisaoServidor } });
  render(<AppComponent />);
  await waitFor(() => expect(JSON.parse(localStorage.getItem('capiba.state.v1.user-1')!).favoritos).toEqual(['banana_prata']));
  expect(fake.rpc.mock.calls.map(c => c[0])).toEqual(['capiba_load_state', 'capiba_save_state', 'capiba_load_state']);
});

it('envia também a alteração feita enquanto aguardava a confirmação', async () => {
  const { useAuth, useSessao } = await import('./state/useAuth');
  const { estadoInicial } = await import('./storage/db');
  const inicio = estadoInicial();
  const novo = { ...inicio, favoritos: ['banana_prata'] };
  const aplicar = vi.fn();
  fake.session = sessao;
  let confirmar!: () => void;
  fake.rpc.mockResolvedValueOnce({ data: null }).mockImplementationOnce(() =>
    new Promise(resolve => { confirmar = () => resolve({ data: { ...inicio, revisaoServidor } }); }));
  const { rerender, result } = renderHook(estado => useAuth(estado, aplicar, useSessao()), { initialProps: inicio });
  await waitFor(() => expect(fake.rpc).toHaveBeenCalledTimes(2));
  rerender(novo);
  fake.remote = { ...inicio, revisaoServidor };
  await act(async () => confirmar());
  await waitFor(() => expect(result.current.status).toBe('sincronizado'));
  expect(fake.remote).toMatchObject({ favoritos: ['banana_prata'] });
  expect(aplicar).not.toHaveBeenCalledWith(inicio);
});

it('não propaga exclusões a partir de um diário local corrompido', async () => {
  const { estadoInicial } = await import('./storage/db');
  const anterior = { ...estadoInicial(), favoritos: ['banana_prata'] };
  localStorage.setItem('capiba.state.v1', '{ilegível');
  localStorage.setItem('capiba.sync-base.v1', JSON.stringify({ userId: 'user-1', state: anterior }));
  fake.session = sessao;
  fake.remote = { ...anterior, revisaoServidor };
  render(<AppComponent />);
  await waitFor(() => expect(localStorage.getItem('capiba.state.v1')).toContain('banana_prata'));
  expect(localStorage.getItem('capiba.estado.corrompido.v1')).toBe('{ilegível');
  expect(fake.rpc).not.toHaveBeenCalledWith('capiba_save_state', expect.anything());
});

it('bloqueia o diário salvo ao recarregar e só reabre após autenticação', async () => {
  const user = userEvent.setup();
  fake.session = sessao;
  const tela = render(<AppComponent />);
  await configurarPerfil(user);
  expect(screen.getByRole('navigation')).toBeTruthy();
  const diario = localStorage.getItem('capiba.state.v1.user-1');
  expect(diario).toContain('Gabriel');
  tela.unmount();
  fake.session = null;
  render(<AppComponent />);
  expect(await screen.findByRole('heading', { name: 'Entrar no Capiba' })).toBeTruthy();
  expect(screen.queryByRole('navigation')).toBeNull();
  expect(screen.queryByText(/Continuar sem conta/)).toBeNull();
  expect(localStorage.getItem('capiba.state.v1.user-1')).toBe(diario);
  await user.type(screen.getByLabelText('Email'), 'teste@exemplo.com');
  await user.type(screen.getByLabelText(/Senha/), 'senha123');
  await user.click(screen.getByRole('button', { name: 'Entrar e sincronizar' }));
  expect(await screen.findByRole('navigation')).toBeTruthy();
});

it('bloqueia a interface sem Supabase configurado', async () => {
  vi.resetModules();
  vi.stubEnv('VITE_SUPABASE_URL', '');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
  const SemConfig = (await import('./App')).default;
  render(<SemConfig />);
  expect(screen.getByText('Login indisponível')).toBeTruthy();
  expect(screen.getAllByRole('button')).toEqual([screen.getByRole('button', { name: 'Como funciona' })]);
  expect(screen.queryByRole('navigation')).toBeNull();
});

it('bloqueia a sessão vencida mesmo sem sincronização', async () => {
  fake.session = { ...sessao, expires_at: Math.floor(Date.now() / 1000) - 1 };
  render(<AppComponent />);
  await waitFor(() => expect(fake.signOut).toHaveBeenCalled());
  expect(screen.getByRole('heading', { name: 'Entrar no Capiba' })).toBeTruthy();
  expect(fake.rpc).not.toHaveBeenCalled();
});

it('cria um perfil pelas respostas e mantém os perfis separados no mesmo navegador', async () => {
  const user = userEvent.setup();
  fake.signUp.mockImplementationOnce(async () => {
    fake.session = sessao;
    notificar('SIGNED_IN', sessao);
    return { data: { session: sessao }, error: null };
  });
  render(<AppComponent />);
  await user.click(screen.getByRole('button', { name: 'Criar conta' }));
  await user.type(screen.getByLabelText('Email'), sessao.user.email);
  await user.type(screen.getByLabelText(/Senha/), 'senha123');
  await user.click(screen.getByRole('button', { name: 'Criar conta e sincronizar' }));
  await user.click(await screen.findByRole('button', { name: 'Continuar' }));
  expect(screen.getByRole('alert').textContent).toContain('Escolha seu objetivo');
  await configurarPerfil(user);
  await waitFor(() => expect(fake.remote).toMatchObject({
    profile: { nome: 'Gabriel', idade: 30, sexo: 'f', altura_cm: 165, atividade: 'leve',
      objetivo: 'lose', peso_atual_kg: 70, peso_desejado_kg: 62, onboarded: true },
    measurements: [{ peso_kg: 70 }],
  }));
  fake.remote = null;
  act(() => notificar('SIGNED_IN', { user: { id: 'user-2', email: 'novo@exemplo.com' } }));
  await user.click(await screen.findByRole('button', { name: /Manter peso/ }));
  await user.click(screen.getByRole('button', { name: 'Continuar' }));
  expect((screen.getByLabelText('Como podemos te chamar?') as HTMLInputElement).value).toBe('');
  expect((screen.getByLabelText('Peso atual (kg)') as HTMLInputElement).value).toBe('');
  expect(screen.queryByLabelText('Peso que você busca (kg)')).toBeNull();
  expect(localStorage.getItem('capiba.state.v1.user-1')).toContain('Gabriel');
  expect(fake.remote).not.toMatchObject({ profile: { nome: 'Gabriel' } });
});

it('restaura o perfil da conta em outro aparelho sem repetir as perguntas', async () => {
  const user = userEvent.setup();
  fake.session = sessao;
  const tela = render(<AppComponent />);
  await configurarPerfil(user);
  await waitFor(() => expect(fake.remote).toMatchObject({ profile: { onboarded: true } }));
  tela.unmount();
  localStorage.clear();
  render(<AppComponent />);
  expect(await screen.findByRole('navigation')).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'Qual é o seu objetivo?' })).toBeNull();
  expect(localStorage.getItem('capiba.state.v1.user-1')).toContain('Gabriel');
});

it('não anuncia nova conta quando o cadastro retorna um usuário mascarado', async () => {
  const user = userEvent.setup();
  fake.signUp.mockResolvedValueOnce({ data: { session: null, user: { identities: [] } }, error: null });
  render(<AppComponent />);
  await user.click(screen.getByRole('button', { name: 'Criar conta' }));
  await user.type(screen.getByLabelText('Email'), 'repetido@exemplo.com');
  await user.type(screen.getByLabelText(/Senha/), 'senha123');
  await user.click(screen.getByRole('button', { name: 'Criar conta e sincronizar' }));
  expect(await screen.findByText(/Se você já tem conta/)).toBeTruthy();
  expect(screen.queryByText(/Conta criada/i)).toBeNull();
  expect(screen.getByRole('button', { name: 'Entrar e sincronizar' })).toBeTruthy();
  expect(fake.rpc).not.toHaveBeenCalled();
});

it.each([{ message: 'email rate limit exceeded' }, { code: 'over_email_send_rate_limit' }])(
  'orienta sobre o limite de email e permite login sem reenviar o cadastro %o',
  async error => {
    fake.signUp.mockResolvedValueOnce({ data: { session: null }, error });
    const user = userEvent.setup();
    render(<AppComponent />);
    const criar = screen.getByRole('button', { name: 'Criar conta' });
    await user.click(criar);
    await user.type(screen.getByLabelText('Email'), 'teste@exemplo.com');
    await user.type(screen.getByLabelText(/Senha/), 'senha123');
    await user.click(screen.getByRole('button', { name: 'Criar conta e sincronizar' }));
    expect(screen.getByRole('alert').textContent).toContain('limite de envio');
    expect(criar.hasAttribute('disabled')).toBe(true);
    expect((screen.getByLabelText(/Senha/) as HTMLInputElement).value).toBe('');
    await user.type(screen.getByLabelText(/Senha/), 'senha123');
    await user.click(screen.getByRole('button', { name: 'Entrar e sincronizar' }));
    expect(fake.signIn).toHaveBeenCalledWith({ email: 'teste@exemplo.com', password: 'senha123' });
    expect(fake.signUp).toHaveBeenCalledTimes(1);
  },
);

it('apresenta o app sem acessar o diário e oculta a senha ao trocar de modo', async () => {
  const user = userEvent.setup();
  render(<AppComponent />);
  await user.click(screen.getByRole('button', { name: 'Como funciona' }));
  expect(screen.getByRole('dialog', { name: 'Como funciona' })).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Entendi' }));
  await user.click(screen.getByRole('button', { name: 'Mostrar senha' }));
  expect(screen.getByLabelText('Senha').getAttribute('type')).toBe('text');
  await user.click(screen.getByRole('button', { name: 'Criar conta' }));
  expect(screen.getByLabelText('Senha').getAttribute('type')).toBe('password');
  expect(screen.queryByRole('navigation')).toBeNull();
  expect(fake.rpc).not.toHaveBeenCalled();
});
