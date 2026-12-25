import type { Measurement } from '../types';

/** Data local em YYYY-MM-DD (evita deslocamento de fuso do toISOString). */
export function hojeISO(date: Date = new Date()): string {
  const ano = date.getFullYear();
  const mes = String(date.getMonth() + 1).padStart(2, '0');
  const dia = String(date.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

export function addDays(iso: string, dias: number): string {
  const [ano, mes, dia] = iso.split('-').map(Number);
  const d = new Date(ano, mes - 1, dia);
  d.setDate(d.getDate() + dias);
  return hojeISO(d);
}

export function formatarDataBR(iso: string): string {
  const [ano, mes, dia] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  })
    .format(new Date(ano, mes - 1, dia))
    .replace('.', '');
}

/** Média móvel de 7 dias dos pesos registrados até a data informada. */
export function mediaMovel7(measurements: Measurement[], ateISO: string): number | null {
  const inicio = addDays(ateISO, -6);
  const relevantes = measurements
    .filter((m) => m.date >= inicio && m.date <= ateISO)
    .map((m) => m.peso_kg);
  if (relevantes.length === 0) return null;
  return relevantes.reduce((a, b) => a + b, 0) / relevantes.length;
}

export function ultimoPeso(measurements: Measurement[]): number | null {
  if (measurements.length === 0) return null;
  const ordenados = [...measurements].sort((a, b) => a.date.localeCompare(b.date));
  return ordenados[ordenados.length - 1].peso_kg;
}
