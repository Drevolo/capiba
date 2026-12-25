import { screen } from '@testing-library/react';
import type userEvent from '@testing-library/user-event';

export async function preencherPerfil(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: /Emagrecer/ }));
  await user.click(screen.getByRole('button', { name: 'Continuar' }));
  await user.type(screen.getByLabelText('Como podemos te chamar?'), 'Gabriel');
  await user.type(screen.getByLabelText('Idade'), '30');
  await user.click(screen.getByRole('button', { name: 'Feminino' }));
  await user.type(screen.getByLabelText('Altura (cm)'), '165');
  await user.type(screen.getByLabelText('Peso atual (kg)'), '70');
  await user.click(screen.getByRole('button', { name: /Leve.*Caminha/ }));
}

export async function configurarPerfil(user: ReturnType<typeof userEvent.setup>) {
  await preencherPerfil(user);
  await user.type(screen.getByLabelText('Peso que você busca (kg)'), '62');
  await user.click(screen.getByRole('button', { name: 'Continuar' }));
  await user.click(screen.getByRole('button', { name: 'Começar no Capiba' }));
}
