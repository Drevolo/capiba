import { aplicarAgua } from '../domain/aguaNotificacao';
import { useCallback, useEffect, useState } from 'react';
import type {
  AppState,
  Meal,
  MealItem,
  Objetivo,
  TipoRefeicao,
  UserProfile,
  Workout,
} from '../types';
import {
  agoraISO,
  carregarEstadoComAviso,
  estadoInicial,
  exportarEstado,
  importarEstado,
  limparEstado,
  salvarEstado,
} from '../storage/db';
import { addDays, hojeISO } from '../domain/dates';

function uid(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useCapiba(userId?: string) {
  const [inicial] = useState(() => userId ? carregarEstadoComAviso(userId) : { state: estadoInicial(), corrompido: false });
  const [state, setState] = useState<AppState>(inicial.state);
  const [estadoCorrompido, setEstadoCorrompido] = useState(inicial.corrompido);
  const [erroPersistencia, setErroPersistencia] = useState(false);

  useEffect(() => {
    const ok = state === inicial.state || salvarEstado(state, userId);
    if (ok && userId && window.CapibaAndroid?.confirmarAgua) {
      const ids = state.hydration.flatMap(h => h.avisos ?? []);
      if (ids.length) window.CapibaAndroid.confirmarAgua(userId, ids.join(','));
    }
    setErroPersistencia(!ok);
  }, [state, inicial, userId]);

  /** Toda alteração local carrega um novo timestamp para ordenar conflitos no sync. */
  const alterar = useCallback((fn: (atual: AppState) => AppState) => {
    setState((atual) => {
      const proximo = fn(atual);
      return proximo === atual ? atual : { ...proximo, atualizadoEm: agoraISO() };
    });
  }, []);

  const salvarPerfil = useCallback((profile: UserProfile) => {
    alterar((s) => ({
      ...s,
      profile: {
        ...profile,
        onboarded: true,
        riscoFlags: profile.riscoFlags,
        revisaoEm: profile.revisaoEm || addDays(hojeISO(), 28),
      },
      measurements:
        s.measurements.length === 0
          ? [{ id: uid(), date: hojeISO(), peso_kg: profile.peso_atual_kg }]
          : s.measurements,
    }));
  }, [alterar]);

  const mudarObjetivo = useCallback((objetivo: Objetivo) => {
    alterar((s) =>
      s.profile
        ? {
            ...s,
            profile: {
              ...s.profile,
              objetivo,
              metaOverride: null,
              revisaoEm: addDays(hojeISO(), 28),
            },
          }
        : s,
    );
  }, [alterar]);

  const atualizarPerfil = useCallback((patch: Partial<UserProfile>) => {
    alterar((s) => (s.profile ? { ...s, profile: { ...s.profile, ...patch } } : s));
  }, [alterar]);

  const adicionarItem = useCallback((date: string, tipo: TipoRefeicao, item: MealItem) => {
    alterar((s) => {
      const existente = s.meals.find((m) => m.date === date && m.tipo === tipo);
      if (!existente) {
        const nova: Meal = {
          id: uid(),
          date,
          tipo,
          items: [item],
          createdAt: new Date().toISOString(),
        };
        return { ...s, meals: [...s.meals, nova] };
      }
      return {
        ...s,
        meals: s.meals.map((m) =>
          m.id === existente.id ? { ...m, items: [...m.items, item] } : m,
        ),
      };
    });
  }, [alterar]);

  const editarItem = useCallback((mealId: string, itemId: string, item: MealItem) => {
    alterar((s) => ({
      ...s,
      meals: s.meals.map((m) =>
        m.id === mealId
          ? { ...m, items: m.items.map((it) => (it.id === itemId ? item : it)) }
          : m,
      ),
    }));
  }, [alterar]);

  const removerItem = useCallback((mealId: string, itemId: string) => {
    alterar((s) => ({
      ...s,
      meals: s.meals
        .map((m) =>
          m.id === mealId ? { ...m, items: m.items.filter((it) => it.id !== itemId) } : m,
        )
        .filter((m) => m.items.length > 0),
    }));
  }, [alterar]);

  const registrarPeso = useCallback((date: string, peso_kg: number) => {
    alterar((s) => {
      const idx = s.measurements.findIndex((m) => m.date === date);
      const atualizados = [...s.measurements];
      if (idx >= 0) atualizados[idx] = { ...atualizados[idx], peso_kg };
      else atualizados.push({ id: uid(), date, peso_kg });
      return {
        ...s,
        measurements: atualizados.sort((a, b) => a.date.localeCompare(b.date)),
        profile: s.profile ? { ...s.profile, peso_atual_kg: peso_kg } : null,
      };
    });
  }, [alterar]);

  const receberAgua = useCallback(() => {
    if (!userId) return;
    const fila = window.CapibaAndroid?.aguaPendente?.(userId);
    if (!fila) return;
    alterar(s => {
      const hydration = aplicarAgua(s.hydration, fila);
      return hydration === s.hydration ? s : { ...s, hydration };
    });
  }, [alterar, userId]);

  const ajustarAgua = useCallback((date: string, deltaMl: number) => {
    alterar((s) => {
      const atual = s.hydration.find((h) => h.date === date)?.ml ?? 0;
      const novo = Math.min(100000, Math.max(0, atual + deltaMl));
      return {
        ...s,
        hydration: [
          ...s.hydration.filter((h) => h.date !== date),
          { ...s.hydration.find(h => h.date === date), date, ml: novo },
        ],
      };
    });
  }, [alterar]);

  const adicionarWorkout = useCallback((workout: Workout) => {
    alterar((s) => ({
      ...s,
      workouts: [...s.workouts, workout].sort((a, b) =>
        b.date.localeCompare(a.date) || b.id.localeCompare(a.id),
      ),
    }));
  }, [alterar]);

  const editarWorkout = useCallback((id: string, workout: Workout) => {
    alterar((s) => ({
      ...s,
      workouts: s.workouts
        .map((w) => (w.id === id ? workout : w))
        .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)),
    }));
  }, [alterar]);

  const removerWorkout = useCallback((id: string) => {
    alterar((s) => ({ ...s, workouts: s.workouts.filter((w) => w.id !== id) }));
  }, [alterar]);

  const alternarFavorito = useCallback((foodId: string) => {
    alterar((s) => ({
      ...s,
      favoritos: s.favoritos.includes(foodId)
        ? s.favoritos.filter((id) => id !== foodId)
        : [...s.favoritos, foodId],
    }));
  }, [alterar]);

  const registrarCorrecao = useCallback((correcao: Omit<AppState['corrections'][number], 'id' | 'createdAt'>) => {
    alterar((s) => ({
      ...s,
      corrections: [
        { ...correcao, id: uid(), createdAt: new Date().toISOString() },
        ...s.corrections,
      ],
    }));
  }, [alterar]);

  const exportar = useCallback(() => exportarEstado(state), [state]);

  const importar = useCallback((json: string) => {
    const novo = { ...importarEstado(json), atualizadoEm: agoraISO() };
    setState(novo);
    setEstadoCorrompido(false);
  }, []);

  /** Aplica um estado vindo da sincronização (mesclado com o local) ou de outro dispositivo. */
  const substituirEstado = useCallback((novo: AppState) => {
    setState(novo);
    setEstadoCorrompido(false);
  }, []);

  const resetar = useCallback(() => {
    limparEstado(userId);
    setState({ ...estadoInicial(), atualizadoEm: agoraISO() });
    setEstadoCorrompido(false);
  }, [userId]);

  return {
    state,
    estadoCorrompido,
    erroPersistencia,
    salvarPerfil,
    mudarObjetivo,
    atualizarPerfil,
    adicionarItem,
    editarItem,
    removerItem,
    registrarPeso,
    ajustarAgua,
    receberAgua,
    adicionarWorkout,
    editarWorkout,
    removerWorkout,
    alternarFavorito,
    registrarCorrecao,
    exportar,
    importar,
    substituirEstado,
    resetar,
  };
}

export type CapibaActions = ReturnType<typeof useCapiba>;
