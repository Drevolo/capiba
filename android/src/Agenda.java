package br.app.capiba;

import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.util.HashSet;
import java.util.Set;

final class Agenda {
    static final int PESO = 3, SEQUENCIA = 4, TESTE = 5;
    static int diasValidos(String dia, int dias, boolean ativo, java.time.LocalDate hoje) {
        if (hoje.toString().equals(dia)) return ativo ? 0 : dias;
        return ativo && hoje.minusDays(1).toString().equals(dia) ? dias : 0;
    }
    static final String HORAS_PESO = "12:00,20:00";

    static boolean avisarPeso(String hora, String registro, ZonedDateTime agora) {
        int h = agora.getHour();
        if ("12:00".equals(hora)) return h >= 12 && h < 20;
        return "20:00".equals(hora) && h >= 20 && !agora.toLocalDate().toString().equals(registro);
    }

    static boolean valida(String valor) {
        if (valor == null || valor.length() > 71) return false;
        if (valor.isEmpty()) return true;
        Set<String> unicos = new HashSet<>();
        for (String hora : valor.split(",", -1)) {
            if (!hora.matches("([01][0-9]|2[0-3]):[0-5][0-9]") || !unicos.add(hora)) return false;
        }
        return unicos.size() <= 12;
    }

    static String[] lista(String valor) {
        return valida(valor) && !valor.isEmpty() ? valor.split(",") : new String[0];
    }

    // IDs 0 a 2 pertencem aos alarmes das versões anteriores.
    static int id(int tipo, String horario) {
        int minuto = LocalTime.parse(horario).toSecondOfDay() / 60;
        // Preserva os IDs anteriores mesmo após a atualização do aplicativo.
        return tipo >= PESO ? 5000 + (tipo-PESO)*1440 + minuto : 3 + tipo + 3 * minuto;
    }

    static long proximo(String horario, ZonedDateTime agora) {
        LocalTime hora = LocalTime.parse(horario);
        ZonedDateTime alvo = agora.toLocalDate().atTime(hora).atZone(agora.getZone());
        if (!alvo.isAfter(agora)) {
            alvo = agora.toLocalDate().plusDays(1).atTime(hora).atZone(agora.getZone());
        }
        return alvo.toInstant().toEpochMilli();
    }
}
