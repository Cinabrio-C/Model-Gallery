/* Año nuevo 2027: el año en grande junto a los personajes, un saludo y confeti al entrar.
   Solo agrega elementos a la portada; no cambia nada del sitio. Las fechas están en temas.js. */
(function () {
  'use strict';
  var hero = document.getElementById('heroBlock');
  if (!hero || document.getElementById('an27-ano')) return;

  var ANO = '2027';
  var SALUDO = { es: '¡Feliz 2027!', en: 'Happy 2027!' };
  var COLORES = ['#ffdf9c', '#ff8873', '#ffb18a', '#8fdcc8', '#c3aeff'];
  var calma = matchMedia('(prefers-reduced-motion: reduce)');

  var css = document.createElement('style');
  css.textContent = [
    // El año va abajo, en el espacio libre a la izquierda de las imágenes, para no cruzarse con el nombre; ajustarAno() calcula el tamaño
    '#an27-ano { grid-area: 1 / 1 / 3 / 2; align-self: end; justify-self: start; margin-bottom: -0.13em; z-index: -1; position: relative; pointer-events: none; user-select: none; white-space: nowrap;',
    '  font: 400 200px/1 var(--display); letter-spacing: 0.02em; color: rgba(255,223,156,0.12); -webkit-text-stroke: 2px rgba(255,223,156,0.85); }',
    '.hero-ctl .btn:not(.main) { background: rgba(8,5,15,0.8); }',
    '@media (hover: hover) and (pointer: fine) { .hero-ctl .btn:not(.main):hover { background: var(--surface3); } }',
    '.an27-lienzo { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }',
    '#an27-brillo { z-index: -1; } #an27-confeti { z-index: 5; }',
    // El saludo va arriba, sobre el nombre; el relleno le reserva su lugar para que un nombre largo no lo pise
    '.hero-txt { padding-top: calc(clamp(1.9rem, 3vw, 3.4rem) * 1.55); }',
    '#an27-saludo { grid-area: 1 / 1; align-self: start; justify-self: start; margin: 0.25rem 0 0; padding: 0 0.2em 0.05em; rotate: -3deg; transform-origin: 0 100%; pointer-events: none;',
    '  font: 400 clamp(1.9rem, 3vw, 3.4rem)/1.15 var(--display); color: var(--gold, #ffdf9c); border-bottom: 4px solid var(--action, #ff8873); white-space: nowrap; }',
    '@media (max-width: 1100px) {',
    '  .hero-txt { padding-top: 0; }',
    '  #an27-saludo { grid-area: 1 / 2; align-self: start; z-index: 4; margin: 0.7rem 0 0 -0.3rem; padding: 0.1em 0.5em; font-size: 1.5rem; color: #201636; background: #ffdf9c; border: 0; border-radius: 4px; rotate: -4deg; }',
    '}',
    // En móvil la imagen ocupa todo el ancho: el año queda en la etiqueta del saludo
    '@media (max-width: 700px) { .hero-txt { padding-top: 0; } #an27-ano { display: none; } #an27-saludo { grid-area: 1 / 1; } }'
  ].join('\n');
  document.head.appendChild(css);

  function crear(tag, id, clase) {
    var e = document.createElement(tag); e.id = id;
    if (clase) e.className = clase;
    return e;
  }
  var ano = crear('div', 'an27-ano'); ano.textContent = ANO; ano.setAttribute('aria-hidden', 'true');
  var brillo = crear('canvas', 'an27-brillo', 'an27-lienzo'); brillo.setAttribute('aria-hidden', 'true');
  var saludo = crear('p', 'an27-saludo');
  var dentro = hero.querySelector('.hero-in') || hero, imagenes = document.getElementById('slots');
  hero.append(brillo); dentro.append(ano, saludo);

  function ajustarAno() {
    if (!imagenes || !ano.offsetWidth) return;
    var libre = imagenes.getBoundingClientRect().left - ano.getBoundingClientRect().left - imagenes.offsetHeight * 0.05;
    var px = parseFloat(getComputedStyle(ano).fontSize) * libre / ano.offsetWidth;
    ano.style.fontSize = Math.max(40, Math.floor(px)) + 'px';
  }
  new ResizeObserver(ajustarAno).observe(hero);
  new ResizeObserver(ajustarAno).observe(ano);                 // vuelve a medir cuando termina de cargar la letra
  dispatchEvent(new Event('resize'));                          // el sitio reajusta el nombre al espacio que queda

  function idioma() { saludo.textContent = SALUDO[document.documentElement.lang] || SALUDO.es; }
  idioma();
  new MutationObserver(idioma).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  if (calma.matches || !saludo.animate) return;      // sin animaciones: quedan el año y el saludo, quietos

  // ── Animación ──
  var azar = function (a, b) { return a + Math.random() * (b - a); };
  var color = function () { return COLORES[Math.floor(Math.random() * COLORES.length)]; };
  var W = 0, H = 0, chispas = [], papeles = [], confeti = null, soltar = 0, visible = true, raf = 0, antes = 0;

  function medir() {
    W = hero.offsetWidth; H = hero.offsetHeight;
    var d = Math.min(2, devicePixelRatio || 1);
    [brillo, confeti].forEach(function (c) {
      if (!c) return;
      c.width = W * d; c.height = H * d; c.getContext('2d').setTransform(d, 0, 0, d, 0, 0);
    });
  }
  function dibujarBrillo(dt) {
    var x = brillo.getContext('2d'), movil = W <= 700;
    if (chispas.length < (movil ? 8 : 20) && Math.random() < dt * 9) chispas.push({ x: azar(0.1, 0.9) * W, y: azar(0.06, movil ? 0.4 : 0.9) * H, v: 0, d: azar(0.9, 1.8), r: azar(7, 16), c: color() });
    x.clearRect(0, 0, W, H);
    chispas = chispas.filter(function (p) { return (p.v += dt / p.d) < 1; });
    chispas.forEach(function (p) {
      var r = p.r * Math.sin(p.v * Math.PI);
      x.fillStyle = p.c; x.beginPath();
      for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4, q = i % 2 ? r * 0.16 : r; x.lineTo(p.x + Math.cos(a) * q, p.y + Math.sin(a) * q); }
      x.fill();
    });
  }
  function dibujarConfeti(dt) {
    var x = confeti.getContext('2d');
    if (soltar > 0) {
      soltar -= dt;
      for (var n = W / 22 * dt + Math.random(); n >= 1; n--) papeles.push({ x: azar(0, W), y: -12, vx: azar(-25, 25), vy: azar(70, 150), g: azar(0, 6), w: azar(2.5, 5), s: azar(6, 12), c: color() });
    }
    x.clearRect(0, 0, W, H);
    papeles = papeles.filter(function (p) { return p.y < H + 14; });
    papeles.forEach(function (p) {
      p.g += p.w * dt; p.y += p.vy * dt; p.x += (p.vx + Math.sin(p.g) * 32) * dt;
      x.save(); x.translate(p.x, p.y); x.rotate(p.g * 0.6);
      x.globalAlpha = Math.min(1, Math.max(0, (H - p.y) / 70)); x.fillStyle = p.c;
      var alto = p.s * 0.55 * Math.abs(Math.cos(p.g)) + 1; x.fillRect(-p.s / 2, -alto / 2, p.s, alto); x.restore();
    });
    if (soltar <= 0 && !papeles.length) { confeti.remove(); confeti = null; }
  }
  function cuadro(t) {
    raf = 0;
    if (!visible) return;
    var dt = Math.min(0.05, (t - (antes || t)) / 1000); antes = t;
    if (!document.querySelector('dialog[open]')) { dibujarBrillo(dt); if (confeti) dibujarConfeti(dt); }
    raf = requestAnimationFrame(cuadro);
  }
  function seguir() { if (!raf && visible) { antes = 0; raf = requestAnimationFrame(cuadro); } }

  new ResizeObserver(medir).observe(hero);
  new IntersectionObserver(function (e) { visible = e[e.length - 1].isIntersecting; seguir(); }).observe(hero);

  // Empieza cuando la portada ya tiene personajes (o a los 4 segundos)
  saludo.style.opacity = 0;
  var espera = 0, reloj = setInterval(function () {
    if (!hero.querySelector('.slot-hit') && ++espera < 20) return;
    clearInterval(reloj);
    confeti = crear('canvas', 'an27-confeti', 'an27-lienzo'); confeti.setAttribute('aria-hidden', 'true');
    hero.appendChild(confeti); soltar = 3.5; medir(); seguir();
    saludo.style.opacity = '';
    saludo.animate([{ opacity: 0, transform: 'scale(1.7)' }, { opacity: 1, transform: 'none' }], { duration: 620, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }, 200);
})();
