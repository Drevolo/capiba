import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { build, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Entrega o primeiro quadro sem depender de requisições de módulos pelo WebView.
const outDir = process.argv[2];
const env = loadEnv('production', process.cwd());
if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(env.VITE_SUPABASE_URL) ||
    !env.VITE_SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY.startsWith('sb_secret_')) {
  throw Error('Confira a URL e a chave pública do Supabase.');
}
function imagem(nome, tipo) {
  return 'data:image/' + tipo + ';base64,' + readFileSync('public/' + nome, 'base64');
}
const logo = imagem('icon.svg', 'svg+xml');
const resultado = await build({
  configFile: false,
  plugins: [react()],
  define: {
    'import.meta.env.VITE_ANDROID_LOGO': JSON.stringify(logo),
    'import.meta.env.VITE_ANDROID_MASCOTE': JSON.stringify(imagem('capiba.webp', 'webp')),
  },
  build: {
    write: false,
    target: 'chrome80',
    assetsInlineLimit: 1024 * 1024,
    cssCodeSplit: false,
    modulePreload: false,
    rollupOptions: {
      input: 'src/main.tsx',
      output: { format: 'iife', inlineDynamicImports: true },
    },
  },
});
const js = resultado.output.find(f => f.type === 'chunk' && f.isEntry)?.code;
const estilos = resultado.output.find(f => f.fileName.endsWith('.css'))?.source;
if (!js || !estilos || resultado.output.length !== 2 || /<\/script/i.test(js)) {
  throw Error('O pacote Android deve conter somente um script e uma folha de estilos.');
}
const css = estilos.replaceAll('/icon.svg', logo);
const inicio = readFileSync('android/inicio.js', 'utf8').replace(/\r\n?/g, '\n');
const scripts = [inicio, js.replace(/\r\n?/g, '\n')];
const autorizados = scripts.map(s => "'sha256-" + createHash('sha256').update(s).digest('base64') + "'").join(' ');
const html = `<!doctype html>
<html lang="pt-BR"><head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src ${autorizados}; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src ${new URL(env.VITE_SUPABASE_URL).origin}; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Capiba</title>
<style>${css}
#inicio {position:fixed;inset:0;background:#faf9f1;z-index:9999;padding:25vh 24px 20px;text-align:center}
</style></head><body>
<div id="inicio" role="status">
  <img width="72" alt="" src="${logo}">
  <h1>Capiba</h1><p id="mensagem">Abrindo o aplicativo…</p>
  <button hidden id="repetir" type="button" class="btn">Tentar novamente</button>
</div>
<div id="root"></div>
${scripts.map(s => '<script>' + s + '</script>').join('\n')}
</body></html>`;
writeFileSync(join(outDir, 'index.html'), html);
