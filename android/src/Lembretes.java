package br.app.capiba;

import android.app.*;
import android.content.*;
import java.time.*;
import java.util.Arrays;

public class Lembretes extends BroadcastReceiver {
    static final String CANAL = "rotina";
    static final String DISPARAR = "br.app.capiba.LEMBRAR";
    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(CANAL, Context.MODE_PRIVATE);
    }

    static boolean permitido(Context c) {
        return permitido(c,prefs(c).getBoolean("gotas",false));
    }

    static boolean permitido(Context c, boolean gotas) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        String id = Avisos.canal(c,gotas);
        return nm.areNotificationsEnabled() &&
            nm.getNotificationChannel(id).getImportance() != NotificationManager.IMPORTANCE_NONE;
    }

    static String horario(Context c, int tipo) {
        return prefs(c).getString("hora" + tipo, "");
    }

    private static PendingIntent alarme(Context c, int tipo, String hora, boolean criar) {
        Intent i = new Intent(c, Lembretes.class).setAction(DISPARAR).putExtra("tipo", tipo);
        if (hora != null) i.putExtra("hora", hora);
        int codigo = hora == null ? tipo : Agenda.id(tipo, hora);
        int flags = PendingIntent.FLAG_IMMUTABLE | (criar ? 0 : PendingIntent.FLAG_NO_CREATE);
        return PendingIntent.getBroadcast(c, codigo, i, flags);
    }

    private static void cancelar(Context c, int tipo, String hora) {
        PendingIntent pi = alarme(c, tipo, hora, false);
        if (pi != null) {
            c.getSystemService(AlarmManager.class).cancel(pi);
            pi.cancel();
        }
    }

    private static void agendar(Context c, int tipo, String hora) {
        c.getSystemService(AlarmManager.class).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,
            Agenda.proximo(hora, ZonedDateTime.now()), alarme(c, tipo, hora, true));
    }

    private static void restaurar(Context c) {
        for (int tipo=0; tipo<=Agenda.SEQUENCIA; tipo++) {
            if (tipo < Agenda.PESO) cancelar(c, tipo, null);
            for (String hora : Agenda.lista(horario(c,tipo))) agendar(c, tipo, hora);
        }
    }

    static boolean atualizarPeso(Context c, String dia) {
        SharedPreferences p = prefs(c);
        boolean iniciar = !p.contains("hora" + Agenda.PESO);
        SharedPreferences.Editor editor = p.edit().putString("diaPeso", dia);
        if (iniciar) editor.putString("hora" + Agenda.PESO, Agenda.HORAS_PESO);
        editor.apply();
        if (iniciar) {
            for (String hora : Agenda.lista(Agenda.HORAS_PESO)) agendar(c, Agenda.PESO, hora);
        }
        if (LocalDate.now().toString().equals(dia)) {
            c.getSystemService(NotificationManager.class).cancel(Agenda.PESO);
        }
        return iniciar;
    }

    static void sair(Context c) {
        configurar(c, new String[]{"", "", "", "", ""});
        prefs(c).edit().remove("hora" + Agenda.PESO).remove("diaPeso").remove("conta").remove("nome").remove("meta").remove("dia")
            .remove("ml").remove("dias").remove("ativo").remove("agua").apply();
    }

    static void configurar(Context c, String[] horas) {
        SharedPreferences.Editor editor = prefs(c).edit();
        for (int tipo=0; tipo<=Agenda.SEQUENCIA; tipo++) {
            for (String anterior : Agenda.lista(horario(c,tipo))) {
                if (!Arrays.asList(Agenda.lista(horas[tipo])).contains(anterior)) cancelar(c,tipo,anterior);
            }
            editor.remove("token"+tipo).putString("hora" + tipo, horas[tipo]);
        }
        editor.apply();
        restaurar(c);
        c.getSystemService(NotificationManager.class).cancelAll();
    }

    static void diario(Context c, String conta, String nome, String dia, int ml, int meta,
                       boolean agua, int dias, boolean ativo) {
        SharedPreferences p = prefs(c);
        if (!conta.equals(p.getString("conta",conta))) sair(c);
        p.edit().putString("conta",conta).putString("nome",nome).putString("dia",dia)
            .putInt("ml",ml).putInt("meta",meta).putBoolean("agua",agua)
            .putInt("dias",dias).putBoolean("ativo",ativo).apply();
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (ativo) nm.cancel(Agenda.SEQUENCIA);
        if (!agua || (meta > 0 && ml >= meta)) nm.cancel(0);
    }

    @Override public void onReceive(Context c, Intent i) {
        if (Avisos.ACAO.equals(i.getAction())) { Avisos.executar(c,i); return; }
        if (DISPARAR.equals(i.getAction())) {
            int tipo = i.getIntExtra("tipo", -1);
            if (tipo < 0 || tipo > Agenda.SEQUENCIA) return;
            String hora = i.getStringExtra("hora");
            if (hora == null) { restaurar(c); return; }
            if (!Arrays.asList(Agenda.lista(horario(c,tipo))).contains(hora)) return;
            agendar(c,tipo,hora);
            if (tipo == Agenda.PESO && !Agenda.avisarPeso(hora,
                    prefs(c).getString("diaPeso", ""), ZonedDateTime.now())) return;
            Avisos.mostrar(c,tipo);
        } else {
            restaurar(c);
        }
    }
}
