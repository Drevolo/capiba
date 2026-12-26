// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Celular } from './Celular';

afterEach(() => { delete window.CapibaAndroid; });

it('preserva horários anteriores e permite adicionar e excluir avisos sem repetir', () => {
  const salvar = vi.fn();
  window.CapibaAndroid = {
    hora: i => ['10:00', '12:00,19:00', '', '12:00,20:00'][i], salvar,
    pronto: vi.fn(), testar: vi.fn(), ajustes: vi.fn(), widget: vi.fn(), exportar: vi.fn(),
  };
  render(<Celular />);
  const botao = (name: string) => screen.getByRole('button', { name });
  const gravar = botao('Salvar lembretes');
  fireEvent.click(gravar);
  expect(salvar).toHaveBeenLastCalledWith('10:00', '12:00,19:00', '', true, '', false);
  fireEvent.click(botao('Adicionar horário de água'));
  fireEvent.click(botao('Adicionar horário de refeição'));
  fireEvent.click(gravar);
  expect(salvar).toHaveBeenLastCalledWith('10:00,12:00', '08:00,12:00,19:00', '', true, '', false);
  const segundo = screen.getByLabelText('Água • horário 2');
  fireEvent.change(segundo, { target: { value: '10:00' } });
  expect(gravar.hasAttribute('disabled')).toBe(true);
  fireEvent.change(segundo, { target: { value: '' } });
  expect(gravar.hasAttribute('disabled')).toBe(true);
  fireEvent.change(segundo, { target: { value: '15:30' } });
  fireEvent.click(botao('Remover horário 1 de água'));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Refeição' }));
  fireEvent.click(gravar);
  expect(salvar).toHaveBeenLastCalledWith('15:30', '', '', true, '', false);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Peso' }));
  fireEvent.click(gravar);
  expect(salvar).toHaveBeenLastCalledWith('15:30', '', '', false, '', false);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Sequência' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Som de gotas do Capiba' }));
  fireEvent.click(gravar);
  expect(salvar).toHaveBeenLastCalledWith('15:30', '', '', false, '19:30', true);
});
