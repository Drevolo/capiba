package br.app.capiba;

import android.app.*;
import android.content.*;
import android.graphics.*;
import android.graphics.drawable.Drawable;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import java.time.*;
import java.util.*;
import static br.app.capiba.Lembretes.prefs;

final class Avisos {
    static final String ACAO = "br.app.capiba.AVISO";
    static final String GOTAS = "capiba_gotas";
    static final int FOTO = 6;
    private static final int[] CORES = {0xff136f85,0xffac561a,0xff216947,0xff675199,0xffbc491d,0xff216947};
    private static final String[] TITULOS = {"Pausa para água", "Hora de comer", "Vamos nos mexer?",
        "Peso de hoje", "Sua sequência", "Oi, sou o Capiba!"};
    private static final String[][] TEXTOS = {
        {"Um gole de água agora?", "Que tal encher o copo?", "A capivara já fez a pausa dela. E você?"},
        {"O que tem no prato? Tire uma foto para registrar.", "Mesa posta? Vamos guardar essa refeição no diário.", "Almoço ou lanche, cada registro conta."},
        {"Uma caminhada também conta. Registre o que fez hoje.", "Já se movimentou hoje? Vamos anotar.", "No seu ritmo. Que tal uma pausa para se alongar?"},
        {"Se for um bom momento, registre seu peso no diário.", "Quer atualizar o registro de hoje?", "Seu gráfico está pronto para mais um registro."},
        {"Uma refeição, água ou treino já conta para hoje."},
        {"Os lembretes estão funcionando. Até a próxima pausa!"}
    };

    static String canal(Context c, boolean som) {
        String id = som ? GOTAS : Lembretes.CANAL;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm.getNotificationChannel(id) == null) {
            NotificationChannel ch = new NotificationChannel(id, som ? "Capiba · Gotas" : "Lembretes diários",
                NotificationManager.IMPORTANCE_DEFAULT);
            if (som) ch.setSound(Uri.parse("android.resource://" + c.getPackageName() + "/raw/gotas"),
                new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
            nm.createNotificationChannel(ch);
        }
        return id;
    }

    private static Bitmap mascote(Context c, int tipo) {
        Bitmap b = Bitmap.createBitmap(192,192,Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(b);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setColor(CORES[tipo]);
        canvas.drawCircle(96,96,96,p);
        Drawable d = c.getDrawable(R.drawable.capiba);
        d.setBounds(12,9,180,177);
        d.draw(canvas);
        // Olhos abertos, piscada e bochechas nas variações do mascote.
        if (tipo != 3 && tipo != 5) {
            for (int x : new int[]{52,140}) {
                if ((tipo == 1 || tipo == 4) && x == 140) continue;
                p.setColor(0xffe5a05d);
                canvas.drawOval(x-14,83,x+14,105,p);
                p.setColor(0xff482c1e);
                canvas.drawOval(x-6,86,x+6,102,p);
                p.setColor(Color.WHITE);
                canvas.drawCircle(x+2,90,2,p);
            }
        }
        p.setColor(0xffef8058);
        canvas.drawOval(37,108,57,117,p);
        canvas.drawOval(135,108,155,117,p);
        p.setColor(Color.WHITE);
        canvas.drawCircle(145,144,33,p);
        p.setTextSize(42);
        p.setTextAlign(Paint.Align.CENTER);
        canvas.drawText(new String[]{"💧","🍴","💪","⚖️","🔥","🌱"}[tipo],145,159,p);
        return b;
    }

    static String fila(String conta) { return "agua." + conta; }

    static synchronized void confirmar(Context c, String conta, String ids) {
        SharedPreferences p = prefs(c);
        String chave = fila(conta);
        Set<String> fila = new HashSet<>(p.getStringSet(chave, Collections.emptySet()));
        if (fila.isEmpty()) return;
        Set<String> salvos = new HashSet<>(Arrays.asList(ids.split(",")));
        if (fila.removeIf(s -> salvos.contains(s.split(":")[0]))) p.edit().putStringSet(chave,fila).apply();
    }

    static int pendente(SharedPreferences p, String dia) {
        int ml = 0;
        for (String s : p.getStringSet(fila(p.getString("conta","")), Collections.emptySet())) {
            String[] partes = s.split(":");
            if (partes.length == 3 && dia.equals(partes[1])) ml += "500".equals(partes[2]) ? 500 : 250;
        }
        return ml;
    }

    private static Intent comando(Context c, int tipo, String token, int ml) {
        return new Intent(c,Lembretes.class).setAction(ACAO).putExtra("tipo",tipo)
            .putExtra("token",token).putExtra("ml",ml).putExtra("dia",LocalDate.now().toString());
    }

    private static Notification.Action acao(Context c, int tipo, String token, int ml, String texto) {
        Intent i = comando(c,tipo,token,ml);
        PendingIntent pi = PendingIntent.getBroadcast(c, 8000+tipo*3+(ml==250 ? 1 : ml==500 ? 2 : 0), i,
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_CANCEL_CURRENT);
        Notification.Action.Builder a = new Notification.Action.Builder(null,texto,pi);
        if (Build.VERSION.SDK_INT >= 31 && ml > 0) a.setAuthenticationRequired(true);
        return a.build();
    }

    static synchronized void executar(Context c, Intent i) {
        SharedPreferences p = prefs(c);
        int tipo = i.getIntExtra("tipo",-1), ml = i.getIntExtra("ml",0);
        String token = i.getStringExtra("token"), dia = LocalDate.now().toString();
        if (tipo < 0 || tipo > Agenda.SEQUENCIA || token == null ||
            !token.equals(p.getString("token"+tipo,"")) || !dia.equals(i.getStringExtra("dia"))) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (ml == -1) {
            p.edit().remove("token"+tipo).apply();
            if (tipo != Agenda.PESO || !dia.equals(p.getString("diaPeso",""))) mostrar(c,tipo);
            return;
        }
        String conta = p.getString("conta","");
        if (ml == 0) {
            String novo = UUID.randomUUID().toString();
            p.edit().putString("token"+tipo,novo).apply();
            PendingIntent pi = PendingIntent.getBroadcast(c, 9000+tipo, comando(c,tipo,novo,-1),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_CANCEL_CURRENT);
            c.getSystemService(AlarmManager.class).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,
                System.currentTimeMillis()+900000L, pi);
        } else if (tipo == 0 && !conta.isEmpty() && (ml == 250 || ml == 500)) {
            String chave = fila(conta);
            Set<String> dados = new HashSet<>(p.getStringSet(chave,Collections.emptySet()));
            dados.add(token + ":" + dia + ":" + ml);
            if (!p.edit().remove("token0").putStringSet(chave,dados).commit()) return;
            nm.cancel(Agenda.SEQUENCIA);
            c.sendBroadcast(new Intent("br.app.capiba.AGUA").setPackage(c.getPackageName()));
            android.widget.Toast.makeText(c, ml + " ml registrados no Capiba", android.widget.Toast.LENGTH_SHORT).show();
        } else return;
        nm.cancel(tipo);
    }

