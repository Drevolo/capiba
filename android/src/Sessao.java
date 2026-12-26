package br.app.capiba;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.io.IOException;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Guarda apenas a sessão do Supabase. A chave permanece no Android Keystore. */
public final class Sessao {
    private static final String ALIAS = "capiba.sessao.v1";
    private static final String PROVIDER = "AndroidKeyStore";
    private final SharedPreferences dados;
    private final Context app;

    Sessao(Context context) {
        app = context.getApplicationContext();
        dados = context.getSharedPreferences(ALIAS, Context.MODE_PRIVATE);
    }

    private SecretKey chave() throws GeneralSecurityException, IOException {
        KeyStore ks = KeyStore.getInstance(PROVIDER);
        ks.load(null);
        if (ks.containsAlias(ALIAS)) return (SecretKey) ks.getKey(ALIAS, null);
        KeyGenerator gerador = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, PROVIDER);
        gerador.init(new KeyGenParameterSpec.Builder(ALIAS,
            KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256).build());
        return gerador.generateKey();
    }

    @JavascriptInterface public synchronized boolean gravar(String projeto, String sessao) {
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, chave());
            cipher.updateAAD(projeto.getBytes(StandardCharsets.UTF_8));
            byte[] resultado = cipher.doFinal(sessao.getBytes(StandardCharsets.UTF_8));
            return dados.edit()
                .putString("iv", Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP))
                .putString("dados", Base64.encodeToString(resultado, Base64.NO_WRAP)).commit();
        } catch (GeneralSecurityException | IOException | RuntimeException erro) {
            apagar();
            return false;
        }
    }

    @JavascriptInterface public synchronized String ler(String projeto) {
        if (!dados.contains("dados")) return null;
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            byte[] iv = Base64.decode(dados.getString("iv", ""), Base64.NO_WRAP);
            cipher.init(Cipher.DECRYPT_MODE, chave(), new GCMParameterSpec(128, iv));
            cipher.updateAAD(projeto.getBytes(StandardCharsets.UTF_8));
            byte[] valor = Base64.decode(dados.getString("dados", ""), Base64.NO_WRAP);
            return new String(cipher.doFinal(valor), StandardCharsets.UTF_8);
        } catch (GeneralSecurityException | IOException | RuntimeException erro) {
            apagar();
            return null;
        }
    }

    @JavascriptInterface public synchronized void apagar() {
        Atalhos.salvar(app, "");
        if (!dados.edit().clear().commit()) {
            try {
                KeyStore ks = KeyStore.getInstance(PROVIDER);
                ks.load(null);
                ks.deleteEntry(ALIAS);
            } catch (GeneralSecurityException | IOException | RuntimeException erro) {
                throw new IllegalStateException("Não foi possível remover a sessão.");
            }
        }
    }
}
