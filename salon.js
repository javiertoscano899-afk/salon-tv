/* Salón TV · app propia para la tele Hisense VIDAA del salón.
 * ES5 puro (motor Chrome 53 / Opera 40). Resolución fija 1280x720.
 * Teclas dentro de la app instalada: flechas 37-40, OK 13, ATRÁS 8, números 48-57.
 *
 * PRIVACIDAD: los registros que se envían al Mac (log) son solo técnicos:
 * nunca incluyen nombres de canales, categorías, direcciones ni credenciales.
 */
(function () {
  'use strict';

  // ---------------------------------------------------------------- utilidades
  function $(id) { return document.getElementById(id); }
  function mostrar(el, si) { el.className = el.className.replace(/\s*oculto/g, '') + (si ? '' : ' oculto'); }
  function visible(el) { return el.className.indexOf('oculto') < 0; }
  function ahora() { return new Date().getTime(); }
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  // Los registros técnicos solo se envían cuando la app se sirve desde el Mac de casa (pruebas).
  var REGISTRAR = /^(192\.168\.|10\.|127\.)/.test(location.hostname);
  function log(t) {
    if (!REGISTRAR) return;
    try {
      var x = new XMLHttpRequest();
      x.open('POST', '/key', true);
      x.setRequestHeader('Content-Type', 'text/plain');
      x.send('[salon] ' + t);
    } catch (e) {}
  }

  var almacen = {
    leer: function (k, def) { try { var v = localStorage.getItem('salon.' + k); return v === null ? def : JSON.parse(v); } catch (e) { return def; } },
    guardar: function (k, v) { try { localStorage.setItem('salon.' + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    borrar: function (k) { try { localStorage.removeItem('salon.' + k); } catch (e) {} }
  };

  // ---------------------------------------------------------------- canales públicos de prueba
  var DEMO = [
    ['La 1', 'RTVE', 'https://rtvelivestream.rtve.es/rtvesec/la1/la1_main_dvr.m3u8'],
    ['Teledeporte', 'RTVE', 'https://rtvelivestream.rtve.es/rtvesec/tdp/tdp_main.m3u8'],
    ['Clan', 'RTVE', 'https://lge-lgla2.otteravision.com/lge/lgcla/lgcla.m3u8'],
    ['TV3', 'Autonómicas', 'https://directes3-tv-cat.3catdirectes.cat/live-content/tv3-hls/master.m3u8'],
    ['Canal Sur Andalucía', 'Autonómicas', 'https://dfk2a268yviz9.cloudfront.net/v1/master/3722c60a815c199d9c0ef36c5b73da68a62b09d1/cc-ddiii1m6jt6of/CanalSurAndaluciaES.m3u8'],
    ['Canal Sur 2', 'Autonómicas', 'https://cdnlive.codev8.net/rtvalive/smil:channel22.smil/playlist.m3u8'],
    ['Trece', 'Nacionales', 'https://play.cdn.enetres.net/091DB7AFBD77442B9BA2F141DCC182F5021/live.smil/playlist.m3u8'],
    ['France 24 Español', 'Noticias', 'https://live.france24.com/hls/live/2037220-b/F24_ES_HI_HLS/master_5000.m3u8'],
    ['Prueba técnica (Big Buck Bunny)', 'Pruebas', 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8']
  ];

  // ---------------------------------------------------------------- estado
  var cfg = almacen.leer('cfg', { fuente: 'demo', servidor: '', usuario: '', clave: '', motor: 'auto' });
  var favs = almacen.leer('favs', {});           // clave de canal -> 1
  var canales = [];                               // {n, nombre, cat, url, k}
  var cats = [];                                  // {id, nombre}
  var actual = -1, anterior = -1;                 // índices en canales
  var pantalla = 'tv';                            // tv | guia | ajustes

  // ---------------------------------------------------------------- carga de canales
  function cargarDemo() {
    canales = []; var vistas = {}; cats = [];
    for (var i = 0; i < DEMO.length; i++) {
      var c = DEMO[i];
      if (!vistas[c[1]]) { vistas[c[1]] = 1; cats.push({ id: c[1], nombre: c[1] }); }
      canales.push({ n: i + 1, nombre: c[0], cat: c[1], url: c[2], k: 'd' + i });
    }
    log('lista de prueba cargada · canales=' + canales.length);
  }

  // Desde una página https la tele bloquea peticiones http: si la app va por https, el servidor también.
  function base() {
    var b = cfg.servidor.replace(/^\s+|\s+$/g, '').replace(/\/+$/, '');
    if (!/^https?:\/\//i.test(b)) b = 'https://' + b;
    if (location.protocol === 'https:') b = b.replace(/^http:\/\//i, 'https://');
    return b;
  }
  function api(accion, ok, ko) {
    var url = base() + '/player_api.php?username=' + encodeURIComponent(cfg.usuario) + '&password=' + encodeURIComponent(cfg.clave) +
              (accion ? '&action=' + accion : '');
    var x = new XMLHttpRequest(), t0 = ahora();
    x.open('GET', url, true);
    x.timeout = 60000;
    x.onload = function () {
      if (x.status !== 200) { ko('HTTP ' + x.status); return; }
      var d; try { d = JSON.parse(x.responseText); } catch (e) { ko('respuesta no válida'); return; }
      log('api ' + (accion || 'login') + ' ok · ' + Math.round(x.responseText.length / 1024) + ' KB · ' + (ahora() - t0) + ' ms');
      ok(d);
    };
    x.onerror = function () { ko('sin conexión con el servidor (red o CORS)'); };
    x.ontimeout = function () { ko('el servidor tarda demasiado'); };
    x.send();
  }
  // El servidor a veces responde con el permiso CORS de otra web: reintentar suele bastar.
  function apiR(accion, ok, ko, intentos) {
    intentos = intentos || 4;
    api(accion, ok, function (m) {
      if (intentos <= 1) { ko(m); return; }
      log('api ' + (accion.split('&')[0] || 'login') + ' reintento · ' + m);
      setTimeout(function () { apiR(accion, ok, ko, intentos - 1); }, 800);
    });
  }

  function cargarXtream(listo, fallo) {
    apiR('', function (d) {
      if (!d || !d.user_info || String(d.user_info.auth) !== '1') { fallo('usuario o contraseña no válidos'); return; }
      log('login ok · estado=' + (d.user_info.status || '?') + ' · conexiones=' + (d.user_info.active_cons || '?') + '/' + (d.user_info.max_connections || '?'));
      apiR('get_live_categories', function (lc) {
        // La lista completa llega con un permiso CORS caducado: se pide categoría a categoría (4 a la vez).
        streamsPorCategoria(lc || [], function (ls) {
          var nombreCat = {}; cats = [];
          for (var i = 0; i < (lc || []).length; i++) { nombreCat[lc[i].category_id] = lc[i].category_name; cats.push({ id: String(lc[i].category_id), nombre: lc[i].category_name }); }
          canales = [];
          var b = base() + '/live/' + encodeURIComponent(cfg.usuario) + '/' + encodeURIComponent(cfg.clave) + '/';
          for (var j = 0; j < (ls || []).length; j++) {
            var s = ls[j];
            canales.push({ n: parseInt(s.num, 10) || (j + 1), nombre: s.name || ('Canal ' + (j + 1)), cat: String(s.category_id), url: b + s.stream_id + '.m3u8', k: 'x' + s.stream_id });
          }
          canales.sort(function (a, c) { return a.n - c.n; });
          // Guardamos una copia compacta para arrancar al instante la próxima vez.
          var compacta = { cats: cats, ch: [] };
          for (var m = 0; m < canales.length; m++) compacta.ch.push([canales[m].n, canales[m].nombre, canales[m].cat, canales[m].k.slice(1)]);
          var guardada = almacen.guardar('cache', compacta);
          log('lista propia cargada · canales=' + canales.length + ' · categorías=' + cats.length + ' · copia local=' + guardada);
          listo();
        }, fallo);
      }, fallo);
    }, fallo);
  }

  function streamsPorCategoria(lc, ok, ko) {
    var todos = [], vistos = {}, sig = 0, pendientes = lc.length, malas = 0, terminado = false;
    if (!pendientes) { apiR('get_live_streams', ok, ko); return; }
    function una() {
      if (sig >= lc.length) return;
      var id = lc[sig++].category_id;
      apiR('get_live_streams&category_id=' + encodeURIComponent(id), function (ls) {
        for (var i = 0; i < (ls || []).length; i++) { var k = ls[i].stream_id; if (!vistos[k]) { vistos[k] = 1; todos.push(ls[i]); } }
        hecha();
      }, function () { malas++; hecha(); });
    }
    function hecha() {
      pendientes--;
      if (pendientes > 0) { una(); return; }
      if (terminado) return; terminado = true;
      log('canales por categoría · categorías fallidas=' + malas + '/' + lc.length);
      if (!todos.length) ko('no se pudo descargar la lista de canales'); else ok(todos);
    }
    for (var n = 0; n < 4; n++) una();
  }

  function cargarCache() {
    var c = almacen.leer('cache', null);
    if (!c || !c.ch) return false;
    cats = c.cats || []; canales = [];
    var b = base() + '/live/' + encodeURIComponent(cfg.usuario) + '/' + encodeURIComponent(cfg.clave) + '/';
    for (var i = 0; i < c.ch.length; i++) { var x = c.ch[i]; canales.push({ n: x[0], nombre: x[1], cat: x[2], url: b + x[3] + '.m3u8', k: 'x' + x[3] }); }
    log('lista desde copia local · canales=' + canales.length);
    return canales.length > 0;
  }

  // ---------------------------------------------------------------- reproducción
  var video = $('video'), hls = null, motorUsado = '', tPedido = 0, reintentos = 0, temporizadorReintento = null;
  var nativoHls = !!(video.canPlayType && (video.canPlayType('application/vnd.apple.mpegurl') || video.canPlayType('application/x-mpegURL')));
  var hayHlsJs = !!(window.Hls && window.Hls.isSupported && window.Hls.isSupported());
  log('arranque · hls nativo=' + nativoHls + ' · hls.js=' + hayHlsJs + ' · fuente=' + cfg.fuente + ' · motor=' + cfg.motor);

  // El reproductor propio de esta tele dice soportar HLS pero falla (error 4): usamos siempre hls.js.
  if (cfg.motor !== 'auto') { cfg.motor = 'auto'; almacen.guardar('cfg', cfg); }
  function elegirMotor() { return hayHlsJs ? 'hlsjs' : 'nativo'; }

  function parar() {
    clearTimeout(temporizadorReintento);
    if (hls) { try { hls.destroy(); } catch (e) {} hls = null; }
    try { video.pause(); video.removeAttribute('src'); video.load(); } catch (e) {}
  }

  function avisar(t) { if (t) { $('aviso').innerHTML = t; mostrar($('aviso'), true); } else mostrar($('aviso'), false); }

  function reproducir(i, esReintento) {
    if (i < 0 || i >= canales.length) return;
    if (!esReintento) { reintentos = 0; if (actual !== i) { anterior = actual; actual = i; } }
    almacen.guardar('ultimo', canales[i].k);
    parar();
    var c = canales[i];
    motorUsado = elegirMotor();
    tPedido = ahora();
    avisar('Cargando…');
    mostrar($('fondo'), true);
    if (!esReintento) mostrarBarra();
    log('canal pedido · posición=' + (i + 1) + '/' + canales.length + ' · motor=' + motorUsado + (esReintento ? ' · reintento ' + reintentos : ''));
    if (motorUsado === 'hlsjs') {
      hls = new Hls({
        enableWorker: true, lowLatencyMode: false,
        maxBufferLength: 20, maxMaxBufferLength: 30, backBufferLength: 10,
        // Arranca ya en buena calidad (estimación inicial 8 Mbps) y permite 1080p aunque la app mida 1280x720.
        liveSyncDurationCount: 3, startLevel: -1, capLevelToPlayerSize: false,
        startFragPrefetch: true, testBandwidth: false, abrEwmaDefaultEstimate: 8000000,
        manifestLoadingMaxRetry: 2, levelLoadingMaxRetry: 2, fragLoadingMaxRetry: 3
      });
      hls.on(Hls.Events.MANIFEST_PARSED, function (ev, d) { log('manifiesto ok · calidades=' + (d.levels ? d.levels.length : '?') + ' · ' + (ahora() - tPedido) + ' ms'); try { video.play(); } catch (e) {} });
      hls.on(Hls.Events.LEVEL_SWITCHED, function (ev, d) { var l = hls && hls.levels[d.level]; if (l) log('calidad · ' + (l.width || '?') + 'x' + (l.height || '?') + ' · ' + Math.round((l.bitrate || 0) / 1000) + ' kbps'); });
      // Solo para decidir dónde alojar la app: registra el protocolo (http/https) de los trozos de vídeo, nada más.
      var protoVisto = false;
      hls.on(Hls.Events.FRAG_LOADED, function (ev, d) {
        if (protoVisto || !d || !d.frag || !d.frag.url) return;
        protoVisto = true;
        var u = String(d.frag.url), mismoHost = u.split('/')[2] === String(c.url).split('/')[2];
        log('protocolo de vídeo · ' + u.split(':')[0] + ' · mismo servidor que la lista=' + mismoHost);
      });
      hls.on(Hls.Events.ERROR, function (ev, d) {
        if (!d.fatal) return;
        log('error hls.js · tipo=' + d.type + ' · detalle=' + d.details + (d.response ? ' · http=' + d.response.code : ''));
        if (d.type === Hls.ErrorTypes.MEDIA_ERROR && reintentos < 2) { reintentos++; try { hls.recoverMediaError(); return; } catch (e) {} }
        fallo(d.details);
      });
      hls.loadSource(c.url);
      hls.attachMedia(video);
    } else {
      video.src = c.url;
      try { video.play(); } catch (e) {}
    }
  }

  function fallo(detalle) {
    if (reintentos < 3) {
      reintentos++;
      avisar('Reconectando… (' + reintentos + ')');
      temporizadorReintento = setTimeout(function () { reproducir(actual, true); }, 2500);
    } else {
      avisar('Este canal no carga ahora mismo.<br><span style="font-size:22px;color:#9aa0a6">Prueba otro con ▲▼ o abre la guía con OK.</span>');
    }
  }

  video.addEventListener('playing', function () {
    avisar('');
    mostrar($('fondo'), false);
    log('imagen en pantalla · ' + (ahora() - tPedido) + ' ms · ' + (video.videoWidth || '?') + 'x' + (video.videoHeight || '?') + ' · motor=' + motorUsado);
    reintentos = 0;
  }, false);
  video.addEventListener('waiting', function () { if (actual >= 0) log('esperando datos (pausa de carga)'); }, false);
  video.addEventListener('error', function () {
    var e = video.error;
    log('error de vídeo · código=' + (e ? e.code : '?') + ' · motor=' + motorUsado);
    if (motorUsado === 'nativo') fallo('video ' + (e ? e.code : '?'));
  }, false);

  // ---------------------------------------------------------------- barra de canal
  var tBarra = null;
  function nombreCategoria(id) { for (var i = 0; i < cats.length; i++) if (cats[i].id === id) return cats[i].nombre; return ''; }
  function mostrarBarra() {
    if (actual < 0) return;
    var c = canales[actual];
    $('barraNum').innerHTML = c.n;
    $('barraNombre').innerHTML = (favs[c.k] ? '<span style="color:#fdd663">★</span> ' : '') + esc(c.nombre);
    $('barraCat').innerHTML = esc(nombreCategoria(c.cat));
    mostrar($('barra'), true);
    clearTimeout(tBarra);
    tBarra = setTimeout(function () { mostrar($('barra'), false); }, 4000);
  }

  // ---------------------------------------------------------------- número tecleado
  var tecleado = '', tNumero = null;
  function digito(d) {
    tecleado = (tecleado + d).slice(-4);
    $('numero').innerHTML = tecleado;
    mostrar($('numero'), true);
    clearTimeout(tNumero);
    tNumero = setTimeout(irANumero, 1500);
  }
  function irANumero() {
    var n = parseInt(tecleado, 10); tecleado = ''; mostrar($('numero'), false);
    if (isNaN(n)) return;
    var mejor = -1;
    for (var i = 0; i < canales.length; i++) { if (canales[i].n === n) { mejor = i; break; } }
    if (mejor < 0) { avisarBreve('No existe el canal ' + n); return; }
    cerrarGuia();
    reproducir(mejor);
  }
  var tAviso = null;
  function avisarBreve(t) { avisar(t); clearTimeout(tAviso); tAviso = setTimeout(function () { avisar(''); }, 1800); }

  // ---------------------------------------------------------------- guía
  var FILAS = 11;
  var g = { col: 1, cat: 0, sel: 0, ini: 0, lista: [], catsVista: [] };
  // catsVista: [{id:'*fav'}, {id:'*todos'}, ...cats, {id:'*ajustes'}]

  function construirCatsVista() {
    g.catsVista = [{ id: '*fav', nombre: '★ Favoritos' }, { id: '*todos', nombre: 'Todos los canales' }];
    for (var i = 0; i < cats.length; i++) g.catsVista.push(cats[i]);
    g.catsVista.push({ id: '*ajustes', nombre: '⚙ Ajustes' });
  }
  function filtrar() {
    var id = g.catsVista[g.cat].id; g.lista = [];
    for (var i = 0; i < canales.length; i++) {
      var c = canales[i];
      if (id === '*todos' || (id === '*fav' && favs[c.k]) || c.cat === id) g.lista.push(i);
    }
  }
  function abrirGuia() {
    construirCatsVista();
    // Colocar la guía en la categoría y canal que está sonando.
    var catIdx = 1;
    if (actual >= 0) { for (var i = 2; i < g.catsVista.length; i++) if (g.catsVista[i].id === canales[actual].cat) { catIdx = i; break; } }
    else { var hayFav = false; for (var k in favs) { hayFav = true; break; } catIdx = hayFav ? 0 : 1; }
    g.cat = catIdx; filtrar();
    g.sel = 0;
    for (var j = 0; j < g.lista.length; j++) if (g.lista[j] === actual) { g.sel = j; break; }
    g.ini = Math.max(0, g.sel - 4);
    g.col = g.lista.length ? 1 : 0;
    pantalla = 'guia';
    mostrar($('guia'), true);
    mostrar($('barra'), false);
    pintarGuia();
  }
  function cerrarGuia() { if (pantalla === 'guia') { pantalla = 'tv'; mostrar($('guia'), false); } }

  function pintarGuia() {
    var cv = g.catsVista;
    $('guiaTitulo').innerHTML = '<b>' + esc(cv[g.cat].nombre) + '</b> · ' + g.lista.length + ' canales';
    // Categorías (ventana que sigue a la seleccionada)
    var iniC = Math.max(0, Math.min(g.cat - 5, cv.length - FILAS)), html = '';
    for (var i = iniC; i < Math.min(cv.length, iniC + FILAS); i++) {
      html += '<div class="fila' + (i === g.cat ? ' sel' : '') + '">' + esc(cv[i].nombre) + '</div>';
    }
    $('cats').innerHTML = html;
    // Canales (solo las filas visibles: listas largas no ralentizan)
    if (g.sel < g.ini) g.ini = g.sel;
    if (g.sel >= g.ini + FILAS) g.ini = g.sel - FILAS + 1;
    html = '';
    if (!g.lista.length) {
      html = '<div class="fila" style="color:#9aa0a6">' + (cv[g.cat].id === '*fav' ? 'Aún no hay favoritos. Pulsa ▶ sobre un canal.' : (cv[g.cat].id === '*ajustes' ? 'Pulsa OK para abrir los ajustes.' : 'Sin canales')) + '</div>';
    }
    for (var j = g.ini; j < Math.min(g.lista.length, g.ini + FILAS); j++) {
      var c = canales[g.lista[j]];
      html += '<div class="fila' + (j === g.sel ? ' sel' : '') + (g.lista[j] === actual ? ' sonando' : '') + '"><span class="n">' + c.n + '</span>' +
              (favs[c.k] ? '<span class="f">★ </span>' : '') + '<span class="nom">' + esc(c.nombre) + '</span></div>';
    }
    $('chans').innerHTML = html;
    $('cats').className = 'col' + (g.col === 0 ? ' activa' : '');
    $('chans').className = 'col' + (g.col === 1 ? ' activa' : '');
    var total = Math.max(1, g.lista.length), alto = Math.max(30, Math.round(580 * Math.min(1, FILAS / total)));
    $('scrollPos').style.height = alto + 'px';
    $('scrollPos').style.top = Math.round((580 - alto) * (total > FILAS ? g.ini / (total - FILAS) : 0)) + 'px';
  }

  function teclaGuia(k) {
    if (k === 'atras') { if (actual >= 0) cerrarGuia(); return; }
    if (g.col === 0) {
      if (k === 'arriba' || k === 'abajo') {
        g.cat = (g.cat + (k === 'arriba' ? -1 : 1) + g.catsVista.length) % g.catsVista.length;
        filtrar(); g.sel = 0; g.ini = 0; pintarGuia();
      } else if (k === 'derecha' || k === 'ok') {
        if (g.catsVista[g.cat].id === '*ajustes') { abrirAjustes(); return; }
        if (g.lista.length) { g.col = 1; pintarGuia(); }
      }
    } else {
      if (k === 'arriba') { g.sel = g.sel > 0 ? g.sel - 1 : g.lista.length - 1; pintarGuia(); }
      else if (k === 'abajo') { g.sel = g.sel < g.lista.length - 1 ? g.sel + 1 : 0; pintarGuia(); }
      else if (k === 'izquierda') { g.col = 0; pintarGuia(); }
      else if (k === 'derecha') {
        var c = canales[g.lista[g.sel]];
        if (favs[c.k]) delete favs[c.k]; else favs[c.k] = 1;
        almacen.guardar('favs', favs);
        log('favorito cambiado · total=' + Object.keys(favs).length);
        if (g.catsVista[g.cat].id === '*fav') { filtrar(); g.sel = Math.min(g.sel, Math.max(0, g.lista.length - 1)); }
        pintarGuia();
      } else if (k === 'ok') {
        var idx = g.lista[g.sel];
        cerrarGuia();
        if (idx !== actual) reproducir(idx); else mostrarBarra();
      }
    }
  }

  // ---------------------------------------------------------------- ajustes
  var aj = { sel: 0, filas: [], editando: null };
  function abrirAjustes() {
    pantalla = 'ajustes';
    mostrar($('guia'), false);
    mostrar($('ajustes'), true);
    $('inServidor').value = cfg.servidor; $('inUsuario').value = cfg.usuario; $('inClave').value = cfg.clave;
    aj.filas = $('ajustes').querySelectorAll('.aj');
    aj.sel = 0;
    $('ajEstado').innerHTML = cfg.fuente === 'xtream' ? 'Ahora mismo: tus canales.' : 'Ahora mismo: canales públicos de prueba.';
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
    if (canales.length) abrirGuia();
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
    if (a === 'demo') {
      cfg.fuente = 'demo'; almacen.guardar('cfg', cfg);
      cargarDemo(); parar(); actual = -1; anterior = -1;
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
        parar(); actual = -1; anterior = -1;
        $('ajEstado').innerHTML = '✔ ' + canales.length + ' canales cargados.';
        setTimeout(function () { cerrarAjustes(); }, 800);
      }, function (motivo) {
        log('fallo al cargar datos propios · ' + motivo);
        $('ajEstado').innerHTML = '✘ ' + esc(motivo) + '. Revisa los datos.';
      });
    }
  }
  function teclaAjustes(k, ev) {
    var fila = aj.filas[aj.sel];
    if (aj.editando) {
      // Escribiendo: dejamos que el campo reciba las teclas, salvo para salir de él.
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

  // ---------------------------------------------------------------- teclado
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
    return '';
  }

  window.addEventListener('keydown', function (e) {
    var k = nombreTecla(e);
    if (!k) { log('tecla sin uso · keyCode=' + e.keyCode); return; }
    if (pantalla === 'ajustes') { if (teclaAjustes(k, e)) e.preventDefault(); return; }
    e.preventDefault();
    if (k.charAt(0) === 'd' && k.length === 2) { digito(k.charAt(1)); return; }
    if (pantalla === 'guia') { teclaGuia(k); return; }
    // Pantalla de TV
    if (!canales.length) { abrirAjustes(); return; }
    if (k === 'ok' || k === 'izquierda') abrirGuia();
    else if (k === 'arriba' || k === 'canal+') reproducir(actual < 0 ? 0 : (actual + 1) % canales.length);
    else if (k === 'abajo' || k === 'canal-') reproducir(actual <= 0 ? canales.length - 1 : actual - 1);
    else if (k === 'atras') { if (anterior >= 0) reproducir(anterior); else abrirGuia(); }
    else if (k === 'derecha') mostrarBarra();
  }, true);

  // Si algo hace desaparecer el foco de la página (p. ej. el teclado en pantalla), lo recuperamos.
  document.addEventListener('click', function () { try { window.focus(); } catch (e) {} }, false);

  // ---------------------------------------------------------------- datos recibidos desde el Mac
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

  // ---------------------------------------------------------------- arranque
  function arrancar() {
    leerDatosDeEnlace();
    var ok = false;
    if (cfg.fuente === 'xtream' && cfg.servidor) {
      ok = cargarCache();
      // Refrescamos la lista en segundo plano sin interrumpir lo que se ve.
      var kActual = null, kAnterior = null;
      cargarXtream(function () {
        // La lista nueva puede traer otro orden: recolocamos el canal actual y el anterior por su clave.
        actual = buscarClave(kActual !== null ? kActual : (actual >= 0 && antiguos[actual] ? antiguos[actual].k : null));
        anterior = buscarClave(anterior >= 0 && antiguos[anterior] ? antiguos[anterior].k : null);
        log('lista refrescada');
        if (pantalla === 'guia') { construirCatsVista(); filtrar(); pintarGuia(); }
        if (!ok) { avisar(''); empezar(); }
      }, function (m) {
        log('no se pudo refrescar · ' + m);
        if (!ok) { avisar(''); abrirAjustes(); $('ajEstado').innerHTML = '✘ ' + esc(m) + '.'; }
      });
      var antiguos = canales;
      if (!ok) { avisar('Cargando tus canales…'); return; }
    } else {
      cargarDemo(); ok = true;
    }
    empezar();
  }
  function buscarClave(k) { if (k === null) return -1; for (var i = 0; i < canales.length; i++) if (canales[i].k === k) return i; return -1; }
  function empezar() {
    var ultimo = almacen.leer('ultimo', null), idx = -1;
    for (var i = 0; i < canales.length; i++) if (canales[i].k === ultimo) { idx = i; break; }
    if (idx >= 0) reproducir(idx); else abrirGuia();
  }

  arrancar();
})();
