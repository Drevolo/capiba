package br.app.capiba;

import java.time.ZonedDateTime;
import java.util.HashSet;
import java.util.Set;

public class AgendaTest {
    public static void main(String[] args) {
        assert Agenda.lista("10:00").length == 1;
        assert Agenda.lista("").length == 0;
        assert Agenda.lista("08:00,12:00,19:00").length == 3;
        assert !Agenda.valida("08:00,08:00");
        assert !Agenda.valida("24:00");
        assert !Agenda.valida("08:00,");
        assert !Agenda.valida("00:00,01:00,02:00,03:00,04:00,05:00,06:00,07:00,08:00,09:00,10:00,11:00,12:00");
        Set<Integer> ids = new HashSet<>();
        for(int t=0;t<=Agenda.SEQUENCIA;t++) for(int minuto=0;minuto<1440;minuto++) {
            int id = Agenda.id(t, java.time.LocalTime.ofSecondOfDay(minuto*60).toString());
            assert id >= 3 && ids.add(id);
        }
        ZonedDateTime meioDia = ZonedDateTime.parse("2026-12-25T12:00:00-03:00[America/Sao_Paulo]");
        assert Agenda.proximo("12:00", meioDia) == meioDia.plusDays(1).toInstant().toEpochMilli();
        assert Agenda.proximo("12:01", meioDia) == meioDia.plusMinutes(1).toInstant().toEpochMilli();
        assert Agenda.proximo("00:00", meioDia) == meioDia.plusHours(12).toInstant().toEpochMilli();
        String hoje = meioDia.toLocalDate().toString();
        ZonedDateTime noite = meioDia.plusHours(8);
        assert Agenda.avisarPeso("12:00", hoje, meioDia);
        assert Agenda.avisarPeso("12:00", "", meioDia.plusMinutes(20));
        assert !Agenda.avisarPeso("12:00", "", noite);
        assert !Agenda.avisarPeso("20:00", hoje, noite);
        assert Agenda.avisarPeso("20:00", "", noite);
        assert Agenda.avisarPeso("20:00", hoje, noite.plusDays(1));
        assert !Agenda.avisarPeso("20:00", "", noite.plusHours(5));
        assert Agenda.proximo("20:00", meioDia) == noite.toInstant().toEpochMilli();
        assert Agenda.diasValidos(hoje, 5, true, noite.toLocalDate()) == 0;
        assert Agenda.diasValidos(hoje, 5, false, noite.toLocalDate()) == 5;
        assert Agenda.diasValidos(hoje, 5, true, noite.plusDays(1).toLocalDate()) == 5;
        assert Agenda.diasValidos(hoje, 5, false, noite.plusDays(1).toLocalDate()) == 0;
        assert Agenda.diasValidos(hoje, 5, true, noite.plusDays(2).toLocalDate()) == 0;
        System.out.println("Agenda OK: " + ids.size() + " IDs exclusivos");
    }
}
