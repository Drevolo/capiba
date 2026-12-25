// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

beforeEach(() => {
  localStorage.clear();
});

describe('fluxo principal do MVP', () => {
  it('faz onboarding, registra 199 g de arroz e exibe 255 kcal no Hoje', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await user.click(screen.getByRole('button', { name: 'Começar no Capiba' }));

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

    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await user.click(screen.getByRole('button', { name: 'Começar no Capiba' }));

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
});
