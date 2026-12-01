  // ─── pieza 06b-pantalla-buscar.js: índice de búsqueda y pantalla «Buscar» de la tele (teclado QWERTY + móvil). Se une con las demás en salon.js (herramientas/construir.sh); no es un archivo suelto.
  // ================================================================ índice de búsqueda
  // El servidor no tiene buscador ni deja pedirlo todo de golpe: se descargan las listas por categoría (3 a la vez),
  // se guarda un índice compacto en la tele y se renueva cada 24 h. Los canales salen de la lista que ya tiene la app.
  var indice = null, indiceT = 0, indiceCarga = null, indiceMirado = false;   // indiceCarga: { hechas, total } mientras se prepara
  // Índice guardado ya preparado (v4) → al abrir Buscar o «Todas» no hay que recalcular nada.
  //   películas: [id, nombre limpio, ext, nota, img, normalizado, fecha de alta, año]
  //   series:    [id, nombre limpio, nota, img, normalizado, última actualización, año]
  function entradaPeli(x) { return { tipo: 'peli', id: x[0], nombre: x[1], nn: x[5], ext: x[2], nota: x[3], img: x[4], k: 'm' + x[0], fecha: x[6] || 0, anio: x[7] || '' }; }
  function entradaSerie(x) { return { tipo: 'serie', id: x[0], nombre: x[1], nn: x[4], nota: x[2], img: x[3], k: 's' + x[0], fecha: x[5] || 0, anio: x[6] || '' }; }
  function usarIndice(c) { indice = c.p.map(entradaPeli).concat(c.s.map(entradaSerie)); indiceT = c.t; }
  // Preparar (limpiar nombres + normalizar) a trozos de 400 para no bloquear la tele (con 10.000 títulos tardaba ~10 s de golpe).
  function prepararATrozos(c, fin) {
    var listas = [c.p, c.s], li = 0, i = 0;
    (function trozo() {
      var t0 = ahora();
      while (li < 2 && ahora() - t0 < 40) {
        var l = listas[li];
        if (i >= l.length) { li++; i = 0; continue; }
        var x = l[i], n = limpiarNombre(x[1]);
        x[1] = n; if (li === 0) x[5] = normalizar(n); else x[4] = normalizar(n);
        i++;
      }
      if (li < 2) setTimeout(trozo, 0); else { c.v = 4; fin(c); }
    })();
  }
  // Resumen pequeño para las filas de Inicio (recién añadidas y mejor valoradas): así Inicio no tiene que cargar
  // el catálogo entero al abrir la app.
  function guardarResumen() {
    if (!indice) return;
    function fila(tipo, porNota) {
      var l = indice.filter(function (x) { return x.tipo === tipo && (!porNota || x.img); });
      l.sort(function (a, b) { return porNota ? (b.nota || 0) - (a.nota || 0) || (b.fecha || 0) - (a.fecha || 0) : (b.fecha || 0) - (a.fecha || 0); });
      return l.slice(0, 15).map(function (x) { return { tipo: x.tipo, nombre: x.nombre, id: x.id, ext: x.ext, k: x.k, img: x.img, nota: x.nota, anio: x.anio, fecha: x.fecha }; });
    }
    almacen.guardar('resumenInicio', { t: indiceT, pr: fila('peli', false), sr: fila('serie', false), pv: fila('peli', true) });
  }
  function indiceCanales() {
    var l = [];
    for (var i = 0; i < canales.length; i++) l.push({ tipo: 'canal', nombre: canales[i].nombre, nn: normalizar(canales[i].nombre), k: canales[i].k, n: canales[i].n, img: canales[i].logo });
    return l;
  }
  function prepararIndice(listo) {
    if (cfg.fuente !== 'xtream') { indice = []; listo(); return; }
    if (!indice && !indiceMirado) {
      // Primero se mira el almacén grande, leyendo por trozos (sin congelar la tele); después se sigue con lo que haya.
      indiceMirado = true;
      var leido = [], t0 = ahora();
      indiceCarga = { hechas: 0, total: 0 };
      grandeLeerTrozos('indice5', function (tipo, filas) {
        for (var i = 0; i < filas.length; i++) leido.push(tipo === 'p' ? entradaPeli(filas[i]) : entradaSerie(filas[i]));
        indiceCarga.hechas++;
      }, function (meta) {
        indiceCarga = null;
        if (meta) { indice = leido; indiceT = meta.t; log('buscar · índice leído por trozos · ' + leido.length + ' títulos · ' + (ahora() - t0) + ' ms'); guardarResumen(); }
        prepararIndice(listo);
      });
      return;
    }
    if (!indice) {
      var c = almacen.leer('indice', null);
      if (c && c.p && c.s && c.v === 4) usarIndice(c);
      else if (c && c.p && c.s && c.v === 3) { usarIndice(c); indiceT = 0; }   // sin fechas ni años: sirve para buscar, pero se renueva ya
      else if (c && c.p && c.s && !indiceCarga) {                       // índice antiguo: se prepara a trozos y se vuelve a guardar
        indiceCarga = { hechas: 0, total: 0 };
        prepararATrozos(c, function (c3) { usarIndice(c3); indiceT = 0; indiceCarga = null; log('buscar · índice antiguo preparado'); prepararIndice(listo); });
        return;
      }
    }
    if (indice && ahora() - indiceT < 24 * 3600000) { listo(); return; }
    var habia = !!indice;
    if (habia) listo();                      // se busca con el índice viejo mientras se renueva
    if (indiceCarga) return;
    indiceCarga = { hechas: 0, total: 0 };
    var p = [], s = [], tareas = [];
    apiR('get_vod_categories', function (vc) {
      apiR('get_series_categories', function (sc) {
        (vc || []).forEach(function (c) { tareas.push('get_vod_streams&category_id=' + encodeURIComponent(c.category_id)); });
        (sc || []).forEach(function (c) { tareas.push('get_series&category_id=' + encodeURIComponent(c.category_id)); });
        indiceCarga.total = tareas.length; pintarBuscar();
        var sig = 0, pend = tareas.length, vistos = {};
        function una() {
          if (sig >= tareas.length) return;
          var t = tareas[sig++], pelis = /^get_vod/.test(t);
          apiR(t, function (l) {
            for (var i = 0; i < (l || []).length; i++) {
              var x = l[i], k = pelis ? 'm' + x.stream_id : 's' + x.series_id;
              if (vistos[k]) continue; vistos[k] = 1;
              if (pelis) p.push([x.stream_id, x.name || '?', x.container_extension || 'mp4', parseFloat(x.rating) || 0, urlImg(x.stream_icon), '', parseInt(x.added, 10) || 0, anioNombre(x.name)]);
              else s.push([x.series_id, x.name || '?', parseFloat(x.rating) || 0, urlImg(x.cover), '', parseInt(x.last_modified, 10) || 0, anio(x.releaseDate) || anioNombre(x.name)]);
            }
            hecha();
          }, hecha);
        }
        function hecha() {
          indiceCarga.hechas++;
          if (pantalla === 'buscar') pintarBuscar();
          if (--pend > 0) { una(); return; }
          prepararATrozos({ t: ahora(), p: p, s: s }, function (c) {
            usarIndice(c); indiceCarga = null; guardarResumen();
            grandeGuardarTrozos('indice5', c, function (guardado) {
              if (idbAbierta) almacen.borrar('indice');
              log('buscar · índice listo · películas=' + p.length + ' · series=' + s.length + ' · guardado=' + guardado + ' · almacén=' + (idbAbierta ? 'grande' : 'local'));
            });
            if (!habia) listo(); else if (pantalla === 'buscar') buscarAhora();
          });
        }
        if (!tareas.length) hecha(); else for (var n = 0; n < 3; n++) una();
      }, function () { indiceCarga = null; if (!habia) { indice = []; listo(); } });
    }, function () { indiceCarga = null; if (!habia) { indice = []; listo(); } });
  }

  // ================================================================ pantalla «Buscar»
  var TECLADO = [
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
    ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
    ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ñ'],
    ['Z', 'X', 'C', 'V', 'B', 'N', 'M', '⌫'],
    ['ESPACIO', 'BORRAR']
  ];
  // Columna de inicio y anchura (en teclas) de cada tecla, para moverse arriba/abajo con sentido.
  function geometria(f, c) {
    if (f === 3 && c === 7) return { x: 7, w: 3 };
    if (f === 4) return c === 0 ? { x: 0, w: 6 } : { x: 6, w: 4 };
    return { x: c, w: 1 };
  }
  var busc = { q: '', zona: 'teclado', f: 1, c: 0, res: [], sel: 0, ini: 0, t: null, volver: 'directo' };
  var FILAS_B = 8;
  function abrirBuscar() {
    pantalla = 'buscar';
    mostrar($('guia'), false); mostrar($('bib'), false); mostrar($('serie'), false); mostrar($('ajustes'), false);
    mostrar($('buscar'), true); mostrarTabs('buscar');
    busc.zona = 'teclado';
    log('buscar · pantalla abierta');
    prepararIndice(function () { buscarAhora(); });
    pintarBuscar();
  }
  function cerrarBuscar() { mostrar($('buscar'), false); ocultarTabs(); pantalla = 'tv'; reanudarVivo(); abrirGuia(); }
  function ponerConsulta(q) { busc.q = String(q).slice(0, 60); clearTimeout(busc.t); busc.t = setTimeout(buscarAhora, 150); pintarBuscar(); }
  function buscarAhora() {
    var r = buscarEnIndice((indice || []).concat(indiceCanales()), busc.q, 20), l = [];
    if (r.canales.length) { l.push({ cab: 'Canales' }); l = l.concat(r.canales.slice(0, 6)); }
    if (r.pelis.length) { l.push({ cab: 'Películas' }); l = l.concat(r.pelis); }
    if (r.series.length) { l.push({ cab: 'Series' }); l = l.concat(r.series); }
    busc.res = l; busc.sel = primeraSeleccionable(0, 1); busc.ini = 0;
    if (busc.q && normalizar(busc.q).length >= 2) log('buscar · resultados=' + (l.length - (r.canales.length ? 1 : 0) - (r.pelis.length ? 1 : 0) - (r.series.length ? 1 : 0)));
    pintarBuscar();
  }
  function primeraSeleccionable(i, dir) { while (i >= 0 && i < busc.res.length && busc.res[i].cab) i += dir; return Math.max(0, Math.min(busc.res.length - 1, i)); }
  // Campo de texto «virtual» para que el móvil pueda escribir aquí (mismo mecanismo que en Ajustes).
  var campoBuscar = {};
  Object.defineProperty(campoBuscar, 'value', { get: function () { return busc.q; }, set: function (v) { ponerConsulta(v); } });

  function pintarBuscar() {
    if (pantalla !== 'buscar') return;
    $('bQ').innerHTML = busc.q ? esc(busc.q) + '<span class="cursor"></span>' : '<span class="gris">Escribe con el teclado o desde el móvil…</span>';
    var h = '';
    for (var f = 0; f < TECLADO.length; f++) {
      for (var c = 0; c < TECLADO[f].length; c++) {
        var g = geometria(f, c), t = TECLADO[f][c];
        h += '<div class="tk' + (busc.zona === 'teclado' && busc.f === f && busc.c === c ? ' sel' : '') + '" style="left:' + (g.x * 56) + 'px;top:' + (f * 60) + 'px;width:' + (g.w * 56 - 6) + 'px">' +
             (t === 'ESPACIO' ? 'Espacio' : (t === 'BORRAR' ? 'Borrar todo' : t)) + '</div>';
      }
    }
    $('bTeclado').innerHTML = h;
    var n = busc.res.length, rh = '';
    if (!n) {
      var q = normalizar(busc.q);
      rh = '<div class="bVacio">' + (indiceCarga && !indice ? 'Preparando la búsqueda… ' + indiceCarga.hechas + ' de ' + (indiceCarga.total || '…') + '<br><span class="gris">Solo la primera vez: después es instantáneo.</span>'
                                   : (q.length < 2 ? 'Escribe al menos 2 letras.' : 'Sin resultados para «' + esc(busc.q) + '».')) + '</div>';
    } else {
      if (busc.sel < busc.ini) busc.ini = busc.sel;
      if (busc.sel >= busc.ini + FILAS_B) busc.ini = busc.sel - FILAS_B + 1;
      if (busc.ini > 0 && busc.res[busc.ini - 1].cab && busc.sel - (busc.ini - 1) < FILAS_B) busc.ini--;   // que se vea el título de la sección
      for (var i = busc.ini; i < Math.min(n, busc.ini + FILAS_B); i++) {
        var it = busc.res[i];
        if (it.cab) { rh += '<div class="bCab">' + it.cab + '</div>'; continue; }
        var ok = it.tipo !== 'peli' || compatible(it), p = progreso[it.k];
        rh += '<div class="bRes' + (busc.zona === 'res' && i === busc.sel ? ' sel' : '') + (ok ? '' : ' nocomp') + '"><div class="bImg' + (it.tipo === 'canal' ? ' logo' : '') + '">' + imgHtml(it.img) + '</div>' +
              '<div class="bTit">' + (it.tipo === 'canal' ? '<span class="gris">' + it.n + '</span> ' : '') + esc(it.nombre) + '</div>' +
              '<div class="bSub">' + (it.tipo === 'canal' ? 'Canal en directo' : (it.tipo === 'serie' ? 'Serie' : 'Película')) +
              (it.nota ? ' · <span class="ac">★ ' + it.nota.toFixed(1) + '</span>' : '') + (p ? ' · <span class="ac">Vas por ' + hhmm(p.t) + '</span>' : '') +
              (ok ? '' : ' · <span style="color:#ff8a80">' + esc(String(it.ext).toUpperCase()) + ' no compatible</span>') + '</div></div>';
      }
    }
    $('bRes').innerHTML = rh;
    $('bRes').className = busc.zona === 'res' ? 'foco' : '';
    if (indiceCarga && indice) $('bEstado').innerHTML = 'Actualizando el índice… ' + indiceCarga.hechas + '/' + indiceCarga.total;
    else $('bEstado').innerHTML = indice ? (indice.length + canales.length) + ' títulos y canales' : '';
  }
  function pulsarTecla() {
    var t = TECLADO[busc.f][busc.c];
    if (t === '⌫') ponerConsulta(busc.q.slice(0, -1));
    else if (t === 'BORRAR') ponerConsulta('');
    else if (t === 'ESPACIO') { if (busc.q && busc.q.slice(-1) !== ' ') ponerConsulta(busc.q + ' '); }
    else ponerConsulta(busc.q + t.toLowerCase());
  }
  function moverVertical(dir) {
    var g = geometria(busc.f, busc.c), centro = g.x + g.w / 2, f = busc.f + dir;
    if (f < 0 || f >= TECLADO.length) return false;
    var mejor = 0, dist = 1e9;
    for (var c = 0; c < TECLADO[f].length; c++) { var h = geometria(f, c), d = Math.abs(h.x + h.w / 2 - centro); if (d < dist) { dist = d; mejor = c; } }
    busc.f = f; busc.c = mejor; return true;
  }
  function actuarResultado(it) {
    if (it.tipo === 'canal') {
      var idx = buscarClave(it.k); if (idx < 0) return;
      mostrar($('buscar'), false); ocultarTabs(); pantalla = 'tv';
      log('buscar · canal elegido'); reproducir(idx);
    } else if (it.tipo === 'peli') {
      if (!compatible(it)) { avisarBreve('Este archivo (' + esc(String(it.ext).toUpperCase()) + ') no lo reproduce esta tele'); return; }
      mostrar($('buscar'), false);
      log('buscar · película elegida');
      verVod([{ nombre: it.nombre, tipo: 'peli', id: it.id, ext: it.ext, k: it.k, img: it.img }], 0, { volver: 'buscar' });
    } else {
      mostrar($('buscar'), false);
      log('buscar · serie elegida');
      apartarVivo();
      abrirSerie({ id: it.id, nombre: it.nombre, img: it.img, nota: it.nota }); se.volver = 'buscar';
    }
  }
  function teclaBuscar(k) {
    if (tabs.foco) { if (teclaTabs(k) === 'bajar') { busc.zona = 'teclado'; busc.f = 0; pintarBuscar(); } return; }
    if (k === 'atras') { if (busc.zona === 'res') { busc.zona = 'teclado'; pintarBuscar(); } else cerrarBuscar(); return; }
    if (/^d\d$/.test(k)) { ponerConsulta(busc.q + k.charAt(1)); return; }   // los números del mando escriben números
    if (busc.zona === 'teclado') {
      if (k === 'izquierda') { if (busc.c > 0) busc.c--; }
      else if (k === 'derecha') { if (busc.c < TECLADO[busc.f].length - 1) busc.c++; else if (busc.res.length) { busc.zona = 'res'; busc.sel = primeraSeleccionable(busc.ini, 1); } }
      else if (k === 'arriba') { if (!moverVertical(-1)) { tabs.foco = true; pintarTabs(); } }
      else if (k === 'abajo') moverVertical(1);
      else if (k === 'ok') pulsarTecla();
    } else {
      var n = busc.res.length;
      if (k === 'arriba') { var a = primeraSeleccionable(busc.sel - 1, -1); if (a === busc.sel || busc.res[a].cab) { busc.ini = 0; } else busc.sel = a; }
      else if (k === 'abajo') { var b = primeraSeleccionable(busc.sel + 1, 1); if (b < n && !busc.res[b].cab) busc.sel = b; }
      else if (k === 'canal+') busc.sel = primeraSeleccionable(Math.max(0, busc.sel - FILAS_B), 1);
      else if (k === 'canal-') busc.sel = primeraSeleccionable(Math.min(n - 1, busc.sel + FILAS_B), -1);
      else if (k === 'izquierda') busc.zona = 'teclado';
      else if (k === 'ok' && busc.res[busc.sel] && !busc.res[busc.sel].cab) { actuarResultado(busc.res[busc.sel]); return; }
    }
    pintarBuscar();
  }

