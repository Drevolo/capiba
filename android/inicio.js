// Este observador deve funcionar mesmo quando o pacote principal falha antes do React.
(function () {
  var inicio = document.getElementById('inicio');
  var root = document.getElementById('root');
  var tentar = document.getElementById('repetir');
  var carregou = false;
  tentar.hidden = false;
  tentar.style.display = 'none';
  tentar.onclick = function () {
    if (window.CapibaAndroid) window.CapibaAndroid.reiniciar();
    else location.reload();
  };
  function falha(codigo) {
    inicio.hidden = false;
    document.getElementById('mensagem').textContent =
      'Não foi possível abrir o Capiba. Tente novamente. Se continuar, atualize o Android System WebView na Play Store. Código ' + codigo + '.';
    tentar.style.display = 'inline-flex';
    if (window.CapibaAndroid) window.CapibaAndroid.interfaceVisivel();
  }
  function conferir() {
    if (root.firstElementChild) {
      inicio.hidden = true;
      if (!carregou && window.CapibaAndroid) window.CapibaAndroid.interfaceVisivel();
      carregou = true;
    } else if (carregou) falha('C04');
  }
  new MutationObserver(conferir).observe(root, {childList:true});
  window.addEventListener('error', function (e) {
    if (!root.firstElementChild) falha(e.error instanceof SyntaxError ? 'C02' : 'C03');
  });
  setTimeout(function () {
    if (!carregou && tentar.style.display === 'none') falha('C01');
  }, 8000);
})();
