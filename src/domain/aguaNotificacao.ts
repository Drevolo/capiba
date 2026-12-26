import type { HydrationEntry } from '../types';

// Um toque pode chegar pelo broadcast e novamente ao retomar o WebView.
// Mantenha os IDs no mesmo registro que o volume até a confirmação no Android.
export function aplicarAgua(hidratacao: HydrationEntry[], fila: string) {
  let resultado = hidratacao;
  for (const item of fila.split(',')) {
    const partes = /^([a-f0-9-]{36}):(\d{4}-\d\d-\d\d):(250|500)$/.exec(item);
    if (!partes) continue;
    const [, id, date, delta] = partes;
    const atual = resultado.find(h => h.date === date);
    const anteriores = atual?.avisos ?? [];
    if (anteriores.includes(id)) continue;
    const ml = Math.min(100000, (atual?.ml ?? 0) + Number(delta));
    resultado = [...resultado.filter(h => h.date !== date), { date, ml, avisos: [...anteriores, id] }];
  }
  return resultado;
}
