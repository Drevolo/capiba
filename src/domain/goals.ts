import type { Atividade, MetaCalculada, Measurement, Objetivo, UserProfile } from '../types';
import { addDays, mediaMovel7 } from './dates';

export const PISOS_CALORICOS = { f: 1200, m: 1500 } as const;

const FATOR_ATIVIDADE: Record<Atividade, number> = {
  sedentario: 1.2,
  leve: 1.375,
  moderado: 1.55,
  ativo: 1.725,
  muito_ativo: 1.9,
};

export const LABEL_OBJETIVO: Record<Objetivo, string> = {
  lose: 'Emagrecer',
  gain: 'Ganhar peso / massa',
  maintain: 'Manter peso',
  light: 'Acompanhamento leve (sem meta calórica)',
};

/** Mifflin-St Jeor. */
export function calcularTMB(p: Pick<UserProfile, 'peso_atual_kg' | 'altura_cm' | 'idade' | 'sexo'>): number {
  const base = 10 * p.peso_atual_kg + 6.25 * p.altura_cm - 5 * p.idade;
  return base + (p.sexo === 'm' ? 5 : -161);
}

export function calcularTDEE(profile: UserProfile): number {
  return calcularTMB(profile) * FATOR_ATIVIDADE[profile.atividade];
}

/** Retorna null no Modo Leve (sem metas restritivas).
 *  `gastoTreinoHoje` só é somado quando o usuário ativou explicitamente o toggle
 *  `somarTreinoNaMeta` (desligado por padrão para evitar dupla contagem com o nível de atividade).
 */
export function calcularMeta(profile: UserProfile, gastoTreinoHoje = 0): MetaCalculada | null {
  if (profile.objetivo === 'light' || profile.idade < 18 || profile.riscoFlags.length > 0) return null;

  const tmb = calcularTMB(profile);
  const tdee = calcularTDEE(profile);
  const peso = profile.peso_atual_kg;
  const piso = PISOS_CALORICOS[profile.sexo];

  let kcal: number;
  let limiteSeguroAplicado = false;

  if (profile.objetivo === 'lose') {
    const deficit = Math.min(tdee * 0.18, 750);
    const bruto = tdee - deficit;
    kcal = Math.max(bruto, piso);
    limiteSeguroAplicado = bruto < piso;
  } else if (profile.objetivo === 'gain') {
    kcal = tdee + (FATOR_ATIVIDADE[profile.atividade] >= 1.725 ? 350 : 300);
  } else {
    kcal = tdee;
  }

  let proteina_g =
    (profile.objetivo === 'gain' ? 1.8 : 1.4) * peso;
  const faixaProteina =
    profile.objetivo === 'gain' ? [1.6 * peso, 2.0 * peso] : [1.2 * peso, 1.6 * peso];
  proteina_g = Math.min(Math.max(proteina_g, faixaProteina[0]), faixaProteina[1]);

  if (profile.metaOverride?.kcal != null) {
    kcal = Math.max(profile.metaOverride.kcal, piso);
    limiteSeguroAplicado = profile.objetivo === 'lose' && profile.metaOverride.kcal < piso;
  }
  if (profile.metaOverride?.proteina_g != null) {
    proteina_g = Math.max(profile.metaOverride.proteina_g, 0);
  }

  if (profile.somarTreinoNaMeta && gastoTreinoHoje > 0) {
    kcal = Math.max(kcal + gastoTreinoHoje, piso);
  }

  let gordura_g = Math.max(0.9 * peso, 40);
  const carboidratoMinimo = 50;
  const espacoParaGordura = (kcal - proteina_g * 4 - carboidratoMinimo * 4) / 9;
  if (gordura_g > espacoParaGordura) gordura_g = Math.max(espacoParaGordura, 20);

  const carboidrato_g = Math.max(
    carboidratoMinimo,
    (kcal - proteina_g * 4 - gordura_g * 9) / 4,
  );
  const fibra_g = Math.min(35, Math.max(20, (kcal / 1000) * 14));

  return {
    kcal: Math.round(kcal),
    proteina_g: Math.round(proteina_g),
    carboidrato_g: Math.round(carboidrato_g),
    gordura_g: Math.round(gordura_g),
    fibra_g: Math.round(fibra_g),
    tdee: Math.round(tdee),
    tmb: Math.round(tmb),
    limiteSeguroAplicado,
  };
}

export interface TendenciaPeso {
  mediaAtual: number;
  mediaAnterior: number;
  deltaKg: number;
  semanasComparadas: number;
}

/** Compara a média dos últimos 14 dias com os 14 dias anteriores. */
export function tendenciaPeso(measurements: Measurement[], hoje: string): TendenciaPeso | null {
  const atual = mediaMovel7(measurements, hoje);
  const fimAnterior = addDays(hoje, -14);
  const anterior = mediaMovel7(measurements, fimAnterior);
  if (atual == null || anterior == null) return null;
  return {
    mediaAtual: atual,
    mediaAnterior: anterior,
    deltaKg: atual - anterior,
    semanasComparadas: 2,
  };
}

/** Sugestão de reavaliação: plateau ou revisão periódica da meta. */
export function avaliarRevisao(
  profile: UserProfile,
  measurements: Measurement[],
  hoje: string,
): { tipo: 'plateau' | 'revisao'; mensagem: string } | null {
  if (profile.objetivo === 'light' || profile.objetivo === 'maintain') return null;

  const tendencia = tendenciaPeso(measurements, hoje);
  if (tendencia && Math.abs(tendencia.deltaKg) < 0.3) {
    if (profile.objetivo === 'lose') {
      return {
        tipo: 'plateau',
        mensagem:
          'Seu peso está estável há 2 semanas. Antes de cortar mais calorias, que tal 1–2 semanas de manutenção para dar um respiro?',
      };
    }
    return {
      tipo: 'plateau',
      mensagem:
        'O ganho está lento há 2 semanas. Verifique o superávit e o registro dos lanches antes de aumentar a meta.',
    };
  }

  if (hoje >= profile.revisaoEm) {
    return {
      tipo: 'revisao',
      mensagem: 'Passaram-se 4 semanas: vamos recalcular sua meta com o peso atual?',
    };
  }
  return null;
}

export function flagsDeRisco(idade: number, condicoes: string[]): string[] {
  const flags: string[] = [];
  if (idade < 18) flags.push('Menor de 18 anos');
  const normalizadas = condicoes.map((c) => c.toLowerCase());
  if (normalizadas.includes('gravidez') || normalizadas.includes('gestante')) flags.push('Gravidez');
  if (normalizadas.includes('lactacao') || normalizadas.includes('amamentando')) flags.push('Lactação');
  if (normalizadas.includes('tca') || normalizadas.includes('transtorno alimentar')) {
    flags.push('Histórico de transtorno alimentar');
  }
  if (normalizadas.includes('diabetes') || normalizadas.includes('renal')) {
    flags.push('Condição clínica que exige orientação profissional');
  }
  return flags;
}