    static boolean mostrar(Context c, int tipo) {
        SharedPreferences p = prefs(c);
        if (!Lembretes.permitido(c)) return false;
        String canal = canal(c,p.getBoolean("gotas",false));
        LocalDate hoje = LocalDate.now();
        String dia = hoje.toString();
        int extra = pendente(p,dia);
        String nome = p.getString("nome","");
        String titulo = TITULOS[tipo];
        if (!nome.isEmpty() && tipo != Agenda.TESTE) titulo = nome + ", " + Character.toLowerCase(titulo.charAt(0)) + titulo.substring(1);
        int indice = p.getInt("texto"+tipo,0) % TEXTOS[tipo].length;
        String texto = TEXTOS[tipo][indice];
        int alvo = p.getInt("meta",0);
        int total = extra + (dia.equals(p.getString("dia","")) ? p.getInt("ml",0) : 0);
        boolean agua = tipo == 0 && p.getBoolean("agua",false);
        if (agua && alvo > 0) {
            titulo = total >= alvo ? "Meta de água alcançada!" : titulo;
            texto = total >= alvo ? "Você registrou " + total + " ml hoje." :
                texto + " Faltam " + (alvo-total) + " ml para a sua meta.";
        }
        if (tipo == Agenda.SEQUENCIA) {
            int dias = Agenda.diasValidos(p.getString("dia",""), p.getInt("dias",0),p.getBoolean("ativo",false),hoje);
            if (dias <= 0 || extra > 0) return false;
            titulo = "🔥 " + dias + (dias == 1 ? " dia" : " dias") + " de sequência";
        }
        String token = UUID.randomUUID().toString();
        Notification publica = new Notification.Builder(c,canal).setSmallIcon(R.drawable.aviso)
            .setContentTitle("Capiba").setContentText("Você tem um lembrete.").build();
        int destino = tipo > Agenda.PESO ? 0 : tipo;
        Notification.Builder b = new Notification.Builder(c,canal)
            .setSmallIcon(R.drawable.aviso).setLargeIcon(mascote(c,tipo)).setColor(CORES[tipo])
            .setContentTitle(titulo).setContentText(texto).setCategory(Notification.CATEGORY_REMINDER)
            .setVisibility(Notification.VISIBILITY_PRIVATE).setPublicVersion(publica)
            .setContentIntent(Atalhos.abrir(c,destino)).setAutoCancel(true)
            .setTimeoutAfter(Math.max(1000L, hoje.plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli()-System.currentTimeMillis()));
        if (agua && alvo > 0) b.setProgress(alvo, Math.min(alvo,total),false).setSubText(total+" / "+alvo+" ml");
        else b.setStyle(new Notification.BigTextStyle().bigText(texto));
        if (agua) {
            b.addAction(acao(c,tipo,token,250,"+250 ml")).addAction(acao(c,tipo,token,500,"+500 ml"));
        } else {
            if (tipo == 1) b.addAction(new Notification.Action.Builder(null,"Fotografar",Atalhos.abrir(c,FOTO)).build());
            String[] labels = {"Abrir diário","Registrar","Ver treino","Registrar peso","Registrar","Abrir diário"};
            b.addAction(new Notification.Action.Builder(null,labels[tipo],Atalhos.abrir(c,tipo == Agenda.SEQUENCIA ? 1 : destino)).build());
        }
        if (tipo != Agenda.TESTE) b.addAction(acao(c,tipo,token,0,"Adiar 15 min"));
        try {
            c.getSystemService(NotificationManager.class).notify(tipo,b.build());
            p.edit().putString("token"+tipo,token).putInt("texto"+tipo,indice+1).apply();
            return true;
        } catch (SecurityException e) { return false; }
    }
}
