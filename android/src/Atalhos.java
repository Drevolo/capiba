package br.app.capiba;

import android.app.*;
import android.graphics.*;
import android.appwidget.*;
import android.content.*;
import android.content.res.Configuration;
import android.widget.RemoteViews;
import android.view.View;
import java.time.LocalDate;
import org.json.*;
import android.os.Bundle;

public class Atalhos extends AppWidgetProvider {
    static PendingIntent abrir(Context c, int tipo) {
        Intent i = new Intent(c, MainActivity.class).putExtra("destino", tipo);
        return PendingIntent.getActivity(c, tipo, i,
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    static void salvar(Context c, String json) {
        SharedPreferences prefs = c.getSharedPreferences("widget", Context.MODE_PRIVATE);
        if (json == null || json.length() > 4096) json = "";
        // Salvar novamente também recupera um widget que falhou no launcher.
        if (json.equals(prefs.getString("resumo", ""))) {
            recarregar(c);
            return;
        }
        prefs.edit().putString("resumo", json).apply();
        recarregar(c);
    }

    static void recarregar(Context c) {
        AppWidgetManager manager = AppWidgetManager.getInstance(c);
        int[] ids = manager.getAppWidgetIds(new ComponentName(c, Atalhos.class));
        if (ids.length > 0) atualizar(c, manager, ids);
    }

    @Override public void onUpdate(Context c, AppWidgetManager manager, int[] ids) {
        atualizar(c, manager, ids);
    }

    private static void atualizar(Context c, AppWidgetManager manager, int[] ids) {
        for (int id : ids) desenhar(c, manager, id, manager.getAppWidgetOptions(id));
    }

    @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager manager, int id, Bundle opcoes) {
        desenhar(c, manager, id, opcoes);
    }

    private static final int[] LINHA = {R.id.linha0, R.id.linha1, R.id.linha2, R.id.linha3, R.id.linha4, R.id.linha5, R.id.linha6, R.id.linha7, R.id.linha8, R.id.linha9};
    private static final int[] ITEM = {R.id.item0, R.id.item1, R.id.item2, R.id.item3, R.id.item4, R.id.item5, R.id.item6, R.id.item7, R.id.item8, R.id.item9};
    private static final int[] NOME = {R.id.nome0, R.id.nome1, R.id.nome2, R.id.nome3, R.id.nome4, R.id.nome5, R.id.nome6, R.id.nome7, R.id.nome8, R.id.nome9};
    private static final int[] VALOR = {R.id.valor0, R.id.valor1, R.id.valor2, R.id.valor3, R.id.valor4, R.id.valor5, R.id.valor6, R.id.valor7, R.id.valor8, R.id.valor9};
    private static final int[] UNIDADE = {R.id.unidade0, R.id.unidade1, R.id.unidade2, R.id.unidade3, R.id.unidade4, R.id.unidade5, R.id.unidade6, R.id.unidade7, R.id.unidade8, R.id.unidade9};
    private static final int[] ANEL = {R.id.anel0, R.id.anel1, R.id.anel2, R.id.anel3, R.id.anel4, R.id.anel5, R.id.anel6, R.id.anel7, R.id.anel8, R.id.anel9};
    private static final int[] CLARO = { R.layout.resumo_claro_1, R.layout.resumo_claro_2,
        R.layout.resumo_claro_3, R.layout.resumo_claro_4 };
    private static final int[] ESCURO = { R.layout.resumo_escuro_1, R.layout.resumo_escuro_2,
        R.layout.resumo_escuro_3, R.layout.resumo_escuro_4 };

    private static void desenhar(Context c, AppWidgetManager manager, int id, Bundle opcoes) {
        try {
            boolean paisagem = c.getResources().getConfiguration().orientation == Configuration.ORIENTATION_LANDSCAPE;
            int largura = opcoes.getInt(paisagem ? AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH
                : AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250);
            int altura = opcoes.getInt(paisagem ? AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT
                : AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 40);
            manager.updateAppWidget(id, criar(c, largura > 0 ? largura : 250, altura > 0 ? altura : 40));
        } catch (RuntimeException erro) {
            android.util.Log.w("Capiba", "Falha ao atualizar resumo", erro);
            manager.updateAppWidget(id, simples(c, "Abrir Capiba"));
        }
    }

    private static RemoteViews simples(Context c, String texto) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.atalhos);
        v.setTextViewText(R.id.hoje, texto);
        v.setOnClickPendingIntent(R.id.hoje, abrir(c, 0));
        return v;
    }

    private static Bitmap anel(String valor, int meta, boolean escuro) {
        Bitmap imagem = Bitmap.createBitmap(144, 144, Bitmap.Config.ARGB_8888);
        Canvas tela = new Canvas(imagem);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(11);
        p.setStrokeCap(Paint.Cap.ROUND);
        p.setColor(escuro ? 0xff356457 : 0xffdce9de);
        tela.drawCircle(72, 72, 65, p);
        p.setColor(escuro ? 0xffffc383 : 0xff216947);
        float fracao = Grade.progresso(valor, meta);
        if (fracao > 0) tela.drawArc(7, 7, 137, 137, -90, 360 * fracao, false, p);
        p.setStyle(Paint.Style.FILL);
        p.setTextAlign(Paint.Align.CENTER);
        p.setTypeface(Typeface.DEFAULT_BOLD);
        p.setTextSize(48);
        if (p.measureText(valor) > 106) p.setTextSize(48 * 106 / p.measureText(valor));
        tela.drawText(valor, 72, 72 - (p.ascent() + p.descent()) / 2, p);
        return imagem;
    }

    private static RemoteViews criar(Context c, int largura, int altura) {
        String salvo = c.getSharedPreferences("widget", Context.MODE_PRIVATE).getString("resumo", "");
        JSONObject dados;
        try { dados = new JSONObject(salvo); }
        catch (JSONException erro) { dados = new JSONObject(); }
        JSONArray itens = dados.optJSONArray("itens");
        if (itens == null || !dados.has("dias")) return simples(c, "Abrir Capiba");
        LocalDate hoje = LocalDate.now();
        String dia = hoje.toString();
        int dias = dados.optInt("dias");
        if (!dia.equals(dados.optString("dia"))) {
            // O registro de ontem mantém a sequência, mas os totais são diários.
            if (!hoje.minusDays(1).toString().equals(dados.optString("dia")) || !dados.optBoolean("hojeAtivo")) {
                dias = 0;
            }
            itens = new JSONArray();
        }
        boolean circular = dados.optBoolean("circular");
        Grade grade = new Grade(largura, altura, Math.min(ITEM.length, itens.length()), circular);
        int[] layouts = dados.optBoolean("escuro") ? ESCURO : CLARO;
        RemoteViews v = new RemoteViews(c.getPackageName(), layouts[grade.colunas - 1]);
        v.setOnClickPendingIntent(R.id.hoje, abrir(c, 0));
        v.setViewVisibility(R.id.indicadores, grade.visiveis > 0 ? View.VISIBLE : View.GONE);
        v.setTextViewText(R.id.sequencia, "🔥 " + dias);
        v.setContentDescription(R.id.sequencia, "Sequência de " + dias + (dias == 1 ? " dia" : " dias"));
        v.setTextViewText(R.id.data, dia.substring(8) + "/" + dia.substring(5,7));
        for (int i = 0; i < ITEM.length; i++) {
            if (i % grade.colunas == 0) {
                v.setViewVisibility(LINHA[i / grade.colunas], i < grade.visiveis ? View.VISIBLE : View.GONE);
            }
            JSONObject item = i < grade.visiveis ? itens.optJSONObject(i) : null;
            v.setViewVisibility(ITEM[i], item == null ? View.GONE : View.VISIBLE);
            if (item == null) continue;
            String nome = item.optString("nome");
            String valor = item.optString("valor");
            String unidade = item.optString("unidade");
            int meta = item.optInt("meta");
            if (item.optBoolean("passos") && c.checkSelfPermission(MainActivity.LER_PASSOS)
                    != android.content.pm.PackageManager.PERMISSION_GRANTED) valor = "—";
            boolean usarAnel = circular && meta > 0 && !"—".equals(valor);
            String atual = (valor + " " + unidade).trim();
            String alvo = meta > 0 ? ("de " + meta + " " + unidade).trim() : "";
            v.setTextViewText(NOME[i], nome);
            v.setViewVisibility(ANEL[i], usarAnel ? View.VISIBLE : View.GONE);
            v.setViewVisibility(VALOR[i], usarAnel ? View.GONE : View.VISIBLE);
            v.setViewVisibility(UNIDADE[i], meta > 0 && (!usarAnel || altura / grade.linhas >= 66)
                ? View.VISIBLE : View.GONE);
            v.setTextViewText(VALOR[i], atual);
            v.setTextViewText(UNIDADE[i], alvo);
            if (usarAnel) {
                v.setImageViewBitmap(ANEL[i], anel(valor, meta, dados.optBoolean("escuro")));
                v.setContentDescription(ANEL[i], atual + " " + alvo);
            }
        }
        return v;
    }
}
