/* ═══════════════════════════════════════════════════════════════════════════
   TEMAS DE TEMPORADA
   Decide qué decoración se muestra según la fecha del visitante.

   Apagar todo ............ ACTIVO = false
   Agregar una fecha ...... crea temas/mi-tema.js y añade una línea a la lista
   Ver un tema ya ......... abre la página con ?tema=ano-nuevo-2027
   Ver sin ningún tema .... abre la página con ?tema=no
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var ACTIVO = true;

  // desde y hasta: año-mes-día, ambos días incluidos
  var TEMAS = [
    { archivo: 'ano-nuevo-2027', desde: '2026-12-31', hasta: '2027-01-07' },
  ];

  if (!ACTIVO) return;
  var d = new Date(), dos = function (n) { return String(n).padStart(2, '0'); };
  var hoy = d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate());
  var prueba = new URLSearchParams(location.search).get('tema');
  var tema = TEMAS.find(function (t) { return prueba ? t.archivo === prueba : hoy >= t.desde && hoy <= t.hasta; });
  if (!tema) return;
  var s = document.createElement('script');
  s.src = new URL(tema.archivo + '.js', document.currentScript.src).href;
  document.head.appendChild(s);
})();
