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
  // Versión online: el registro técnico va al Mac de casa como petición de imagen (si el Mac está apagado, no pasa nada).
  var MAC = 'http://192.168.0.201:8080';
  function log(t) {
    if (!REGISTRAR) {
      try { var im = new Image(); im.src = MAC + '/k.gif?m=' + encodeURIComponent('[salon] ' + t) + '&r=' + Math.random(); } catch (e) {}
      return;
    }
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
  video.addEventListener('waiting', function () { if (actual >= 0 || vod) log('esperando datos (pausa de carga)'); }, false);
  video.addEventListener('error', function () {
    var e = video.error;
    log('error de vídeo · código=' + (e ? e.code : '?') + ' · motor=' + motorUsado);
    if (motorUsado === 'nativo') fallo('video ' + (e ? e.code : '?'));
    if (motorUsado === 'vod') errorVod();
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
    if (cfg.fuente === 'xtream') g.catsVista.push({ id: '*pelis', nombre: 'Películas ›' }, { id: '*series', nombre: 'Series ›' });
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
      html = '<div class="fila" style="color:#9aa0a6">' + (cv[g.cat].id === '*fav' ? 'Aún no hay favoritos. Pulsa ▶ sobre un canal.' : (cv[g.cat].id === '*ajustes' ? 'Pulsa OK para abrir los ajustes.' : (cv[g.cat].id === '*pelis' || cv[g.cat].id === '*series' ? 'Pulsa OK para entrar.' : 'Sin canales'))) + '</div>';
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
        if (g.catsVista[g.cat].id === '*pelis') { abrirBib('pelis'); return; }
        if (g.catsVista[g.cat].id === '*series') { abrirBib('series'); return; }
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

  // ---------------------------------------------------------------- películas y series
  // La tele reproduce MKV y MP4 con su propio reproductor (probado); AVI no.
  var COMPATIBLES = { mkv: 1, mp4: 1, m4v: 1, mov: 1, ts: 1, webm: 1 };
  var progreso = almacen.leer('progreso', {});    // clave -> {t, d, ts, nombre, tipo, id, ext, serie}
  var bib = { modo: '', col: 0, izq: [], si: 0, iniI: 0, der: [], sd: 0, ini: 0, pedido: 0, estado: '', serie: null, volver: null };
  var memo = {};                                   // respuestas ya descargadas en esta sesión
  var tCat = null;

  function rutaVod(tipo, id, ext) {
    return base() + (tipo === 'ep' ? '/series/' : '/movie/') + encodeURIComponent(cfg.usuario) + '/' + encodeURIComponent(cfg.clave) + '/' + id + '.' + ext;
  }
  function compatible(it) { return !it.ext || !!COMPATIBLES[String(it.ext).toLowerCase()]; }
  function hhmm(s) {
    s = Math.max(0, Math.floor(s || 0));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (x < 10 ? '0' : '') + x;
  }
  function pedir(accion, ok, ko) {
    if (memo[accion]) { ok(memo[accion]); return; }
    apiR(accion, function (d) { memo[accion] = d; ok(d); }, ko);
  }

  function abrirBib(modo) {
    if (cfg.fuente !== 'xtream') { avisarBreve('Solo con tus datos (no con los canales de prueba)'); return; }
    bib.modo = modo; bib.origen = modo; bib.col = 0; bib.si = 0; bib.iniI = 0; bib.der = []; bib.sd = 0; bib.ini = 0; bib.serie = null; bib.volver = null;
    pantalla = 'bib';
    mostrar($('guia'), false); mostrar($('barra'), false);
    mostrar($('bib'), true);
    bib.izq = []; bib.estado = 'Cargando categorías…'; pintarBib();
    var t = ++bib.pedido;
    pedir(modo === 'pelis' ? 'get_vod_categories' : 'get_series_categories', function (lc) {
      if (t !== bib.pedido) return;
      bib.izq = [{ id: '*seguir', nombre: 'Seguir viendo' }];
      for (var i = 0; i < (lc || []).length; i++) bib.izq.push({ id: String(lc[i].category_id), nombre: lc[i].category_name });
      log('biblioteca ' + modo + ' · categorías=' + (lc || []).length);
      var haySeguir = listaSeguir().length > 0;
      bib.si = haySeguir ? 0 : Math.min(1, bib.izq.length - 1);
      cargarDer();
    }, function (m) { if (t === bib.pedido) { bib.estado = '✘ ' + m; pintarBib(); } });
  }
  function cerrarBib() {
    mostrar($('bib'), false); pantalla = 'tv'; abrirGuia();
    // Volver a la entrada «Películas» o «Series» de la guía.
    for (var i = 0; i < g.catsVista.length; i++) if (g.catsVista[i].id === '*' + bib.origen) { g.cat = i; filtrar(); g.sel = 0; g.ini = 0; g.col = 0; pintarGuia(); break; }
  }

  function listaSeguir() {
    var l = [];
    for (var k in progreso) {
      var p = progreso[k];
      if ((bib.modo === 'pelis') === (p.tipo === 'peli')) l.push({ nombre: p.nombre, tipo: p.tipo, id: p.id, ext: p.ext, k: k, ts: p.ts, extra: hhmm(p.t) + ' / ' + hhmm(p.d), serie: p.serie });
    }
    l.sort(function (a, b) { return b.ts - a.ts; });
    return l;
  }

  function cargarDer() {
    clearTimeout(tCat);
    var cat = bib.izq[bib.si];
    bib.der = []; bib.sd = 0; bib.ini = 0;
    if (!cat) { pintarBib(); return; }
    if (cat.id === '*seguir') { bib.der = listaSeguir(); bib.estado = bib.der.length ? '' : 'Aquí aparecerá lo que dejes a medias.'; pintarBib(); return; }
    if (bib.modo === 'temporadas') { bib.der = cat.eps; bib.estado = ''; pintarBib(); return; }
    bib.estado = 'Cargando…'; pintarBib();
    var t = ++bib.pedido;
    // Pequeña espera: si se pasa rápido por las categorías no se piden todas.
    tCat = setTimeout(function () {
      var accion = (bib.modo === 'pelis' ? 'get_vod_streams' : 'get_series') + '&category_id=' + encodeURIComponent(cat.id);
      pedir(accion, function (l) {
        if (t !== bib.pedido) return;
        var r = [];
        for (var i = 0; i < (l || []).length; i++) {
          var x = l[i];
          if (bib.modo === 'pelis') {
            var nota = parseFloat(x.rating);
            r.push({ nombre: x.name || '?', tipo: 'peli', id: x.stream_id, ext: x.container_extension || 'mp4', k: 'm' + x.stream_id, extra: nota > 0 ? '★ ' + nota.toFixed(1) : '' });
          } else {
            r.push({ nombre: x.name || '?', tipo: 'serie', id: x.series_id, k: 's' + x.series_id, extra: '›' });
          }
        }
        bib.der = r; bib.estado = r.length ? '' : 'Categoría vacía';
        log('biblioteca lista · elementos=' + r.length);
        pintarBib();
      }, function (m) { if (t === bib.pedido) { bib.estado = '✘ ' + m; pintarBib(); } });
    }, 350);
  }

  function abrirSerie(it) {
    bib.volver = { izq: bib.izq, si: bib.si, iniI: bib.iniI, der: bib.der, sd: bib.sd, ini: bib.ini };
    bib.modo = 'temporadas'; bib.serie = { id: it.id, nombre: it.nombre };
    bib.izq = []; bib.der = []; bib.col = 0; bib.si = 0; bib.iniI = 0; bib.estado = 'Cargando temporadas…'; pintarBib();
    var t = ++bib.pedido;
    pedir('get_series_info&series_id=' + encodeURIComponent(it.id), function (d) {
      if (t !== bib.pedido) return;
      var eps = normalizarEpisodios(d && d.episodes), temps = [];
      for (var s in eps) temps.push(s);
      temps.sort(function (a, b) { return (parseInt(a, 10) || 0) - (parseInt(b, 10) || 0); });
      for (var i = 0; i < temps.length; i++) {
        var lista = [], e = eps[temps[i]] || [];
        for (var j = 0; j < e.length; j++) {
          var ep = e[j] || {}, dur = ep.info && (ep.info.duration_secs || ep.info.duration);
          var vi = (ep.info && ep.info.video) || {}, au = (ep.info && ep.info.audio) || {};
          lista.push({ nombre: (ep.episode_num ? ep.episode_num + '. ' : '') + (ep.title || ('Episodio ' + (j + 1))), tipo: 'ep', id: ep.id, ext: ep.container_extension || 'mp4', cod: (vi.codec_name || '?') + '/' + (au.codec_name || '?'),
                       k: 'e' + ep.id, extra: typeof dur === 'number' ? hhmm(dur) : (dur || ''), serie: it.nombre });
        }
        bib.izq.push({ id: temps[i], nombre: 'Temporada ' + temps[i] + ' (' + lista.length + ')', eps: lista });
      }
      log('serie abierta · temporadas=' + temps.length);
      bib.estado = temps.length ? '' : 'Esta serie no tiene episodios';
      // Si hay un episodio a medias de esta serie, ir a su temporada.
      for (var a = 0; a < bib.izq.length; a++) for (var b = 0; b < bib.izq[a].eps.length; b++) if (progreso[bib.izq[a].eps[b].k]) { bib.si = a; bib.sd = b; }
      var sd = bib.sd; cargarDer(); bib.sd = Math.min(sd, Math.max(0, bib.der.length - 1)); bib.col = bib.der.length ? 1 : 0; pintarBib();
    }, function (m) { if (t === bib.pedido) { bib.estado = '✘ ' + m; pintarBib(); } });
  }
  // El servidor envía los episodios de varias formas según la serie:
  //   {"1":[ep,...],"2":[...]}  ·  [[ep,...],[ep,...]] (lista de temporadas)  ·  [ep,ep,...] (lista plana)
  // Se normaliza a {temporada: [episodios]} usando el campo "season" de cada episodio cuando existe.
  function esLista(x) { return Object.prototype.toString.call(x) === '[object Array]'; }
  function normalizarEpisodios(e) {
    var r = {}, sueltos = [], k, i;
    function meter(ep, temp) {
      if (!ep || typeof ep !== 'object') return;
      if (esLista(ep)) { for (var j = 0; j < ep.length; j++) meter(ep[j], temp); return; }
      if (ep.id === undefined && ep.episode_num === undefined) { for (var x in ep) meter(ep[x], temp); return; }
      var t = String(ep.season || temp || 1);
      (r[t] = r[t] || []).push(ep);
    }
    if (esLista(e)) { for (i = 0; i < e.length; i++) meter(e[i], esLista(e[i]) ? String(i + 1) : ''); }
    else if (e && typeof e === 'object') { for (k in e) meter(e[k], /^\d+$/.test(k) ? k : ''); }
    for (k in r) r[k].sort(function (a, b) { return (parseInt(a.episode_num, 10) || 0) - (parseInt(b.episode_num, 10) || 0); });
    return r;
  }
  function salirDeSerie() {
    var v = bib.volver; bib.volver = null; bib.modo = 'series'; bib.serie = null;
    bib.izq = v.izq; bib.si = v.si; bib.iniI = v.iniI; bib.der = v.der; bib.sd = v.sd; bib.ini = v.ini; bib.col = 1; bib.estado = '';
    pintarBib();
  }

  function pintarBib() {
    var titulo = bib.modo === 'pelis' ? 'Películas' : (bib.modo === 'series' ? 'Series' : esc(bib.serie ? bib.serie.nombre : ''));
    var cat = bib.izq[bib.si];
    $('bibTitulo').innerHTML = '<b>' + titulo + '</b>' + (cat ? ' · ' + esc(cat.nombre) : '') + (bib.der.length ? ' · ' + bib.der.length : '');
    var FI = FILAS, html = '';
    if (bib.si < bib.iniI) bib.iniI = bib.si;
    if (bib.si >= bib.iniI + FI) bib.iniI = bib.si - FI + 1;
    for (var i = bib.iniI; i < Math.min(bib.izq.length, bib.iniI + FI); i++) html += '<div class="fila' + (i === bib.si ? ' sel' : '') + '">' + esc(bib.izq[i].nombre) + '</div>';
    $('bibIzq').innerHTML = html;
    html = '';
    if (bib.estado) html = '<div class="fila" style="color:#9aa0a6">' + esc(bib.estado) + '</div>';
    if (bib.sd < bib.ini) bib.ini = bib.sd;
    if (bib.sd >= bib.ini + FI) bib.ini = bib.sd - FI + 1;
    for (var j = bib.ini; j < Math.min(bib.der.length, bib.ini + FI); j++) {
      var it = bib.der[j], p = progreso[it.k], ok = compatible(it);
      var extra = ok ? (p && bib.izq[bib.si] && bib.izq[bib.si].id !== '*seguir' ? '⏯ ' + hhmm(p.t) : it.extra) : 'no compatible';
      html += '<div class="fila' + (j === bib.sd ? ' sel' : '') + (ok ? '' : ' nocomp') + '"><span class="x">' + esc(extra || '') + '</span><span class="nom">' +
              (it.serie && bib.modo !== 'temporadas' ? esc(it.serie) + ' · ' : '') + esc(it.nombre) + '</span></div>';
    }
    $('bibDer').innerHTML = html;
    $('bibIzq').className = 'col' + (bib.col === 0 ? ' activa' : '');
    $('bibDer').className = 'col' + (bib.col === 1 ? ' activa' : '');
  }

  function teclaBib(k) {
    if (k === 'atras') { if (bib.modo === 'temporadas' && bib.volver) salirDeSerie(); else cerrarBib(); return; }
    var paso = (k === 'canal+' ? -FILAS : (k === 'canal-' ? FILAS : 0));
    if (bib.col === 0) {
      if ((k === 'arriba' || k === 'abajo' || paso) && bib.izq.length) {
        var d = paso || (k === 'arriba' ? -1 : 1);
        bib.si = paso ? Math.max(0, Math.min(bib.izq.length - 1, bib.si + d)) : (bib.si + d + bib.izq.length) % bib.izq.length;
        cargarDer();
      } else if ((k === 'derecha' || k === 'ok') && bib.der.length) { bib.col = 1; pintarBib(); }
    } else {
      var n = bib.der.length;
      if (k === 'arriba') bib.sd = bib.sd > 0 ? bib.sd - 1 : n - 1;
      else if (k === 'abajo') bib.sd = bib.sd < n - 1 ? bib.sd + 1 : 0;
      else if (paso) bib.sd = Math.max(0, Math.min(n - 1, bib.sd + paso));
      else if (k === 'izquierda') bib.col = 0;
      else if (k === 'ok' && n) {
        var it = bib.der[bib.sd];
        if (it.tipo === 'serie') { abrirSerie(it); return; }
        if (!compatible(it)) { avisarBreve('Este archivo (' + esc(String(it.ext).toUpperCase()) + ') no lo reproduce esta tele'); return; }
        verVod(bib.der, bib.sd);
        return;
      }
      pintarBib();
    }
  }

  // ---------------------------------------------------------------- reproductor de películas
  var vod = null, tCtl = null, tSalto = null, saltoA = null, tGuardar = 0;
  function verVod(lista, i) {
    var it = lista[i];
    if (vod) guardarProgreso();
    vod = null; motorUsado = ''; clearTimeout(tSalto); saltoA = null;
    parar();
    if (actual >= 0) { anterior = actual; actual = -1; }
    vod = { lista: lista, i: i, it: it, reanudar: progreso[it.k] ? progreso[it.k].t : 0, errores: 0 };
    motorUsado = 'vod'; tPedido = ahora();
    pantalla = 'peli';
    mostrar($('bib'), false);
    mostrar($('fondo'), true);
    avisar('Cargando…');
    $('ctlNombre').innerHTML = (it.serie ? esc(it.serie) + ' · ' : '') + esc(it.nombre);
    log('película pedida · formato=' + it.ext + ' · tipo=' + it.tipo + ' · códecs=' + (it.cod || '?') + ' · id numérico=' + /^\d+$/.test(String(it.id)) + ' · reanudar=' + (vod.reanudar > 0));
    video.src = rutaVod(it.tipo, it.id, it.ext);
    try { var pr = video.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
    mostrarCtl();
  }
  // Con algunos archivos (audio E-AC3) la tele tarda en conocer la duración y las pistas:
  // reanudar y elegir idioma cuando ya se sepan, no en el primer aviso.
  function prepararVod() {
    if (!vod) return;
    var d = video.duration;
    if (!vod.reanudado && d > 0 && d !== Infinity) {
      vod.reanudado = true;
      if (vod.reanudar > 30 && vod.reanudar < d - 60) {
        try { video.currentTime = vod.reanudar; } catch (e) {}
        avisarBreve('Continuando desde ' + hhmm(vod.reanudar));
      }
      vod.reanudar = 0;
    }
    var at = video.audioTracks;
    if (!vod.idiomaHecho && at && at.length > 0) {
      vod.idiomaHecho = true;
      if (at.length > 1) for (var i = 0; i < at.length; i++) if (/^(es|spa)/i.test(at[i].language || '') || /espa/i.test(at[i].label || '')) { for (var j = 0; j < at.length; j++) at[j].enabled = (j === i); break; }
      log('película lista · ' + (video.videoWidth || '?') + 'x' + (video.videoHeight || '?') + ' · pistas audio=' + at.length + ' · ' + (ahora() - tPedido) + ' ms');
    }
  }
  video.addEventListener('loadedmetadata', prepararVod, false);
  video.addEventListener('durationchange', prepararVod, false);
  video.addEventListener('playing', prepararVod, false);
  video.addEventListener('timeupdate', function () {
    if (!vod) return;
    if (visible($('ctl'))) pintarCtl();
    if (ahora() - tGuardar > 10000) { tGuardar = ahora(); guardarProgreso(); }
  }, false);
  video.addEventListener('pause', function () { if (vod) { guardarProgreso(); mostrarCtl(); } }, false);
  video.addEventListener('ended', function () {
    if (!vod) return;
    delete progreso[vod.it.k]; almacen.guardar('progreso', progreso);
    var sig = vod.lista[vod.i + 1];
    log('película terminada · siguiente=' + !!(sig && vod.it.tipo === 'ep'));
    if (sig && vod.it.tipo === 'ep' && compatible(sig)) { avisarBreve('Siguiente episodio…'); verVod(vod.lista, vod.i + 1); }
    else salirVod();
  }, false);

  function guardarProgreso() {
    if (!vod || !vod.reanudado || !(video.currentTime > 0) || !(video.duration > 0) || video.duration === Infinity) return;
    var it = vod.it, t = video.currentTime, d = video.duration;
    if (t < 30 || t > d - 90) { if (t > d - 90) delete progreso[it.k]; }
    else progreso[it.k] = { t: Math.floor(t), d: Math.floor(d), ts: ahora(), nombre: it.nombre, tipo: it.tipo, id: it.id, ext: it.ext, serie: it.serie || '' };
    // Limitar a las 40 más recientes.
    var ks = []; for (var k in progreso) ks.push(k);
    if (ks.length > 40) { ks.sort(function (a, b) { return progreso[a].ts - progreso[b].ts; }); for (var i = 0; i < ks.length - 40; i++) delete progreso[ks[i]]; }
    almacen.guardar('progreso', progreso);
  }

  function errorVod() {
    if (!vod) return;
    var c = video.error ? video.error.code : '?';
    log('error de película · código=' + c + ' · formato=' + vod.it.ext + ' · tipo=' + vod.it.tipo + ' · códecs=' + (vod.it.cod || '?') + ' · red=' + video.networkState + ' · listo=' + video.readyState + ' · ' + (ahora() - tPedido) + ' ms' + (video.error && video.error.message ? ' · ' + String(video.error.message).slice(0, 80) : ''));
    if (vod.errores++ < 1 && c !== 4) {
      var t = video.currentTime || 0, it = vod.it;
      avisar('Reconectando…');
      setTimeout(function () { if (!vod) return; vod.reanudar = t; vod.reanudado = false; video.src = rutaVod(it.tipo, it.id, it.ext); try { video.play(); } catch (e) {} }, 2000);
      return;
    }
    avisar(c === 4 ? 'Este archivo no se puede abrir.<br><span style="font-size:22px;color:#9aa0a6">Suele ser un archivo dañado o vacío en el servidor. Prueba otro.</span>' : 'Se ha cortado la conexión con el servidor.<br><span style="font-size:22px;color:#9aa0a6">Vuelve a abrirlo: seguirá desde donde ibas.</span>');
    setTimeout(function () { if (pantalla === 'peli') salirVod(); }, 2500);
  }

  function salirVod() {
    guardarProgreso();
    vod = null; clearTimeout(tSalto); saltoA = null;
    parar(); avisar('');
    mostrar($('ctl'), false);
    pantalla = 'bib';
    mostrar($('bib'), true);
    if (bib.izq[bib.si] && bib.izq[bib.si].id === '*seguir') bib.der = listaSeguir();
    bib.sd = Math.min(bib.sd, Math.max(0, bib.der.length - 1));
    pintarBib();
  }

  function mostrarCtl() {
    pintarCtl();
    mostrar($('ctl'), true);
    clearTimeout(tCtl);
    tCtl = setTimeout(function () { if (vod && !video.paused && saltoA === null) mostrar($('ctl'), false); }, 5000);
  }
  function pintarCtl() {
    var d = video.duration > 0 && video.duration !== Infinity ? video.duration : 0;
    var t = saltoA !== null ? saltoA : (video.currentTime || 0);
    $('ctlHecho').style.width = (d ? Math.min(100, 100 * t / d) : 0) + '%';
    $('ctlTiempo').innerHTML = (video.paused ? '⏸ ' : '') + hhmm(t) + (d ? ' / ' + hhmm(d) : '');
  }
  function saltar(seg) {
    var d = video.duration > 0 && video.duration !== Infinity ? video.duration : 0;
    if (saltoA === null) saltoA = video.currentTime || 0;
    saltoA = Math.max(0, d ? Math.min(d - 5, saltoA + seg) : saltoA + seg);
    mostrarCtl();
    // Agrupamos varias pulsaciones seguidas en un solo salto.
    clearTimeout(tSalto);
    tSalto = setTimeout(function () {
      var dest = saltoA; saltoA = null;
      try { video.currentTime = dest; } catch (e) {}
      log('salto en película');
      mostrarCtl();
    }, 700);
  }
  function cambiarAudio() {
    var at = video.audioTracks;
    if (!at || at.length < 2) { avisarBreve('Esta película solo tiene un idioma'); return; }
    var act = 0; for (var i = 0; i < at.length; i++) if (at[i].enabled) { act = i; break; }
    var sig = (act + 1) % at.length;
    for (var j = 0; j < at.length; j++) at[j].enabled = (j === sig);
    var tr = at[sig];
    avisarBreve('Idioma: ' + esc(tr.label || tr.language || ('pista ' + (sig + 1))) + ' (' + (sig + 1) + '/' + at.length + ')');
    log('pista de audio cambiada · ' + (sig + 1) + '/' + at.length);
  }
  function teclaPeli(k) {
    if (k === 'atras') { salirVod(); return; }
    if (k === 'ok') { if (video.paused) { try { video.play(); } catch (e) {} } else video.pause(); mostrarCtl(); }
    else if (k === 'izquierda') saltar(-30);
    else if (k === 'derecha') saltar(30);
    else if (k === 'arriba') saltar(300);
    else if (k === 'abajo') saltar(-300);
    else if (k === 'd0') cambiarAudio();
    else mostrarCtl();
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
    if (pantalla === 'peli') { teclaPeli(k); return; }
    if (pantalla === 'bib') { if (k.charAt(0) !== 'd') teclaBib(k); return; }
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
