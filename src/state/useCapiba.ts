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
import { carregarEstado, estadoInicial, exportarEstado, importarEstado, limparEstado, salvarEstado } from '../storage/db';
import { addDays, hojeISO } from '../domain/dates';

function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useCapiba() {
  const [state, setState] = useState<AppState>(() => carregarEstado());
  const [erroPersistencia, setErroPersistencia] = useState(false);

  useEffect(() => {
    const ok = salvarEstado(state);
    setErroPersistencia(!ok);
  }, [state]);

  const salvarPerfil = useCallback((profile: UserProfile) => {
    setState((s) => ({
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
  }, []);

  const mudarObjetivo = useCallback((objetivo: Objetivo) => {
    setState((s) =>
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
  }, []);

  const atualizarPerfil = useCallback((patch: Partial<UserProfile>) => {
    setState((s) => (s.profile ? { ...s, profile: { ...s.profile, ...patch } } : s));
  }, []);

  const adicionarItem = useCallback((date: string, tipo: TipoRefeicao, item: MealItem) => {
    setState((s) => {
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
  }, []);

  const editarItem = useCallback((mealId: string, itemId: string, item: MealItem) => {
    setState((s) => ({
      ...s,
      meals: s.meals.map((m) =>
        m.id === mealId
          ? { ...m, items: m.items.map((it) => (it.id === itemId ? item : it)) }
          : m,
      ),
    }));
  }, []);

  const removerItem = useCallback((mealId: string, itemId: string) => {
    setState((s) => ({
      ...s,
      meals: s.meals
        .map((m) =>
          m.id === mealId ? { ...m, items: m.items.filter((it) => it.id !== itemId) } : m,
        )
        .filter((m) => m.items.length > 0),
    }));
  }, []);

  const registrarPeso = useCallback((date: string, peso_kg: number) => {
    setState((s) => {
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
  }, []);

  const ajustarAgua = useCallback((date: string, deltaMl: number) => {
    setState((s) => {
      const atual = s.hydration.find((h) => h.date === date)?.ml ?? 0;
      const novo = Math.max(0, atual + deltaMl);
      return {
        ...s,
        hydration: [
          ...s.hydration.filter((h) => h.date !== date),
          { date, ml: novo },
        ],
      };
    });
  }, []);

  const adicionarWorkout = useCallback((workout: Workout) => {
    setState((s) => ({
      ...s,
      workouts: [...s.workouts, workout].sort((a, b) =>
        b.date.localeCompare(a.date) || b.id.localeCompare(a.id),
      ),
    }));
  }, []);

  const editarWorkout = useCallback((id: string, workout: Workout) => {
    setState((s) => ({
      ...s,
      workouts: s.workouts
        .map((w) => (w.id === id ? workout : w))
        .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)),
    }));
  }, []);

  const removerWorkout = useCallback((id: string) => {
    setState((s) => ({ ...s, workouts: s.workouts.filter((w) => w.id !== id) }));
  }, []);

  const alternarFavorito = useCallback((foodId: string) => {
    setState((s) => ({
      ...s,
      favoritos: s.favoritos.includes(foodId)
        ? s.favoritos.filter((id) => id !== foodId)
        : [...s.favoritos, foodId],
    }));
  }, []);

  const registrarCorrecao = useCallback((correcao: Omit<AppState['corrections'][number], 'id' | 'createdAt'>) => {
    setState((s) => ({
      ...s,
      corrections: [
        { ...correcao, id: uid(), createdAt: new Date().toISOString() },
        ...s.corrections,
      ],
    }));
  }, []);

  const exportar = useCallback(() => exportarEstado(state), [state]);

  const importar = useCallback((json: string) => {
    const novo = importarEstado(json);
    setState(novo);
  }, []);

  /** Aplica um estado vindo da sincronização (mesclado com o local) ou de outro dispositivo. */
  const substituirEstado = useCallback((novo: AppState) => {
    setState(novo);
  }, []);

  const resetar = useCallback(() => {
    limparEstado();
    setState(estadoInicial());
  }, []);

  return {
    state,
    erroPersistencia,
    salvarPerfil,
    mudarObjetivo,
    atualizarPerfil,
    adicionarItem,
    editarItem,
    removerItem,
    registrarPeso,
    ajustarAgua,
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
