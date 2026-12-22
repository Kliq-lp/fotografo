// Rafael Almeida Fotografia — interações
(function () {
  'use strict';

  // ano no rodapé
  var ano = document.getElementById('ano');
  if (ano) ano.textContent = new Date().getFullYear();

  // menu mobile
  var btnMenu = document.querySelector('.btn-menu');
  var menu = document.querySelector('.menu');
  if (btnMenu && menu) {
    btnMenu.addEventListener('click', function () {
      var aberto = menu.classList.toggle('aberto');
      btnMenu.setAttribute('aria-expanded', aberto ? 'true' : 'false');
    });
    menu.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { menu.classList.remove('aberto'); });
    });
  }

  // revelar ao rolar
  var revelaveis = document.querySelectorAll('.revelar');
  if ('IntersectionObserver' in window) {
    var obs = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('visivel');
          obs.unobserve(e.target);
        }
      });
    }, { threshold: 0.15 });
    revelaveis.forEach(function (el) { obs.observe(el); });
  } else {
    revelaveis.forEach(function (el) { el.classList.add('visivel'); });
  }

  // contadores dos números
  var contadores = document.querySelectorAll('[data-conta]');
  function animaContador(el) {
    var alvo = parseFloat(el.getAttribute('data-conta'));
    var decimal = el.hasAttribute('data-decimal');
    var inicio = null;
    var duracao = 1600;
    function passo(ts) {
      if (!inicio) inicio = ts;
      var p = Math.min((ts - inicio) / duracao, 1);
      var valor = alvo * (1 - Math.pow(1 - p, 3));
      el.textContent = decimal
        ? valor.toFixed(1).replace('.', ',')
        : Math.round(valor) + (alvo >= 100 ? '+' : '');
      if (p < 1) requestAnimationFrame(passo);
    }
    requestAnimationFrame(passo);
  }
  if ('IntersectionObserver' in window && contadores.length) {
    var obsNum = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (e) {
        if (e.isIntersecting) {
          animaContador(e.target);
          obsNum.unobserve(e.target);
        }
      });
    }, { threshold: 0.5 });
    contadores.forEach(function (el) { obsNum.observe(el); });
  } else {
    contadores.forEach(animaContador);
  }

  // ===== Câmera 3D: vídeo controlado pela rolagem (scrub) =====
  var secao = document.querySelector('.camera-secao');
  var video = document.getElementById('cameraVideo');
  var barra = document.getElementById('cameraBarra');
  var atos = document.querySelectorAll('.ato');
  if (!secao || !video) return;

  var duracao = 0;
  var alvo = 0;      // progresso desejado (0..1)
  var atual = 0;     // progresso suavizado
  var pronto = false;

  // baixa o vídeo como blob para o seek funcionar em qualquer servidor
  fetch('camera.mp4?v=4')
    .then(function (r) { return r.blob(); })
    .then(function (blob) {
      video.src = URL.createObjectURL(blob);
      video.addEventListener('loadedmetadata', function () {
        duracao = video.duration || 10;
        pronto = true;
        video.currentTime = 0.01;
      });
    })
    .catch(function () {
      // fallback: src direto
      video.src = 'camera.mp4?v=4';
      video.addEventListener('loadedmetadata', function () {
        duracao = video.duration || 10;
        pronto = true;
      });
    });

  function progressoRolagem() {
    var rect = secao.getBoundingClientRect();
    var total = secao.offsetHeight - window.innerHeight;
    if (total <= 0) return 0;
    var p = -rect.top / total;
    return Math.max(0, Math.min(1, p));
  }

  function atualizaAtos(p) {
    var indice = p < 0.36 ? 0 : (p < 0.72 ? 1 : 2);
    atos.forEach(function (ato, i) {
      ato.classList.toggle('ativo', i === indice);
    });
    if (barra) barra.style.width = (p * 100).toFixed(1) + '%';
  }

  var mouseX = null;
  function registraX(x) { mouseX = Math.max(0, Math.min(1, x / window.innerWidth)); }
  window.addEventListener('pointermove', function (e) { registraX(e.clientX); }, { passive: true });
  window.addEventListener('mousemove', function (e) { registraX(e.clientX); }, { passive: true });
  window.addEventListener('touchstart', function (e) { if (e.touches[0]) registraX(e.touches[0].clientX); }, { passive: true });
  window.addEventListener('touchmove', function (e) { if (e.touches[0]) registraX(e.touches[0].clientX); }, { passive: true });
  // roda do mouse / trackpad na horizontal também gira
  window.addEventListener('wheel', function (e) {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      if (mouseX === null) mouseX = 1;
      mouseX = Math.max(0, Math.min(1, mouseX - e.deltaX / 900));
    }
  }, { passive: true });
  function laco() {
    var rectSecao = secao.getBoundingClientRect();
    var secaoVisivel = rectSecao.top < window.innerHeight * 0.4 && rectSecao.bottom > window.innerHeight * 0.6;
    // mexer da direita para a esquerda gira a câmera; sem mouse, vale a rolagem
    alvo = (mouseX !== null) ? (1 - mouseX) : 0;
    // suavização: aproxima do alvo aos poucos (movimento contínuo)
    atual += (alvo - atual) * 0.16;
    if (Math.abs(alvo - atual) < 0.0004) atual = alvo;

    if (pronto && duracao > 0) {
      var tempo = atual * (duracao - 0.05);
      // só busca quando muda pelo menos 1 quadro (24fps) — seek demais trava
      if (Math.abs(video.currentTime - tempo) > 0.042 && !video.seeking) {
        try {
          if (video.fastSeek) video.fastSeek(tempo);
          else video.currentTime = tempo;
        } catch (e) { /* seek ainda carregando */ }
      }
    }
    atualizaAtos(atual);
    if (atual > 0.94 && window.__abreVisorAuto) window.__abreVisorAuto();
    if (atual < 0.82 && window.__fechaVisorAuto) window.__fechaVisorAuto();
    requestAnimationFrame(laco);
  }
  requestAnimationFrame(laco);

  // ===== Visor clicável: zoom na câmera + fotos do fotógrafo =====
  var fixa = document.querySelector('.camera-fixa');
  var dica = document.getElementById('visorDica');
  var flash = document.getElementById('visorFlash');
  var galeria = document.getElementById('visorGaleria');
  var fechar = document.getElementById('visorFechar');
  var fotos = galeria ? galeria.querySelectorAll('.visor-foto') : [];
  var pontosBox = document.getElementById('visorPontos');
  var fotoAtual = 0, timerFotos = null;
  if (fixa && dica && galeria && fotos.length) {
    fotos.forEach(function (_, i) {
      var p = document.createElement('span');
      if (i === 0) p.className = 'ativo';
      pontosBox.appendChild(p);
    });
    var pontos = pontosBox.querySelectorAll('span');
    function mostraFoto(i) {
      fotos[fotoAtual].classList.remove('ativa');
      pontos[fotoAtual].classList.remove('ativo');
      fotoAtual = i % fotos.length;
      fotos[fotoAtual].classList.add('ativa');
      pontos[fotoAtual].classList.add('ativo');
    }
    var galeriaAberta = false;
    function abreVisor() {
      if (galeriaAberta) return;
      galeriaAberta = true;
      fixa.classList.add('zoom');
      setTimeout(function () {
        flash.classList.remove('dispara');
        void flash.offsetWidth;
        flash.classList.add('dispara');
      }, 950);
      galeria.classList.add('aberta');
      galeria.setAttribute('aria-hidden', 'false');
      mostraFoto(0);
      clearInterval(timerFotos);
      timerFotos = setInterval(function () { mostraFoto(fotoAtual + 1); }, 3600);
    }
    dica.addEventListener('click', abreVisor);
    // zoom automático quando a rolagem chega no fim da câmera
    window.__abreVisorAuto = function () { abreVisor(); };
    window.__fechaVisorAuto = function () {
      if (!galeriaAberta) return;
      galeriaAberta = false;
      clearInterval(timerFotos);
      galeria.classList.remove('aberta');
      galeria.setAttribute('aria-hidden', 'true');
      fixa.classList.remove('zoom');
    };
    fechar.addEventListener('click', function () {
      galeriaAberta = false;
      clearInterval(timerFotos);
      galeria.classList.remove('aberta');
      galeria.setAttribute('aria-hidden', 'true');
      fixa.classList.remove('zoom');
    });
    galeria.addEventListener('click', function (e) {
      if (e.target === galeria || e.target.tagName === 'IMG') mostraFoto(fotoAtual + 1);
    });
  }
})();
