import type { JanelaJejum, UserProfile } from '../types';

export const HORA = 3_600_000;
export const DURACOES = [12, 14, 16] as const;
export const LIMITE_JANELAS = 7;
export const HABITOS = {
  prato: 'Incluí fruta ou verdura em uma refeição',
  movimento: 'Fiz uma atividade que gosto',
  sono: 'Reservei tempo para dormir bem',
};

export function permiteJejum(p: Pick<UserProfile, 'idade' | 'riscoFlags' | 'objetivo' | 'peso_atual_kg' | 'altura_cm'>) {
  return p.idade >= 18 && !p.riscoFlags.length && ['lose', 'maintain'].includes(p.objetivo)
    && p.peso_atual_kg / ((p.altura_cm / 100) ** 2) >= 18.5;
}

export function fim(j: JanelaJejum) {
  return j.encerradoEm ?? j.inicio + j.horas * HORA;
}

export function emCurso(j: JanelaJejum | undefined, agora: number): boolean {
  return !!j && j.encerradoEm == null && j.inicio <= agora && agora < fim(j);
}

export function relogio(ms: number) {
  const segundos = Math.ceil(Math.max(0, ms) / 1000);
  return [Math.floor(segundos / 3600), Math.floor(segundos / 60) % 60, segundos % 60]
    .map(n => String(n).padStart(2, '0')).join(':');
}
