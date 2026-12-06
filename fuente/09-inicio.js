  // ─── pieza 09-inicio.js: ajustes, teclado, datos por enlace, actualización y arranque. Se une con las demás en salon.js (herramientas/construir.sh); no es un archivo suelto.
  // ================================================================ ajustes
  var aj = { sel: 0, filas: [], editando: null };
  function abrirAjustes() {
    pantalla = 'ajustes';
    mostrar($('guia'), false); mostrar($('bib'), false); mostrar($('serie'), false); ocultarTabs();
    mostrar($('ajustes'), true);
    $('inServidor').value = cfg.servidor; $('inUsuario').value = cfg.usuario; $('inClave').value = cfg.clave;
    aj.filas = $('ajustes').querySelectorAll('.aj');
    aj.sel = 0;
    $('ajEstado').innerHTML = (cfg.fuente === 'xtream' ? 'Ahora mismo: tus canales.' : 'Ahora mismo: canales públicos de prueba.') + ' <span class="gris">· versión ' + VERSION + (BETA ? ' β' : '') + '</span>' +
      (BETA ? '<br><span class="gris">Versión de pruebas: aquí no se guardan cambios de la cuenta (hazlos en la app normal).</span>' : '') +
      '<span id="ajCon"></span>';
    if (cfg.fuente === 'xtream') {
      $('ajCon').innerHTML = '<br><span class="gris">Conexiones (servidor): consultando…</span>';
      apiR('', function (d) {
        var u = (d && d.user_info) || {}, el = $('ajCon'); if (!el) return;
        el.innerHTML = '<br><span class="gris">Conexiones (servidor): active_cons=' + (u.active_cons === undefined ? '(no lo manda)' : u.active_cons) +
          ' · max=' + (u.max_connections === undefined ? '(no lo manda)' : u.max_connections) + ' · consultado ' + horaDe(ahora()) + '</span>';
      }, function (m) { var el = $('ajCon'); if (el) el.innerHTML = '<br><span class="gris">Conexiones: no se pudo consultar (' + esc(m) + ')</span>'; }, 3);
    }
    pintarAjustes();
    log('ajustes abiertos');
  }
  function pintarAjustes() {
    for (var i = 0; i < aj.filas.length; i++) aj.filas[i].className = aj.filas[i].className.replace(/\s*sel/g, '') + (i === aj.sel ? ' sel' : '');
  }
  function cerrarAjustes() {
    if (aj.editando) { try { aj.editando.blur(); } catch (e) {} aj.editando = null; }
    mostrar($('ajustes'), false);
    pantalla = 'tv';
    if (canales.length) abrirInicio();
  }
  function leerCampos() {
    var s = $('inServidor').value.replace(/^\s+|\s+$/g, '');
    if (s && !/^https?:\/\//i.test(s)) s = 'https://' + s;
    cfg.servidor = s.replace(/\/+$/, '');
    cfg.usuario = $('inUsuario').value.replace(/^\s+|\s+$/g, '');
    cfg.clave = $('inClave').value.replace(/^\s+|\s+$/g, '');
  }
  function accionAjustes(a) {
    if (a === 'volver') { cerrarAjustes(); return; }
    if (a === 'emparejar') { abrirEmparejar(); return; }
    if (a === 'demo') {
      cfg.fuente = 'demo'; almacen.guardar('cfg', cfg);
      cargarDemo(); parar(); actual = -1; anterior = -1; vivoParado = false;
      $('ajEstado').innerHTML = '✔ Canales de prueba cargados.';
      setTimeout(function () { cerrarAjustes(); }, 600);
      return;
    }
    if (a === 'guardar') {
      leerCampos();
      if (!cfg.servidor || !cfg.usuario || !cfg.clave) { $('ajEstado').innerHTML = 'Rellena servidor, usuario y contraseña.'; return; }
      $('ajEstado').innerHTML = 'Conectando con tu servidor…';
      log('probando datos propios (no se registran)');
      cargarXtream(function () {
        cfg.fuente = 'xtream'; almacen.guardar('cfg', cfg);
        parar(); actual = -1; anterior = -1; vivoParado = false;
        $('ajEstado').innerHTML = '✔ ' + canales.length + ' canales cargados.';
        setTimeout(function () { cerrarAjustes(); }, 800);
      }, function (motivo) {
        log('fallo al cargar datos propios · ' + motivo);
        $('ajEstado').innerHTML = '✘ ' + esc(motivo) + '. Revisa los datos.';
      });
    }
  }
  function teclaAjustes(k) {
    var fila = aj.filas[aj.sel];
    if (aj.editando) {
      if (k === 'ok' || k === 'arriba' || k === 'abajo' || k === 'atras') {
        try { aj.editando.blur(); } catch (e) {}
        aj.editando = null;
        if (k === 'abajo' || k === 'ok') { aj.sel = Math.min(aj.filas.length - 1, aj.sel + 1); }
        if (k === 'arriba') { aj.sel = Math.max(0, aj.sel - 1); }
        pintarAjustes();
        return true;
      }
      return false; // flechas izquierda/derecha y letras van al campo
    }
    if (k === 'arriba') { aj.sel = Math.max(0, aj.sel - 1); pintarAjustes(); }
    else if (k === 'abajo') { aj.sel = Math.min(aj.filas.length - 1, aj.sel + 1); pintarAjustes(); }
    else if (k === 'atras') { cerrarAjustes(); }
    else if (k === 'ok') {
      var input = fila.querySelector('input');
      if (input) { aj.editando = input; input.focus(); try { if (window.Hisense_enableVKB) Hisense_enableVKB(); } catch (e) {} }
      else accionAjustes(fila.getAttribute('data-accion'));
    }
    return true;
  }

  // ================================================================ teclado
  function nombreTecla(e) {
    var c = e.keyCode;
    if (c === 38) return 'arriba';
    if (c === 40) return 'abajo';
    if (c === 37) return 'izquierda';
    if (c === 39) return 'derecha';
    if (c === 13) return 'ok';
    if (c === 8 || c === 27 || c === 461 || c === 10009) return 'atras';
    if (c >= 48 && c <= 57) return 'd' + (c - 48);
    if (c >= 96 && c <= 105) return 'd' + (c - 96);
    if (c === 33 || c === 427) return 'canal+';
    if (c === 34 || c === 428) return 'canal-';
    if (c === 415 || c === 250) return 'play';
    if (c === 19) return 'pausa';
    if (c === 413 || c === 178) return 'stop';
    if (c === 417 || c === 228) return 'ff';
    if (c === 412 || c === 227) return 'rew';
    if (c === 10252 || c === 179) return 'playpausa';
    return '';
  }

  window.addEventListener('keydown', function (e) {
    var k = nombreTecla(e);
    if (!k) { log('tecla sin uso · keyCode=' + e.keyCode); return; }
    procesarTecla(k, e);
  }, true);

  // Qué hace cada tecla según la pantalla. La usan el mando físico y el móvil (con e = evento simulado).
  function procesarTecla(k, e) {
    e = e || { preventDefault: function () {} };
    if (teclaPermiso(k)) { e.preventDefault(); return; }
    if (teclaAviso(k)) { e.preventDefault(); return; }
    if (pantalla === 'youtube') { e.preventDefault(); if (!/^d\d$/.test(k)) teclaYoutube(k); return; }
    if (pantalla === 'ytb') { e.preventDefault(); if (!/^(d\d|play|pausa|stop|ff|rew|playpausa)$/.test(k)) teclaYtb(k); return; }
    if (pantalla === 'emparejar') { e.preventDefault(); teclaEmparejar(k); return; }
    if (pantalla === 'parrilla') { e.preventDefault(); if (!/^(play|pausa|stop|ff|rew|playpausa|d\d)$/.test(k)) teclaParrilla(k); return; }
    if (pantalla === 'buscar') { e.preventDefault(); if (!/^(play|pausa|stop|ff|rew|playpausa)$/.test(k)) teclaBuscar(k); return; }
    if (pantalla !== 'peli' && !(pantalla === 'tv' && /^(play|playpausa)$/.test(k)) && /^(play|pausa|stop|ff|rew|playpausa)$/.test(k)) return;
    if (pantalla === 'ajustes') { if (teclaAjustes(k)) e.preventDefault(); return; }
    e.preventDefault();
    if (pantalla === 'peli') { teclaPeli(k); return; }
    var esNumero = /^d\d$/.test(k);
    if (pantalla === 'inicio') { teclaInicio(k); return; }
    if (pantalla === 'bib') { if (!esNumero) teclaBib(k); return; }
    if (pantalla === 'serie') { if (!esNumero) teclaSerie(k); return; }
    if (esNumero) { digito(k.charAt(1)); return; }
    if (pantalla === 'guia') { teclaGuia(k); return; }
    // Pantalla de TV
    if (!canales.length) { abrirAjustes(); return; }
    if (k === 'ok' || k === 'izquierda') { abrirGuia(); g.sobreCanal = true; }
    else if (k === 'arriba' || k === 'canal+') zapear(1);
    else if (k === 'abajo' || k === 'canal-') zapear(-1);
    else if (k === 'atras') abrirInicio();          // ATRÁS viendo un canal = salir a Inicio (antes: canal anterior)
    else if (k === 'derecha') mostrarBarra();
    else if ((k === 'play' || k === 'playpausa') && actual >= 0 && canales[actual].sid && hayHlsJs) {
      // Probar el canal con el otro reproductor (se recuerda si va bien).
      var c = canales[actual], otra;
      if (adaptadorVivo && esFHD(c)) {
        otra = viaActual === 'mac' ? 'ts' : 'mac';
        viaTs[c.k] = otra === 'mac' ? 1 : -2; almacen.guardar('viats', viaTs);   // se recuerda para este canal
      } else otra = viaActual === 'hls' ? 'ts' : 'hls';
      reproducir(actual, false, otra);
      avisarBreve(otra === 'mac' ? 'Convertidor del Mac (sin tirones)' : otra === 'ts' ? 'Reproductor de la tele' : 'Reproductor de la app');
    }
  }

  document.addEventListener('click', function () { try { window.focus(); } catch (e) {} }, false);

  // ================================================================ datos recibidos desde el Mac
  // El instalador puede abrir la app con #c=<base64 de {"s","u","p"}> para no teclear con el mando.
  function leerDatosDeEnlace() {
    var m = /[#&]c=([A-Za-z0-9+\/=_-]+)/.exec(location.hash || '');
    if (!m) return;
    try {
      var d = JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')))));
      if (d && d.s && d.u && d.p) {
        var cambia = d.s !== cfg.servidor || d.u !== cfg.usuario || d.p !== cfg.clave;
        cfg.servidor = d.s; cfg.usuario = d.u; cfg.clave = d.p; cfg.fuente = 'xtream';
        almacen.guardar('cfg', cfg);
        if (cambia) { almacen.borrar('cache'); almacen.borrar('ultimo'); }
        log('datos recibidos por enlace · nuevos=' + cambia);
      }
    } catch (e) { log('enlace con datos no válido'); }
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  }

  // ================================================================ actualización automática
  // La tele deja la app dormida en memoria: sin esto seguiría con una versión vieja aunque se publique otra.
  var VERSION = '__VERSION__';
  function comprobarVersion() {
    if (REGISTRAR || pantalla === 'peli' || pantalla === 'ajustes') return;
    try {
      var x = new XMLHttpRequest();
      x.open('GET', 'version.txt?t=' + ahora(), true);
      x.onload = function () {
        var v = String(x.responseText || '').replace(/\s+/g, '');
        if (x.status !== 200 || !v || v === VERSION || pantalla === 'peli') return;
        var ultima = almacen.leer('recarga', 0);
        if (ahora() - ultima < 5 * 60000) return;   // evita recargar en bucle si la tele aún da la versión vieja
        almacen.guardar('recarga', ahora());
        log('versión nueva ' + v + ' (tenía ' + VERSION + ') · recargando');
        location.replace(location.pathname + '?v=' + encodeURIComponent(v));
      };
      x.send();
    } catch (e) {}
  }
  setInterval(comprobarVersion, 10 * 60000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) comprobarVersion(); }, false);

  // ================================================================ medición de velocidad (solo números al registro)
  // Cada minuto: cuántas veces se ha dibujado cada pantalla y cuánto tarda (media y máximo).
  var T0_APP = ahora(), tiempos = {}, primeraImagen = false;
  function reloj() { return window.performance && performance.now ? performance.now() : ahora(); }
  function medir(nombre, fn) {
    return function () {
      var t = reloj(), r = fn.apply(this, arguments), d = reloj() - t, x = tiempos[nombre] || (tiempos[nombre] = { n: 0, suma: 0, max: 0 });
      x.n++; x.suma += d; if (d > x.max) x.max = d;
      return r;
    };
  }
  procesarTecla = medir('tecla', procesarTecla);
  pintarGuia = medir('guia', pintarGuia); abrirGuia = medir('abrirGuia', abrirGuia);
  pintarBib = medir('biblioteca', pintarBib); pintarSerie = medir('serie', pintarSerie);
  pintarParrilla = medir('parrilla', pintarParrilla); pintarBuscar = medir('buscar', pintarBuscar);
  mostrarBarra = medir('barra', mostrarBarra); pintarCtl = medir('controles', pintarCtl);
  setInterval(function () {
    var l = [];
    for (var k in tiempos) { var x = tiempos[k]; if (x.n) l.push(k + ' n=' + x.n + ' media=' + Math.round(x.suma / x.n) + 'ms máx=' + Math.round(x.max) + 'ms'); }
    if (l.length) log('tiempos · ' + l.join(' · '));
    tiempos = {};
  }, 60000);
  video.addEventListener('playing', function () { if (!primeraImagen) { primeraImagen = true; log('tiempos · desde abrir la app hasta ver imagen: ' + (ahora() - T0_APP) + ' ms'); } }, false);

  // ================================================================ arranque
  function arrancar() {
    leerDatosDeEnlace();
    pintarReloj();
    setTimeout(function () { log('tiempos · arranque hasta primera pantalla: ' + (ahora() - T0_APP) + ' ms · canales=' + canales.length); }, 0);
    log('versión ' + VERSION);
    setTimeout(comprobarVersion, 3000);
    setTimeout(iniciarEnlace, 2000);                 // mando desde el móvil (si está emparejado)
    // Atajo para teles donde la app va en el navegador (sin mando de verdad): abrir con #par muestra el QR del móvil.
    if (/[#&]par\b/.test(location.hash || '')) {
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
      setTimeout(function () { try { abrirEmparejar(); } catch (e) { log('no se pudo abrir emparejar por enlace'); } }, 1500);
    }
    var ok = false;
    if (cfg.fuente === 'xtream' && cfg.servidor) {
      ok = cargarCache();
      var antiguos = canales;
      // Refrescamos la lista en segundo plano sin interrumpir lo que se ve.
      cargarXtream(function () {
        // La lista nueva puede traer otro orden: recolocamos el canal actual y el anterior por su clave.
        actual = buscarClave(actual >= 0 && antiguos[actual] ? antiguos[actual].k : null);
        anterior = buscarClave(anterior >= 0 && antiguos[anterior] ? antiguos[anterior].k : null);
        log('lista refrescada');
        if (pantalla === 'inicio') { construirFilas(); pintarInicio(); }
        if (pantalla === 'guia') {
          var cat = g.catsVista[g.cat] && g.catsVista[g.cat].id;
          construirCatsVista();
          for (var i = 0; i < g.catsVista.length; i++) if (g.catsVista[i].id === cat) g.cat = i;
          filtrar(); g.sel = Math.min(g.sel, Math.max(0, g.lista.length - 1)); pintarGuia();
        }
        if (!ok) { avisar(''); empezar(); }
      }, function (m) {
        log('no se pudo refrescar · ' + m);
        if (!ok) { avisar(''); abrirAjustes(); $('ajEstado').innerHTML = '✘ ' + esc(m) + '.'; }
      });
      if (!ok) { avisar('Cargando tus canales…'); return; }
    } else {
      cargarDemo(); ok = true;
    }
    empezar();
  }
  function buscarClave(k) { if (k === null) return -1; for (var i = 0; i < canales.length; i++) if (canales[i].k === k) return i; return -1; }
  // Al abrir: pantalla de Inicio (visión general). Con 'alAbrir' = 'canal' se pone el último canal como antes.
  function empezar() {
    if (almacen.leer('alAbrir', 'inicio') !== 'canal') { abrirInicio(); return; }
    var ultimo = almacen.leer('ultimo', null), idx = -1;
    for (var i = 0; i < canales.length; i++) if (canales[i].k === ultimo) { idx = i; break; }
    if (idx >= 0) reproducir(idx); else abrirGuia();
  }

  // Qué formatos acepta cada reproductor de esta tele (una vez por versión; solo técnico).
  //   «propio» = el de la tele (<video src>) · «página» = MediaSource (el que usa hls.js)
  function capacidadesTele() {
    if (almacen.leer('capacidades', '') === VERSION) return;
    almacen.guardar('capacidades', VERSION);
    var v = document.createElement('video'), MS = window.MediaSource || window.WebKitMediaSource;
    var tipos = {
      'h264-main-4.0': 'video/mp4; codecs="avc1.4d4028"', 'h264-high-4.1': 'video/mp4; codecs="avc1.640029"',
      'h264-high-5.1': 'video/mp4; codecs="avc1.640033"', 'h264-high10': 'video/mp4; codecs="avc1.6e0028"',
      'hevc': 'video/mp4; codecs="hvc1.1.6.L120.90"', 'aac': 'audio/mp4; codecs="mp4a.40.2"',
      'ac3': 'audio/mp4; codecs="ac-3"', 'eac3': 'audio/mp4; codecs="ec-3"', 'mp3': 'audio/mpeg',
      'ts-h264': 'video/mp2t; codecs="avc1.640029"', 'webm-vp9': 'video/webm; codecs="vp9"'
    };
    var pag = [], pro = [];
    for (var k in tipos) {
      var sp = false; try { sp = !!(MS && MS.isTypeSupported(tipos[k])); } catch (e) {}
      pag.push(k + '=' + (sp ? 'sí' : 'no'));
      var cp = ''; try { cp = v.canPlayType(tipos[k]); } catch (e) {}
      pro.push(k + '=' + (cp || 'no'));
    }
    var mkv = ''; try { mkv = v.canPlayType('video/x-matroska'); } catch (e) {}
    log('capacidades · página: ' + pag.join(' '));
    log('capacidades · propio: ' + pro.join(' ') + ' mkv=' + (mkv || 'no'));
  }
  setTimeout(function () { try { capacidadesTele(); } catch (e) { log('capacidades · no se pudieron mirar'); } }, 4000);

  arrancar();
})();
