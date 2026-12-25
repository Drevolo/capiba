// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

beforeEach(() => {
  localStorage.clear();
});

function nav(): HTMLElement {
  return screen.getByRole('navigation', { name: 'Navegação principal' });
}

async function concluirOnboarding(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Continuar' }));
  await user.click(screen.getByRole('button', { name: 'Continuar' }));
  await user.click(screen.getByRole('button', { name: 'Continuar' }));
  await user.click(screen.getByRole('button', { name: 'Continuar sem conta (offline)' }));
}

describe('fluxo principal do Capiba', () => {
  it('faz onboarding, registra 199 g de arroz e exibe 255 kcal no Hoje', async () => {
    const user = userEvent.setup();
    render(<App />);

    await concluirOnboarding(user);

    expect(screen.getByText('Refeições')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Registrar refeição/ }));

    await user.type(screen.getByLabelText('Buscar alimento'), 'Arroz branco cozido');
    await user.click(screen.getByRole('button', { name: /Arroz branco cozido/ }));

    const qtd = screen.getByLabelText('Quantidade');
    await user.clear(qtd);
    await user.type(qtd, '199');

    expect(screen.getAllByText('255 kcal').length).toBeGreaterThan(0);
    expect(screen.getByText('55,9 g')).toBeTruthy();
    expect(screen.getByText(/fator ×1,99/)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Salvar alimento' }));
    expect(screen.getByText(/Arroz branco cozido adicionado/)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Hoje' }));
    expect(screen.getAllByText('255 kcal').length).toBeGreaterThan(0);
    expect(screen.getByText(/199 g · 255 kcal/)).toBeTruthy();
  });

  it('permite trocar de objetivo preservando o histórico', async () => {
    const user = userEvent.setup();
    render(<App />);

    await concluirOnboarding(user);

    await user.click(screen.getByRole('button', { name: /Registrar refeição/ }));
    await user.type(screen.getByLabelText('Buscar alimento'), 'Banana');
    await user.click(screen.getByRole('button', { name: /Banana prata/ }));
    await user.click(screen.getByRole('button', { name: 'Salvar alimento' }));

    await user.click(screen.getByRole('button', { name: 'Capiba' }));
    window.confirm = () => true;
    await user.click(screen.getByRole('button', { name: /Ganhar peso \/ massa/ }));

    expect(screen.getByText(/Objetivo atualizado/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Hoje' }));
    expect(screen.getAllByText(/Banana prata/).length).toBeGreaterThan(0);
  });

  it('registra caminhada de 30 min (123 kcal), oferece "comer de volta" sem mudar a meta', async () => {
    const user = userEvent.setup();
    render(<App />);

    await concluirOnboarding(user);

    await user.click(within(nav()).getByRole('button', { name: 'Treino' }));
    await user.click(screen.getByRole('button', { name: /Registrar atividade/ }));
    await user.type(screen.getByLabelText('Buscar atividade'), 'Caminhada');
    await user.click(screen.getByRole('button', { name: /Caminhada/ }));

    expect(screen.getByText('123 kcal')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Salvar atividade' }));

    expect(screen.getByText(/Seu treino estimou ~123 kcal/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Sem reposição' }));

    await user.click(screen.getByRole('button', { name: 'Hoje' }));
    expect(screen.getByText(/1 atividade · 30 min · 123 kcal/)).toBeTruthy();
    expect(screen.getByText('de 1601 kcal')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Capiba' }));
    await user.click(screen.getByLabelText(/Somar gasto de treino/));
    await user.click(screen.getByRole('button', { name: 'Hoje' }));
    expect(screen.getByText('de 1724 kcal')).toBeTruthy();
  });

  it('configura a conta no onboarding e permite acessá-la depois pela aba Capiba', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await user.click(screen.getByRole('button', { name: 'Continuar' }));

    expect(screen.getByRole('heading', { name: 'Sua conta (opcional)' })).toBeTruthy();
    expect(screen.getByText('Conta não configurada neste build')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Continuar sem conta (offline)' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Continuar sem conta (offline)' }));
    expect(within(nav()).getAllByRole('button')).toHaveLength(5);
    await user.click(screen.getByRole('button', { name: 'Capiba' }));
    expect(screen.getByRole('button', { name: 'Entrar ou criar conta' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Entrar ou criar conta' }));
    expect(screen.getByRole('heading', { name: 'Entrar no Capiba' })).toBeTruthy();
    expect(screen.getByText('Conta não configurada neste build')).toBeTruthy();
  });
});
