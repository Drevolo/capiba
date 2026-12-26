package br.app.capiba;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.*;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {
    private static final String ORIGEM = "https://appassets.androidplatform.net";
    private static final int PERMISSAO=10, PERMISSAO_PESO=13, IMPORTAR=11, EXPORTAR=12;
    private static final int PERMISSAO_PASSOS = 14;
    static final String LER_PASSOS = "android.permission.health.READ_STEPS";
    private int pedidoPassos;
    private static final int CAMERA = 15;
    private PermissionRequest pedidoCamera;
    private final java.util.concurrent.ExecutorService visao = java.util.concurrent.Executors.newSingleThreadExecutor();
    private volatile int ultimoPedido;
    private WebView web;
    private int destino = -1;
    private String[] pendentes;
    private boolean somPendente;
    private final BroadcastReceiver novaAgua = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            if (web != null) web.evaluateJavascript("window.dispatchEvent(new Event('capiba:agua'))",null);
        }
    };
    private String backup;
    private ValueCallback<Uri[]> arquivo;
    private boolean pronto;
    private boolean interfaceVisivel;
    private final Runnable verificarInicio = () -> {
        if (!interfaceVisivel) falha("A02");
    };

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        IntentFilter agua = new IntentFilter("br.app.capiba.AGUA");
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(novaAgua,agua,Context.RECEIVER_NOT_EXPORTED);
        else registerReceiver(novaAgua,agua);
        web = new WebView(this);
        web.setBackgroundColor(0xfffaf9f1);
        // O contêiner limita a área de desenho do WebView, inclusive os elementos CSS fixos.
        FrameLayout area = new FrameLayout(this);
        area.setBackgroundColor(0xfffaf9f1);
        area.addView(web, FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT);
        Window janela = getWindow();
        if (Build.VERSION.SDK_INT >= 30) {
            janela.setDecorFitsSystemWindows(false);
            area.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets bordas = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(bordas.left, bordas.top, bordas.right, bordas.bottom);
                return WindowInsets.CONSUMED;
            });
        } else {
            // Android 8 a 10 já desconta as barras do espaço disponível por padrão.
            janela.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR |
                View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        }
        janela.setStatusBarColor(0xfffaf9f1);
        janela.setNavigationBarColor(0xfffaf9f1);
        setContentView(area);
        if (Build.VERSION.SDK_INT >= 30) {
            int icones = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS |
                WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            WindowInsetsController controle = janela.getInsetsController();
            if (controle != null) controle.setSystemBarsAppearance(icones, icones);
            area.requestApplyInsets();
        }
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return true;
            }

            @Override public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError erro) {
                if (req.isForMainFrame()) falha("A03");
            }

            @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detalhe) {
                web.removeCallbacks(verificarInicio);
                ((ViewGroup)view.getParent()).removeView(view);
                view.destroy();
                web = null;
                falha("A04");
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public void onPermissionRequest(PermissionRequest r) {
                String[] recursos = r.getResources();
                if (!ORIGEM.equals(r.getOrigin().toString().replaceFirst("/$", "")) ||
                    recursos.length != 1 || !PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(recursos[0]) ||
                    pedidoCamera != null) {
                    r.deny();
                } else if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                    r.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
                } else {
                    pedidoCamera = r;
                    requestPermissions(new String[]{Manifest.permission.CAMERA}, CAMERA);
                }
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest r) {
                if (r == pedidoCamera) pedidoCamera = null;
            }
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (arquivo!=null) arquivo.onReceiveValue(null);
                arquivo=callback;
                startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).setType(
                    params.getAcceptTypes().length > 0 && params.getAcceptTypes()[0].startsWith("image/") ? "image/*" : "*/*")
                    .addCategory(Intent.CATEGORY_OPENABLE),IMPORTAR);
                return true;
            }
        });
        web.addJavascriptInterface(new Dispositivo(),"CapibaAndroid");
        web.addJavascriptInterface(new Sessao(this),"CapibaSessao");
        destino = getIntent().getIntExtra("destino",-1);
        web.postDelayed(verificarInicio, 12000);
        // A origem HTTPS permanece a mesma, inclusive para o armazenamento local.
        try (Reader entrada = new InputStreamReader(getAssets().open("index.html"), StandardCharsets.UTF_8)) {
            StringBuilder pagina = new StringBuilder();
            char[] buffer = new char[16384];
            int lidos;
            while ((lidos = entrada.read(buffer)) != -1) pagina.append(buffer,0,lidos);
            String base = ORIGEM + "/index.html";
            web.loadDataWithBaseURL(base, pagina.toString(), "text/html", "UTF-8", base);
        } catch (IOException e) {
            falha("A01");
        }
    }

    private void falha(String codigo) {
        if (isFinishing() || isDestroyed()) return;
        if (web != null) web.removeCallbacks(verificarInicio);
        PackageInfo pacote = WebView.getCurrentWebViewPackage();
        String versao = pacote == null ? "indisponível" : pacote.versionName;
        new AlertDialog.Builder(this).setTitle("O Capiba não abriu")
            .setMessage("Tente novamente. Se o problema continuar, atualize o Android System WebView na Play Store. Código "
                + codigo + " · WebView " + versao)
            .setPositiveButton("Tentar novamente", (dialog, id) -> recreate())
            .setNegativeButton("Fechar", (dialog, id) -> finish())
            .setCancelable(false).show();
    }

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        destino=i.getIntExtra("destino",-1);
        navegar();
    }

    private void navegar() {
        if(web==null || !pronto || destino<0 || (destino>Agenda.PESO && destino!=Avisos.FOTO)) return;
        web.evaluateJavascript("window.dispatchEvent(new CustomEvent('capiba:atalho',{detail:"+destino+"}))",null);
        destino=-1;
    }

    private void status(String codigo) {
        if(web==null) return;
        web.evaluateJavascript("window.dispatchEvent(new CustomEvent('capiba:aviso',{detail:'"+codigo+"'}))",null);
    }

    private boolean gotasAtivas() { return Lembretes.prefs(this).getBoolean("gotas",false); }

    private void aplicar(String[] horas) {
        if (horas == null) {
            status(Avisos.mostrar(this,Agenda.TESTE) ? "teste" : "bloqueado");
        } else {
            Lembretes.prefs(this).edit().putBoolean("gotas",somPendente).apply();
            Lembretes.configurar(this, horas);
            status("salvo");
        }
    }

    private void solicitar(String[] horas) {
        if(horas!=null && String.join("",horas).isEmpty()) {
            aplicar(horas);
        } else if(Build.VERSION.SDK_INT>=33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
            pendentes=horas;
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},PERMISSAO);
        } else if(!Lembretes.permitido(this, horas == null ? gotasAtivas() : somPendente)) status("bloqueado");
        else aplicar(horas);
    }

    @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] results) {
        super.onRequestPermissionsResult(code,permissions,results);
        if (code == CAMERA) {
            PermissionRequest r = pedidoCamera;
            pedidoCamera = null;
            if (r != null) {
                if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED)
                    r.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
                else r.deny();
            }
            return;
        }
        if (code == PERMISSAO_PASSOS) { lerPassos(false, pedidoPassos); return; }
        if(code!=PERMISSAO)return;
        if(Lembretes.permitido(this, pendentes == null ? gotasAtivas() : somPendente)) aplicar(pendentes);
        else status("bloqueado");
        pendentes=null;
    }

    private void lerPassos(boolean solicitar, int pedido) {
        java.util.function.Consumer<String> responder = valor -> {
            if (web != null && !isDestroyed()) web.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('capiba:passos',{detail:{pedido:" + pedido
                + ",valor:" + org.json.JSONObject.quote(valor) + "}}))", null);
        };
        if (Build.VERSION.SDK_INT < 34) { responder.accept("indisponivel"); return; }
        if (checkSelfPermission(LER_PASSOS) == PackageManager.PERMISSION_GRANTED) {
            Passos.ler(this, responder);
        } else if (solicitar) {
            pedidoPassos = pedido;
            requestPermissions(new String[]{LER_PASSOS}, PERMISSAO_PASSOS);
        } else responder.accept("negado");
    }

    public final class Dispositivo {
        @JavascriptInterface public void identificar(String jpeg, int id) {
            if (jpeg == null || jpeg.length() > 1200000 || visao.isShutdown()) return;
            ultimoPedido = id;
            visao.execute(() -> {
                if (ultimoPedido != id) return;
                String mapa = "";
                try { mapa = Visao.analisar(getAssets(), jpeg); }
                catch (Exception | LinkageError e) { android.util.Log.w("Capiba", "Erro na análise local", e); }
                final String resposta = mapa;
                runOnUiThread(() -> {
                    if (id == ultimoPedido && web != null && !isDestroyed()) web.evaluateJavascript(
                        "window.dispatchEvent(new CustomEvent('capiba:mapa',{detail:{id:" + id
                        + ",mapa:'" + resposta + "'}}))", null);
                });
            });
        }

        @JavascriptInterface public void passos(boolean solicitar, int pedido) {
            runOnUiThread(() -> lerPassos(solicitar, pedido));
        }
        @JavascriptInterface public void ajustesPassos() {
            runOnUiThread(() -> {
                try { startActivity(new Intent("android.health.connect.action.HEALTH_CONNECT_SETTINGS")); }
                catch (ActivityNotFoundException e) { startActivity(new Intent(Settings.ACTION_SETTINGS)); }
            });
        }
        @JavascriptInterface public void reiniciar() { runOnUiThread(MainActivity.this::recreate); }
        @JavascriptInterface public void interfaceVisivel() {
            runOnUiThread(() -> {
                interfaceVisivel = true;
                if (web != null) web.removeCallbacks(verificarInicio);
            });
        }
        @JavascriptInterface public void pronto() { runOnUiThread(()->{pronto=true;navegar();}); }
        @JavascriptInterface public String hora(int tipo) {
            return tipo>=0 && tipo<=Agenda.SEQUENCIA ? Lembretes.horario(MainActivity.this,tipo) : "";
        }
        @JavascriptInterface public void peso(String dia) {
            runOnUiThread(() -> {
                if (Lembretes.atualizarPeso(MainActivity.this, dia) && Build.VERSION.SDK_INT >= 33 &&
                        checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, PERMISSAO_PESO);
                }
            });
        }
        @JavascriptInterface public void desligarLembretes() {
            runOnUiThread(() -> {
                pendentes = null;
                Lembretes.sair(MainActivity.this);
            });
        }
        @JavascriptInterface public void salvar(String a,String b,String c,boolean peso,String sequencia,boolean gotas) {
            String[] horas={a,b,c,peso ? Agenda.HORAS_PESO : "",sequencia};
            for(String h:horas) if(!Agenda.valida(h)) return;
            runOnUiThread(()->{ somPendente=gotas; solicitar(horas); });
        }
        @JavascriptInterface public boolean gotas() { return gotasAtivas(); }
        @JavascriptInterface public void diario(String conta,String nome,String dia,int ml,int meta,boolean agua,int dias,boolean ativo) {
            runOnUiThread(() -> Lembretes.diario(MainActivity.this,conta,nome,dia,ml,meta,agua,dias,ativo));
        }
        @JavascriptInterface public String aguaPendente(String conta) {
            return String.join(",",Lembretes.prefs(MainActivity.this).getStringSet(Avisos.fila(conta),java.util.Collections.emptySet()));
        }
        @JavascriptInterface public void confirmarAgua(String conta,String ids) {
            Avisos.confirmar(MainActivity.this,conta,ids);
        }
        @JavascriptInterface public void testar() {runOnUiThread(()->solicitar(null));}
        @JavascriptInterface public void ajustes() {
            runOnUiThread(()->startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName())));
        }
        @JavascriptInterface public void resumo(String json) {
            Atalhos.salvar(MainActivity.this, json);
        }
        @JavascriptInterface public void widget() {
            runOnUiThread(()->{
                android.appwidget.AppWidgetManager m=android.appwidget.AppWidgetManager.getInstance(MainActivity.this);
                if(!m.isRequestPinAppWidgetSupported() ||
                    !m.requestPinAppWidget(new ComponentName(MainActivity.this,Atalhos.class),null,null))status("manual");
            });
        }
        @JavascriptInterface public void exportar(String json) {
            runOnUiThread(()->{
                backup=json;
                startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/json")
                    .addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_TITLE,"capiba.json"),EXPORTAR);
            });
        }
    }

    @Override protected void onActivityResult(int code,int result,Intent data) {
        super.onActivityResult(code,result,data);
        Uri uri=result==RESULT_OK && data!=null ? data.getData() : null;
        if(uri!=null && !"content".equals(uri.getScheme()))uri=null;
        if(code==IMPORTAR && arquivo!=null) {
            arquivo.onReceiveValue(uri==null ? null : new Uri[]{uri});
            arquivo=null;
        }
        if(code==EXPORTAR) {
            if(uri!=null && backup!=null) {
                try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")) {
                    if(out==null)throw new IOException();
                    out.write(backup.getBytes(StandardCharsets.UTF_8));
                } catch(IOException|SecurityException e) {
                    Toast.makeText(this,"Não foi possível salvar o backup.",Toast.LENGTH_LONG).show();
                }
            }
            backup=null;
        }
    }

    @Override protected void onDestroy(){
        unregisterReceiver(novaAgua);
        visao.shutdownNow();
        if (web != null) {
            web.removeCallbacks(verificarInicio);
            web.removeJavascriptInterface("CapibaAndroid");
            web.removeJavascriptInterface("CapibaSessao");
            web.destroy();
        }
        super.onDestroy();
    }
}
