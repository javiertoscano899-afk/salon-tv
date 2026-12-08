/* ElTerrónTV (antes «Salón TV») · app propia para la tele Hisense VIDAA del salón.
 * ⚠ ARCHIVO GENERADO: no editar aquí. Se edita en app/fuente/*.js y se monta con herramientas/construir.sh.
 * ES5 puro (motor Chrome 53 / Opera 40). Resolución fija 1280x720.
 * Teclas dentro de la app instalada: flechas 37-40, OK 13, ATRÁS 8, números 48-57.
 *
 * PRIVACIDAD: los registros que se envían al Mac (log) son solo técnicos:
 * nunca incluyen nombres de canales, títulos, categorías, direcciones ni credenciales.
 */
(function () {
  'use strict';

  // ─── pieza 01-base.js: utilidades, memoria, registro, servidor, guía de programación, reloj. Se une con las demás en salon.js (herramientas/construir.sh); no es un archivo suelto.
  // ================================================================ utilidades
  function $(id) { return document.getElementById(id); }
  function mostrar(el, si) { el.className = el.className.replace(/\s*oculto/g, '') + (si ? '' : ' oculto'); }
  function visible(el) { return el.className.indexOf('oculto') < 0; }
  function ahora() { return new Date().getTime(); }
  // Conexiones que ESTE aparato ha abierto al servidor hace poco. El servidor las sigue
  // contando como "activas" 1-2 min después de cerrarlas (conexiones fantasma); al reconectar
  // un canal varias veces se acumulan y falsean el contador (7/2) y el aviso de "cuenta llena".
  // Apuntamos cada apertura y las descontamos del recuento del servidor. Ver comprobarCuenta.
  var misSockets = [];
  function marcarSocketPropio() { misSockets.push(ahora()); if (misSockets.length > 16) misSockets.shift(); }
  function misFantasmas() {
    var t = ahora();
    misSockets = misSockets.filter(function (x) { return t - x < 120000; });
    return misSockets.length;
  }
  function esc(t) { return String(t === undefined || t === null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function dos(n) { return (n < 10 ? '0' : '') + n; }
  function horaDe(ms) { var d = new Date(ms); return dos(d.getHours()) + ':' + dos(d.getMinutes()); }
  function hhmm(s) {
    s = Math.max(0, Math.floor(s || 0));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    return (h ? h + ':' + dos(m) : m) + ':' + dos(x);
  }
  // Nombres "de adorno" (𝗟𝗔 𝟭 ᴴᴰ, Ｃａｎａｌ…) → letras normales; títulos TODO EN MAYÚSCULAS → formato normal,
  // respetando siglas cortas (HD, TV, T2, 4K…) y las conocidas (DAZN, NCIS…).
  var SIGLAS = /^(f?hd|uhd|sd|4k|8k|hevc|h26[45]|tv|dazn|ncis|espn|fifa|uefa|nba|nfl|ufc|wwe|mtv|cnn|bbc|hbo|amc|tnt|axn|tcm|rtve|ccma|vip|dj|usa|uk|eeuu|csi|uci|fbi|cia|ovni|nasa|onu|ue|ee|bbva|psg|cat|ii|iii|iv|vi|vii|viii|ix|xi|xii|es|mx|ar|pt|fr|latam|lat|vo|vose)$/i;
  var MINUSC = { de: 1, del: 1, la: 1, las: 1, el: 1, los: 1, y: 1, e: 1, o: 1, u: 1, a: 1, en: 1, con: 1, por: 1, para: 1, un: 1, una: 1, al: 1, of: 1, the: 1, and: 1 };
  function limpiarNombre(t) {
    t = String(t == null ? '' : t);
    if (t.normalize) { try { t = t.normalize('NFKC'); } catch (e) {} }
    t = t.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
    var letras = t.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g, '');
    if (letras.length >= 6 && letras === letras.toUpperCase()) {
      var ws = t.split(' ');
      t = ws.map(function (w, i) {
        var lw = w.toLowerCase(), trasDosPuntos = i > 0 && /[:.\-–]$/.test(ws[i - 1]);
        if (/\d/.test(w) || SIGLAS.test(w.replace(/[^A-Za-z0-9]/g, ''))) return w;
        if (i > 0 && MINUSC[lw] && !trasDosPuntos) return lw;
        return lw.replace(/^([^a-záéíóúüñ]*)([a-záéíóúüñ])/, function (m, a, b) { return a + b.toUpperCase(); });
      }).join(' ');
    }
    return t.replace(/\b(f?hd|uhd|sd|4k|8k)\b/gi, function (s) { return s.toUpperCase(); });
  }
  function esLista(x) { return Object.prototype.toString.call(x) === '[object Array]'; }
  function primera(x) { return esLista(x) ? (x[0] || '') : (x || ''); }
  function b64(t) { if (!t) return ''; try { return decodeURIComponent(escape(atob(t))); } catch (e) { return String(t); } }
  // Solo direcciones de imagen razonables (http/https/data:image).
  function urlImg(u) { u = String(primera(u) || ''); return /^(https?:\/\/|data:image\/)/i.test(u) ? u : ''; }
  // <img> que se oculta si falla: debajo queda el texto de reserva.
  function imgHtml(u, extra) {
    u = urlImg(u);
    return u ? '<img src="' + esc(u) + '"' + (extra || '') + ' onerror="this.style.visibility=\'hidden\'">' : '';
  }
  // Imagen fija de la página (fondos): se muestra solo cuando ha cargado.
  function ponerImg(el, u) {
    u = urlImg(u);
    if (el.getAttribute && el.getAttribute('data-u') === u) return;
    if (el.setAttribute) el.setAttribute('data-u', u);
    el.style.visibility = 'hidden';
    el.onload = function () { el.style.visibility = 'visible'; };
    el.onerror = function () { el.style.visibility = 'hidden'; };
    if (u) el.src = u; else if (el.removeAttribute) el.removeAttribute('src');
  }

  // Los registros técnicos van al Mac de casa (si está apagado, no pasa nada).
  var REGISTRAR = /^(192\.168\.|10\.|127\.)/.test(location.hostname);
  var MAC = 'http://192.168.0.201:8080';
  function log(t) {
    try {
      if (REGISTRAR) {
        var x = new XMLHttpRequest();
        x.open('POST', '/key', true);
        x.setRequestHeader('Content-Type', 'text/plain');
        x.send('[salon' + (BETA ? ' β' : '') + '] ' + t);
      } else {
        // Desde https la tele no deja hacer XHR a http, pero sí cargar imágenes.
        var im = new Image(); im.src = MAC + '/k.gif?m=' + encodeURIComponent('[salon' + (BETA ? ' β' : '') + '] ' + t) + '&r=' + Math.random();
      }
    } catch (e) {}
  }

  // Versión de pruebas (β): vive en …/beta/ y comparte la memoria de la tele con la versión buena.
  // Para no estropear la buena: la cuenta (cfg) solo se lee; favoritos y progreso se comparten;
  // el resto lo guarda aparte (empieza copiando lo de la buena).
  var BETA = /\/beta\//.test(location.pathname) || /[#&]beta\b/.test(location.hash);
  var COMPARTIDOS = { cfg: 1, favs: 1, progreso: 1, enlace: 1 };   // enlace: el móvil emparejado sirve para la β y la buena
  function claveAlmacen(k) { return BETA && !COMPARTIDOS[k] ? 'salonb.' + k : 'salon.' + k; }
  // Almacén grande (IndexedDB) para el índice del catálogo (~30.000 títulos no caben en los ~5 MB de localStorage).
  // Si el navegador no lo tiene, se usa localStorage como siempre.
  var idbAbierta = null;
  // Respuesta única con tiempo límite: si el almacén no contesta en 3 s, se sigue sin él (nunca se queda esperando).
  function unaVez(cb, ms, porDefecto) {
    var hecho = false, t = setTimeout(function () { if (!hecho) { hecho = true; log('almacén grande sin respuesta'); cb(porDefecto); } }, ms);
    return function (v) { if (hecho) return; hecho = true; clearTimeout(t); cb(v); };
  }
  var idbFalla = false;
  function idb(cb) {
    if (idbAbierta) { cb(idbAbierta); return; }
    if (!window.indexedDB || idbFalla) { cb(null); return; }
    var fin = unaVez(function (db) { if (!db) idbFalla = true; cb(db); }, 3000, null);
    try {
      var r = indexedDB.open('elterron', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
      r.onsuccess = function () { idbAbierta = r.result; fin(idbAbierta); };
      r.onerror = function () { fin(null); };
      r.onblocked = function () { fin(null); };
    } catch (e) { fin(null); }
  }
  function grandeLeer(k, cb) {
    idb(function (db) {
      if (!db) { cb(almacen.leer(k, null)); return; }
      var fin = unaVez(cb, 3000, null);
      try { var g = db.transaction('kv', 'readonly').objectStore('kv').get(k); g.onsuccess = function () { fin(g.result || null); }; g.onerror = function () { fin(null); }; }
      catch (e) { fin(null); }
    });
  }
  function grandeGuardar(k, v, cb) {
    idb(function (db) {
      if (!db) { var ok = almacen.guardar(k, v); if (cb) cb(ok); return; }
      try { var t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = function () { if (cb) cb(true); }; t.onerror = function () { if (cb) cb(false); }; }
      catch (e) { if (cb) cb(false); }
    });
  }
  // Guardar/leer listas enormes POR TROZOS: guardar o leer ~30.000 títulos de una vez congelaba la tele varios
  // segundos (lo hace todo de golpe). Trozos de 1500 filas, con un respiro entre uno y otro; la ficha («meta») se
  // escribe la última, así un guardado a medias no se usa nunca.
  var TROZO = 1500;
  function grandeGuardarTrozos(nombre, c, cb) {
    idb(function (db) {
      if (!db) { var ok = almacen.guardar('indice', c); if (cb) cb(ok); return; }   // sin almacén grande: el normal, como antes
      var tareas = [], np = Math.ceil(c.p.length / TROZO), ns = Math.ceil(c.s.length / TROZO), i;
      for (i = 0; i < np; i++) tareas.push([nombre + '.p.' + i, c.p.slice(i * TROZO, (i + 1) * TROZO)]);
      for (i = 0; i < ns; i++) tareas.push([nombre + '.s.' + i, c.s.slice(i * TROZO, (i + 1) * TROZO)]);
      tareas.push([nombre + '.meta', { v: 5, t: c.t, np: np, ns: ns }]);
      try { var tb = db.transaction('kv', 'readwrite'); tb.objectStore('kv').delete('indice'); } catch (e) {}   // el índice antiguo (de una pieza)
      (function sig(n) {
        if (n >= tareas.length) { if (cb) cb(true); return; }
        try {
          var t = db.transaction('kv', 'readwrite');
          t.objectStore('kv').put(tareas[n][1], tareas[n][0]);
          t.oncomplete = function () { setTimeout(function () { sig(n + 1); }, 30); };
          t.onerror = function () { if (cb) cb(false); };
        } catch (e) { if (cb) cb(false); }
      })(0);
    });
  }
  function grandeLeerTrozos(nombre, alTrozo, fin) {
    idb(function (db) {
      if (!db) { fin(null); return; }
      function leer(k, cb) {
        var f = unaVez(cb, 8000, null);
        try { var g = db.transaction('kv', 'readonly').objectStore('kv').get(k); g.onsuccess = function () { f(g.result || null); }; g.onerror = function () { f(null); }; }
        catch (e) { f(null); }
      }
      leer(nombre + '.meta', function (meta) {
        if (!meta || meta.v !== 5) { fin(null); return; }
        var claves = [], i;
        for (i = 0; i < meta.np; i++) claves.push(['p', nombre + '.p.' + i]);
        for (i = 0; i < meta.ns; i++) claves.push(['s', nombre + '.s.' + i]);
        (function sig(n) {
          if (n >= claves.length) { fin(meta); return; }
          leer(claves[n][1], function (filas) {
            if (!filas) { fin(null); return; }
            alTrozo(claves[n][0], filas);
            setTimeout(function () { sig(n + 1); }, 20);
          });
        })(0);
      });
    });
  }
  var almacen = {
    leer: function (k, def) {
      try {
        var v = localStorage.getItem(claveAlmacen(k));
        if (v === null && BETA && !COMPARTIDOS[k]) v = localStorage.getItem('salon.' + k);
        return v === null ? def : JSON.parse(v);
      } catch (e) { return def; }
    },
    guardar: function (k, v) {
      if (BETA && k === 'cfg') return false;   // la β nunca cambia la cuenta guardada
      try { localStorage.setItem(claveAlmacen(k), JSON.stringify(v)); return true; } catch (e) { return false; }
    },
    borrar: function (k) { if (BETA && COMPARTIDOS[k]) return; try { localStorage.removeItem(claveAlmacen(k)); } catch (e) {} }
  };

  // ================================================================ canales públicos de prueba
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

  // ================================================================ estado
  var cfg = almacen.leer('cfg', { fuente: 'demo', servidor: '', usuario: '', clave: '', motor: 'auto' });
  var favs = almacen.leer('favs', {});           // clave de canal -> 1
  var canales = [];                               // {n, nombre, cat, url, k, logo, sid}
  var cats = [];                                  // {id, nombre}
  var actual = -1, anterior = -1;                 // índices en canales
  var pantalla = 'tv';                            // tv | guia | bib | serie | peli | ajustes
  var vivoSilenciado = false;                     // canal en el reproductor de la tele, silenciado mientras se navega por películas/series/buscar
  var vivoParado = false;                         // el directo se paró al entrar en películas/series

  // ================================================================ servidor (Xtream)
  function cargarDemo() {
    canales = []; var vistas = {}; cats = [];
    for (var i = 0; i < DEMO.length; i++) {
      var c = DEMO[i];
      if (!vistas[c[1]]) { vistas[c[1]] = 1; cats.push({ id: c[1], nombre: c[1] }); }
      canales.push({ n: i + 1, nombre: c[0], cat: c[1], url: c[2], k: 'd' + i, logo: '', sid: '' });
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
      log('api ' + (accion.split('&')[0] || 'login') + ' ok · ' + Math.round(x.responseText.length / 1024) + ' KB · ' + (ahora() - t0) + ' ms');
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
  var memo = {};                                   // respuestas ya descargadas en esta sesión
  function pedir(accion, ok, ko) {
    if (memo[accion]) { ok(memo[accion]); return; }
    apiR(accion, function (d) { memo[accion] = d; ok(d); }, ko || function () {});
  }

  // ¿Está la cuenta llena? (el servidor admite pocas conexiones a la vez: Fire TV, Supa, VLC… cuentan)
  // cb(null) si no se sabe; cb({ activas, max }) si responde.
  function comprobarCuenta(cb) {
    if (cfg.fuente !== 'xtream') { cb(null); return; }
    apiR('', function (d) {
      var u = (d && d.user_info) || {}, a = parseInt(u.active_cons, 10), m = parseInt(u.max_connections, 10);
      if (isNaN(a) || isNaN(m)) { log('cuenta · conexiones ?/' + (isNaN(m) ? '?' : m)); cb(null); return; }
      // Descontamos las conexiones fantasma de esta misma tele y limitamos al máximo real:
      // cualquier cifra por encima del máximo es ruido del servidor que se irá solo.
      var g = misFantasmas(), real = Math.max(0, Math.min(m, a - g));
      log('cuenta · conexiones ' + a + '/' + m + (g ? ' · descontando ' + g + ' propias → ' + real : ''));
      cb({ activas: real, max: m, brutas: a });
    }, function () { cb(null); }, 3);
  }
  function textoCuentaLlena(c) {
    return 'Tu cuenta ya se está usando en otros aparatos.<br><span class="gris" style="font-size:21px">' + c.activas + ' conexiones abiertas de ' + c.max +
           ' permitidas (Fire TV, Supa, VLC…). Cierra alguno y vuelve a intentarlo.</span>';
  }

  function baseVideo() { return base(); }

  // ---- Convertidor del Mac (adaptador/adaptador.py): prepara al vuelo los capítulos que el reproductor de la tele
  // no aguanta (MKV pesados con audio AC3/E-AC3): vídeo tal cual + audio en español a AAC estéreo, como un canal .ts.
  // Si el Mac está apagado, todo funciona como siempre (directo al servidor).
  var ADAPTADOR = 'http://192.168.0.201:8090', adaptadorVivo = false, tPingAd = 0;
  function mirarAdaptador(cb) {
    var im = new Image(), hecho = false;
    function fin(ok) {
      if (hecho) return; hecho = true;
      if (ok !== adaptadorVivo) log('convertidor del Mac · ' + (ok ? 'disponible' : 'no disponible'));
      adaptadorVivo = ok; tPingAd = ahora(); if (cb) cb(ok);
    }
    im.onload = function () { fin(true); }; im.onerror = function () { fin(false); };
    setTimeout(function () { fin(false); }, 2500);
    im.src = ADAPTADOR + '/ping.gif?t=' + ahora();
  }
  function textoB64url(s) { return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function urlVivo(sid) { return base() + '/live/' + encodeURIComponent(cfg.usuario) + '/' + encodeURIComponent(cfg.clave) + '/' + sid + '.m3u8'; }

  function cargarXtream(listo, fallo) {
    apiR('', function (d) {
      if (!d || !d.user_info || String(d.user_info.auth) !== '1') { fallo('usuario o contraseña no válidos'); return; }
      log('login ok · estado=' + (d.user_info.status || '?') + ' · conexiones=' + (d.user_info.active_cons || '?') + '/' + (d.user_info.max_connections || '?'));
      apiR('get_live_categories', function (lc) {
        // La lista completa llega con un permiso CORS caducado: se pide categoría a categoría (4 a la vez).
        streamsPorCategoria(lc || [], function (ls) {
          cats = [];
          for (var i = 0; i < (lc || []).length; i++) cats.push({ id: String(lc[i].category_id), nombre: limpiarNombre(lc[i].category_name) });
          canales = [];
          for (var j = 0; j < (ls || []).length; j++) {
            var s = ls[j];
            canales.push({ n: parseInt(s.num, 10) || (j + 1), nombre: limpiarNombre(s.name) || ('Canal ' + (j + 1)), cat: String(s.category_id),
                           url: urlVivo(s.stream_id), k: 'x' + s.stream_id, sid: String(s.stream_id), logo: urlImg(s.stream_icon) });
          }
          canales.sort(function (a, c) { return a.n - c.n; });
          // Copia compacta para arrancar al instante la próxima vez.
          var compacta = { v: 2, cats: cats, ch: [] };
          for (var m = 0; m < canales.length; m++) compacta.ch.push([canales[m].n, canales[m].nombre, canales[m].cat, canales[m].sid, canales[m].logo]);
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
    cats = (c.cats || []).map(function (k) { return { id: k.id, nombre: limpiarNombre(k.nombre) }; }); canales = [];
    for (var i = 0; i < c.ch.length; i++) {
      var x = c.ch[i];
      canales.push({ n: x[0], nombre: limpiarNombre(x[1]), cat: x[2], url: urlVivo(x[3]), k: 'x' + x[3], sid: String(x[3]), logo: x[4] || '' });
    }
    log('lista desde copia local · canales=' + canales.length + ' · con logos=' + (c.v === 2));
    return canales.length > 0;
  }

  // ================================================================ guía de programación (EPG)
  var epgMemo = {};                                // sid -> {t, l:[{ini, fin, titulo, desc}]}
  function epg(c, cb) {
    if (!c || !c.sid || cfg.fuente !== 'xtream') { cb(null); return; }
    var m = epgMemo[c.sid];
    if (m && ahora() - m.t < 10 * 60000) { cb(vigentes(m.l)); return; }
    api('get_short_epg&stream_id=' + encodeURIComponent(c.sid) + '&limit=4', function (d) {
      var l = [], x = (d && d.epg_listings) || [];
      for (var i = 0; i < x.length; i++) {
        var ini = parseInt(x[i].start_timestamp, 10) * 1000, fin = parseInt(x[i].stop_timestamp, 10) * 1000;
        if (ini && fin) l.push({ ini: ini, fin: fin, titulo: limpiarNombre(b64(x[i].title)), desc: b64(x[i].description) });
      }
      l = limpiarEpg(l);
      epgMemo[c.sid] = { t: ahora(), l: l };
      cb(vigentes(l));
    }, function () { cb(null); });
  }
  // La programación del proveedor a veces se pisa (1:00–2:00 y 1:30–2:30 en el mismo canal).
  // Regla: cada programa dura hasta que empieza el siguiente; el mismo programa repetido seguido se une;
  // lo que queda con menos de 2 min (duplicados recortados) se descarta.
  function limpiarEpg(l) {
    var o = l.filter(function (p) { return p.fin > p.ini; }).sort(function (a, b) { return a.ini - b.ini || b.fin - a.fin; }), r = [];
    for (var i = 0; i < o.length; i++) {
      var p = o[i], prev = r[r.length - 1];
      if (prev && p.ini < prev.fin) {
        if (String(p.titulo).toLowerCase() === String(prev.titulo).toLowerCase()) { prev.fin = Math.max(prev.fin, p.fin); continue; }
        prev.fin = p.ini;
        if (prev.fin - prev.ini < 2 * 60000) r.pop();
      }
      r.push({ ini: p.ini, fin: p.fin, titulo: p.titulo, desc: p.desc });
    }
    return r;
  }
  function vigentes(l) {
    var t = ahora(), r = [];
    for (var i = 0; i < (l || []).length; i++) if (l[i].fin > t) r.push(l[i]);
    return r.length ? r : null;
  }
  function pct(p) { var t = ahora(); return Math.max(0, Math.min(100, 100 * (t - p.ini) / Math.max(1, p.fin - p.ini))); }

  // ================================================================ reloj
  function pintarReloj() {
    var h = horaDe(ahora());
    var r = $('reloj'); if (r) r.innerHTML = h;
    $('barraHora').innerHTML = h;
  }
  setInterval(pintarReloj, 20000);

  // ─── pieza 02-directo.js: reproducción en directo (dos vías), zapeo, barra de canal, número tecleado. Se une con las demás en salon.js (herramientas/construir.sh); no es un archivo suelto.
  // ================================================================ reproducción en directo
  var video = $('video'), hls = null, motorUsado = '', tPedido = 0, reintentos = 0, temporizadorReintento = null;
  var hayHlsJs = !!(window.Hls && window.Hls.isSupported && window.Hls.isSupported());
  log('arranque · hls.js=' + hayHlsJs + ' · fuente=' + cfg.fuente);
  if (cfg.motor !== 'auto') { cfg.motor = 'auto'; almacen.guardar('cfg', cfg); }
  // El reproductor propio de la tele falla con HLS (error 4): el directo va con hls.js y, si un canal no le va, en .ts por el reproductor de la tele.

  function parar() {
    var t0 = ahora();
    clearTimeout(temporizadorReintento); clearTimeout(tVigia);
    if (hls) { try { hls.destroy(); } catch (e) {} hls = null; }
    try { video.pause(); video.removeAttribute('src'); video.load(); } catch (e) {}
    video.muted = false; vivoSilenciado = false;
    var d = ahora() - t0; if (d > 300) log('parar · ' + d + ' ms · vía=' + viaActual);
  }
  // Al ir a películas/series/buscar: con el reproductor de la tele (vía .ts) pararlo congela la tele ~10 s,
  // así que se silencia (instantáneo) y se para de verdad solo al poner una película. Con hls.js se para (es instantáneo).
  function apartarVivo() {
    // Al irse a otra pantalla, los avisos del directo («Cargando…», «Reconectando…», «no carga») no deben quedarse encima.
    if (/Cargando|Reconectando|no carga/.test($('aviso').innerHTML)) avisar('');
    if (actual < 0 || vivoParado || vivoSilenciado) return;
    if ((viaActual === 'ts' || viaActual === 'mac') && !hls) { clearTimeout(tVigia); clearTimeout(temporizadorReintento); video.muted = true; vivoSilenciado = true; log('directo silenciado mientras se navega'); }
    else { parar(); vivoParado = true; motorUsado = ''; }
  }
  function avisar(t) { if (t) { $('aviso').innerHTML = t; $('aviso').style.top = pantalla === 'peli' ? '120px' : ''; mostrar($('aviso'), true); } else mostrar($('aviso'), false); }
  var tAviso = null;
  function avisarBreve(t) { avisar(t); clearTimeout(tAviso); tAviso = setTimeout(function () { avisar(''); }, 2000); }

  // Dos vías para el directo:
  //   'hls' → hls.js en la página (por defecto; colchón pequeño, la tele tiene poca memoria).
  //   'ts'  → el reproductor propio de la tele con el flujo .ts (decodifica por hardware y abre más formatos).
  // Los canales FHD/UHD/4K empiezan por 'ts'. Si una vía falla se prueba la otra, y se recuerda la que funcionó.
  var viaTs = almacen.leer('viats', {});          // clave -> 1 (mejor .ts) | -1 (mejor hls)
  var tVigia = null, vias = {}, viaActual = 'hls', atascos = 0;
  function urlTs(c) { return baseVideo() + '/live/' + encodeURIComponent(cfg.usuario) + '/' + encodeURIComponent(cfg.clave) + '/' + c.sid + '.ts'; }
  function esAlta(c) { return /(^|[^a-z])(fhd|uhd|4k|2160|1080p?)([^a-z]|$)/i.test(c.nombre || ''); }
  // Canales FHD (no 4K/UHD): suelen venir entrelazados (1080i25) y el navegador de la tele los mueve a tirones.
  // Si el Mac está encendido, su convertidor los desentrelaza (720p50, fluido). La tecla Play lo quita/pone por canal.
  function esFHD(c) { return /(^|[^a-z])(fhd|1080i?)([^a-z]|$)/i.test(c.nombre || '') && !/(^|[^a-z])(uhd|4k|2160)([^a-z]|$)/i.test(c.nombre || ''); }
  function urlMac(c) { return ADAPTADOR + '/vivo?u=' + textoB64url(urlTs(c)); }
  function viaInicial(c) {
    if (c.sid && adaptadorVivo && esFHD(c) && viaTs[c.k] !== -2) return 'mac';
    if (!c.sid || !hayHlsJs) return c.sid ? 'ts' : 'hls';
    if (viaTs[c.k] === 1) return 'ts';
    if (viaTs[c.k] === -1) return 'hls';
    return esAlta(c) ? 'ts' : 'hls';
  }
  function reproducir(i, esReintento, via) {
    if (i < 0 || i >= canales.length) return;
    marcarSocketPropio();                               // abrimos un stream al servidor: que el contador no lo cuente como "otro"
    if (!esReintento) { reintentos = 0; vias = {}; if (actual !== i) { anterior = actual; actual = i; } }
    vivoParado = false;
    almacen.guardar('ultimo', canales[i].k);
    parar();
    clearTimeout(tVigia);
    var c = canales[i];
    viaActual = via || (esReintento && viaActual) || viaInicial(c);
    if (!c.sid) viaActual = hayHlsJs ? 'hls' : 'ts';
    vias[viaActual] = true;
    motorUsado = viaActual === 'hls' && hayHlsJs ? 'hlsjs' : 'nativo';
    tPedido = ahora(); atascos = 0;
    avisar('Cargando…');
    mostrar($('fondo'), true);
    if (!esReintento && pantalla === 'tv') mostrarBarra();
    log('canal pedido · posición=' + (i + 1) + '/' + canales.length + ' · vía=' + viaActual + ' · alta calidad=' + esAlta(c) + (esReintento ? ' · reintento ' + reintentos : ''));
    // Vigilante: si en 15 s no hay imagen, se prueba la otra vía (o se reintenta).
    tVigia = setTimeout(function () {
      if (actual !== i || motorUsado === 'vod' || (!video.paused && video.currentTime > 0)) return;
      log('canal sin imagen tras 15 s · vía=' + viaActual);
      otraVia(i, 'sin imagen');
    }, 15000);
    if (motorUsado === 'hlsjs') {
      hls = new Hls({
        enableWorker: true, lowLatencyMode: false,
        // Colchón pequeño: con canales FHD un colchón grande llena la memoria de la tele y se atasca.
        maxBufferLength: 12, maxMaxBufferLength: 20, maxBufferSize: 15 * 1000 * 1000, backBufferLength: 4,
        // Arranca ya en buena calidad (estimación inicial 8 Mbps) y permite 1080p aunque la app mida 1280x720.
        liveSyncDurationCount: 3, startLevel: -1, capLevelToPlayerSize: false,
        startFragPrefetch: true, testBandwidth: false, abrEwmaDefaultEstimate: 8000000,
        manifestLoadingMaxRetry: 2, levelLoadingMaxRetry: 2, fragLoadingMaxRetry: 3
      });
      hls.on(Hls.Events.MANIFEST_PARSED, function (ev, d) {
        var l = d.levels && d.levels[0];
        log('manifiesto ok · calidades=' + (d.levels ? d.levels.length : '?') + ' · ' + (l ? (l.width || '?') + 'x' + (l.height || '?') + ' · ' + Math.round((l.bitrate || 0) / 1000) + ' kbps · códecs=' + (l.videoCodec || '?') + '/' + (l.audioCodec || '?') : '?') + ' · ' + (ahora() - tPedido) + ' ms');
        try { video.play(); } catch (e) {}
      });
      hls.on(Hls.Events.ERROR, function (ev, d) {
        if (d.details === 'bufferFullError' || d.details === 'bufferStalledError') { if (++atascos <= 5) log('atasco · ' + d.details + ' · ' + atascos); }
        if (!d.fatal && !/fragParsingError|bufferAddCodecError|bufferIncompatibleCodecsError|manifestIncompatibleCodecsError/.test(d.details)) return;
        log('error hls.js · tipo=' + d.type + ' · detalle=' + d.details + (d.response ? ' · http=' + d.response.code : '') + (d.fatal ? '' : ' (no fatal)'));
        if (/Parsing|Codec|internalException/.test(d.details)) { otraVia(i, d.details); return; }
        if (!d.fatal) return;
        if (d.type === Hls.ErrorTypes.MEDIA_ERROR && reintentos < 2) { reintentos++; try { hls.recoverMediaError(); return; } catch (e) {} }
        fallo(d.details, d.response && d.response.code);
      });
      hls.loadSource(c.url);
      hls.attachMedia(video);
    } else {
      video.src = viaActual === 'mac' && c.sid ? urlMac(c) : viaActual === 'ts' && c.sid ? urlTs(c) : c.url;
      try { var pr = video.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
    }
  }
  // Cambia a la vía que aún no se ha probado con este canal; si ya se probaron las dos, reintento normal.
  function otraVia(i, motivo) {
    if (actual !== i) return;
    var c = canales[i], otra = viaActual === 'hls' ? 'ts' : 'hls';
    if (viaActual === 'mac') otra = 'ts';                 // el convertidor del Mac falló: el reproductor de la tele
    if (!c.sid || vias[otra] || (otra === 'hls' && !hayHlsJs)) { fallo(motivo); return; }
    log('canal cambia de vía · ' + viaActual + ' → ' + otra + ' · motivo=' + motivo);
    reproducir(i, true, otra);
  }

  function reanudarVivo() {
    if (vivoSilenciado) { video.muted = false; vivoSilenciado = false; return; }   // seguía sonando por debajo: al momento
    if (vivoParado && actual >= 0) reproducir(actual, false);
  }

  function fallo(detalle, http) {
    if (vivoSilenciado) { vivoParado = true; motorUsado = ''; vivoSilenciado = false; video.muted = false; return; }   // se cortó mientras estaba silenciado: ya se pondrá al volver
    if (reintentos < 3) {
      reintentos++;
      avisar('Reconectando… (' + reintentos + ')');
      // 403 suele ser el límite de 2 conexiones: dar tiempo a que el servidor suelte la anterior.
      temporizadorReintento = setTimeout(function () { reproducir(actual, true); }, http === 403 ? 4000 : 2500);
    } else {
      clearTimeout(tVigia);
      var c = canales[actual];
      // Si iba por .ts y no ha funcionado, la próxima vez se vuelve a probar por la vía normal.
      if (c && viaTs[c.k]) { delete viaTs[c.k]; almacen.guardar('viats', viaTs); }
      var cuando = actual;
      avisar('Este canal no carga ahora mismo.<br><span class="gris" style="font-size:21px">Prueba otro con ▲▼ o abre la guía con OK.</span>');
      // ¿Es por la cuenta llena? Se pregunta al servidor y, si es eso, se dice claramente.
      comprobarCuenta(function (c) { if (c && c.activas >= c.max && actual === cuando && pantalla === 'tv') avisar(textoCuentaLlena(c)); });
    }
  }

  video.addEventListener('playing', function () {
    clearTimeout(tVigia);
    if (motorUsado !== 'vod' && viaActual !== 'mac' && actual >= 0 && canales[actual] && canales[actual].sid) {
      var c = canales[actual], pref = viaActual === 'ts' ? 1 : -1;
      if (viaTs[c.k] !== pref && (vias.ts && vias.hls || (pref === 1) !== esAlta(c) || viaTs[c.k])) { viaTs[c.k] = pref; almacen.guardar('viats', viaTs); }
    }
    avisar('');
    mostrar($('fondo'), false); mostrar($('inicio'), false);
    log('imagen en pantalla · ' + (ahora() - tPedido) + ' ms · ' + (video.videoWidth || '?') + 'x' + (video.videoHeight || '?') + ' · motor=' + motorUsado);
    reintentos = 0;
  }, false);
  video.addEventListener('waiting', function () { if (actual >= 0 || vod) log('esperando datos (pausa de carga)'); }, false);
  video.addEventListener('error', function () {
    var e = video.error;
    if (!motorUsado) return;
    log('error de vídeo · código=' + (e ? e.code : '?') + ' · motor=' + motorUsado);
    if (motorUsado === 'nativo') { if (actual >= 0) otraVia(actual, 'video ' + (e ? e.code : '?')); else fallo('video'); }
    if (motorUsado === 'hlsjs') return;
    if (motorUsado === 'vod') errorVod();
  }, false);

  // Fluidez: cada 30 s se anotan los fotogramas mostrados y perdidos del directo.
  var fluidez = { d: 0, p: 0 };
  setInterval(function () {
    if (motorUsado === 'vod' || actual < 0 || video.paused) return;
    var q = null;
    try { q = video.getVideoPlaybackQuality ? video.getVideoPlaybackQuality() : null; } catch (e) {}
    var dec = q ? q.totalVideoFrames : video.webkitDecodedFrameCount, per = q ? q.droppedVideoFrames : video.webkitDroppedFrameCount;
    if (dec === undefined) return;
    var dd = dec - fluidez.d, dp = per - fluidez.p; fluidez.d = dec; fluidez.p = per;
    if (dd > 0 && dd < 100000) log('fluidez · vía=' + viaActual + ' · ' + (video.videoWidth || '?') + 'x' + (video.videoHeight || '?') + ' · fotogramas/s=' + Math.round(dd / 30) + ' · perdidos=' + Math.max(0, dp));
  }, 30000);

  // ================================================================ lista de zapeo
  // ▲▼ viendo la tele recorren la lista desde la que se eligió el canal (favoritos, una categoría o todos).
  var zapCat = almacen.leer('zapcat', '*todos');
  // Canales de una lista: '*todos', '*fav' o el id de una categoría.
  function listaDe(id) {
    var l = [];
    for (var i = 0; i < canales.length; i++) { var c = canales[i]; if (id === '*todos' || (id === '*fav' && favs[c.k]) || c.cat === id) l.push(i); }
    return l;
  }
  function listaZap() {
    var l = [];
    for (var i = 0; i < canales.length; i++) {
      var c = canales[i];
      if (zapCat === '*todos' || (zapCat === '*fav' && favs[c.k]) || c.cat === zapCat) l.push(i);
    }
    if (!l.length) { zapCat = '*todos'; for (var j = 0; j < canales.length; j++) l.push(j); }
    return l;
  }
  function zapear(dir) {
    var l = listaZap(), pos = -1;
    for (var i = 0; i < l.length; i++) if (l[i] === actual) { pos = i; break; }
    if (pos < 0) { pos = dir > 0 ? -1 : 0; }
    reproducir(l[(pos + dir + l.length) % l.length]);
  }
  function nombreZap() { return zapCat === '*todos' ? 'Todos los canales' : (zapCat === '*fav' ? '★ Favoritos' : nombreCategoria(zapCat)); }

  // ================================================================ barra de canal
  var tBarra = null;
  function nombreCategoria(id) { for (var i = 0; i < cats.length; i++) if (cats[i].id === id) return cats[i].nombre; return ''; }
  function mostrarBarra() {
    if (actual < 0) return;
    var c = canales[actual];
    pintarReloj();
    $('barraNum').innerHTML = c.n;
    $('barraLogo').innerHTML = imgHtml(c.logo);
    $('barraNombre').innerHTML = (favs[c.k] ? '<span class="ac">★</span> ' : '') + esc(c.nombre);
    var lz = listaZap(), pz = 0; for (var z = 0; z < lz.length; z++) if (lz[z] === actual) pz = z + 1;
    $('barraLista').innerHTML = esc(nombreZap()) + (pz ? ' · ' + pz + ' de ' + lz.length : '');
    $('barraAhora').innerHTML = '<span class="gris">' + esc(nombreCategoria(c.cat)) + '</span>';
    $('barraProg').style.visibility = 'hidden';
    $('barraDespues').innerHTML = '';
    mostrar($('barra'), true);
    clearTimeout(tBarra);
    tBarra = setTimeout(function () { mostrar($('barra'), false); }, 5000);
    var k = c.k;
    epg(c, function (l) {
      if (!l || actual < 0 || canales[actual].k !== k) return;
      var p = l[0];
      $('barraAhora').innerHTML = '<span class="ac">' + horaDe(p.ini) + '–' + horaDe(p.fin) + '</span>&nbsp; ' + esc(p.titulo);
      $('barraProg').style.visibility = 'visible';
      $('barraProg').firstChild.style.width = pct(p) + '%';
      $('barraDespues').innerHTML = l[1] ? 'Después · ' + horaDe(l[1].ini) + '&nbsp; ' + esc(l[1].titulo) : '';
    });
  }

  // ================================================================ número tecleado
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
    var enLista = false, lz = listaZap(); for (var z = 0; z < lz.length; z++) if (lz[z] === mejor) enLista = true;
    if (!enLista) { zapCat = '*todos'; almacen.guardar('zapcat', zapCat); }
    cerrarGuia();
    reproducir(mejor);
  }

  // ─── pieza 03-guia.js: pestañas y guía de canales. Se une con las demás en salon.js (herramientas/construir.sh); no es un archivo suelto.
  // ================================================================ pestañas
  var TABS = [{ id: 'inicio', nombre: 'Inicio' }, { id: 'directo', nombre: 'En directo' }, { id: 'parrilla', nombre: 'Parrilla' }, { id: 'pelis', nombre: 'Películas' }, { id: 'series', nombre: 'Series' }, { id: 'youtube', nombre: 'YouTube' }, { id: 'buscar', nombre: 'Buscar' }, { id: 'ajustes', nombre: 'Ajustes' }];
  var tabs = { act: 0, sel: 0, foco: false };
  function tabsDisponibles() { return cfg.fuente === 'xtream' ? TABS : TABS.filter(function (t) { return t.id === 'inicio' || t.id === 'directo' || t.id === 'ajustes'; }); }
  function pintarTabs() {
    var t = tabsDisponibles(), h = '<div id="reloj">' + horaDe(ahora()) + '</div>';
    h += '<div id="logoApp">ElTerrón<span>TV</span><span id="conex" class="oculto"></span></div>';
    for (var i = 0; i < t.length; i++) h += '<div class="tab' + (i === tabs.act ? ' act' : '') + (i === tabs.sel ? ' sel' : '') + '">' + t[i].nombre + '</div>';
    $('tabs').innerHTML = h;
    $('tabs').className = (tabs.foco ? 'foco' : '');
    actualizarConex(false);
  }

  // ---- Marcador de conexiones abiertas de la cuenta (las que provocan «cuenta llena»). Junto al reloj, en los menús.
  var conexInfo = null, conexT = 0;
  function pintarConex() {
    var el = $('conex'); if (!el) return;
    if (cfg.fuente !== 'xtream' || !conexInfo) { el.className = 'oculto'; return; }
    el.className = '';
    el.innerHTML = '👤 ' + conexInfo.activas + '/' + conexInfo.max;
    el.style.color = conexInfo.activas >= conexInfo.max ? '#ff6b6b' : '#8f98a8';
  }
  function actualizarConex(forzar) {
    pintarConex();
    if (cfg.fuente !== 'xtream') return;
    if (!forzar && ahora() - conexT < 12000) return;
    conexT = ahora();
    comprobarCuenta(function (c) { if (c) { conexInfo = c; pintarConex(); } });
  }
  setInterval(function () { if ($('tabs') && $('tabs').className.indexOf('oculto') < 0) actualizarConex(true); }, 25000);
  function mostrarTabs(id) {
    var t = tabsDisponibles();
    for (var i = 0; i < t.length; i++) if (t[i].id === id) { tabs.act = i; tabs.sel = i; }
    tabs.foco = false;
    pintarTabs();
  }
  function ocultarTabs() { tabs.foco = false; $('tabs').className = 'oculto'; }
  // Teclas con el foco en las pestañas. Devuelve 'bajar' si el foco vuelve al contenido.
  function teclaTabs(k) {
    var t = tabsDisponibles();
    if (k === 'izquierda') { tabs.sel = (tabs.sel - 1 + t.length) % t.length; pintarTabs(); }
    else if (k === 'derecha') { tabs.sel = (tabs.sel + 1) % t.length; pintarTabs(); }
    else if (k === 'ok' || k === 'abajo' || k === 'atras') {
      tabs.foco = false;
      if (k === 'ok' && tabs.sel !== tabs.act) { irATab(t[tabs.sel].id); return 'cambiada'; }
      tabs.sel = tabs.act; pintarTabs(); return 'bajar';
    }
    return '';
  }
  function irATab(id) {
    log('pestaña · ' + id);
    pararYoutube();
    mostrar($('guia'), false); mostrar($('bib'), false); mostrar($('serie'), false); mostrar($('ajustes'), false); mostrar($('emparejar'), false); mostrar($('buscar'), false); mostrar($('parrilla'), false); mostrar($('inicio'), false); mostrar($('ytb'), false);
    if (id === 'inicio') abrirInicio();
    else if (id === 'youtube') abrirYtb();
    else if (id === 'directo') { reanudarVivo(); abrirGuia(); }
    else if (id === 'pelis' || id === 'series') abrirBib(id);
    else if (id === 'ajustes') abrirAjustes();
    else if (id === 'buscar') abrirBuscar();
    else if (id === 'parrilla') { reanudarVivo(); abrirParrilla(); }
  }

  // ================================================================ guía en directo
  var FILAS_CAT = 12, FILAS_CH = 10;
  var g = { col: 1, cat: 0, sel: 0, ini: 0, lista: [], catsVista: [] };
  var tDet = null;
  function construirCatsVista() {
    g.catsVista = [{ id: '*fav', nombre: '★ Favoritos' }, { id: '*todos', nombre: 'Todos los canales' }];
    for (var i = 0; i < cats.length; i++) g.catsVista.push(cats[i]);
  }
  function filtrar() {
    var id = g.catsVista[g.cat].id; g.lista = [];
    for (var i = 0; i < canales.length; i++) {
      var c = canales[i];
      if (id === '*todos' || (id === '*fav' && favs[c.k]) || c.cat === id) g.lista.push(i);
    }
  }
  function abrirGuia() {
    g.sobreCanal = false;
    construirCatsVista();
    var catIdx = 1;
    for (var z = 0; z < g.catsVista.length; z++) if (g.catsVista[z].id === zapCat) catIdx = z;
    if (actual >= 0 && zapCat !== '*fav' && zapCat !== '*todos' && zapCat !== canales[actual].cat) { for (var i = 2; i < g.catsVista.length; i++) if (g.catsVista[i].id === canales[actual].cat) { catIdx = i; break; } }
    if (actual < 0 && zapCat === '*todos') { var hayFav = false; for (var k in favs) { hayFav = true; break; } catIdx = hayFav ? 0 : 1; }
    g.cat = catIdx; filtrar();
    g.sel = 0;
    for (var j = 0; j < g.lista.length; j++) if (g.lista[j] === actual) { g.sel = j; break; }
    g.ini = Math.max(0, g.sel - 4);
    g.col = g.lista.length ? 1 : 0;
    pantalla = 'guia';
    mostrar($('guia'), true);
    mostrar($('barra'), false);
    mostrarTabs('directo');
    pintarGuia();
  }
  function cerrarGuia() { if (pantalla === 'guia') { pantalla = 'tv'; mostrar($('guia'), false); ocultarTabs(); } }

  function pintarGuia() {
    var cv = g.catsVista, html = '';
    var iniC = Math.max(0, Math.min(g.cat - 5, cv.length - FILAS_CAT));
    for (var i = iniC; i < Math.min(cv.length, iniC + FILAS_CAT); i++) {
      html += '<div class="fila' + (i === g.cat ? ' sel' : '') + '">' + esc(cv[i].nombre) + '</div>';
    }
    $('cats').innerHTML = html;
    if (g.sel < g.ini) g.ini = g.sel;
    if (g.sel >= g.ini + FILAS_CH) g.ini = g.sel - FILAS_CH + 1;
    html = '';
    if (!g.lista.length) html = '<div class="fila gris">' + (cv[g.cat].id === '*fav' ? 'Aún no hay favoritos. Pulsa ▶ sobre un canal.' : 'Sin canales') + '</div>';
    for (var j = g.ini; j < Math.min(g.lista.length, g.ini + FILAS_CH); j++) {
      var c = canales[g.lista[j]], ep = epgMemo[c.sid] && vigentes(epgMemo[c.sid].l);
      html += '<div class="ch' + (j === g.sel ? ' sel' : '') + (g.lista[j] === actual ? ' sonando' : '') + '">' +
              '<div class="n">' + c.n + '</div><div class="lg">' + imgHtml(c.logo) + '</div>' +
              '<div class="t1">' + (favs[c.k] ? '<span class="f">★ </span>' : '') + esc(c.nombre) + '</div>' +
              '<div class="t2">' + (ep ? esc(ep[0].titulo) : '&nbsp;') + '</div></div>';
    }
    $('chans').innerHTML = html;
    $('cats').className = 'col' + (g.col === 0 && !tabs.foco ? ' activa' : '');
    $('chans').className = 'col' + (g.col === 1 && !tabs.foco ? ' activa' : '');
    var total = Math.max(1, g.lista.length), alto = Math.max(30, Math.round(590 * Math.min(1, FILAS_CH / total)));
    $('scrollPos').style.height = alto + 'px';
    $('scrollPos').style.top = Math.round((590 - alto) * (total > FILAS_CH ? g.ini / (total - FILAS_CH) : 0)) + 'px';
    pintarDetalle();
  }
  // Ficha del canal seleccionado (abajo a la derecha, sobre el vídeo).
  function pintarDetalle() {
    var idx = g.lista[g.sel];
    if (idx === undefined) { mostrar($('gDet'), false); return; }
    var c = canales[idx];
    mostrar($('gDet'), true);
    $('gDetLogo').innerHTML = imgHtml(c.logo);
    $('gDetNombre').innerHTML = c.n + ' · ' + esc(c.nombre);
    $('gDetAhora').innerHTML = '<span class="gris">' + esc(nombreCategoria(c.cat)) + '</span>';
    $('gDetProg').style.visibility = 'hidden'; $('gDetDesc').innerHTML = ''; $('gDetDespues').innerHTML = '';
    clearTimeout(tDet);
    var k = c.k;
    // Pequeña espera: al pasar rápido por la lista no se pide la guía de cada canal.
    tDet = setTimeout(function () {
      epg(c, function (l) {
        if (pantalla !== 'guia' || g.lista[g.sel] === undefined || canales[g.lista[g.sel]].k !== k || !l) return;
        var p = l[0];
        $('gDetAhora').innerHTML = '<span class="ac">Ahora · ' + horaDe(p.ini) + '–' + horaDe(p.fin) + '</span><br>' + esc(p.titulo);
        $('gDetProg').style.visibility = 'visible';
        $('gDetProg').firstChild.style.width = pct(p) + '%';
        $('gDetDesc').innerHTML = esc(p.desc);
        $('gDetDespues').innerHTML = l[1] ? 'Después · ' + horaDe(l[1].ini) + '&nbsp; ' + esc(l[1].titulo) : '';
        pintarFilaEpg();
      });
    }, 350);
  }
  // La fila de la lista también enseña lo que echan (sin volver a pintar la lista entera).
  function pintarFilaEpg() {
    var filas = $('chans').querySelectorAll ? $('chans').querySelectorAll('.ch') : [];
    for (var j = g.ini, f = 0; j < Math.min(g.lista.length, g.ini + FILAS_CH); j++, f++) {
      var c = canales[g.lista[j]], ep = epgMemo[c.sid] && vigentes(epgMemo[c.sid].l);
      if (ep && filas[f]) { var t2 = filas[f].querySelector('.t2'); if (t2) t2.innerHTML = esc(ep[0].titulo); }
    }
  }

  function teclaGuia(k) {
    if (tabs.foco) { if (teclaTabs(k) === 'bajar') pintarGuia(); return; }
    if (k === 'atras') {
      if (g.sobreCanal && actual >= 0) { cerrarGuia(); return; }      // abierta con OK viendo un canal: se cierra y sigues viendo
      if (g.col === 1) { g.col = 0; pintarGuia(); } else abrirInicio();  // pestaña «En directo»: canales → categorías → Inicio
      return;
    }
    var paso = (k === 'canal+' ? -FILAS_CH : (k === 'canal-' ? FILAS_CH : 0));
    if (g.col === 0) {
      if (k === 'arriba' && g.cat === 0) { tabs.foco = true; pintarTabs(); pintarGuia(); return; }
      if (k === 'arriba' || k === 'abajo') {
        g.cat = (g.cat + (k === 'arriba' ? -1 : 1) + g.catsVista.length) % g.catsVista.length;
        filtrar(); g.sel = 0; g.ini = 0; pintarGuia();
      } else if ((k === 'derecha' || k === 'ok') && g.lista.length) { g.col = 1; pintarGuia(); }
    } else {
      if (k === 'arriba' && g.sel === 0) { tabs.foco = true; pintarTabs(); pintarGuia(); return; }
      if (k === 'arriba') { g.sel--; pintarGuia(); }
      else if (k === 'abajo') { g.sel = g.sel < g.lista.length - 1 ? g.sel + 1 : 0; pintarGuia(); }
      else if (paso) { g.sel = Math.max(0, Math.min(g.lista.length - 1, g.sel + paso)); g.ini = Math.max(0, Math.min(g.sel, g.lista.length - FILAS_CH)); pintarGuia(); }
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
        zapCat = g.catsVista[g.cat].id; almacen.guardar('zapcat', zapCat);
        cerrarGuia();
        if (idx !== actual || vivoParado) reproducir(idx); else mostrarBarra();
      }
    }
  }

  // ─── pieza 03b-parrilla.js: parrilla de programación (canales × horas) y avisos de programas. Se une con las demás en salon.js (herramientas/construir.sh); no es un archivo suelto.
  // ================================================================ parrilla
  // Filas: canales de la lista que se está viendo (favoritos, categoría o todos). Columnas: 2 h 30 min visibles.
  // Solo se pide la programación de las filas que se ven (3 a la vez) y se guarda 30 min.
  var MIN = 60000, VENTANA = 150 * MIN, PX_MIN = 920 / 150, X0 = 300, FILAS_P = 6, ALTO_FILA = 58;
  var par = { lista: [], fila: 0, ini: 0, t0: 0, selT: 0, cola: [], activas: 0, zona: 'rejilla', cats: [], ci: 0 };
  var epgLargo = {};                                 // sid -> { t, l: [{ini, fin, titulo, desc}] }
  var avisos = almacen.leer('avisos', {});           // clave sid:ini -> { k, ini, fin, titulo, n, nombre }
  function treinta(t) { return Math.floor(t / (30 * MIN)) * 30 * MIN; }
  function abrirParrilla() {
    pantalla = 'parrilla';
    mostrar($('guia'), false); mostrar($('bib'), false); mostrar($('serie'), false); mostrar($('ajustes'), false); mostrar($('buscar'), false);
    mostrar($('parrilla'), true); mostrarTabs('parrilla');
    // Listas para elegir arriba: favoritos, todos y las categorías. Se empieza en la que se estaba viendo.
    par.cats = [{ id: '*fav', nombre: '★ Favoritos' }, { id: '*todos', nombre: 'Todos' }].concat(cats);
    par.ci = 1; for (var q = 0; q < par.cats.length; q++) if (par.cats[q].id === zapCat) par.ci = q;
    par.zona = 'rejilla';
    par.lista = listaDe(par.cats[par.ci].id);
    if (!par.lista.length) { par.ci = 1; par.lista = listaDe('*todos'); }
    par.fila = 0; for (var i = 0; i < par.lista.length; i++) if (par.lista[i] === actual) { par.fila = i; break; }
    par.ini = Math.max(0, par.fila - 2);
    par.t0 = treinta(ahora()) - (ahora() - treinta(ahora()) < 15 * MIN ? 30 * MIN : 0);
    par.selT = ahora();
    log('parrilla · abierta · canales=' + par.lista.length);
    pintarParrilla();
  }
  function cerrarParrilla() { mostrar($('parrilla'), false); abrirInicio(); }

  // ---- programación de un canal (hasta ~1 día por delante)
  function pedirEpgLargo(c) {
    if (!c.sid || cfg.fuente !== 'xtream') return;
    var m = epgLargo[c.sid];
    if (m && (m.cargando || ahora() - m.t < 30 * MIN)) return;
    epgLargo[c.sid] = { cargando: true, t: 0, l: m ? m.l : [] };
    par.cola.push(c); siguienteEpgLargo();
  }
  function siguienteEpgLargo() {
    if (par.activas >= 3 || !par.cola.length) return;
    var c = par.cola.shift(); par.activas++;
    api('get_short_epg&stream_id=' + encodeURIComponent(c.sid) + '&limit=40', function (d) {
      par.activas--;
      var l = [], x = (d && d.epg_listings) || [];
      for (var i = 0; i < x.length; i++) {
        var ini = parseInt(x[i].start_timestamp, 10) * 1000, fin = parseInt(x[i].stop_timestamp, 10) * 1000;
        if (ini && fin > ini) l.push({ ini: ini, fin: fin, titulo: limpiarNombre(b64(x[i].title)), desc: b64(x[i].description) });
      }
      l = limpiarEpg(l);
      epgLargo[c.sid] = { t: ahora(), l: l };
      if (pantalla === 'parrilla') pintarParrilla();
      siguienteEpgLargo();
    }, function () { par.activas--; epgLargo[c.sid] = { t: ahora(), l: [] }; siguienteEpgLargo(); });
  }
  function programas(c) { var m = c && c.sid && epgLargo[c.sid]; return m && m.l ? m.l : []; }
  function programaEn(c, t) {
    var l = programas(c);
    for (var i = 0; i < l.length; i++) if (l[i].ini <= t && t < l[i].fin) return { p: l[i], i: i };
    return null;
  }

  function pintarParrilla() {
    if (pantalla !== 'parrilla') return;
    var t0 = par.t0, t1 = t0 + VENTANA, h = '';
    // regla de horas
    for (var t = t0; t < t1; t += 30 * MIN) h += '<div class="pHora" style="left:' + (X0 + (t - t0) / MIN * PX_MIN) + 'px">' + horaDe(t) + '</div>';
    $('pRegla').innerHTML = h;
    if (par.fila < par.ini) par.ini = par.fila;
    if (par.fila >= par.ini + FILAS_P) par.ini = par.fila - FILAS_P + 1;
    h = '';
    for (var f = par.ini; f < Math.min(par.lista.length, par.ini + FILAS_P); f++) {
      var c = canales[par.lista[f]], y = (f - par.ini) * ALTO_FILA, filaSel = f === par.fila;
      pedirEpgLargo(c);
      h += '<div class="pCanal' + (filaSel ? ' sel' : '') + (par.lista[f] === actual ? ' sonando' : '') + '" style="top:' + y + 'px"><div class="pLogo">' + imgHtml(c.logo) + '</div>' +
           '<div class="pNom"><span class="gris">' + c.n + '</span> ' + esc(c.nombre) + '</div></div>';
      var l = programas(c), hay = false, sel = filaSel ? programaEn(c, par.selT) : null;
      for (var i = 0; i < l.length; i++) {
        var p = l[i]; if (p.fin <= t0 || p.ini >= t1) continue;
        hay = true;
        var a = Math.max(p.ini, t0), b = Math.min(p.fin, t1), x = X0 + (a - t0) / MIN * PX_MIN, w = Math.max(6, (b - a) / MIN * PX_MIN - 4);
        var esSel = sel && sel.p === p, ya = p.ini <= ahora() && ahora() < p.fin, av = avisos[c.sid + ':' + p.ini];
        h += '<div class="pProg' + (esSel ? ' sel' : '') + (ya ? ' ya' : '') + (p.fin <= ahora() ? ' pasado' : '') + '" style="top:' + y + 'px;left:' + x + 'px;width:' + w + 'px">' +
             (av ? '🔔 ' : '') + esc(p.titulo) + '</div>';
      }
      if (!hay) {
        var cargando = c.sid && epgLargo[c.sid] && epgLargo[c.sid].cargando;
        h += '<div class="pProg vacio' + (filaSel ? ' sel' : '') + '" style="top:' + y + 'px;left:' + X0 + 'px;width:' + (920 - 4) + 'px">' + (cargando ? 'Cargando…' : 'Sin programación') + '</div>';
      }
    }
    // línea de «ahora»
    var n = ahora();
    if (n >= t0 && n < t1) h += '<div id="pAhora" style="left:' + (X0 + (n - t0) / MIN * PX_MIN) + 'px"></div>';
    $('pRejilla').innerHTML = h;
    pintarListasParrilla();
    pintarFichaParrilla();
  }
  function pintarListasParrilla() {
    var h = '', ini = Math.max(0, Math.min(par.ci - 2, par.cats.length - 7));
    for (var i = ini; i < Math.min(par.cats.length, ini + 8); i++) h += '<div class="chip' + (i === par.ci ? ' sel act' : '') + '">' + esc(par.cats[i].nombre) + '</div>';
    $('pListas').innerHTML = h;
    $('pListas').className = par.zona === 'listas' && !tabs.foco ? 'foco' : '';
  }
  function cambiarListaParrilla(d) {
    var n = par.cats.length, i = par.ci;
    for (var x = 0; x < n; x++) { i = (i + d + n) % n; if (listaDe(par.cats[i].id).length) break; }   // salta las listas vacías
    par.ci = i; par.lista = listaDe(par.cats[i].id); par.fila = 0; par.ini = 0;
    log('parrilla · lista cambiada · canales=' + par.lista.length);
  }
  function pintarFichaParrilla() {
    var c = canales[par.lista[par.fila]];
    if (!c) { $('pFicha').innerHTML = '<div class="pfTit gris">Sin canales en esta lista</div>'; return; }
    var s = programaEn(c, par.selT), p = s && s.p, n = ahora();
    if (!p) { $('pFicha').innerHTML = '<div class="pfSup">' + c.n + ' · ' + esc(c.nombre) + '</div><div class="pfTit">' + (programas(c).length ? 'Sin datos a esta hora' : 'Sin programación') + '</div><div class="pfDesc gris">OK para ver el canal</div>'; return; }
    var estado = p.ini <= n && n < p.fin ? '<span class="pfYa">EN EMISIÓN</span> · OK para verlo' : (p.fin <= n ? 'Ya emitido' : (avisos[c.sid + ':' + p.ini] ? '🔔 Te avisaré cuando empiece · OK para quitar el aviso' : 'OK para que te avise cuando empiece'));
    var dia = new Date(p.ini).getDate() !== new Date(n).getDate() ? 'Mañana · ' : '';
    $('pFicha').innerHTML = '<div class="pfSup">' + c.n + ' · ' + esc(c.nombre) + ' &nbsp;·&nbsp; ' + dia + horaDe(p.ini) + '–' + horaDe(p.fin) + ' (' + Math.round((p.fin - p.ini) / MIN) + ' min)</div>' +
      '<div class="pfTit">' + esc(p.titulo) + '</div><div class="pfDesc">' + esc(p.desc || '') + '</div><div class="pfEstado">' + estado + '</div>';
  }
  function moverTiempo(dir) {
    var c = canales[par.lista[par.fila]], s = programaEn(c, par.selT), n = ahora(), minT = treinta(n) - 30 * MIN, maxT = n + 24 * 3600000;
    if (s) par.selT = dir > 0 ? s.p.fin + MIN : s.p.ini - MIN;
    else par.selT += dir * 30 * MIN;
    par.selT = Math.max(minT, Math.min(maxT, par.selT));
    while (par.selT < par.t0 && par.t0 > minT) par.t0 -= 30 * MIN;
    while (par.selT >= par.t0 + VENTANA - 10 * MIN) par.t0 += 30 * MIN;
  }
  function teclaParrilla(k) {
    if (tabs.foco) { if (teclaTabs(k) === 'bajar') pintarParrilla(); return; }
    var n = par.lista.length;
    if (k === 'atras') { if (par.zona === 'listas') { par.zona = 'rejilla'; pintarParrilla(); } else cerrarParrilla(); return; }
    if (par.zona === 'listas') {
      if (k === 'izquierda') cambiarListaParrilla(-1);
      else if (k === 'derecha') cambiarListaParrilla(1);
      else if (k === 'arriba') { tabs.foco = true; pintarTabs(); }
      else if (k === 'abajo' || k === 'ok') par.zona = 'rejilla';
      pintarParrilla(); return;
    }
    if (k === 'arriba') { if (par.fila === 0) par.zona = 'listas'; else par.fila--; }
    else if (k === 'abajo') { if (par.fila < n - 1) par.fila++; }
    else if (k === 'canal+') par.fila = Math.max(0, par.fila - FILAS_P);
    else if (k === 'canal-') par.fila = Math.min(n - 1, par.fila + FILAS_P);
    else if (k === 'izquierda') moverTiempo(-1);
    else if (k === 'derecha') moverTiempo(1);
    else if (k === 'ok') {
      var c = canales[par.lista[par.fila]]; if (!c) return;
      var s = programaEn(c, par.selT), t = ahora();
      if (!s || (s.p.ini <= t && t < s.p.fin) || s.p.fin <= t) {      // en emisión (o sin datos): verlo
        zapCat = par.cats[par.ci].id; almacen.guardar('zapcat', zapCat);   // ▲▼ zapearán por esta lista
        mostrar($('parrilla'), false); ocultarTabs(); pantalla = 'tv';
        log('parrilla · canal elegido'); reproducir(par.lista[par.fila]);
        return;
      }
      var clave = c.sid + ':' + s.p.ini;                                   // futuro: poner / quitar aviso
      if (avisos[clave]) { delete avisos[clave]; avisarBreve('Aviso quitado'); }
      else { avisos[clave] = { k: c.k, ini: s.p.ini, fin: s.p.fin, titulo: s.p.titulo, n: c.n, nombre: c.nombre }; avisarBreve('🔔 Te avisaré a las ' + horaDe(s.p.ini)); }
      almacen.guardar('avisos', avisos);
      log('parrilla · avisos=' + Object.keys(avisos).length);
    }
    pintarParrilla();
  }

  // ---- avisos: cuando empieza un programa marcado, se avisa en la tele (y en el móvil si está conectado)
  var avisoActivo = null;
  function revisarAvisos() {
    var n = ahora(), cambio = false;
    for (var k in avisos) {
      var a = avisos[k];
      if (a.fin < n) { delete avisos[k]; cambio = true; continue; }          // ya pasó: se olvida
      if (a.ini - n <= 60000 && !avisoActivo && pantalla !== 'peli') {
        delete avisos[k]; cambio = true;
        mostrarAviso(a);
        break;
      }
    }
    if (cambio) almacen.guardar('avisos', avisos);
  }
  function mostrarAviso(a) {
    avisoActivo = a;
    $('avisoProg').innerHTML = '<div class="apSup">🔔 Empieza ahora</div><div class="apTit">' + esc(a.titulo) + '</div><div class="apCan">' + a.n + ' · ' + esc(a.nombre) + ' · ' + horaDe(a.ini) + '</div>' +
                               '<div class="apAyuda"><b>OK</b> verlo · <b>ATRÁS</b> ignorar</div>';
    mostrar($('avisoProg'), true);
    log('parrilla · aviso mostrado');
    if (typeof enviarAlMovil === 'function') enviarAlMovil({ t: 'aviso', titulo: a.titulo, canal: a.n + ' · ' + a.nombre, k: a.k });
    clearTimeout(avisoActivo.t); avisoActivo.t = setTimeout(cerrarAviso, 3 * 60000);   // 3 min en pantalla (aparece 1 min antes de empezar)
  }
  function cerrarAviso() { if (!avisoActivo) return; clearTimeout(avisoActivo.t); avisoActivo = null; mostrar($('avisoProg'), false); }
  // Tiene prioridad sobre la pantalla de debajo mientras se ve.
  function teclaAviso(k) {
    if (!avisoActivo) return false;
    if (k === 'ok') {
      var idx = buscarClave(avisoActivo.k); cerrarAviso();
      if (idx >= 0) { mostrar($('guia'), false); mostrar($('parrilla'), false); mostrar($('bib'), false); mostrar($('serie'), false); mostrar($('buscar'), false); mostrar($('ajustes'), false); ocultarTabs(); pantalla = 'tv'; reproducir(idx); }
      return true;
    }
    if (k === 'atras') { cerrarAviso(); return true; }
    return false;
  }
  setInterval(revisarAvisos, 20000);

  // ─── pieza 03c-inicio-pantalla.js: pantalla de Inicio (visión general al abrir la app). Se une con las demás en salon.js (herramientas/construir.sh); no es un archivo suelto.
  // ================================================================ inicio
  // Filas: Seguir viendo · Tus canales (favoritos con lo que echan ahora) · Próximos avisos ·
  //        Películas recién añadidas · Series con capítulos nuevos · Películas mejor valoradas.
  // Al abrir la app no se pone ningún canal: se pone cuando tú lo eliges.
  var ini = { filas: [], f: 0, sel: [], fIni: 0, indicePedido: false, movido: false };
  var POR_FILA = 15;

  function filaSeguir() {
    var l = [];
    for (var k in progreso) {
      var p = progreso[k];
      l.push({ clase: 'poster', tipo: p.tipo, nombre: p.nombre, id: p.id, ext: p.ext, k: k, ts: p.ts, img: p.img || '', serie: p.serie, sid: p.sid,
               pct: p.d ? 100 * p.t / p.d : 0, t: p.t, d: p.d, seguir: true });
    }
    l.sort(function (a, b) { return b.ts - a.ts; });
    // De cada serie, solo el último capítulo que estabas viendo.
    var vistas = {};
    l = l.filter(function (x) { if (x.tipo !== 'ep' || !x.sid) return true; if (vistas[x.sid]) return false; vistas[x.sid] = 1; return true; });
    return l.slice(0, POR_FILA);
  }
  function filaCanales() {
    var l = [], vistos = {};
    var ultimo = almacen.leer('ultimo', null);
    for (var i = 0; i < canales.length; i++) if (canales[i].k === ultimo) { l.push(i); vistos[i] = 1; }
    for (var j = 0; j < canales.length && l.length < POR_FILA; j++) if (favs[canales[j].k] && !vistos[j]) { l.push(j); vistos[j] = 1; }
    // Sin favoritos: el último canal y los siguientes de su lista.
    if (l.length < 4) { var z = listaZap(); for (var q = 0; q < z.length && l.length < 8; q++) if (!vistos[z[q]]) { l.push(z[q]); vistos[z[q]] = 1; } }
    return l.map(function (idx) { return { clase: 'canal', tipo: 'canal', idx: idx, nombre: canales[idx].nombre, logo: canales[idx].logo || '', n: canales[idx].n }; });
  }
  function filaAvisos() {
    var l = [], t = ahora();
    for (var k in avisos) { var a = avisos[k]; if (a.fin > t) l.push({ clase: 'canal', tipo: 'aviso', clave: k, titulo: a.titulo, nombre: a.titulo, canal: a.nombre, ini: a.ini, fin: a.fin, ck: a.k }); }
    l.sort(function (a, b) { return a.ini - b.ini; });
    return l.slice(0, POR_FILA);
  }
  function filaIndice(tipo, orden) {
    if (!indice) {                                             // sin catálogo cargado: el resumen guardado (al instante)
      var r = almacen.leer('resumenInicio', null), l0 = r && (tipo === 'serie' ? r.sr : orden === 'fecha' ? r.pr : r.pv);
      return l0 && l0.length ? l0.map(function (x) { return { clase: 'poster', tipo: x.tipo, nombre: x.nombre, id: x.id, ext: x.ext, k: x.k, img: x.img, nota: x.nota, anio: x.anio }; }) : null;
    }
    var l = [];
    for (var i = 0; i < indice.length; i++) if (indice[i].tipo === tipo) l.push(indice[i]);
    if (orden === 'fecha') l.sort(function (a, b) { return (b.fecha || 0) - (a.fecha || 0); });
    else { l = l.filter(function (x) { return x.img; }); l.sort(function (a, b) { return (b.nota || 0) - (a.nota || 0) || (b.fecha || 0) - (a.fecha || 0); }); }
    // El servidor repite títulos (misma película en varias categorías o calidades): uno de cada.
    var vistos = {};
    l = l.filter(function (x) { var c = String(x.nombre || '').toLowerCase().replace(/[^a-z0-9ñáéíóúü]+/g, ''); if (vistos[c]) return false; vistos[c] = 1; return true; });
    return l.slice(0, POR_FILA).map(function (x) {
      return { clase: 'poster', tipo: tipo, nombre: x.nombre, id: x.id, ext: x.ext, k: x.k, img: x.img, nota: x.nota, anio: x.anio };
    });
  }
  function construirFilas() {
    var f = [], s = filaSeguir(), c = filaCanales(), a = filaAvisos();
    if (s.length) f.push({ id: 'seguir', titulo: 'Seguir viendo', items: s });
    if (c.length) f.push({ id: 'canales', titulo: 'Tus canales', items: c });
    if (a.length) f.push({ id: 'avisos', titulo: '🔔 Próximos avisos', items: a });
    if (cfg.fuente === 'xtream') {
      var pr = filaIndice('peli', 'fecha'), sr = filaIndice('serie', 'fecha'), pv = filaIndice('peli', 'nota');
      if (pr) f.push({ id: 'pnuevas', titulo: 'Películas recién añadidas', items: pr });
      else f.push({ id: 'preparando', titulo: 'Películas y series', items: [], vacio: 'Preparando el catálogo… ' + (indiceCarga ? indiceCarga.hechas + ' de ' + (indiceCarga.total || '…') : '') });
      if (sr) f.push({ id: 'snuevas', titulo: 'Series con capítulos nuevos', items: sr });
      if (pv) f.push({ id: 'pmejor', titulo: 'Películas mejor valoradas', items: pv });
    }
    // Conservar la posición de cada fila si ya existía
    var antes = {}; for (var i = 0; i < ini.filas.length; i++) antes[ini.filas[i].id] = ini.sel[i] || 0;
    var idAct = ini.filas[ini.f] && ini.filas[ini.f].id;
    ini.filas = f; ini.sel = f.map(function (x) { return Math.min(antes[x.id] || 0, Math.max(0, x.items.length - 1)); });
    ini.f = 0; if (ini.movido) for (var j = 0; j < f.length; j++) if (f[j].id === idAct) ini.f = j;   // sin haberte movido: siempre la primera fila
  }

  function abrirInicio() {
    apartarVivo();
    mostrar($('guia'), false); mostrar($('barra'), false); mostrar($('bib'), false); mostrar($('serie'), false);
    mostrar($('fondo'), true);
    pantalla = 'inicio';
    construirFilas();
    mostrar($('inicio'), true);
    mostrarTabs('inicio');
    pintarInicio();
    // Las filas de películas/series salen del índice del buscador (guardado en la tele; se renueva cada 24 h).
    // Si ya hay resumen guardado, no se carga el catálogo al abrir (se carga al ir a Buscar o «Todas», y lo renueva).
    if (cfg.fuente === 'xtream' && !ini.indicePedido && !almacen.leer('resumenInicio', null)) {
      ini.indicePedido = true;
      var vigia = setInterval(function () { if (pantalla === 'inicio' && !indice) pintarInicio(); else if (indice) clearInterval(vigia); }, 1500);
      setTimeout(function () { prepararIndice(function () { clearInterval(vigia); if (pantalla === 'inicio') { construirFilas(); pintarInicio(); } }); }, 800);
    }
    // Lo que echan ahora en «Tus canales»
    var fc = null; for (var i = 0; i < ini.filas.length; i++) if (ini.filas[i].id === 'canales') fc = ini.filas[i];
    if (fc) fc.items.slice(0, 8).forEach(function (it, n) {
      setTimeout(function () { epg(canales[it.idx], function () { if (pantalla === 'inicio') pintarInicio(); }); }, 300 + n * 150);
    });
  }
  function cerrarInicio() { mostrar($('inicio'), false); }

  function ahoraEn(idx) {
    var c = canales[idx], m = c && c.sid && epgMemo[c.sid], v = m && vigentes(m.l);
    return v && v[0] && v[0].ini <= ahora() ? v : null;
  }
  // ---- diseño «Cine»: escaparate grande arriba (lo elegido, con fondo, datos y sinopsis) y una fila a la vista,
  //      con el título de la siguiente asomando abajo. Lo elegido se marca con marco blanco.
  var ETIQUETA_FILA = { seguir: 'Seguir viendo', canales: 'Tus canales', avisos: 'Próximo aviso', pnuevas: 'Recién añadida', snuevas: 'Capítulos nuevos', pmejor: 'Mejor valorada' };
  var tInfoIni = null;
  function pintarInicio() {
    if (pantalla !== 'inicio') return;
    var F = ini.filas, h = '';
    if (!F.length) { $('iFilas').innerHTML = '<div class="iVacio">Aún no hay nada que enseñar aquí.</div>'; pintarHeroInicio(); return; }
    var fila = F[ini.f], s = ini.sel[ini.f] || 0, esCanal = fila.items[0] && fila.items[0].clase === 'canal';
    var ancho = esCanal ? 286 : 146, caben = Math.floor(1160 / ancho), desde = Math.max(0, Math.min(s - 1, fila.items.length - caben));
    h += '<div class="iFila' + (!tabs.foco ? ' foco' : '') + '" style="top:0"><div class="iTit">' + esc(fila.titulo) +
         (fila.items.length > 1 ? '<span class="iCont">' + (s + 1) + ' de ' + fila.items.length + '</span>' : '') + '</div>';
    if (!fila.items.length) h += '<div class="iVacio">' + esc(fila.vacio || '') + '</div>';
    for (var i = desde; i < Math.min(fila.items.length, desde + caben + 1); i++) h += tarjetaInicio(fila.items[i], i === s, (i - desde) * ancho);
    h += '</div>';
    if (F[ini.f + 1]) h += '<div class="iSig">' + esc(F[ini.f + 1].titulo) + '</div>';
    $('iFilas').innerHTML = h;
    $('iFilas').className = esCanal ? 'canales' : '';
    pintarHeroInicio();
  }
  function tarjetaInicio(it, sel, x) {
    var cls = sel ? ' sel' : '';
    if (it.clase === 'poster') {
      var ep = it.tipo === 'ep';
      return '<div class="iPost' + cls + (compatible(it) ? '' : ' nocomp') + '" style="left:' + x + 'px"><div class="nm">' + esc(ep ? (it.serie || it.nombre) : it.nombre) + '</div>' +
             (it.img ? '<img src="' + esc(it.img) + '" onerror="this.style.display=\'none\'">' : '') +
             (it.nota && !it.seguir ? '<div class="iEstr">★ ' + it.nota.toFixed(1).replace('.', ',') + '</div>' : '') +
             (it.pct ? '<div class="pb"><div style="width:' + Math.max(3, Math.round(it.pct)) + '%"></div></div>' : '') + '</div>';
    }
    if (it.tipo === 'aviso') {
      var ya = it.ini <= ahora();
      return '<div class="iCan iAviso' + cls + '" style="left:' + x + 'px"><div class="iLado">' + (ya ? '<div class="iEnEm">EN<br>EMISIÓN</div>' : '<div class="iHora">' + horaDe(it.ini) + '</div><div class="iDia">' + (new Date(it.ini).getDate() === new Date(ahora()).getDate() ? 'hoy' : 'mañana') + '</div>') + '</div>' +
             '<div class="iTxt"><div class="iBell">🔔 Aviso</div><div class="iProg">' + esc(it.titulo) + '</div><div class="iNom">' + esc(it.canal) + '</div></div></div>';
    }
    var v = ahoraEn(it.idx), p = v && v[0];
    return '<div class="iCan' + cls + '" style="left:' + x + 'px"><div class="iLado">' +
           (it.logo ? '<img class="iLogo" src="' + esc(it.logo) + '" onerror="this.style.display=\'none\'">' : '<div class="iNumG">' + it.n + '</div>') +
           '<div class="iNumP">' + it.n + '</div></div><div class="iTxt">' +
           (p ? '<span class="iVivo">EN DIRECTO</span>' : '') + '<div class="iNom">' + esc(it.nombre) + '</div>' +
           '<div class="iProg' + (p ? '' : ' gris') + '">' + (p ? esc(p.titulo) : 'Sin programación') + '</div></div>' +
           (p ? '<div class="iHr">' + horaDe(p.ini) + ' – ' + horaDe(p.fin) + '<div class="pb"><div style="width:' + Math.round(pct(p)) + '%"></div></div></div>' : '') + '</div>';
  }
  // Ficha (sinopsis, fondo, duración, género) del elemento elegido: se pide al servidor solo al pararse en él.
  function claveInfo(it) { return it.tipo === 'peli' ? it.k : it.tipo === 'serie' ? 's' + it.id : it.tipo === 'ep' && it.sid ? 's' + it.sid : ''; }
  function pedirInfoInicio(it) {
    var k = claveInfo(it);
    clearTimeout(tInfoIni);
    if (!k || infoMemo[k] || cfg.fuente !== 'xtream') return;
    tInfoIni = setTimeout(function () {
      var serie = k.charAt(0) === 's', id = serie ? k.slice(1) : it.id;
      api(serie ? 'get_series_info&series_id=' + encodeURIComponent(id) : 'get_vod_info&vod_id=' + encodeURIComponent(id), function (d) {
        var inf = (d && d.info) || {};
        inf.fondo = urlImg(inf.backdrop_path) || (serie ? '' : urlImg(inf.movie_image)) || '';
        infoMemo[k] = inf;
        var F = ini.filas, cur = F[ini.f] && F[ini.f].items[ini.sel[ini.f]];
        if (pantalla === 'inicio' && cur && claveInfo(cur) === k) pintarHeroInicio();
      }, function () { infoMemo[k] = { fallo: true }; });
    }, 500);
  }
  function duracionTexto(inf) {
    var d = inf && /(\d+):(\d+):/.exec(inf.duration || '');
    if (!d) { var sg = inf && parseInt(inf.duration_secs || inf.episode_run_time * 60, 10); if (!sg) return ''; d = [0, Math.floor(sg / 3600), Math.floor(sg % 3600 / 60)]; }
    var hh = parseInt(d[1], 10), mm = parseInt(d[2], 10);
    return (hh ? hh + ' h ' : '') + (mm ? mm + ' min' : '');
  }
  // Géneros: el servidor los manda a veces en inglés (TMDB). Se traducen los habituales y se dejan dos como mucho.
  var GENEROS = { 'action & adventure': 'Acción y aventura', 'action': 'Acción', 'adventure': 'Aventura', 'animation': 'Animación', 'comedy': 'Comedia',
    'crime': 'Crimen', 'documentary': 'Documental', 'drama': 'Drama', 'family': 'Familia', 'fantasy': 'Fantasía', 'history': 'Historia', 'horror': 'Terror',
    'kids': 'Infantil', 'music': 'Música', 'mystery': 'Misterio', 'news': 'Noticias', 'reality': 'Telerrealidad', 'romance': 'Romance',
    'sci-fi & fantasy': 'Ciencia ficción y fantasía', 'science fiction': 'Ciencia ficción', 'soap': 'Telenovela', 'talk': 'Entrevistas',
    'thriller': 'Suspense', 'tv movie': 'Película de TV', 'war': 'Bélica', 'war & politics': 'Bélica y política', 'western': 'Wéstern' };
  function generos(g) {
    var l = String(g).split(/\s*[,\/|]\s*/), r = [];
    for (var i = 0; i < l.length && r.length < 2; i++) { var x = l[i].replace(/^\s+|\s+$/g, ''); if (x) r.push(GENEROS[x.toLowerCase()] || x); }
    return r.join(' · ');
  }
  function pintarHeroInicio() {
    var F = ini.filas, fila = F[ini.f], it = fila && fila.items[ini.sel[ini.f]];
    var sup = '', t = '', meta = [], desc = '', acc = '', fondo = '', poster = '', logo = '', tono = '';
    if (!it) {
      t = horaSaludo(); sup = fechaLarga();
    } else if (it.tipo === 'canal') {
      var v = ahoraEn(it.idx), c = canales[it.idx];
      sup = '<span class="iVivo">EN DIRECTO</span> &nbsp;' + it.n + ' · ' + esc(it.nombre);
      logo = it.logo; tono = 'canal';
      if (v) {
        t = esc(v[0].titulo);
        meta.push(horaDe(v[0].ini) + ' – ' + horaDe(v[0].fin));
        var queda = Math.round((v[0].fin - ahora()) / 60000);
        if (queda > 0) meta.push('<span class="ac">Quedan ' + (queda >= 60 ? Math.floor(queda / 60) + ' h ' + (queda % 60) + ' min' : queda + ' min') + '</span>');
        desc = v[0].desc || '';
        acc = '<span class="iBtn pri"><i class="ico"></i>Ver ahora</span>' + (v[1] ? '<span class="iBtn sec">Después · ' + horaDe(v[1].ini) + ' · ' + esc(v[1].titulo) + '</span>' : '');
      } else { t = esc(it.nombre); sup = it.n + ' · Canal'; meta.push('Sin programación'); acc = '<span class="iBtn pri"><i class="ico"></i>Ver ahora</span>'; }
    } else if (it.tipo === 'aviso') {
      var ya = it.ini <= ahora();
      sup = '🔔 Aviso · ' + esc(it.canal); t = esc(it.titulo); tono = 'canal';
      meta.push(ya ? '<span class="ac">En emisión ahora</span>' : 'Empieza a las ' + horaDe(it.ini));
      acc = ya ? '<span class="iBtn pri"><i class="ico"></i>Ver ahora</span>' : '<span class="iBtn sec">OK · Quitar el aviso</span>';
    } else {
      var inf = infoMemo[claveInfo(it)], ep = it.tipo === 'ep';
      sup = (ETIQUETA_FILA[fila.id] || '') + ' · ' + (it.tipo === 'peli' ? 'Película' : 'Serie');
      t = esc(ep ? it.serie || it.nombre : it.nombre);
      if (it.nota || (inf && parseFloat(inf.rating))) meta.push('<span class="iNota">★ ' + (it.nota || parseFloat(inf.rating)).toFixed(1).replace('.', ',') + '</span>');
      var a = (inf && anio(inf.releasedate || inf.releaseDate)) || it.anio; if (a) meta.push(a);
      var du = it.tipo === 'peli' && duracionTexto(inf); if (du) meta.push(du);
      if (inf && inf.genre) meta.push(esc(generos(inf.genre)));
      if (ep) { var m = /S(\d+)E(\d+)/i.exec(it.nombre || ''); meta.push(m ? 'T' + parseInt(m[1], 10) + ' · E' + parseInt(m[2], 10) : esc(it.nombre)); }
      if (!compatible(it)) meta.push('<span style="color:#ff8a80">Formato ' + esc(String(it.ext).toUpperCase()) + ' no compatible</span>');
      desc = inf ? inf.plot || inf.description || '' : '';
      if (!desc && ep) desc = it.nombre;
      fondo = inf && inf.fondo; poster = it.img;
      if (it.seguir) acc = '<span class="iBtn pri"><i class="ico"></i>Seguir viendo</span><span class="iSeg"><b style="width:' + Math.max(3, Math.round(it.pct || 0)) + '%"></b></span>' +
              '<span class="iSegT">' + (it.d ? 'Quedan ' + duracionTexto({ duration_secs: Math.max(60, it.d - it.t) }) : 'Vas por ' + hhmm(it.t)) + '</span>';
      else acc = it.tipo === 'serie' ? '<span class="iBtn pri">Ver capítulos</span>' : '<span class="iBtn pri"><i class="ico"></i>Reproducir</span>';
      pedirInfoInicio(it);
    }
    $('iHero').innerHTML = '<div id="iSup">' + sup + '</div><div id="iTitulo">' + t + '</div>' +
      (meta.length ? '<div id="iMeta">' + meta.join('<i class="iPunto">·</i>') + '</div>' : '') +
      (desc ? '<div id="iDesc">' + esc(desc) + '</div>' : '') + (acc ? '<div id="iAcc">' + acc + '</div>' : '');
    // Fondo: imagen grande si la hay; si solo hay portada, la portada a la derecha; un canal, su logo.
    ponerImg($('iImg'), fondo || '');
    ponerImg($('iPoster'), fondo ? '' : poster || '');
    ponerImg($('iLogoG'), logo || '');
    var el = $('inicio'); el.className = (el.className.indexOf('oculto') >= 0 ? 'oculto ' : '') + (tono === 'canal' ? 'tonoCanal' : fondo ? 'conFondo' : poster ? 'conPoster' : '');
  }
  function horaSaludo() { var h = new Date(ahora()).getHours(); return h < 6 ? 'Buenas noches' : h < 13 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches'; }
  function fechaLarga() {
    var d = new Date(ahora()), D = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'], M = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    return D[d.getDay()] + ', ' + d.getDate() + ' de ' + M[d.getMonth()];
  }

  function teclaInicio(k) {
    var F = ini.filas;
    if (tabs.foco) { if (teclaTabs(k) === 'bajar') pintarInicio(); return; }
    if (/^d\d$/.test(k)) { cerrarInicio(); ocultarTabs(); digito(k.charAt(1)); return; }
    if (!F.length) { if (k === 'arriba' || k === 'atras') { tabs.foco = true; pintarTabs(); pintarInicio(); } return; }
    var fila = F[ini.f], n = fila.items.length;
    if (k === 'arriba') { if (ini.f === 0) { tabs.foco = true; pintarTabs(); } else { ini.f--; ini.movido = true; } }
    else if (k === 'abajo') { if (ini.f < F.length - 1) { ini.f++; ini.movido = true; } }
    else if (k === 'izquierda') { if (ini.sel[ini.f] > 0) ini.sel[ini.f]--; }
    else if (k === 'derecha') { if (ini.sel[ini.f] < n - 1) ini.sel[ini.f]++; }
    else if (k === 'atras') { tabs.foco = true; pintarTabs(); }
    else if (k === 'ok' && n) { actuarInicio(fila.items[ini.sel[ini.f]]); return; }
    pintarInicio();
  }
  function actuarInicio(it) {
    log('inicio · elegido · ' + it.tipo);
    if (it.tipo === 'canal') { cerrarInicio(); ocultarTabs(); pantalla = 'tv'; reproducir(it.idx); return; }
    if (it.tipo === 'aviso') {
      if (it.ini <= ahora()) { var idx = buscarClave(it.ck); if (idx >= 0) { cerrarInicio(); ocultarTabs(); pantalla = 'tv'; reproducir(idx); } return; }
      delete avisos[it.clave]; almacen.guardar('avisos', avisos); avisarBreve('Aviso quitado'); construirFilas(); pintarInicio(); return;
    }
    if (it.tipo === 'serie') { cerrarInicio(); abrirSerie({ id: it.id, nombre: it.nombre, img: it.img, nota: it.nota }); se.volver = 'inicio'; return; }
    if (it.tipo === 'ep' && it.sid) { cerrarInicio(); abrirSerie({ id: it.sid, nombre: it.serie, img: it.img }, it.k); se.volver = 'inicio'; return; }
    if (!compatible(it)) { avisarBreve('Este archivo (' + esc(String(it.ext).toUpperCase()) + ') no lo reproduce esta tele'); return; }
    cerrarInicio();
    verVod([{ nombre: it.nombre, tipo: 'peli', id: it.id, ext: it.ext, k: it.k, img: it.img }], 0, { volver: 'inicio' });
  }
  // ─── pieza 04-biblioteca.js: películas, series y ficha de serie. Se une con las demás en salon.js (herramientas/construir.sh); no es un archivo suelto.
  // ================================================================ películas y series: biblioteca
  // La tele reproduce MKV y MP4 con su propio reproductor (probado); AVI no.
  var COMPATIBLES = { mkv: 1, mp4: 1, m4v: 1, mov: 1, ts: 1, webm: 1 };
  var progreso = almacen.leer('progreso', {});    // clave -> {t, d, ts, nombre, tipo, id, ext, serie, img, sid}
  var COLS = 9, FILAS_G = 2;
  var bib = { compacto: false, modo: '', zona: 'grid', cats: [], ci: 0, cIni: 0, items: [], sel: 0, fIni: 0, pedido: 0, estado: '' };
  var tCat = null, tHero = null;

  function rutaVod(tipo, id, ext) {
    return baseVideo() + (tipo === 'ep' ? '/series/' : '/movie/') + encodeURIComponent(cfg.usuario) + '/' + encodeURIComponent(cfg.clave) + '/' + id + '.' + ext;
  }
  function compatible(it) { return !it.ext || !!COMPATIBLES[String(it.ext).toLowerCase()]; }
  function anio(t) { var m = /(\d{4})/.exec(String(t || '')); return m ? m[1] : ''; }
  function nota(n) { return n ? '<span class="nota">★ ' + n.toFixed(1) + '</span>' : ''; }

  function anioNombre(t) { var m = /\((19\d\d|20\d\d)\)/.exec(String(t || '')) || /[\s\-–](19\d\d|20\d\d)\s*$/.exec(String(t || '')); return m ? m[1] : ''; }
  // Orden de las listas (sin botón): mezcla nota y novedad, para que arriba salga lo bueno y reciente.
  //  · Cada año de antigüedad (respecto a lo más nuevo de la lista) resta medio punto, como mucho 2.
  //  · Un 10 «perfecto» casi siempre es una nota con muy pocos votos: cuenta como 6,5. Sin nota: 5,5.
  //  · «Seguir viendo» no se reordena: lo último que viste, primero.
  function puntuacion(x, reciente) {
    var n = x.nota || 0, efectiva = !n ? 5.5 : n >= 9.6 ? 6.5 : n;
    var anios = reciente && x.fecha ? (reciente - x.fecha) / 31536000 : 0;
    return efectiva - Math.min(2, Math.max(0, anios) * 0.5);
  }
  function ordenar(l) {
    var r = l.map(function (x, i) { x._i = i; return x; });
    if (bib.listaId === '*seguir') return r;
    var reciente = 0; for (var i = 0; i < r.length; i++) if (r[i].fecha > reciente) reciente = r[i].fecha;
    for (var j = 0; j < r.length; j++) r[j]._p = puntuacion(r[j], reciente);
    r.sort(function (a, b) { return (b._p - a._p) || (b.fecha || 0) - (a.fecha || 0) || a._i - b._i; });
    return r;
  }

  function abrirBib(modo) {
    if (cfg.fuente !== 'xtream') { avisarBreve('Solo con tus datos (no con los canales de prueba)'); return; }
    // Liberar la conexión del directo: la cuenta admite 2 a la vez y la tele va justa de memoria.
    apartarVivo();
    mostrar($('fondo'), true);
    bib.modo = modo; bib.zona = 'grid'; bib.ci = 0; bib.cIni = 0; bib.items = []; bib.sel = 0; bib.fIni = 0;
    pantalla = 'bib';
    mostrar($('guia'), false); mostrar($('barra'), false); mostrar($('serie'), false);
    mostrar($('bib'), true);
    mostrarTabs(modo);
    bib.cats = []; bib.estado = 'Cargando…'; pintarBib();
    var t = ++bib.pedido;
    pedir(modo === 'pelis' ? 'get_vod_categories' : 'get_series_categories', function (lc) {
      if (t !== bib.pedido) return;
      bib.cats = [{ id: '*seguir', nombre: 'Seguir viendo' }, { id: '*todas', nombre: modo === 'pelis' ? 'Todas' : 'Todas' }];
      for (var i = 0; i < (lc || []).length; i++) bib.cats.push({ id: String(lc[i].category_id), nombre: limpiarNombre(lc[i].category_name) });
      log('biblioteca ' + modo + ' · categorías=' + (lc || []).length);
      bib.ci = listaSeguir().length ? 0 : 1;                       // sin nada a medias: «Todas»
      cargarItems();
    }, function (m) { if (t === bib.pedido) { bib.estado = '✘ ' + m; pintarBib(); } });
  }
  function cerrarBib() { mostrar($('bib'), false); abrirInicio(); }

  function listaSeguir() {
    var l = [];
    for (var k in progreso) {
      var p = progreso[k];
      if ((bib.modo === 'pelis') === (p.tipo === 'peli'))
        l.push({ nombre: p.nombre, tipo: p.tipo, id: p.id, ext: p.ext, k: k, ts: p.ts, img: p.img || '', serie: p.serie, sid: p.sid, seguir: true });
    }
    l.sort(function (a, b) { return b.ts - a.ts; });
    return l;
  }

  var todasMemo = {};
  function cargarItems() {
    clearTimeout(tCat);
    var cat = bib.cats[bib.ci];
    bib.items = []; bib.base = []; bib.sel = 0; bib.fIni = 0;
    if (!cat) { pintarBib(); return; }
    bib.listaId = cat.id;
    if (cat.id === '*seguir') { bib.base = listaSeguir(); bib.items = bib.base.slice(); bib.estado = bib.items.length ? '' : 'Aquí aparecerá lo que dejes a medias.'; pintarBib(); return; }
    if (cat.id === '*todas') {
      // Todo el catálogo: sale del índice del buscador (se descarga por categorías y se guarda 24 h).
      bib.estado = 'Preparando el catálogo completo…'; pintarBib();
      var tt = ++bib.pedido, tipo = bib.modo === 'pelis' ? 'peli' : 'serie';
      var mirar = setInterval(function () { if (tt !== bib.pedido) { clearInterval(mirar); return; } if (indiceCarga && !bib.items.length) { bib.estado = 'Preparando el catálogo completo… ' + indiceCarga.hechas + ' de ' + (indiceCarga.total || '…'); pintarBib(); } }, 1000);
      prepararIndice(function () {
        clearInterval(mirar);
        if (tt !== bib.pedido) return;
        // Se reutiliza la lista ya filtrada mientras el catálogo no cambie (con 24.000 títulos, rehacerla cada vez se notaba).
        var memo = todasMemo[tipo];
        if (!memo || memo.indice !== indice) memo = todasMemo[tipo] = { indice: indice, l: (indice || []).filter(function (x) { return x.tipo === tipo; }) };
        bib.base = memo.l;
        bib.items = ordenar(bib.base);
        bib.estado = bib.items.length ? '' : 'No se pudo cargar el catálogo';
        log('biblioteca todas · ' + tipo + ' · ' + bib.base.length);
        pintarBib();
      });
      return;
    }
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
            r.push({ nombre: limpiarNombre(x.name) || '?', tipo: 'peli', id: x.stream_id, ext: x.container_extension || 'mp4', k: 'm' + x.stream_id,
                     img: urlImg(x.stream_icon), nota: parseFloat(x.rating) || 0, fecha: parseInt(x.added, 10) || 0, anio: anioNombre(x.name) });
          } else {
            r.push({ nombre: limpiarNombre(x.name) || '?', tipo: 'serie', id: x.series_id, k: 's' + x.series_id, img: urlImg(x.cover),
                     fondo: urlImg(x.backdrop_path), nota: parseFloat(x.rating) || 0, anio: anio(x.releaseDate) || anioNombre(x.name), fecha: parseInt(x.last_modified, 10) || 0,
                     genero: x.genre || '', plot: x.plot || '' });
          }
        }
        bib.base = r; bib.items = ordenar(r);
        bib.estado = bib.items.length ? '' : 'Categoría vacía';
        log('biblioteca lista · elementos=' + r.length);
        pintarBib();
      }, function (m) { if (t === bib.pedido) { bib.estado = '✘ ' + m; pintarBib(); } });
    }, 300);
  }

  function pintarChips() {
    var h = '', ancho = 0, MAX = 1020;
    if (!bib.cats.length) { $('chips').innerHTML = ''; return; }
    function w(i) { return 40 + 10 * String(bib.cats[i].nombre).length; }
    // Ventana de categorías que contiene la seleccionada (anchura aproximada por letras).
    if (bib.ci < bib.cIni) bib.cIni = bib.ci;
    for (;;) { var s = 0; for (var i = bib.cIni; i <= bib.ci; i++) s += w(i) + 8; if (s <= MAX || bib.cIni >= bib.ci) break; bib.cIni++; }
    for (var j = bib.cIni; j < bib.cats.length; j++) {
      ancho += w(j) + 8; if (ancho > MAX + 200) break;
      h += '<div class="chip' + (j === bib.ci ? ' act' : '') + (j === bib.ci ? ' sel' : '') + '">' + esc(bib.cats[j].nombre) + '</div>';
    }
    $('chips').innerHTML = h;
    $('chips').className = bib.zona === 'chips' && !tabs.foco ? 'foco' : '';
  }

  function pintarBib() {
    pintarChips();
    var n = bib.items.length;
    $('bibCuenta').innerHTML = n ? (bib.sel + 1) + ' / ' + n : '';
    mostrar($('bibVacio'), !!bib.estado && !n);
    $('bibVacio').innerHTML = esc(bib.estado);
    var fila = Math.floor(bib.sel / COLS);
    // Al bajar de la segunda fila, la cabecera grande se recoge y caben 3 filas enteras (y asoma la 4.ª).
    // Se vuelve a abrir al regresar a la primera fila o a las categorías.
    if (bib.zona !== 'grid' || fila === 0) bib.compacto = false;
    else if (fila >= 2) bib.compacto = true;
    var vis = bib.compacto ? 3 : FILAS_G, pinta = bib.compacto ? 4 : FILAS_G;
    if (fila < bib.fIni) bib.fIni = fila;
    if (fila >= bib.fIni + vis) bib.fIni = fila - vis + 1;
    if (!bib.compacto) bib.fIni = Math.max(0, Math.min(bib.fIni, fila));
    var b = $('bib'); b.className = (b.className.indexOf('oculto') >= 0 ? 'oculto' : '') + (bib.compacto ? ' compacto' : '');
    var h = '';
    for (var i = bib.fIni * COLS; i < Math.min(n, (bib.fIni + pinta) * COLS); i++) {
      var it = bib.items[i], r = Math.floor(i / COLS) - bib.fIni, c = i % COLS, p = progreso[it.k], ok = compatible(it);
      h += '<div class="card' + (i === bib.sel ? ' sel' : '') + (ok ? '' : ' nocomp') + '" style="left:' + (c * 130) + 'px;top:' + (r * 160) + 'px">' +
           '<div class="nm">' + esc(it.serie ? it.serie : it.nombre) + '</div>' + imgHtml(it.img) +
           (p && p.d ? '<div class="pb"><div style="width:' + Math.round(100 * p.t / p.d) + '%"></div></div>' : '') +
           (ok ? '' : '<div class="bad">No compatible</div>') + '</div>';
    }
    $('grid').innerHTML = h;
    $('grid').className = bib.zona === 'grid' && !tabs.foco ? 'foco' : '';
    pintarHero();
  }

  // Cabecera con fondo, título, datos y sinopsis del elemento elegido.
  var infoMemo = {};
  function metaHero(it, inf) {
    var m = [], p = progreso[it.k];
    if (it.seguir && p) m.push('<span class="ac">' + (it.serie ? esc(it.nombre) + ' · ' : '') + 'Vas por ' + hhmm(p.t) + ' de ' + hhmm(p.d) + '</span>');
    var a = inf ? anio(inf.releasedate) : it.anio;
    if (a) m.push(a);
    if (inf && inf.duration) { var d = /(\d+):(\d+):/.exec(inf.duration); if (d) m.push((parseInt(d[1], 10) ? parseInt(d[1], 10) + ' h ' : '') + parseInt(d[2], 10) + ' min'); }
    var gen = inf ? inf.genre : it.genero;
    if (gen) m.push(esc(gen));
    if (!compatible(it)) m.push('<span style="color:#ff8a80">Formato ' + esc(String(it.ext).toUpperCase()) + ': esta tele no lo reproduce</span>');
    return (it.nota ? nota(it.nota) : '') + m.join(' &nbsp;·&nbsp; ');
  }
  function pintarHero() {
    var it = bib.items[bib.sel];
    clearTimeout(tHero);
    if (!it) {
      $('heroTitulo').innerHTML = bib.modo === 'pelis' ? 'Películas' : 'Series';
      $('heroMeta').innerHTML = ''; $('heroPlot').innerHTML = bib.cats[bib.ci] ? esc(bib.cats[bib.ci].nombre) : '';
      ponerImg($('heroImg'), ''); return;
    }
    $('heroTitulo').innerHTML = esc(it.serie ? it.serie : it.nombre);
    $('heroMeta').innerHTML = metaHero(it, infoMemo[it.k]);
    $('heroPlot').innerHTML = esc(it.plot || (infoMemo[it.k] ? infoMemo[it.k].plot || infoMemo[it.k].description : '') || '');
    ponerImg($('heroImg'), it.fondo || (infoMemo[it.k] && infoMemo[it.k].fondo) || it.img);
    // Películas: sinopsis y fondo vienen aparte (get_vod_info); se piden al pararse en una.
    if (it.tipo === 'peli' && !infoMemo[it.k]) {
      var k = it.k;
      tHero = setTimeout(function () {
        api('get_vod_info&vod_id=' + encodeURIComponent(it.id), function (d) {
          var inf = (d && d.info) || {};
          inf.fondo = urlImg(inf.backdrop_path) || urlImg(inf.movie_image) || urlImg(inf.cover_big) || '';
          infoMemo[k] = inf;
          var cur = bib.items[bib.sel];
          if (cur && cur.k === k && pantalla === 'bib') pintarHero();
        }, function () {});
      }, 450);
    }
  }

  function teclaBib(k) {
    if (tabs.foco) { if (teclaTabs(k) === 'bajar') { bib.zona = 'chips'; pintarBib(); } return; }
    // ATRÁS desde la cuadrícula: sube a las categorías (con la que estabas mirando marcada); desde ahí, sale.
    if (k === 'atras') { if (bib.zona === 'grid' && bib.cats.length) { bib.zona = 'chips'; pintarBib(); } else cerrarBib(); return; }
    var n = bib.items.length;
    if (bib.zona === 'chips') {
      if (k === 'izquierda' && bib.ci > 0) { bib.ci--; cargarItems(); }
      else if (k === 'derecha' && bib.ci < bib.cats.length - 1) { bib.ci++; cargarItems(); }
      else if (k === 'arriba') { tabs.foco = true; pintarTabs(); pintarBib(); }
      else if ((k === 'abajo' || k === 'ok') && n) { bib.zona = 'grid'; pintarBib(); }
      return;
    }
    if (k === 'arriba') {
      if (bib.sel < COLS) { bib.zona = 'chips'; pintarBib(); return; }
      bib.sel -= COLS;
    } else if (k === 'abajo') { if (bib.sel + COLS < n) bib.sel += COLS; else if (Math.floor(bib.sel / COLS) < Math.floor((n - 1) / COLS)) bib.sel = n - 1; }
    else if (k === 'izquierda') { if (bib.sel % COLS > 0) bib.sel--; }
    else if (k === 'derecha') { if (bib.sel < n - 1 && bib.sel % COLS < COLS - 1) bib.sel++; }
    else if (k === 'canal+') bib.sel = Math.max(0, bib.sel - COLS * FILAS_G);
    else if (k === 'canal-') bib.sel = Math.min(Math.max(0, n - 1), bib.sel + COLS * FILAS_G);
    else if (k === 'ok' && n) {
      var it = bib.items[bib.sel];
      if (it.tipo === 'serie') { abrirSerie(it); return; }
      if (it.tipo === 'ep' && it.sid) { abrirSerie({ id: it.sid, nombre: it.serie, img: it.img }, it.k); return; }
      if (!compatible(it)) { avisarBreve('Este archivo (' + esc(String(it.ext).toUpperCase()) + ') no lo reproduce esta tele'); return; }
      verVod([it], 0, { volver: 'bib' });
      return;
    }
    pintarBib();
  }

  // ================================================================ ficha de serie
  var se = { info: null, temps: [], ti: 0, sel: 0, ini: 0, zona: 'eps', pedido: 0 };
  var FILAS_EP = 3;
  // El servidor envía los episodios de varias formas según la serie:
  //   {"1":[ep,...],"2":[...]}  ·  [[ep,...],[ep,...]] (lista de temporadas)  ·  [ep,ep,...] (lista plana)
  // Manda el grupo en el que el servidor coloca cada capítulo; el campo "season" de cada capítulo
  // solo se usa si no hay grupos (lista plana), porque a veces viene mal.
  function normalizarEpisodios(e) {
    var r = {}, k, i;
    function meter(ep, temp) {
      if (!ep || typeof ep !== 'object') return;
      if (esLista(ep)) { for (var j = 0; j < ep.length; j++) meter(ep[j], temp); return; }
      if (ep.id === undefined && ep.episode_num === undefined) { for (var x in ep) meter(ep[x], temp); return; }
      var t = String(temp || ep.season || 1);
      (r[t] = r[t] || []).push(ep);
    }
    function grupo(lista, porDefecto) {
      // Una lista de capítulos es una temporada: se nombra por el "season" más repetido dentro de ella.
      var cuenta = {}, mejor = '', n = 0;
      for (var j = 0; j < lista.length; j++) { var s = lista[j] && lista[j].season; if (s !== undefined && s !== null && s !== '') { cuenta[s] = (cuenta[s] || 0) + 1; if (cuenta[s] > n) { n = cuenta[s]; mejor = String(s); } } }
      return mejor && !r[mejor] ? mejor : porDefecto;
    }
    if (esLista(e)) {
      var hayGrupos = false;
      for (i = 0; i < e.length; i++) if (esLista(e[i])) hayGrupos = true;
      if (hayGrupos) { for (i = 0; i < e.length; i++) meter(e[i], esLista(e[i]) ? grupo(e[i], String(i + 1)) : ''); }
      else for (i = 0; i < e.length; i++) meter(e[i], '');
    } else if (e && typeof e === 'object') { for (k in e) meter(e[k], /^\d+$/.test(k) ? k : ''); }
    for (k in r) r[k].sort(function (a, b) { return (parseInt(a.episode_num, 10) || 0) - (parseInt(b.episode_num, 10) || 0); });
    for (k in r) r[k] = quitarEpisodiosRepetidos(r[k], function (ep) { return (progreso['e' + ep.id] ? 100 : 0) + (compatible({ ext: ep.container_extension }) ? 10 : 0) + ((ep.info && ep.info.video && ep.info.video.height) || 0) / 10000; });
    return r;
  }

  // El servidor a veces repite capítulos (mismo episodio en dos calidades, o subido dos veces). De cada uno se deja uno:
  // el que ya tenías empezado; si no, uno que la tele pueda reproducir; si no, el de más resolución.
  function claveEpisodio(ep) {
    var n = parseInt(ep.episode_num, 10), m;
    if (n) return (parseInt(ep.season, 10) || '') + 'x' + n;
    m = /\bS(\d{1,2})\s*E(\d{1,3})\b/i.exec(String(ep.title || ''));
    if (m) return parseInt(m[1], 10) + 'x' + parseInt(m[2], 10);
    return 't' + String(ep.title || ep.id).toLowerCase().replace(/[^a-z0-9ñ]+/g, '');
  }
  function quitarEpisodiosRepetidos(lista, puntos) {
    function pasada(l, clave) {
      var mejor = {}, orden = [];
      for (var i = 0; i < l.length; i++) {
        var ep = l[i], k = clave(ep), p = puntos(ep);
        if (!(k in mejor)) { orden.push(k); mejor[k] = { ep: ep, p: p }; }
        else if (p > mejor[k].p) mejor[k] = { ep: ep, p: p };
      }
      return orden.map(function (k) { return mejor[k].ep; });
    }
    function titulo(ep) { return String(ep.title || '').toLowerCase().replace(/[^a-z0-9ñáéíóúü]+/g, ''); }
    // 1) mismo número de capítulo; 2) mismo título (el servidor a veces los sube otra vez con otro número).
    var r = pasada(lista, claveEpisodio), distintos = {}, n = 0;
    // El título solo sirve si identifica al capítulo: si casi todos se llaman igual (p. ej. el nombre de la serie), no se usa.
    for (var j = 0; j < r.length; j++) { var t = titulo(r[j]); if (t && !distintos[t]) { distintos[t] = 1; n++; } }
    if (n >= Math.max(2, r.length / 2)) r = pasada(r, function (ep) { return titulo(ep) || 'id' + ep.id; });
    return r;
  }

  function abrirSerie(it, irA) {
    se.volver = null;
    pantalla = 'serie';
    mostrar($('bib'), false); ocultarTabs();
    mostrar($('serie'), true);
    se.info = { id: it.id, nombre: it.nombre, img: it.img, fondo: it.fondo, plot: it.plot, nota: it.nota, anio: it.anio, genero: it.genero };
    se.temps = []; se.ti = 0; se.sel = 0; se.ini = 0; se.zona = 'eps';
    $('temps').innerHTML = '';
    $('eps').innerHTML = '<div class="ep gris">Cargando temporadas…</div>';
    pintarCabSerie();
    var t = ++se.pedido;
    pedir('get_series_info&series_id=' + encodeURIComponent(it.id), function (d) {
      if (t !== se.pedido) return;
      var inf = (d && d.info) || {};
      se.info.nombre = se.info.nombre || inf.name || '';
      se.info.plot = inf.plot || se.info.plot; se.info.genero = inf.genre || se.info.genero;
      se.info.anio = anio(inf.releaseDate) || se.info.anio; se.info.nota = parseFloat(inf.rating) || se.info.nota;
      se.info.fondo = urlImg(inf.backdrop_path) || se.info.fondo; se.info.img = urlImg(inf.cover) || se.info.img;
      var eps = normalizarEpisodios(d && d.episodes), nums = [];
      for (var s in eps) nums.push(s);
      nums.sort(function (a, b) { return (parseInt(a, 10) || 0) - (parseInt(b, 10) || 0); });
      for (var i = 0; i < nums.length; i++) {
        var lista = [], e = eps[nums[i]];
        for (var j = 0; j < e.length; j++) {
          var ep = e[j], info = ep.info || {}, vi = info.video || {}, au = info.audio || {};
          var dur = info.duration_secs || info.duration;
          lista.push({ nombre: limpiarNombre(ep.title) || ('Episodio ' + (j + 1)), num: ep.episode_num || (j + 1), tipo: 'ep', id: ep.id, ext: ep.container_extension || 'mp4',
                       k: 'e' + ep.id, dur: typeof dur === 'number' ? hhmm(dur) : String(dur || '').replace(/^00:/, ''), mini: urlImg(info.movie_image),
                       serie: se.info.nombre, temp: nums[i], sid: se.info.id, img: se.info.img,
                       cod: (vi.codec_name || '?') + '/' + (au.codec_name || '?'), kbps: parseInt(info.bitrate, 10) || 0, segs: typeof dur === 'number' ? dur : 0,
                       vdet: [vi.profile, vi.pix_fmt, vi.level ? 'nivel ' + vi.level : '', vi.bits_per_raw_sample ? vi.bits_per_raw_sample + ' bits' : '', vi.width && vi.height ? vi.width + 'x' + vi.height : '', au.channels ? au.channels + ' canales' : ''].filter(Boolean).join(' · ') });
        }
        se.temps.push({ num: nums[i], eps: lista });
      }
      log('serie abierta · temporadas=' + se.temps.length);
      // Colocarse en el episodio pedido o en el último a medias.
      var mejor = null;
      for (var a = 0; a < se.temps.length; a++) for (var b = 0; b < se.temps[a].eps.length; b++) {
        var kk = se.temps[a].eps[b].k, p = progreso[kk];
        if (kk === irA) { mejor = { a: a, b: b, ts: 9e15 }; }
        else if (p && !irA && (!mejor || p.ts > mejor.ts)) mejor = { a: a, b: b, ts: p.ts };
      }
      if (mejor) { se.ti = mejor.a; se.sel = mejor.b; }
      se.zona = se.temps.length && se.temps[se.ti].eps.length ? 'eps' : 'temps';
      pintarCabSerie(); pintarSerie();
    }, function (m) { if (t === se.pedido) $('eps').innerHTML = '<div class="ep gris">✘ ' + esc(m) + '</div>'; });
  }
  function pintarCabSerie() {
    var i = se.info, meta = [];
    $('sTitulo').innerHTML = esc(i.nombre);
    if (i.anio) meta.push(i.anio);
    if (se.temps.length) meta.push(se.temps.length + (se.temps.length === 1 ? ' temporada' : ' temporadas'));
    if (i.genero) meta.push(esc(i.genero));
    $('sMeta').innerHTML = (i.nota ? nota(i.nota) : '') + meta.join(' &nbsp;·&nbsp; ');
    $('sPlot').innerHTML = esc(i.plot || '');
    ponerImg($('sPoster'), i.img);
    ponerImg($('sFondo'), i.fondo || i.img);
  }
  function pintarSerie() {
    var h = '';
    for (var i = 0; i < se.temps.length; i++) h += '<div class="chip' + (i === se.ti ? ' sel act' : '') + '">Temporada ' + esc(se.temps[i].num) + '</div>';
    $('temps').innerHTML = h;
    $('temps').className = se.zona === 'temps' ? 'foco' : '';
    var eps = se.temps[se.ti] ? se.temps[se.ti].eps : [];
    if (se.sel < se.ini) se.ini = se.sel;
    if (se.sel >= se.ini + FILAS_EP) se.ini = se.sel - FILAS_EP + 1;
    h = '';
    if (!eps.length) h = '<div class="ep gris">Esta temporada no tiene episodios disponibles.</div>';
    for (var j = se.ini; j < Math.min(eps.length, se.ini + FILAS_EP); j++) {
      var e = eps[j], p = progreso[e.k], ok = compatible(e);
      h += '<div class="ep' + (j === se.sel ? ' sel' : '') + '"><div class="mini"><div class="num">' + esc(e.num) + '</div>' + imgHtml(e.mini) +
           (p && p.d ? '<div class="pb"><div style="width:' + Math.round(100 * p.t / p.d) + '%"></div></div>' : '') + '</div>' +
           '<div class="t1">' + esc(e.num) + '. ' + esc(e.nombre) + '</div>' +
           '<div class="t2">' + (e.dur ? esc(e.dur) : '') + (p ? ' &nbsp;·&nbsp; <span class="ac">Vas por ' + hhmm(p.t) + '</span>' : '') +
           (ok ? '' : ' &nbsp;·&nbsp; <span style="color:#ff8a80">' + esc(String(e.ext).toUpperCase()) + ' no compatible</span>') + '</div></div>';
    }
    $('eps').innerHTML = h;
    $('eps').className = se.zona === 'eps' ? 'foco' : '';
  }
  function teclaSerie(k) {
    if (k === 'atras' && se.volver === 'inicio') { se.pedido++; mostrar($('serie'), false); abrirInicio(); return; }
    if (k === 'atras' && se.volver === 'buscar') { se.pedido++; mostrar($('serie'), false); reanudarVivo(); abrirBuscar(); return; }
    if (k === 'atras') {
      se.pedido++; mostrar($('serie'), false); pantalla = 'bib'; mostrar($('bib'), true); mostrarTabs(bib.modo);
      if (bib.cats[bib.ci] && bib.cats[bib.ci].id === '*seguir') bib.items = listaSeguir();
      bib.sel = Math.min(bib.sel, Math.max(0, bib.items.length - 1));
      pintarBib(); return;
    }
    var eps = se.temps[se.ti] ? se.temps[se.ti].eps : [];
    if (se.zona === 'temps') {
      if (k === 'izquierda' && se.ti > 0) { se.ti--; se.sel = 0; se.ini = 0; }
      else if (k === 'derecha' && se.ti < se.temps.length - 1) { se.ti++; se.sel = 0; se.ini = 0; }
      else if ((k === 'abajo' || k === 'ok') && eps.length) se.zona = 'eps';
      pintarSerie(); return;
    }
    if (k === 'arriba') { if (se.sel > 0) se.sel--; else se.zona = 'temps'; }
    else if (k === 'abajo') { if (se.sel < eps.length - 1) se.sel++; }
    else if (k === 'canal+') se.sel = Math.max(0, se.sel - FILAS_EP);
    else if (k === 'canal-') se.sel = Math.min(Math.max(0, eps.length - 1), se.sel + FILAS_EP);
    else if (k === 'izquierda' && se.ti > 0) { se.ti--; se.sel = 0; se.ini = 0; }
    else if (k === 'derecha' && se.ti < se.temps.length - 1) { se.ti++; se.sel = 0; se.ini = 0; }
    else if (k === 'ok' && eps.length) {
      var e = eps[se.sel];
      if (!compatible(e)) { avisarBreve('Este archivo (' + esc(String(e.ext).toUpperCase()) + ') no lo reproduce esta tele'); return; }
      verVod(eps, se.sel, { volver: 'serie' });
      return;
    }
    pintarSerie();
  }

  // ─── pieza 05-reproductor.js: reproductor de películas/episodios, audio y subtítulos. Se une con las demás en salon.js (herramientas/construir.sh); no es un archivo suelto.
  // ================================================================ reproductor de películas y episodios
  var vod = null, tCtl = null, tSalto = null, saltoA = null, tGuardar = 0;
  var ctl = { foco: 'botones', bi: 0, menu: null, racha: 0, tRacha: 0 };
  var IDIOMAS = { spa: 'Español', es: 'Español', esp: 'Español', 'es-es': 'Español', lat: 'Español (Latino)', 'es-419': 'Español (Latino)', 'es-mx': 'Español (Latino)',
                  eng: 'Inglés', en: 'Inglés', fre: 'Francés', fra: 'Francés', fr: 'Francés', ger: 'Alemán', deu: 'Alemán', de: 'Alemán', ita: 'Italiano', it: 'Italiano',
                  por: 'Portugués', pt: 'Portugués', cat: 'Català', ca: 'Català', jpn: 'Japonés', ja: 'Japonés', kor: 'Coreano', ko: 'Coreano', und: 'Sin idioma' };
  function nombrePista(tr, i) {
    var l = String(tr.language || '').toLowerCase(), nom = IDIOMAS[l] || IDIOMAS[l.split('-')[0]] || '';
    var lab = String(tr.label || '');
    if (lab && nom && lab.toLowerCase().indexOf(nom.toLowerCase().slice(0, 4)) < 0) return nom + ' · ' + lab;
    return lab || nom || (l ? l.toUpperCase() : 'Pista ' + (i + 1));
  }
  function pistasAudio() { var r = [], at = video.audioTracks; if (at) for (var i = 0; i < at.length; i++) r.push({ i: i, nombre: nombrePista(at[i], i), act: !!at[i].enabled }); return r; }
  // La tele va añadiendo las mismas pistas de subtítulos varias veces: se agrupan por tipo+idioma+nombre.
  function pistasSubs() {
    var r = [], vistos = {}, tt = video.textTracks;
    if (tt) for (var i = 0; i < tt.length; i++) {
      var t = tt[i];
      if (t.kind && !/subtitles|captions|forced/.test(t.kind)) continue;
      var clave = (t.kind || '') + '|' + String(t.language || '').toLowerCase() + '|' + String(t.label || '').toLowerCase();
      if (vistos[clave] !== undefined) { var g = r[vistos[clave]]; g.copias.push(i); if (t.mode === 'showing') g.act = true; continue; }
      vistos[clave] = r.length;
      r.push({ i: i, copias: [i], nombre: nombrePista(t, i), act: t.mode === 'showing' });
    }
    return r;
  }


  function verVod(lista, i, op) {
    var it = lista[i];
    if (vod) guardarProgreso();
    var volver = (op && op.volver) || (vod && vod.volver) || 'bib';
    vod = null; motorUsado = ''; clearTimeout(tSalto); saltoA = null;
    var habiaVivo = vivoSilenciado || (actual >= 0 && !vivoParado);
    if (actual >= 0 && !vivoParado) vivoParado = true;
    vod = { lista: lista, i: i, it: it, reanudar: progreso[it.k] ? progreso[it.k].t : 0, errores: 0, volver: volver };
    motorUsado = 'vod'; tPedido = ahora();
    pantalla = 'peli';
    mostrar($('bib'), false); mostrar($('serie'), false); mostrar($('inicio'), false); ocultarTabs(); cerrarMenu();
    mostrar($('fondo'), true);
    avisar('Cargando…');
    $('ctlSup').innerHTML = it.tipo === 'ep' ? esc(it.serie) + (it.temp ? ' · Temporada ' + esc(it.temp) + ' · Episodio ' + esc(it.num) : '') : 'Película';
    $('ctlNombre').innerHTML = esc(it.nombre);
    // Películas: el peso y los códecs vienen en su ficha (get_vod_info); se piden solo para el registro técnico.
    if (it.tipo === 'peli' && !it.kbps) {
      var m = infoMemo[it.k];
      var apuntar = function (inf) { var v = inf.video || {}, a = inf.audio || {}; log('película · códecs=' + (v.codec_name || '?') + '/' + (a.codec_name || '?') + ' · peso=' + (parseInt(inf.bitrate, 10) ? (parseInt(inf.bitrate, 10) / 1000).toFixed(1) + ' Mbps' : '?') + ' · vídeo: ' + [v.profile, v.pix_fmt, v.level ? 'nivel ' + v.level : '', v.width && v.height ? v.width + 'x' + v.height : ''].filter(Boolean).join(' · ')); };
      if (m) apuntar(m); else api('get_vod_info&vod_id=' + encodeURIComponent(it.id), function (d) { apuntar((d && d.info) || {}); }, function () {});
    }
    ctl.foco = 'botones'; ctl.bi = -1;
    mostrarCtl();
    // Parar lo anterior y abrir la película después de pintar «Cargando…» (parar un canal de la tele puede tardar).
    var este = vod;
    function abrir() {
      if (vod !== este) return;
      parar();
      marcarSocketPropio();                             // abrimos un stream al servidor: que el contador no lo cuente como "otro"
      if (adaptadorVivo && usaAdaptador(it)) {
        var desde = vod.reanudar > 30 ? vod.reanudar : 0;
        vod.ad = { off: desde, dur: duracionConocida(it) }; vod.reanudado = true; vod.reanudar = 0;
        if (desde) avisarBreve('Continuando desde ' + hhmm(desde));
        video.src = urlAdaptador(it, desde);
      } else video.src = rutaVod(it.tipo, it.id, it.ext);
      log('película pedida · formato=' + it.ext + ' · tipo=' + it.tipo + ' · códecs=' + (it.cod || '?') + ' · peso=' + (it.kbps ? (it.kbps / 1000).toFixed(1) + ' Mbps' : '?') +
          ' · reanudar=' + (vod.reanudar > 0 || !!(vod.ad && vod.ad.off)) + ' · vía=' + (vod.ad ? 'convertidor' : 'directo') + (it.vdet ? ' · vídeo: ' + it.vdet : ''));
      try { var pr = video.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
    }
    // Capítulos: si hace rato que no se sabe si el Mac está encendido, se mira antes (como mucho 2,5 s).
    function decidir() { if (usaAdaptador(it) && ahora() - tPingAd > 60000) mirarAdaptador(abrir); else abrir(); }
    if (habiaVivo) setTimeout(decidir, 60); else decidir();
  }

  // ---- Convertidor del Mac
  // Capítulos MKV: siempre por el convertidor si el Mac está encendido (con el reproductor de la tele se atascan).
  // Películas: solo si se atascan directo al servidor (casi todas van bien).
  function usaAdaptador(it, porAtasco) { return String(it.ext).toLowerCase() === 'mkv' && (it.tipo === 'ep' || !!porAtasco); }
  // k = peso del archivo (kbps): el Mac aligera el vídeo a ~4,5 Mbps si pesa más de 5 Mbps (la tele no aguanta más de forma continua).
  function urlAdaptador(it, desde) { return ADAPTADOR + '/v?u=' + textoB64url(rutaVod(it.tipo, it.id, it.ext)) + '&t=' + Math.floor(desde || 0) + '&k=' + (it.kbps || 0); }
  function duracionConocida(it) {
    if (it.segs) return it.segs;
    if (progreso[it.k] && progreso[it.k].d) return progreso[it.k].d;
    var m = infoMemo[it.k]; if (m && m.duration_secs) return parseInt(m.duration_secs, 10) || 0;
    return 0;
  }
  // Tiempo y duración «de verdad» (con el convertidor el vídeo empieza en 0 aunque se pida desde el minuto 40).
  function tVod() { return (vod && vod.ad ? vod.ad.off : 0) + (video.currentTime || 0); }
  function dVod() {
    if (vod && vod.ad) return vod.ad.dur || 0;
    var d = video.duration; return d > 0 && d !== Infinity ? d : 0;
  }
  function irAVod(seg) {
    if (vod && vod.ad) { vod.ad.off = seg; video.src = urlAdaptador(vod.it, seg); try { var pr = video.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {} }
    else { try { video.currentTime = seg; } catch (e) {} }
  }
  function pasarAlAdaptador(t) {
    log('atasco directo · se pasa al convertidor del Mac · en ' + Math.floor(t) + ' s');
    avisar('Pasando al convertidor del Mac…');
    vod.ad = { off: t, dur: dVod() || duracionConocida(vod.it) }; vod.reanudado = true;
    vigiaVod.intentos = 0; vigiaVod.desde = ahora();
    video.src = urlAdaptador(vod.it, t);
    try { var pr = video.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
  }
  setTimeout(function () { mirarAdaptador(); setInterval(function () { if (pantalla !== 'peli') mirarAdaptador(); }, 120000); }, 3000);
  // Con algunos archivos (audio E-AC3) la tele tarda en conocer la duración y las pistas:
  // reanudar y elegir idioma cuando ya se sepan, no en el primer aviso.
  function prepararVod() {
    if (!vod) return;
    var d = video.duration;
    if (!vod.reanudado && !vod.ad && d > 0 && d !== Infinity) {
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
      log('película lista · ' + (video.videoWidth || '?') + 'x' + (video.videoHeight || '?') + ' · pistas audio=' + at.length + ' · ' + (ahora() - tPedido) + ' ms');
    }
    ponerEspanol();
    // Registro técnico de las pistas que la tele deja ver a la página (para saber si se pueden controlar los subtítulos).
    if (!vod.pistasLog && video.readyState >= 1 && d > 0) {
      vod.pistasLog = true;
      var tt = video.textTracks, desc = [];
      if (tt) for (var t = 0; t < tt.length; t++) desc.push((tt[t].kind || '?') + ':' + (tt[t].language || '?') + ':' + tt[t].mode);
      var au = []; if (at) for (var a = 0; a < at.length; a++) au.push((at[a].language || '?') + (at[a].enabled ? '*' : ''));
      var props = []; for (var pp in video) if (/subt|caption|track/i.test(pp)) props.push(pp);
      log('pistas · audio=[' + au.join(',') + '] · texto=' + (tt ? tt.length : 'no') + ' [' + desc.join(',') + '] · propiedades=' + props.join(','));
    }
    if (visible($('ctl'))) pintarCtl();
  }
  // Audio en español por defecto. La tele anuncia las pistas poco a poco (a veces primero solo el inglés):
  // se sigue mirando mientras se reproduce hasta encontrar una en español, salvo que se haya elegido otra en el menú.
  // Preferencia: castellano (España) > español sin especificar > latino.
  function puntuacionEspanol(tr) {
    var l = String(tr.language || '').toLowerCase(), e = String(tr.label || '').toLowerCase();
    if (/latin|latam|lat\b|mexic|419/.test(l + ' ' + e)) return /^(es|spa|esp)/.test(l) || /espa|spanish/.test(e) ? 1 : 0;
    if (/castell|es-es|spain|españa|cas\b/.test(l + ' ' + e) || l === 'cas') return 3;
    if (/^(es|spa|esp)\b/.test(l) || /espa[nñ]ol|spanish|^es\b/.test(e)) return 2;
    return 0;
  }
  function ponerEspanol() {
    if (!vod || vod.audioElegido || vod.audioEs) return;
    var at = video.audioTracks; if (!at || !at.length) return;
    var mejor = -1, p = 0;
    for (var i = 0; i < at.length; i++) { var q = puntuacionEspanol(at[i]); if (q > p) { p = q; mejor = i; } }
    if (mejor < 0) return;
    if (at[mejor].enabled) { vod.audioEs = true; return; }
    // Cambiar de pista con el reproductor de la tele puede bloquear la app si coincide con un salto o una carga:
    // solo cuando el vídeo lleva un rato avanzando con normalidad (sin saltar, con datos y no en pausa).
    if (video.seeking || video.paused || video.readyState < 3 || !vod.reanudado) return;
    if (!vod.tAvanza || ahora() - vod.tAvanza < 3000) return;
    vod.audioEs = true;
    var t0 = ahora(), t = video.currentTime;
    log('audio en español: cambiando · pista ' + (mejor + 1) + '/' + at.length + ' · en ' + Math.floor(t) + ' s · listo=' + video.readyState);
    for (var j = 0; j < at.length; j++) at[j].enabled = (j === mejor);
    log('audio en español puesto · ' + (ahora() - t0) + ' ms');
  }
  // Momento desde el que el vídeo avanza sin interrupciones (para hacer cambios con seguridad).
  video.addEventListener('waiting', function () { if (vod) vod.tAvanza = 0; }, false);
  video.addEventListener('seeking', function () { if (vod) vod.tAvanza = 0; }, false);
  video.addEventListener('timeupdate', function () { if (vod && !vod.tAvanza && !video.seeking && !video.paused) vod.tAvanza = ahora(); }, false);
  if (video.audioTracks && video.audioTracks.addEventListener) video.audioTracks.addEventListener('addtrack', function () { setTimeout(ponerEspanol, 0); }, false);

  // Subtítulos desactivados por defecto: se apagan todas las pistas (también las que la tele añada después)
  // hasta que se elija una en el menú «Subtítulos».
  function apagarSubs() {
    if (!vod || vod.subsElegidos) return;
    var tt = video.textTracks, n = 0;
    if (tt) for (var i = 0; i < tt.length; i++) if (tt[i].mode !== 'disabled') {
      try { tt[i].mode = 'hidden'; } catch (e) {}       // paso intermedio: algunos reproductores solo reaccionan al cambio
      tt[i].mode = 'disabled'; n++;
    }
    if (n && !vod.subsApagados) { vod.subsApagados = true; log('subtítulos apagados por defecto · pistas=' + tt.length); }
  }
  if (video.textTracks && video.textTracks.addEventListener) video.textTracks.addEventListener('addtrack', function () { setTimeout(apagarSubs, 0); }, false);
  video.addEventListener('loadedmetadata', apagarSubs, false);
  video.addEventListener('playing', apagarSubs, false);
  video.addEventListener('loadedmetadata', prepararVod, false);
  video.addEventListener('durationchange', prepararVod, false);
  video.addEventListener('playing', prepararVod, false);
  video.addEventListener('timeupdate', function () {
    if (!vod) return;
    if (visible($('ctl'))) pintarCtl();
    apagarSubs(); ponerEspanol();
    if (ahora() - tGuardar > 10000) { tGuardar = ahora(); guardarProgreso(); }
  }, false);
  video.addEventListener('pause', function () { if (vod) { guardarProgreso(); mostrarCtl(); } }, false);
  video.addEventListener('play', function () { if (vod) mostrarCtl(); }, false);
  video.addEventListener('ended', function () {
    if (!vod) return;
    delete progreso[vod.it.k]; almacen.guardar('progreso', progreso);
    var sig = vod.lista[vod.i + 1];
    log('película terminada · siguiente=' + !!(sig && vod.it.tipo === 'ep'));
    if (sig && vod.it.tipo === 'ep' && compatible(sig)) { avisarBreve('Siguiente episodio…'); verVod(vod.lista, vod.i + 1); }
    else salirVod();
  }, false);

  function guardarProgreso() {
    if (!vod || !vod.reanudado || !(video.currentTime > 0) || !(dVod() > 0)) return;
    var it = vod.it, t = tVod(), d = dVod();
    if (t > d - 90) delete progreso[it.k];
    else if (t >= 30) progreso[it.k] = { t: Math.floor(t), d: Math.floor(d), ts: ahora(), nombre: it.nombre, tipo: it.tipo, id: it.id, ext: it.ext,
                                         serie: it.serie || '', img: it.img || '', sid: it.sid || '' };
    var ks = []; for (var k in progreso) ks.push(k);
    if (ks.length > 40) { ks.sort(function (a, b) { return progreso[a].ts - progreso[b].ts; }); for (var i = 0; i < ks.length - 40; i++) delete progreso[ks[i]]; }
    almacen.guardar('progreso', progreso);
  }

  // Ritmo de llegada: cuántos segundos de película recibe la tele por cada segundo real.
  //   ≥ 1 → llega más rápido de lo que se ve (bien) · < 1 → el servidor o el WiFi no dan abasto para este archivo.
  // Se apunta cada 30 s los primeros 3 minutos y luego cada 2 minutos. Solo números (registro técnico).
  var llegada = { t: 0, fin: -1, n: 0, sig: 0 };
  function finColchon() {
    var b = video.buffered, t = video.currentTime || 0;
    try { for (var i = 0; i < b.length; i++) if (b.start(i) <= t + 1 && b.end(i) >= t) return b.end(i); } catch (e) {}
    return t;
  }
  setInterval(function () {
    if (!vod || pantalla !== 'peli') { llegada.fin = -1; llegada.n = 0; return; }
    var ahoraMs = ahora(), fin = finColchon(), t = video.currentTime || 0;
    if (llegada.fin < 0 || llegada.it !== vod.it) { llegada = { t: ahoraMs, fin: fin, n: 0, sig: ahoraMs + 30000, it: vod.it, esperas: 0 }; return; }
    if (fin < llegada.fin - 1) { llegada.t = ahoraMs; llegada.fin = fin; return; }   // reconexión o salto: volver a medir desde aquí
    if (ahoraMs < llegada.sig) return;
    var segs = (ahoraMs - llegada.t) / 1000, ritmo = segs > 0 ? (fin - llegada.fin) / segs : 0;
    llegada.n++;
    log('llegada · ritmo=' + ritmo.toFixed(2) + ' · colchón=' + Math.max(0, fin - t).toFixed(0) + ' s · en ' + Math.floor(t) + ' s' + (video.paused ? ' · en pausa' : ''));
    llegada.t = ahoraMs; llegada.fin = fin; llegada.sig = ahoraMs + (llegada.n < 6 ? 30000 : 120000);
  }, 5000);

  // Vigía de atascos: si la película está en marcha (no en pausa) y el tiempo no avanza en 15 s
  // (25 s si aún no ha empezado), se reconecta en el mismo punto, como hacen Supa o VLC.
  // Hasta 4 reconexiones seguidas; si no se recupera, se mira si la cuenta está llena.
  var vigiaVod = { t: -1, desde: 0, intentos: 0, punto: 0, rendido: null };
  function reconectarVod(motivo) {
    var t = tVod(), it = vod.it;
    vigiaVod.intentos++; vigiaVod.desde = ahora(); vigiaVod.punto = Math.max(t, vigiaVod.punto);
    marcarSocketPropio();                               // reconexión de película: otro socket que el servidor contará un rato
    log('película atascada · ' + motivo + ' · reconexión ' + vigiaVod.intentos + ' · en ' + Math.floor(t) + ' s · colchón=' + Math.max(0, finColchon() - t).toFixed(0) + ' s · red=' + video.networkState + ' · listo=' + video.readyState);
    avisar('Reconectando…');
    if (vod.ad) { irAVod(t); return; }
    vod.reanudar = Math.max(t, vod.reanudar || 0); vod.reanudado = false;
    video.src = rutaVod(it.tipo, it.id, it.ext);
    try { var pr = video.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
  }
  setInterval(function () {
    if (!vod || pantalla !== 'peli') { vigiaVod.t = -1; vigiaVod.intentos = 0; vigiaVod.punto = 0; vigiaVod.rendido = null; return; }
    if (video.paused && vod.reanudado) { vigiaVod.desde = ahora(); return; }   // pausa del usuario: no cuenta
    var t = tVod();
    if (t !== vigiaVod.t) {
      vigiaVod.rendido = null;
      if (vigiaVod.intentos && t > vigiaVod.punto + 5) { log('película recuperada tras ' + vigiaVod.intentos + ' reconexión(es)'); vigiaVod.intentos = 0; vigiaVod.punto = 0; avisarFuera(); }
      vigiaVod.t = t; vigiaVod.desde = ahora(); return;
    }
    if (vigiaVod.rendido === vod.it) return;                 // ya se avisó: esperar a que el usuario haga algo
    var limite = video.currentTime > 0 && vod.reanudado ? 15000 : 25000;
    if (ahora() - vigiaVod.desde < limite) return;
    // Atasco viendo directo del servidor y el Mac está encendido: pasar al convertidor en vez de insistir.
    if (!vod.ad && !vod.sinAd && adaptadorVivo && usaAdaptador(vod.it, true)) { pasarAlAdaptador(t); return; }
    if (vigiaVod.intentos < 4) { reconectarVod(t > 0 ? 'sin avanzar' : 'no arranca'); return; }
    var it2 = vod.it;
    vigiaVod.intentos = 0; vigiaVod.rendido = it2;
    comprobarCuenta(function (cu) {
      if (!vod || vod.it !== it2) return;
      avisar(cu && cu.activas >= cu.max ? textoCuentaLlena(cu) : vod.ad ? 'El convertidor del Mac no está enviando datos.<br><span class="gris" style="font-size:21px">Comprueba que el Mac está encendido y despierto.</span>' : 'El servidor no está enviando datos.<br><span class="gris" style="font-size:21px">Prueba en un rato o con otro episodio; seguirá desde donde ibas.</span>');
    });
  }, 3000);
  function avisarFuera() { var a = $('aviso'); if (a && /Reconectando|Cargando/.test(a.innerHTML)) mostrar(a, false); }

  function errorVod() {
    if (!vod) return;
    var c = video.error ? video.error.code : '?';
    log('error de película · código=' + c + ' · formato=' + vod.it.ext + ' · tipo=' + vod.it.tipo + ' · códecs=' + (vod.it.cod || '?') + ' · red=' + video.networkState + ' · listo=' + video.readyState + ' · ' + (ahora() - tPedido) + ' ms');
    if (vod.ad && (vod.erroresAd = (vod.erroresAd || 0) + 1) <= 2) {
      // El convertidor dio error (la tele cortó la conexión): otra vez por el convertidor desde el mismo punto.
      log('convertidor · error · se reintenta por el convertidor (' + vod.erroresAd + ')');
      avisar('Reconectando…');
      var tr = tVod(); setTimeout(function () { if (vod && vod.ad) irAVod(tr); }, 800);
      return;
    }
    if (vod.ad) {
      // El convertidor sigue fallando: se prueba directo al servidor desde el mismo punto.
      var tt = tVod(), it0 = vod.it;
      log('convertidor · error · se prueba directo');
      vod.ad = null; vod.sinAd = true;
      setTimeout(function () { if (!vod) return; vod.reanudar = tt; vod.reanudado = false; video.src = rutaVod(it0.tipo, it0.id, it0.ext); try { video.play(); } catch (e) {} }, 500);
      return;
    }
    if (vod.errores++ < 1 && c !== 4) {
      var t = video.currentTime || 0, it = vod.it;
      avisar('Reconectando…');
      setTimeout(function () { if (!vod) return; vod.reanudar = t; vod.reanudado = false; video.src = rutaVod(it.tipo, it.id, it.ext); try { video.play(); } catch (e) {} }, 2000);
      return;
    }
    var it2 = vod.it;
    // Antes de culpar al archivo, se mira si la cuenta está llena (el servidor responde igual en los dos casos).
    comprobarCuenta(function (cu) {
      if (!vod || vod.it !== it2) return;
      if (cu && cu.activas >= cu.max) avisar(textoCuentaLlena(cu));
      else avisar(c === 4 ? 'Este archivo no se puede abrir.<br><span class="gris" style="font-size:21px">Suele ser un archivo dañado o vacío en el servidor. Prueba otro.</span>' : 'Se ha cortado la conexión con el servidor.<br><span class="gris" style="font-size:21px">Vuelve a abrirlo: seguirá desde donde ibas.</span>');
      setTimeout(function () { if (pantalla === 'peli') salirVod(); }, cu && cu.activas >= cu.max ? 6000 : 3000);
    });
  }

  function salirVod() {
    guardarProgreso();
    var volver = vod ? vod.volver : 'bib';
    vod = null; motorUsado = ''; clearTimeout(tSalto); saltoA = null;
    parar(); avisar(''); cerrarMenu();
    mostrar($('ctl'), false); mostrar($('ctlPausa'), false);
    if (volver === 'serie') { pantalla = 'serie'; mostrar($('serie'), true); pintarSerie(); return; }
    if (volver === 'buscar') { abrirBuscar(); return; }
    if (volver === 'inicio') { abrirInicio(); return; }
    // Elegida desde el móvil viendo la tele: volver a lo que se estaba viendo (el directo).
    if (volver === 'directo') { pantalla = 'tv'; if (actual >= 0) { vivoParado = true; reanudarVivo(); } else abrirGuia(); return; }
    pantalla = 'bib';
    mostrar($('bib'), true); mostrarTabs(bib.modo);
    if (bib.cats[bib.ci] && bib.cats[bib.ci].id === '*seguir') bib.items = listaSeguir();
    bib.sel = Math.min(bib.sel, Math.max(0, bib.items.length - 1));
    pintarBib();
  }

  // ---- controles en pantalla
  function botones() {
    var b = [], ep = vod && vod.it.tipo === 'ep', l = vod ? vod.lista : [], i = vod ? vod.i : 0;
    var au = pistasAudio(), su = pistasSubs(), auAct = '', suAct = 'No';
    for (var a = 0; a < au.length; a++) if (au[a].act) auAct = au[a].nombre;
    for (var c = 0; c < su.length; c++) if (su[c].act) suAct = su[c].nombre;
    if (ep && l.length > 1) b.push({ id: 'ant', html: '◀◀ Anterior', no: i <= 0 });
    b.push({ id: 'r30', html: '« 30 s' });
    b.push({ id: 'play', html: video.paused ? '▶ Seguir' : 'II&nbsp; Pausa', grande: true });
    b.push({ id: 'f30', html: '30 s »' });
    if (ep && l.length > 1) b.push({ id: 'sig', html: 'Siguiente ▶▶', no: i >= l.length - 1 });
    b.push({ id: 'audio', html: 'Audio <small>' + esc(auAct || (au.length ? '' : '—')) + '</small>', der: true });
    b.push({ id: 'subs', html: 'Subtítulos <small>' + esc(su.length ? suAct : '—') + '</small>', der: true });
    return b;
  }
  function mostrarCtl() {
    if (!vod) return;
    mostrar($('ctl'), true);
    pintarCtl();
    programarOcultar();
  }
  function programarOcultar() {
    clearTimeout(tCtl);
    tCtl = setTimeout(function () { if (vod && !video.paused && saltoA === null && !ctl.menu) { mostrar($('ctl'), false); } }, 6000);
  }
  function pintarCtl() {
    var d = dVod();
    var t = saltoA !== null ? saltoA : tVod();
    var p = d ? Math.min(100, 100 * t / d) : 0;
    $('ctlReloj').innerHTML = horaDe(ahora());
    $('ctlHecho').style.width = p + '%';
    $('ctlPunto').style.left = p + '%';
    var buf = 0;
    try { var br = video.buffered; for (var r = 0; r < br.length; r++) if (br.start(r) <= video.currentTime + 1 && br.end(r) >= video.currentTime) buf = br.end(r) + (vod && vod.ad ? vod.ad.off : 0); } catch (e) {}
    $('ctlBuffer').style.width = d ? Math.min(100, 100 * buf / d) + '%' : '0';
    $('ctlTiempo').innerHTML = '<b>' + hhmm(t) + '</b>' + (d ? ' <span class="gris">/ ' + hhmm(d) + '</span>' : '');
    $('ctlFin').innerHTML = d ? 'Quedan ' + hhmm(d - t) + ' · termina a las ' + horaDe(ahora() + (d - t) * 1000) : '';
    var sa = $('ctlSalto');
    if (saltoA !== null) { var dif = Math.round(saltoA - tVod()); sa.innerHTML = (dif >= 0 ? '+' : '−') + hhmm(Math.abs(dif)); sa.style.left = p + '%'; mostrar(sa, true); }
    else mostrar(sa, false);
    var bs = botones(), hi = '', hd = '';
    if (ctl.bi < 0 || ctl.bi >= bs.length) { ctl.bi = 0; for (var q = 0; q < bs.length; q++) if (bs[q].id === 'play') ctl.bi = q; }
    for (var i = 0; i < bs.length; i++) {
      var h = '<div class="bt' + (bs[i].grande ? ' grande' : '') + (bs[i].der ? ' der' : '') + (bs[i].no ? ' no' : '') +
              (ctl.foco === 'botones' && i === ctl.bi && !ctl.menu ? ' sel' : '') + '">' + bs[i].html + '</div>';
      if (bs[i].der) hd = h + hd; else hi += h;   // los de la derecha flotan: el último va primero
    }
    $('ctlBotones').innerHTML = hd + hi;
    $('ctlBarra').className = ctl.foco === 'barra' && !ctl.menu ? 'foco' : '';
    $('ctlAyuda').innerHTML = ctl.foco === 'barra' ? '<b>◀ ▶</b> avanzar / retroceder (mantén pulsado para ir más rápido) · <b>OK</b> pausa · <b>▼</b> botones · <b>ATRÁS</b> ocultar'
                                                    : '<b>◀ ▶</b> elegir · <b>OK</b> pulsar · <b>▲</b> barra de tiempo · <b>ATRÁS</b> ocultar · con los controles ocultos, <b>ATRÁS</b> sale';
    mostrar($('ctlPausa'), !!(video.paused && video.currentTime > 0 && !ctl.menu));
  }
  function saltar(seg) {
    var d = dVod();
    if (saltoA === null) saltoA = tVod();
    saltoA = Math.max(0, d ? Math.min(d - 5, saltoA + seg) : saltoA + seg);
    mostrarCtl();
    clearTimeout(tSalto);
    tSalto = setTimeout(function () {
      var dest = saltoA; saltoA = null;
      irAVod(dest);
      log('salto en película' + (vod && vod.ad ? ' · convertidor' : ''));
      mostrarCtl();
    }, 800);
  }
  // Pulsaciones seguidas (o mantener pulsado) aceleran el salto: 10 s → 30 s → 1 min → 3 min.
  function saltoRacha(dir) {
    var t = ahora();
    ctl.racha = t - ctl.tRacha < 700 ? ctl.racha + 1 : 0;
    ctl.tRacha = t;
    var paso = ctl.racha < 4 ? 10 : ctl.racha < 9 ? 30 : ctl.racha < 16 ? 60 : 180;
    saltar(dir * paso);
  }
  function accionBoton(id) {
    if (id === 'play') { if (video.paused) { try { video.play(); } catch (e) {} } else video.pause(); }
    else if (id === 'r30') saltar(-30);
    else if (id === 'f30') saltar(30);
    else if (id === 'ant' && vod.i > 0) verVod(vod.lista, vod.i - 1);
    else if (id === 'sig' && vod.i < vod.lista.length - 1) verVod(vod.lista, vod.i + 1);
    else if (id === 'audio') abrirMenu('audio');
    else if (id === 'subs') abrirMenu('subs');
    pintarCtl();
  }

  // ---- menú de audio / subtítulos
  function abrirMenu(tipo) {
    var ops = tipo === 'audio' ? pistasAudio() : pistasSubs(), nota = '';
    if (tipo === 'subs') {
      var ninguno = true; for (var i = 0; i < ops.length; i++) if (ops[i].act) ninguno = false;
      ops.unshift({ i: -1, nombre: 'Desactivados', act: ninguno });
      if (ops.length === 1) nota = 'Esta tele no informa de pistas de subtítulos en este archivo. Si ves subtítulos, los está poniendo la propia tele y no se pueden quitar desde aquí.';
    } else if (!ops.length) nota = 'La tele aún no informa de los idiomas de este archivo. Prueba dentro de unos segundos.';
    else if (ops.length === 1) nota = 'Este archivo solo tiene un idioma.';
    var sel = 0; for (var j = 0; j < ops.length; j++) if (ops[j].act) sel = j;
    ctl.menu = { tipo: tipo, ops: ops, sel: sel, nota: nota };
    log('menú ' + tipo + ' · opciones=' + ops.length);
    pintarMenu(); pintarCtl();
    mostrar($('menuPista'), true);
  }
  function pintarMenu() {
    var m = ctl.menu, h = '<h3>' + (m.tipo === 'audio' ? 'Audio' : 'Subtítulos') + '</h3>';
    for (var i = 0; i < m.ops.length; i++) h += '<div class="op' + (i === m.sel ? ' sel' : '') + (m.ops[i].act ? ' act' : '') + '">' + esc(m.ops[i].nombre) + '</div>';
    if (m.nota) h += '<div id="menuNota">' + esc(m.nota) + '</div>';
    $('menuPista').innerHTML = h;
  }
  function cerrarMenu() { ctl.menu = null; mostrar($('menuPista'), false); }
  function elegirPista() {
    var m = ctl.menu, op = m.ops[m.sel];
    if (m.tipo === 'audio') {
      var at = video.audioTracks;
      vod.audioElegido = true;   // a partir de aquí manda lo que se elija
      if (at && op) { for (var j = 0; j < at.length; j++) at[j].enabled = (j === op.i); avisarBreve('Audio: ' + esc(op.nombre)); }
    } else {
      var tt = video.textTracks;
      // Solo una copia visible (la primera del idioma elegido); el resto, apagadas.
      vod.subsElegidos = true;   // a partir de aquí manda lo que se elija
      if (tt) for (var k = 0; k < tt.length; k++) tt[k].mode = (k === op.i ? 'showing' : 'disabled');
      avisarBreve(op.i < 0 ? 'Subtítulos desactivados' : 'Subtítulos: ' + esc(op.nombre));
    }
    log('pista elegida · ' + m.tipo + ' · ' + (op ? op.i : '?'));
    cerrarMenu(); pintarCtl(); programarOcultar();
  }

  function teclaPeli(k) {
    // Botones multimedia del mando: funcionan siempre, con o sin controles a la vista.
    if (k === 'play' || k === 'pausa' || k === 'playpausa') {
      if (k === 'play' || (k === 'playpausa' && video.paused)) { try { video.play(); } catch (e) {} } else video.pause();
      mostrarCtl(); return;
    }
    if (k === 'stop') { salirVod(); return; }
    if (k === 'ff' || k === 'rew') { ctl.foco = 'barra'; saltoRacha(k === 'rew' ? -1 : 1); return; }
    if (ctl.menu) {
      var m = ctl.menu;
      if (k === 'arriba') m.sel = Math.max(0, m.sel - 1);
      else if (k === 'abajo') m.sel = Math.min(m.ops.length - 1, m.sel + 1);
      else if (k === 'ok') { elegirPista(); return; }
      else if (k === 'atras' || k === 'izquierda') { cerrarMenu(); pintarCtl(); return; }
      pintarMenu(); return;
    }
    var vis = visible($('ctl'));
    if (!vis) {
      // Controles ocultos: atajos directos.
      if (k === 'atras') { salirVod(); return; }
      if (k === 'izquierda' || k === 'derecha') { ctl.foco = 'barra'; saltoRacha(k === 'izquierda' ? -1 : 1); return; }
      if (k === 'd0') { mostrarCtl(); abrirMenu('audio'); return; }
      if (k === 'canal-' && vod.it.tipo === 'ep') { accionBoton('sig'); return; }
      if (k === 'canal+' && vod.it.tipo === 'ep') { accionBoton('ant'); return; }
      ctl.foco = 'botones'; ctl.bi = -1;
      mostrarCtl();
      return;
    }
    programarOcultar();
    if (k === 'atras') { cerrarMenu(); mostrar($('ctl'), false); mostrar($('ctlPausa'), !!(video.paused && video.currentTime > 0)); return; }
    if (k === 'd0') { abrirMenu('audio'); return; }
    if (ctl.foco === 'barra') {
      if (k === 'izquierda' || k === 'derecha') saltoRacha(k === 'izquierda' ? -1 : 1);
      else if (k === 'ok') accionBoton('play');
      else if (k === 'abajo') { ctl.foco = 'botones'; pintarCtl(); }
      return;
    }
    var bs = botones();
    if (k === 'izquierda') { ctl.bi = Math.max(0, ctl.bi - 1); pintarCtl(); }
    else if (k === 'derecha') { ctl.bi = Math.min(bs.length - 1, ctl.bi + 1); pintarCtl(); }
    else if (k === 'arriba') { ctl.foco = 'barra'; pintarCtl(); }
    else if (k === 'ok' && bs[ctl.bi] && !bs[ctl.bi].no) accionBoton(bs[ctl.bi].id);
  }

  // ================================================================ YouTube (vídeos elegidos en el móvil)
  // Reproductor oficial de YouTube (IFrame API) a pantalla completa. Probado en la LG (webOS 4, Chrome 53): 1080p.
  // Mando: OK/▶❚❚ pausa · ◀ ▶ 10 s atrás/adelante · ▲▼ muestra la barra · ATRÁS/■ sale a Inicio.
  // El reproductor no recibe nunca el foco: las teclas siguen llegando a la app.
  var yt = { volver: 'inicio', desde: 0, player: null, listo: false, cargando: false, pendiente: null, titulo: '', canal: '', tBarra: null, tFoco: null, id: '' };
  var YT_ERRORES = { '2': 'El enlace del vídeo no es válido', '5': 'Este vídeo no se puede reproducir en la tele',
                     '100': 'El vídeo no existe o es privado', '101': 'Este vídeo no se puede ver fuera de YouTube',
                     '150': 'Este vídeo no se puede ver fuera de YouTube', '152': 'YouTube no deja ver este vídeo aquí', '153': 'YouTube no deja ver este vídeo aquí' };

  function cargarApiYoutube() {
    if (yt.cargando || (window.YT && window.YT.Player)) return;
    yt.cargando = true;
    window.onYouTubeIframeAPIReady = function () { log('youtube · API lista'); crearPlayerYoutube(); };
    try {
      var s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = function () { yt.cargando = false; cerrarYoutube(); avisarBreve('No se pudo conectar con YouTube'); };
      (document.head || document.body).appendChild(s);
    } catch (e) { yt.cargando = false; }
  }
  function crearPlayerYoutube() {
    if (yt.player || !yt.pendiente) return;
    var id = yt.pendiente; yt.pendiente = null;
    yt.player = new window.YT.Player('ytPlayer', {
      width: 1280, height: 720, videoId: id,
      playerVars: { start: Math.floor(yt.desde || 0), autoplay: 1, controls: 0, disablekb: 1, cc_load_policy: 0, hl: 'es', fs: 0, rel: 0, iv_load_policy: 3, playsinline: 1, modestbranding: 1,
                    origin: location.protocol + '//' + location.host },
      events: {
        onReady: function () { yt.listo = true; protegerFocoYoutube(); quitarSubsYt(); try { yt.player.playVideo(); } catch (e) {} },
        onApiChange: function () { quitarSubsYt(); },
        onStateChange: function (e) {
          if (e.data === 1) {
            avisar(''); log('youtube · reproduciendo'); quitarSubsYt();
            // Vídeo llegado por enlace (sin título): lo da el propio reproductor.
            try { var vd = yt.player.getVideoData() || {}; if (!yt.titulo && vd.title) yt.titulo = vd.title; if (!yt.canal && vd.author) yt.canal = vd.author; } catch (x) {}
          }
          if (e.data === 3) avisar('Cargando…');
          if (e.data === 0) { log('youtube · terminado'); apuntarHistYt(yt.id, yt.titulo, yt.canal, 1e9, 1); yt.id = ''; if (!siguienteYt()) cerrarYoutube(); return; }
          pintarBarraYoutube(e.data !== 1);
          vigilarEstado();
        },
        onError: function (e) {
          log('youtube · error ' + e.data);
          cerrarYoutube();
          avisarBreve(YT_ERRORES[String(e.data)] || 'YouTube no pudo reproducir este vídeo');
        }
      }
    });
  }
  // Que el marco de YouTube no se quede con las teclas del mando.
  function protegerFocoYoutube() {
    var f = $('ytPlayer');
    if (f && f.setAttribute) { f.setAttribute('tabindex', '-1'); f.setAttribute('allow', 'autoplay; encrypted-media'); }
    clearInterval(yt.tFoco);
    yt.tFoco = setInterval(function () {
      if (pantalla !== 'youtube') { clearInterval(yt.tFoco); return; }
      var a = document.activeElement;
      if (a && a.tagName === 'IFRAME') { try { a.blur(); } catch (e) {} try { window.focus(); } catch (e) {} }
    }, 500);
  }

  // Subtítulos: apagados siempre (YouTube los enciende solo según el idioma). ▼ los enciende y apaga.
  function quitarSubsYt() { if (yt.subs) return; try { yt.player.unloadModule('captions'); } catch (e) {} try { yt.player.unloadModule('cc'); } catch (e) {} }
  function alternarSubsYt() {
    yt.subs = !yt.subs;
    try { if (yt.subs) { yt.player.loadModule('captions'); yt.player.setOption('captions', 'track', { languageCode: 'es' }); } else quitarSubsYt(); } catch (e) {}
    avisarBreve(yt.subs ? 'Subtítulos activados' : 'Subtítulos desactivados');
  }
  // Al terminar: el siguiente de la fila desde la que se eligió (como en YouTube), tras 6 s. OK = ya · ATRÁS = no.
  function siguienteYt() {
    var l = yt.lista, i = yt.pos + 1;
    if (!l || !l[i]) return false;
    var v = l[i], quedan = 6;
    yt.esperando = true;
    (function cuenta() {
      if (!yt.esperando) return;
      $('ytBarra').innerHTML = '<div class="ytSig"><div class="ytSigSup">A continuación · ' + quedan + ' s</div><div class="ytSigT">' + esc(v.titulo) + '</div>' +
        '<div class="ytSigC">' + esc(v.canal || '') + '</div><div class="ytAyuda2">OK ver ahora · ATRÁS cancelar</div></div>';
      mostrar($('ytBarra'), true);
      if (quedan-- <= 0) { yt.esperando = false; verYoutube(v.id, v.titulo, v.canal, { volver: yt.volver, lista: l, pos: i }); return; }
      yt.tSig = setTimeout(cuenta, 1000);
    })();
    return true;
  }
  function verYoutube(id, titulo, canal, op) {
    if (!/^[\w-]{11}$/.test(String(id || ''))) return;
    op = op || {};
    log('youtube · ver');
    yt.esperando = false; clearTimeout(yt.tSig);
    yt.lista = op.lista || null; yt.pos = op.pos || 0;
    if (pantalla === 'youtube') guardarPosYt();
    yt.volver = op.volver || (pantalla === 'ytb' || (pantalla === 'youtube' && yt.volver === 'ytb') ? 'ytb' : 'inicio');
    if (pantalla === 'ytb') cerrarYtb();
    // Por dónde ibas (si lo dejaste a medias): se retoma ahí.
    yt.desde = op.desde || posicionHistYt(id) || 0;
    if (pantalla === 'peli') salirVod();
    apartarVivo();
    mostrar($('guia'), false); mostrar($('barra'), false); mostrar($('bib'), false); mostrar($('serie'), false); mostrar($('ajustes'), false);
    mostrar($('emparejar'), false); mostrar($('buscar'), false); mostrar($('parrilla'), false); mostrar($('inicio'), false);
    ocultarTabs();
    pantalla = 'youtube';
    yt.titulo = String(titulo || ''); yt.canal = String(canal || ''); yt.id = id;
    mostrar($('yt'), true);
    avisar('Cargando…');
    pintarBarraYoutube(true);
    if (yt.player && yt.listo) { try { yt.player.loadVideoById({ videoId: id, startSeconds: Math.floor(yt.desde) }); } catch (e) {} protegerFocoYoutube(); }
    else { yt.pendiente = id; if (window.YT && window.YT.Player) crearPlayerYoutube(); else cargarApiYoutube(); }
    vigilarEstado();
  }
  function guardarPosYt() {
    var x = datosYoutube();
    if (yt.id && x.d) apuntarHistYt(yt.id, yt.titulo, yt.canal, x.t, x.d);
  }
  function pararYoutube() {
    if (pantalla !== 'youtube') return;
    yt.esperando = false; clearTimeout(yt.tSig);
    guardarPosYt();
    try { if (yt.player && yt.listo) yt.player.stopVideo(); } catch (e) {}
    clearInterval(yt.tFoco); clearTimeout(yt.tBarra);
    mostrar($('yt'), false); avisar('');
    pantalla = 'tv';
  }
  function cerrarYoutube() {
    if (pantalla !== 'youtube') return;
    yt.esperando = false; clearTimeout(yt.tSig);
    guardarPosYt();
    try { if (yt.player && yt.listo) yt.player.stopVideo(); } catch (e) {}
    clearInterval(yt.tFoco); clearTimeout(yt.tBarra);
    mostrar($('yt'), false);
    avisar('');
    if (yt.volver === 'ytb') abrirYtb(); else abrirInicio();
  }

  function datosYoutube() {
    var p = yt.player, t = 0, d = 0, pausa = true;
    try { if (p && yt.listo) { t = p.getCurrentTime() || 0; d = p.getDuration() || 0; pausa = p.getPlayerState() !== 1; } } catch (e) {}
    return { t: t, d: d, pausa: pausa };
  }
  // Barra de abajo con el título y el tiempo. Se queda fija en pausa; si no, se esconde a los 4 s.
  function pintarBarraYoutube(fija) {
    var x = datosYoutube(), pc = x.d ? Math.min(100, 100 * x.t / x.d) : 0;
    $('ytBarra').innerHTML = '<div class="ytTit">' + esc(yt.titulo || 'YouTube') + '</div>' +
      '<div class="ytSub">' + (yt.canal ? esc(yt.canal) + ' · ' : '') + (x.pausa ? '❚❚ En pausa' : '▶ Reproduciendo') + '</div>' +
      '<div class="ytLinea"><span>' + hhmm(x.t) + '</span><div class="ytPb"><div style="width:' + pc.toFixed(1) + '%"></div></div><span>' + (x.d ? hhmm(x.d) : '') + '</span></div>' +
      '<div class="ytAyuda">OK pausa · ◀ ▶ 10 s · ▼ subtítulos · ATRÁS salir</div>';
    mostrar($('ytBarra'), true);
    clearTimeout(yt.tBarra);
    if (!fija && !x.pausa) yt.tBarra = setTimeout(function () { mostrar($('ytBarra'), false); }, 4000);
  }

  function teclaYoutube(k) {
    var p = yt.player;
    if (yt.esperando) {
      if (k === 'ok') { yt.esperando = false; clearTimeout(yt.tSig); var v = yt.lista[yt.pos + 1]; verYoutube(v.id, v.titulo, v.canal, { volver: yt.volver, lista: yt.lista, pos: yt.pos + 1 }); }
      else if (k === 'atras' || k === 'stop') { yt.esperando = false; clearTimeout(yt.tSig); cerrarYoutube(); }
      return;
    }
    if (k === 'atras' || k === 'stop') { cerrarYoutube(); return; }
    if (k === 'abajo') { alternarSubsYt(); pintarBarraYoutube(false); return; }
    if (!p || !yt.listo) return;
    try {
      if (k === 'ok' || k === 'playpausa' || k === 'play' || k === 'pausa') {
        var enPausa = p.getPlayerState() !== 1;
        if (k === 'pausa' || (!enPausa && k !== 'play')) p.pauseVideo(); else p.playVideo();
      } else if (k === 'izquierda' || k === 'rew') p.seekTo(Math.max(0, p.getCurrentTime() - (k === 'rew' ? 30 : 10)), true);
      else if (k === 'derecha' || k === 'ff') p.seekTo(p.getCurrentTime() + (k === 'ff' ? 30 : 10), true);
    } catch (e) {}
    pintarBarraYoutube(false);
    vigilarEstado();
  }
  // ================================================================ pestaña YouTube en la tele (como la app de YouTube para teles)
  // Barra lateral (Buscar · Inicio · Suscripciones · Tú · volver a ElTerrónTV) y, a la derecha, filas de vídeos como en YouTube:
  // miniatura, foto del canal, título y «canal · visualizaciones · hace X». La fila elegida queda arriba; se ven ~2 filas.
  // Inicio: Buscado en el móvil · Seguir viendo · Tendencias en España · categorías.  Suscripciones/Tú: con tu cuenta (05e).
  // Las filas salen de la API oficial con la clave que manda el móvil (cifrada). Cuestan 1 unidad cada una y se guardan 2 h.
  var YT_CATS = [{ id: '', titulo: 'Tendencias en España' }, { id: '10', titulo: 'Música' }, { id: '17', titulo: 'Deportes' }, { id: '20', titulo: 'Videojuegos' },
                 { id: '24', titulo: 'Entretenimiento' }, { id: '23', titulo: 'Humor' }, { id: '25', titulo: 'Noticias' }, { id: '28', titulo: 'Ciencia y tecnología' }];
  var YT_CADUCA = 2 * 60 * 60 * 1000;
  var ytb = { sec: 'inicio', zona: 'cont', rail: 1, filas: [], f: 0, sel: [], datos: almacen.leer('ytFilas', { t: 0, c: {} }), cargando: false, error: '', busqueda: null,
              q: '', kx: 0, ky: 0, res: [], rsel: 0, buscando: false, bError: '' };
  var ytAvatar = almacen.leer('ytAvatar', {});   // canal → foto (se guarda: casi nunca cambia)
  var ytHist = almacen.leer('ytHist', []);      // [{ id, titulo, canal, t, d, ts }] · lo último visto primero

  function claveYt() { return almacen.leer('ytclave', ''); }
  function guardarClaveYt(k) {
    if (!/^AIza[\w-]{30,}$/.test(String(k || '')) || k === claveYt()) return;
    almacen.guardar('ytclave', k); log('youtube · clave recibida del móvil');
    ytb.datos = { t: 0, c: {} };
    if (pantalla === 'ytb') { cargarFilasYt(); construirFilasYt(); pintarYtb(); }
  }

  // ---- datos
  function videoDeApi(x) {
    var s = x.snippet || {}, l = s.localized || {}, c = x.contentDetails || {}, e = x.statistics || {};
    var m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(c.duration || '');
    return { id: x.id, titulo: l.title || s.title || '', canal: s.channelTitle || '', canalId: s.channelId || '', desc: String(l.description || s.description || '').slice(0, 260),
             fecha: s.publishedAt || '', vistas: +e.viewCount || 0, vivo: s.liveBroadcastContent === 'live',
             dur: m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0 };
  }
  function pedirYt(ruta, ok, ko) {
    var x = new XMLHttpRequest();
    x.open('GET', 'https://www.googleapis.com/youtube/v3/' + ruta + '&key=' + encodeURIComponent(claveYt()), true);
    x.timeout = 20000;
    x.onload = function () {
      var d = null; try { d = JSON.parse(x.responseText); } catch (e) {}
      if (x.status === 200 && d && !d.error) ok(d); else ko(d && d.error ? ((d.error.errors && d.error.errors[0] && d.error.errors[0].reason) || d.error.status || 'error') : 'HTTP ' + x.status);
    };
    x.onerror = x.ontimeout = function () { ko('red'); };
    x.send();
  }
  function cargarFilasYt(forzar) {
    if (!claveYt() || ytb.cargando) return;
    if (!forzar && ahora() - ytb.datos.t < YT_CADUCA && ytb.datos.c[''] && ytb.datos.c[''].length) return;
    ytb.cargando = true; ytb.error = '';
    var nuevos = {}, i = 0;
    (function sig() {
      if (i >= YT_CATS.length) {
        ytb.cargando = false;
        if (nuevos['']) { ytb.datos = { t: ahora(), c: nuevos }; almacen.guardar('ytFilas', ytb.datos); }
        log('youtube · filas cargadas=' + Object.keys(nuevos).length + (ytb.error ? ' · error ' + ytb.error : ''));
        if (pantalla === 'ytb') { construirFilasYt(); pintarYtb(); }
        return;
      }
      var cat = YT_CATS[i++];
      pedirYt('videos?part=snippet,contentDetails,statistics&chart=mostPopular&regionCode=ES&hl=es&maxResults=20' + (cat.id ? '&videoCategoryId=' + cat.id : ''),
        function (d) { var l = (d.items || []).map(videoDeApi).filter(function (v) { return v.id; }); if (l.length) nuevos[cat.id] = l; sig(); },
        function (err) { if (!cat.id) ytb.error = err; if (/quota|keyInvalid|API_KEY|forbidden|REFERRER/i.test(err)) i = YT_CATS.length; sig(); });
    })();
  }

  var YT_SECS = [
    { id: 'buscar', nombre: 'Buscar', ico: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>' },
    { id: 'inicio', nombre: 'Inicio', ico: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>' },
    { id: 'subs', nombre: 'Suscripciones', ico: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M6 4h12M10 10.5v6l5-3z"/>' },
    { id: 'tu', nombre: 'Tú', ico: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4.5-6.5 8-6.5s7 2 8 6.5"/>' },
    { id: 'salir', nombre: 'Volver a ElTerrónTV', ico: '<path d="M14 6l-6 6 6 6"/><path d="M8 12h12"/>' }];

  // ---- filas de cada sección
  function construirFilasYt() {
    var f = [], idAct = ytb.filas[ytb.f] && ytb.filas[ytb.f].id, i;
    if (ytb.sec === 'inicio') {
      if (ytb.busqueda && ytb.busqueda.l.length) f.push({ id: 'busq', titulo: 'Buscado en el móvil: «' + ytb.busqueda.q + '»', items: ytb.busqueda.l });
      if (ytHist.length) f.push({ id: 'hist', titulo: 'Seguir viendo', items: ytHist.slice(0, 20), seguir: true });
      if (sesionYt() && filaCuentaYt('subs')) f.push({ id: 'subsIni', titulo: 'Novedades de tus suscripciones', items: filaCuentaYt('subs').items });
      for (i = 0; i < YT_CATS.length; i++) { var l = sinShortsYt(ytb.datos.c[YT_CATS[i].id]); if (l.length) f.push({ id: 'c' + YT_CATS[i].id, titulo: YT_CATS[i].titulo, items: l }); }
    } else if (ytb.sec === 'subs' && ytb.canal) {
      // Página de un canal: sus vídeos (sin Shorts), del más nuevo al más viejo, de 4 en 4.
      var vc = ytb.canal.videos || [];
      for (i = 0; i < vc.length; i += 4) f.push({ id: 'v' + i, titulo: i ? '' : 'Vídeos', items: vc.slice(i, i + 4), rejilla: true });
    } else if (ytb.sec === 'subs' && sesionYt()) {
      // Como la página de Suscripciones: arriba tus canales (foto redonda) y debajo lo más reciente, de 4 en 4.
      var cs = ytc.datos.canales || [];
      if (cs.length) f.push({ id: 'canales', titulo: 'Tus canales · ' + cs.length, items: cs, canales: true });
      var sub = filaCuentaYt('subs') ? filaCuentaYt('subs').items : [];
      for (i = 0; i < sub.length; i += 4) f.push({ id: 'g' + i, titulo: i ? '' : 'Lo más reciente', items: sub.slice(i, i + 4), rejilla: true });
    } else if (ytb.sec === 'tu') {
      if (ytHist.length) f.push({ id: 'hist', titulo: 'Seguir viendo', items: ytHist.slice(0, 20), seguir: true });
      if (sesionYt()) for (i = 0; i < ytc.datos.filas.length; i++) if (!/^subs/.test(ytc.datos.filas[i].id)) f.push(ytc.datos.filas[i]);
    }
    ytb.filas = f;
    ytb.f = 0; for (var j = 0; j < f.length; j++) if (f[j].id === idAct) ytb.f = j;
    for (var k = 0; k < f.length; k++) ytb.sel[k] = Math.max(0, Math.min(ytb.sel[k] || 0, f[k].items.length - 1));
    pedirAvataresYt();
  }
  // ---- canales
  function canalRedondoYt(c, sel, x) {
    var foto = c.foto || ytAvatar[c.canalId];
    return '<div class="ybCanal' + (sel ? ' sel' : '') + '" style="left:' + x + 'px">' +
      (foto ? '<img src="' + esc(foto) + '" onerror="this.style.visibility=\'hidden\'">' : '<div class="letra">' + esc(String(c.nombre || '?').charAt(0).toUpperCase()) + '</div>') +
      '<div class="ybCanalN">' + esc(c.nombre) + '</div></div>';
  }
  function cifraSubs(n) {
    n = +n || 0;
    var t = n >= 1e6 ? (Math.round(n / 1e5) / 10) + ' M' : n >= 1e3 ? (n >= 1e4 ? Math.round(n / 1e3) : Math.round(n / 100) / 10) + ' K' : String(n);
    return t.replace('.', ',') + ' de suscriptores';
  }
  function cabeceraCanalYt(c) {
    var foto = c.foto || ytAvatar[c.canalId];
    return (c.banner ? '<div id="ybBanner"><img src="' + esc(c.banner) + '" onerror="this.parentNode.style.display=\'none\'"></div>' : '') +
      '<div id="ybCanalCab"' + (c.banner ? '' : ' style="top:4px"') + '>' +
      (foto ? '<img class="ybCanalFoto" src="' + esc(foto) + '">' : '<div class="ybCanalFoto letra">' + esc(String(c.nombre || '?').charAt(0).toUpperCase()) + '</div>') +
      '<div class="ybCanalT">' + esc(c.nombre) + '</div>' +
      '<div class="ybCanalD">' + [c.handle || '', c.subs ? cifraSubs(c.subs) : '', c.nvid ? c.nvid + ' vídeos' : ''].filter(Boolean).map(esc).join(' · ') + '</div></div>';
  }
  // Abre la página de un canal: datos (portada, suscriptores) + sus últimos 48 vídeos. ~3 unidades; se guarda 2 h.
  function abrirCanalYt(c) {
    ytb.volverCanal = { f: ytb.f, sel: ytb.sel.slice() };
    var guardado = ytb.cacheCanal && ytb.cacheCanal[c.canalId];
    ytb.canal = guardado && ahora() - guardado.t < YT_CADUCA ? guardado : { canalId: c.canalId, nombre: c.nombre, foto: c.foto, cargando: true, videos: [] };
    ytb.f = 0; ytb.sel = [];
    construirFilasYt(); pintarYtb();
    if (!ytb.canal.cargando) return;
    var C = ytb.canal;
    function listo() {
      C.cargando = false; C.t = ahora();
      ytb.cacheCanal = ytb.cacheCanal || {}; ytb.cacheCanal[C.canalId] = C;
      if (ytb.canal === C && pantalla === 'ytb') { construirFilasYt(); pintarYtb(); }
    }
    pedirYt('channels?part=snippet,statistics,contentDetails,brandingSettings&hl=es&id=' + C.canalId, function (d) {
      var x = (d.items || [])[0]; if (!x) { listo(); return; }
      var sn = x.snippet || {}, st = x.statistics || {}, b = x.brandingSettings && x.brandingSettings.image && x.brandingSettings.image.bannerExternalUrl;
      C.handle = sn.customUrl || ''; C.subs = st.hiddenSubscriberCount ? 0 : st.subscriberCount; C.nvid = st.videoCount;
      if (b) C.banner = b + '=w1140-fcrop64=1,00005a57ffffa5a8-k-c0xffffffff-no-nd-rj';
      var up = x.contentDetails && x.contentDetails.relatedPlaylists && x.contentDetails.relatedPlaylists.uploads;
      if (ytb.canal === C && pantalla === 'ytb') pintarYtb();
      if (!up) { listo(); return; }
      var base = up.slice(2);
      function ids(p) { return (p.items || []).map(function (i) { return i.contentDetails && i.contentDetails.videoId; }).filter(Boolean); }
      function detallesCanal(l, cb) {
        if (!l.length) { cb([]); return; }
        pedirYt('videos?part=snippet,contentDetails,statistics&hl=es&id=' + l.slice(0, 50).join(','), function (v) {
          var por = {}; (v.items || []).forEach(function (i) { por[i.id] = videoDeApi(i); });
          cb(l.map(function (i) { return por[i]; }).filter(Boolean));
        }, function () { cb([]); });
      }
      pedirYt('playlistItems?part=contentDetails&maxResults=48&playlistId=UULF' + base, function (p) {
        detallesCanal(ids(p), function (l) { C.videos = sinShortsYt(l); listo(); });
      }, function () {   // canal sin lista de vídeos aparte: todo lo subido
        pedirYt('playlistItems?part=contentDetails&maxResults=48&playlistId=' + up, function (p) {
          detallesCanal(ids(p), function (l) { C.videos = sinShortsYt(l); listo(); });
        }, function () { listo(); });
      });
    }, function () { listo(); });
  }
  function cerrarCanalYt() {
    ytb.canal = null; construirFilasYt();
    if (ytb.volverCanal) { ytb.f = Math.min(ytb.volverCanal.f, ytb.filas.length - 1); ytb.sel = ytb.volverCanal.sel; }
    pintarYtb();
  }

  // Sin Shorts: en las listas de canal se usa la lista de «solo vídeos» de YouTube; donde no hay (tendencias, búsquedas,
  // «Me gusta»…) se quitan los de 1 minuto o menos (casi siempre Shorts).
  function sinShortsYt(l) { return (l || []).filter(function (v) { return v.vivo || !v.dur || v.dur > 60; }); }
  function filaCuentaYt(id) { var l = ytc.datos.filas || []; for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
  function irSeccionYt(id) {
    if (ytb.sec === id) return;
    ytb.sec = id; ytb.f = 0; ytb.sel = []; ytb.canal = null;
    construirFilasYt(); pintarYtb();
  }

  // ---- pantalla
  function abrirYtb() {
    apartarVivo();
    mostrar($('guia'), false); mostrar($('barra'), false); mostrar($('bib'), false); mostrar($('serie'), false); mostrar($('inicio'), false);
    pantalla = 'ytb';
    ocultarTabs();                         // pantalla completa, como la app de YouTube (se vuelve con «Volver a ElTerrónTV» o ATRÁS)
    if (!ytb.filas.length) ytb.zona = 'cont';
    construirFilasYt();
    mostrar($('ytb'), true);
    pintarYtb();
    cargarFilasYt();
    cargarCuentaYt();
  }
  function cerrarYtb() { mostrar($('ytb'), false); }
  function salirYtb() { cerrarYtb(); irATab('inicio'); }

  function cifraVistas(n) {
    if (!n) return '';
    if (n >= 1e9) return (n / 1e9).toFixed(1).replace('.', ',').replace(',0', '') + ' mil M visualizaciones';
    if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace('.', ',').replace(',0', '') + ' M visualizaciones';
    if (n >= 1e3) return Math.round(n / 1e3) + ' mil visualizaciones';
    return n + ' visualizaciones';
  }
  function haceYt(f) {
    var d = (ahora() - new Date(f).getTime()) / 86400000; if (!(d >= 0)) return '';
    return d < 1 ? 'hoy' : d < 2 ? 'ayer' : d < 30 ? 'hace ' + Math.floor(d) + ' días' : d < 365 ? 'hace ' + Math.floor(d / 30) + (d < 60 ? ' mes' : ' meses') : 'hace ' + Math.floor(d / 365) + (d < 730 ? ' año' : ' años');
  }
  function miniYt(id) { return 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg'; }

  function avatarYt(v, cls) {
    var u = v.canalId && ytAvatar[v.canalId];
    return u ? '<img class="' + cls + '" src="' + esc(u) + '" onerror="this.style.visibility=\'hidden\'">'
             : '<div class="' + cls + ' letra">' + esc(String(v.canal || '?').charAt(0).toUpperCase()) + '</div>';
  }
  // Fotos de los canales que se ven (1 unidad por cada 50 canales; se guardan).
  function pedirAvataresYt() {
    if (!claveYt() || ytb.pidiendoAv) return;
    var faltan = {}, n = 0;
    ytb.filas.forEach(function (fl) { fl.items.forEach(function (v) { if (v.canalId && !ytAvatar[v.canalId] && !faltan[v.canalId] && n < 50) { faltan[v.canalId] = 1; n++; } }); });
    (ytb.res || []).forEach(function (v) { if (v.canalId && !ytAvatar[v.canalId] && !faltan[v.canalId] && n < 50) { faltan[v.canalId] = 1; n++; } });
    if (!n) return;
    ytb.pidiendoAv = true;
    pedirYt('channels?part=snippet&maxResults=50&id=' + Object.keys(faltan).join(','), function (d) {
      ytb.pidiendoAv = false;
      (d.items || []).forEach(function (c) { var t = c.snippet && c.snippet.thumbnails; var u = t && ((t['default'] || t.medium || {}).url); if (u) ytAvatar[c.id] = u; });
      for (var k in faltan) if (!ytAvatar[k]) ytAvatar[k] = '';   // sin foto: no se vuelve a pedir
      var ks = Object.keys(ytAvatar); if (ks.length > 600) ks.slice(0, ks.length - 600).forEach(function (x) { delete ytAvatar[x]; });
      almacen.guardar('ytAvatar', ytAvatar);
      if (pantalla === 'ytb') pintarYtb();
    }, function () { ytb.pidiendoAv = false; });
  }

  function tarjetaYt(v, sel, x, fila, ancho) {
    var pc = fila && fila.seguir && v.d ? Math.min(100, 100 * v.t / v.d) : 0, alto = Math.round(ancho * 9 / 16);
    var meta = [v.vistas ? cifraVistas(v.vistas).replace(' visualizaciones', ' visualiz.') : '', v.fecha ? haceYt(v.fecha) : ''].filter(Boolean).join(' · ');
    return '<div class="ybCard' + (sel ? ' sel' : '') + '" style="left:' + x + 'px;width:' + ancho + 'px">' +
      '<div class="ybMini" style="width:' + ancho + 'px;height:' + alto + 'px"><img src="' + esc(miniYt(v.id)) + '" onerror="this.style.visibility=\'hidden\'">' +
      (v.vivo ? '<span class="ybDur vivo">EN DIRECTO</span>' : v.dur ? '<span class="ybDur">' + hhmm(v.dur) + '</span>' : '') +
      (pc ? '<div class="pb"><div style="width:' + pc.toFixed(0) + '%"></div></div>' : '') + '</div>' +
      '<div class="ybTxt" style="top:' + (alto + 12) + 'px">' + avatarYt(v, 'ybAv') +
      '<div class="ybT">' + esc(v.titulo) + '</div><div class="ybC">' + esc(v.canal) + (meta ? '<br>' + meta : '') + '</div></div></div>';
  }
  function pintarRailYt() {
    var h = '<div id="ybMarca"><span class="ybLogo"><i></i></span><b>YouTube</b></div>';
    for (var i = 0; i < YT_SECS.length; i++) {
      var x = YT_SECS[i], act = x.id === ytb.sec, sel = ytb.zona === 'rail' && i === ytb.rail;
      h += '<div class="ybRi' + (act ? ' act' : '') + (sel ? ' sel' : '') + (x.id === 'salir' ? ' salir' : '') + '"><svg viewBox="0 0 24 24">' + x.ico + '</svg><span>' + esc(x.nombre) + '</span></div>';
    }
    $('ybRail').innerHTML = h;
    var el = $('ytb'); el.className = (el.className.indexOf('oculto') >= 0 ? 'oculto ' : '') + (ytb.zona === 'rail' ? 'railAbierto' : '');
  }
  function pintarYtb() {
    pintarRailYt();
    var nombre = { buscar: 'Buscar', inicio: 'Inicio', subs: 'Suscripciones', tu: 'Tú' }[ytb.sec];
    if (ytb.canal) nombre = 'Suscripciones › ' + ytb.canal.nombre;
    $('ybCab').innerHTML = esc(nombre) + '<span id="ybReloj">' + horaDe(ahora()) + '</span>';
    if (ytb.sec === 'buscar') { pintarBuscarYt(); return; }
    var F = ytb.filas, h = '';
    if (!claveYt() && !clienteYt()) {
      $('ybCont').innerHTML = '<div class="ybPanel"><div class="ybPT">Falta un paso</div><div class="ybPD">Abre la pestaña <b>YouTube</b> en el mando del móvil (con la clave ya puesta). La tele la recibirá sola, cifrada.</div></div>';
      return;
    }
    if ((ytb.sec === 'subs' || ytb.sec === 'tu') && !sesionYt() && !(ytb.sec === 'tu' && F.length)) {
      $('ybCont').innerHTML = panelLoginYt(); return;
    }
    if (!F.length && !ytb.canal) {
      var cargando = ytb.sec === 'inicio' ? ytb.cargando : ytc.cargando;
      $('ybCont').innerHTML = '<div class="ybPanel"><div class="ybPT">' + (cargando ? 'Cargando vídeos…' : 'No hay vídeos') + '</div>' +
        (ytb.error && ytb.sec === 'inicio' ? '<div class="ybPD">' + esc(errorYtTexto(ytb.error)) + '</div>' : '') + '</div>';
      return;
    }
    ytb.f = Math.max(0, Math.min(ytb.f, F.length - 1));
    var ANCHO = 262, PASO = 282, ALTO_FILA = 312, y = 0;
    if (ytb.canal && ytb.f === 0) { h += cabeceraCanalYt(ytb.canal); y = ytb.canal.banner ? 236 : 112; }
    // La fila elegida, arriba; la de antes asoma por encima si es de la rejilla de Suscripciones.
    for (var r = ytb.f; r < Math.min(F.length, ytb.f + 3); r++) {
      var fila = F[r], s = ytb.sel[r] || 0, n = fila.items.length, foco = r === ytb.f && ytb.zona === 'cont', i;
      h += '<div class="ybFila' + (foco ? ' foco' : '') + '" style="top:' + y + 'px">' + (fila.titulo ? '<div class="ybFT">' + esc(fila.titulo) + '</div>' : '');
      if (fila.canales) {
        var dc = Math.max(0, Math.min(s - 3, n - 8));
        for (i = dc; i < Math.min(n, dc + 9); i++) h += canalRedondoYt(fila.items[i], foco && i === s, (i - dc) * 142);
        h += '</div>'; y += 200; continue;
      }
      var desde = fila.rejilla ? 0 : Math.max(0, Math.min(s - 1, n - 4));
      for (i = desde; i < Math.min(n, desde + 5); i++) h += tarjetaYt(fila.items[i], foco && i === s, (i - desde) * PASO, fila, ANCHO);
      h += '</div>';
      y += fila.titulo || fila.rejilla && r === ytb.f ? ALTO_FILA : ALTO_FILA - 34;
    }
    if (ytb.canal && ytb.canal.cargando && !F.length) h += '<div class="ybPanel" style="top:250px"><div class="ybPD">Cargando los vídeos del canal…</div></div>';
    $('ybCont').innerHTML = h;
  }

  // ---- buscar en la tele: teclado a la izquierda, resultados a la derecha (100 unidades por búsqueda: solo al pulsar «Buscar»)
  var YT_TECLAS = ['abcdefg', 'hijklmn', 'ñopqrst', 'uvwxyz\'', '1234567', '890-.,?'];
  function teclaEnYt(x, y) {
    if (y < YT_TECLAS.length) return YT_TECLAS[y].charAt(x);
    return x < 2 ? 'ESPACIO' : x < 4 ? 'BORRAR' : 'BUSCAR';
  }
  function pintarBuscarYt() {
    var h = '<div id="ybQ"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/></svg>' + (ytb.q ? esc(ytb.q) : '<span class="gris">Buscar en YouTube</span>') + '<i class="cursor"></i></div><div id="ybTec">';
    for (var y = 0; y <= YT_TECLAS.length; y++) {
      for (var x = 0; x < 7; x++) {
        var t = teclaEnYt(x, y), sel = ytb.zona === 'cont' && ytb.bz !== 'res' && ytb.kx === x && ytb.ky === y;
        if (y === YT_TECLAS.length) {
          if (x === 0 || x === 2 || x === 4) {
            var anchoT = x === 4 ? 3 : 2, etq = { ESPACIO: 'Espacio', BORRAR: 'Borrar', BUSCAR: 'Buscar' }[t];
            sel = ytb.zona === 'cont' && ytb.bz !== 'res' && ytb.ky === y && teclaEnYt(ytb.kx, y) === t;
            h += '<div class="ybK ancha' + (t === 'BUSCAR' ? ' pri' : '') + (sel ? ' sel' : '') + '" style="left:' + (x * 58) + 'px;top:' + (y * 58) + 'px;width:' + (anchoT * 58 - 6) + 'px">' + etq + '</div>';
          }
          continue;
        }
        h += '<div class="ybK' + (sel ? ' sel' : '') + '" style="left:' + (x * 58) + 'px;top:' + (y * 58) + 'px">' + esc(t) + '</div>';
      }
    }
    h += '</div><div id="ybRes">';
    var l = ytb.res && ytb.res.length ? ytb.res : (ytb.busqueda && ytb.busqueda.l) || [];
    if (ytb.buscando) h += '<div class="ybPD">Buscando…</div>';
    else if (ytb.bError) h += '<div class="ybPD">' + esc(ytb.bError) + '</div>';
    else if (!l.length) h += '<div class="ybPD">Escribe con el teclado y pulsa <b>Buscar</b>. También puedes buscar desde el mando del móvil: lo que busques allí aparece aquí.</div>';
    else {
      if (!(ytb.res && ytb.res.length)) h += '<div class="ybFT">Buscado en el móvil: «' + esc(ytb.busqueda.q) + '»</div>';
      var filaR = Math.floor(ytb.rsel / 3), desdeF = Math.max(0, filaR - 1);
      for (var i = desdeF * 3; i < Math.min(l.length, desdeF * 3 + 9); i++) {
        var fy = Math.floor(i / 3) - desdeF;
        h += '<div class="ybRf" style="top:' + (fy * 232 + (ytb.res && ytb.res.length ? 0 : 40)) + 'px">' + tarjetaYt(l[i], ytb.zona === 'cont' && ytb.bz === 'res' && i === ytb.rsel, (i % 3) * 226, null, 210) + '</div>';
      }
    }
    h += '</div>';
    $('ybCont').innerHTML = h;
  }
  function listaBuscarYt() { return ytb.res && ytb.res.length ? ytb.res : (ytb.busqueda && ytb.busqueda.l) || []; }
  function buscarEnTeleYt() {
    var q = ytb.q.replace(/^\s+|\s+$/g, ''); if (!q || !claveYt()) return;
    ytb.buscando = true; ytb.bError = ''; ytb.res = []; pintarYtb();
    log('youtube · búsqueda en la tele');
    pedirYt('search?part=snippet&type=video&maxResults=24&regionCode=ES&relevanceLanguage=es&q=' + encodeURIComponent(q), function (d) {
      var ids = (d.items || []).map(function (x) { return x.id && x.id.videoId; }).filter(Boolean);
      if (!ids.length) { ytb.buscando = false; ytb.bError = 'Sin resultados para «' + q + '».'; pintarYtb(); return; }
      pedirYt('videos?part=snippet,contentDetails,statistics&hl=es&id=' + ids.join(','), function (v) {
        var por = {}; (v.items || []).forEach(function (x) { por[x.id] = videoDeApi(x); });
        ytb.res = sinShortsYt(ids.map(function (i) { return por[i]; }).filter(Boolean));
        if (!ytb.res.length) { ytb.buscando = false; ytb.bError = 'Sin resultados para «' + q + '».'; pintarYtb(); return; }
        ytb.buscando = false; ytb.bz = 'res'; ytb.rsel = 0; pedirAvataresYt(); pintarYtb();
      }, function (e) { ytb.buscando = false; ytb.bError = errorYtTexto(e); pintarYtb(); });
    }, function (e) { ytb.buscando = false; ytb.bError = errorYtTexto(e); pintarYtb(); });
  }
  function teclaBuscarYt(k) {
    if (ytb.bz === 'res') {
      var l = listaBuscarYt(), n = l.length, s = ytb.rsel;
      if (k === 'izquierda') { if (s % 3 === 0) ytb.bz = 'tec'; else ytb.rsel--; }
      else if (k === 'derecha') { if (s % 3 < 2 && s < n - 1) ytb.rsel++; }
      else if (k === 'arriba') { if (s >= 3) ytb.rsel -= 3; }
      else if (k === 'abajo') { if (s + 3 < n) ytb.rsel += 3; else if (Math.floor(s / 3) < Math.floor((n - 1) / 3)) ytb.rsel = n - 1; }
      else if (k === 'ok' && l[s]) { cerrarYtb(); verYoutube(l[s].id, l[s].titulo, l[s].canal, { volver: 'ytb', lista: l, pos: s }); return; }
      else if (k === 'atras') ytb.bz = 'tec';
      pintarYtb(); return;
    }
    var filas = YT_TECLAS.length + 1, t;
    if (k === 'izquierda') { if (ytb.kx === 0) { ytb.zona = 'rail'; ytb.rail = 0; } else ytb.kx = ytb.ky === YT_TECLAS.length ? (ytb.kx >= 4 ? 2 : 0) : ytb.kx - 1; }
    else if (k === 'derecha') { if (ytb.ky === YT_TECLAS.length) { if (ytb.kx < 4) ytb.kx = ytb.kx < 2 ? 2 : 4; else if (listaBuscarYt().length) ytb.bz = 'res'; } else if (ytb.kx < 6) ytb.kx++; else if (listaBuscarYt().length) { ytb.bz = 'res'; ytb.rsel = 0; } }
    else if (k === 'arriba') { if (ytb.ky > 0) ytb.ky--; }
    else if (k === 'abajo') { if (ytb.ky < filas - 1) ytb.ky++; }
    else if (k === 'ok') {
      t = teclaEnYt(ytb.kx, ytb.ky);
      if (t === 'ESPACIO') ytb.q += ' '; else if (t === 'BORRAR') ytb.q = ytb.q.slice(0, -1); else if (t === 'BUSCAR') { buscarEnTeleYt(); return; } else ytb.q = (ytb.q + t).slice(0, 60);
    }
    else if (k === 'atras') { if (ytb.q) ytb.q = ytb.q.slice(0, -1); else { ytb.zona = 'rail'; ytb.rail = 0; } }
    pintarYtb();
  }

  function errorYtTexto(e) {
    if (/quota/i.test(e)) return 'Se ha acabado el cupo de YouTube de hoy. Se renueva cada día a las 9:00.';
    if (/REFERRER|forbidden/i.test(e)) return 'La clave no acepta peticiones desde la tele: revisa la restricción de «Sitios web» en Google Cloud.';
    if (/keyInvalid|API_KEY/i.test(e)) return 'La clave de YouTube no es válida: cámbiala en el mando del móvil.';
    if (e === 'red') return 'YouTube no contesta. ¿Hay Internet?';
    return 'YouTube no ha contestado (' + e + ').';
  }
  function teclaYtb(k) {
    // Barra lateral
    if (ytb.zona === 'rail') {
      if (k === 'arriba') { if (ytb.rail > 0) ytb.rail--; }
      else if (k === 'abajo') { if (ytb.rail < YT_SECS.length - 1) ytb.rail++; }
      else if (k === 'derecha' || k === 'ok') { if (YT_SECS[ytb.rail].id === 'salir') { salirYtb(); return; } ytb.zona = 'cont'; ytb.bz = 'tec'; }
      else if (k === 'atras') { salirYtb(); return; }
      if (YT_SECS[ytb.rail].id !== 'salir') irSeccionYt(YT_SECS[ytb.rail].id);
      pintarYtb(); return;
    }
    if (ytb.sec === 'buscar') { teclaBuscarYt(k); return; }
    var F = ytb.filas;
    if (k === 'atras' && ytb.canal && ytb.f === 0) { cerrarCanalYt(); return; }
    if (k === 'atras') { if (ytb.f > 0) { ytb.f = 0; } else { ytb.zona = 'rail'; ytb.rail = indiceSecYt(); } pintarYtb(); return; }
    if ((ytb.sec === 'subs' || ytb.sec === 'tu') && !sesionYt() && !(ytb.sec === 'tu' && F.length)) {
      if (k === 'ok' && (!ytc.login || ytc.login.estado === 'error')) empezarLoginYt();
      else if (k === 'izquierda') { ytb.zona = 'rail'; ytb.rail = indiceSecYt(); pintarYtb(); }
      return;
    }
    if (!F.length) { if (k === 'izquierda') { ytb.zona = 'rail'; ytb.rail = indiceSecYt(); pintarYtb(); } return; }
    var n = F[ytb.f].items.length, s = ytb.sel[ytb.f] || 0;
    if (k === 'arriba') { if (ytb.f > 0) { ytb.f--; if (F[ytb.f].rejilla) ytb.sel[ytb.f] = Math.min(s, F[ytb.f].items.length - 1); } }
    else if (k === 'abajo') { if (ytb.f < F.length - 1) { ytb.f++; if (F[ytb.f].rejilla) ytb.sel[ytb.f] = Math.min(s, F[ytb.f].items.length - 1); } }
    else if (k === 'izquierda') { if (s > 0) ytb.sel[ytb.f] = s - 1; else { ytb.zona = 'rail'; ytb.rail = indiceSecYt(); } }
    else if (k === 'derecha') { if (s < n - 1) ytb.sel[ytb.f] = s + 1; }
    else if (k === 'ok') {
      var fila = F[ytb.f], v = fila.items[s];
      if (fila.canales) { if (v) abrirCanalYt(v); return; }
      if (v) {
        // Para «A continuación»: en la rejilla de Suscripciones sigue por toda la lista, no solo la fila de 4.
        var lista = fila.items, pos = s;
        if (fila.rejilla) { lista = []; var antes = 0; F.forEach(function (x, ix) { if (x.rejilla) { if (ix < ytb.f) antes += x.items.length; lista = lista.concat(x.items); } }); pos = antes + s; }
        cerrarYtb(); verYoutube(v.id, v.titulo, v.canal, { volver: 'ytb', desde: fila.seguir ? v.t : 0, d: v.dur || v.d, lista: lista, pos: pos });
      }
      return;
    }
    pintarYtb();
  }
  function indiceSecYt() { for (var i = 0; i < YT_SECS.length; i++) if (YT_SECS[i].id === ytb.sec) return i; return 1; }

  // ---- historial («Seguir viendo»): se guarda al salir del vídeo
  function apuntarHistYt(id, titulo, canal, t, d) {
    if (!id) return;
    ytHist = ytHist.filter(function (x) { return x.id !== id; });
    var terminado = d && t > d - 20;
    if (!terminado && t > 10) ytHist.unshift({ id: id, titulo: titulo, canal: canal, t: Math.floor(t), d: Math.floor(d || 0), dur: Math.floor(d || 0), ts: ahora() });
    ytHist = ytHist.slice(0, 30);
    almacen.guardar('ytHist', ytHist);
  }
  function posicionHistYt(id) { for (var i = 0; i < ytHist.length; i++) if (ytHist[i].id === id) return ytHist[i].t; return 0; }

  // ---- búsqueda hecha en el móvil: aparece como primera fila (no gasta cupo en la tele)
  function busquedaDesdeMovil(m) {
    var l = sinShortsYt((m.l || []).slice(0, 25).filter(function (v) { return v && /^[\w-]{11}$/.test(v.id); }).map(function (v) {
      return { id: v.id, titulo: String(v.titulo || ''), canal: String(v.canal || ''), dur: +v.dur || 0, vivo: !!v.vivo, fecha: String(v.fecha || ''), vistas: 0, desc: '' };
    }));
    ytb.busqueda = { q: String(m.q || '').slice(0, 60), l: l };
    ytb.res = []; ytb.bError = ''; ytb.rsel = 0;
    if (pantalla === 'ytb') { if (ytb.sec === 'inicio') { construirFilasYt(); ytb.f = 0; ytb.sel[0] = 0; } pintarYtb(); }
  }
  // ================================================================ YouTube: tu cuenta (suscripciones, «Me gusta», listas)
  // Inicio de sesión como en las apps de tele (OAuth «dispositivo»): la tele enseña un código, se escribe en google.com/device
  // desde el móvil y se acepta. Solo lectura (youtube.readonly). El cliente (ID y secreto) lo pega el usuario en el mando del
  // móvil y llega cifrado; el permiso queda guardado en la tele. Nada de esto va nunca al registro.
  // Google no da a otras apps el Inicio personalizado, el historial ni «Ver más tarde».
  var YT_SCOPE = 'https://www.googleapis.com/auth/youtube.readonly';
  var ytc = { login: null, tLogin: null, datos: almacen.leer('ytCuentaFilas', { t: 0, filas: [] }), cargando: false, error: '' };

  function clienteYt() { return almacen.leer('ytCliente', null); }            // { id, secreto }
  function tokenGuardadoYt() { return almacen.leer('ytToken', null); }        // { r: refresco, a: acceso, exp }
  function sesionYt() { return !!(tokenGuardadoYt() && tokenGuardadoYt().r); }
  function guardarClienteYt(id, secreto) {
    if (!/\.apps\.googleusercontent\.com$/.test(String(id || '')) || !/^[\w-]{10,}$/.test(String(secreto || ''))) return;
    var c = clienteYt(); if (c && c.id === id && c.secreto === secreto) return;
    almacen.guardar('ytCliente', { id: id, secreto: secreto }); log('youtube · cliente de cuenta recibido del móvil');
    if (pantalla === 'ytb') { construirFilasYt(); pintarYtb(); }
  }
  function cerrarSesionYt() {
    almacen.guardar('ytToken', null); ytc.datos = { t: 0, filas: [] }; almacen.guardar('ytCuentaFilas', ytc.datos);
    log('youtube · sesión cerrada');
    if (pantalla === 'ytb') { construirFilasYt(); pintarYtb(); }
  }

  function postGoogle(url, campos, ok, ko) {
    var x = new XMLHttpRequest(), b = [];
    for (var k in campos) b.push(encodeURIComponent(k) + '=' + encodeURIComponent(campos[k]));
    x.open('POST', url, true);
    x.setRequestHeader('Content-Type', 'application/x-www-form-urlencoded');
    x.timeout = 20000;
    x.onload = function () { var d = {}; try { d = JSON.parse(x.responseText); } catch (e) {} if (x.status === 200) ok(d); else ko(d.error || ('HTTP ' + x.status), d); };
    x.onerror = x.ontimeout = function () { ko('red', {}); };
    x.send(b.join('&'));
  }

  // ---- iniciar sesión: código en la tele (y en el móvil)
  function empezarLoginYt() {
    var c = clienteYt(); if (!c) return;
    clearTimeout(ytc.tLogin);
    ytc.login = { estado: 'pidiendo' }; pintarYtb();
    postGoogle('https://oauth2.googleapis.com/device/code', { client_id: c.id, scope: YT_SCOPE }, function (d) {
      ytc.login = { estado: 'codigo', codigo: d.user_code, url: d.verification_url || 'https://www.google.com/device', device: d.device_code,
                    fin: ahora() + (d.expires_in || 1800) * 1000, cada: Math.max(5, d.interval || 5) * 1000 };
      log('youtube · login: código mostrado');
      avisarMovilCodigoYt();
      pintarYtb();
      ytc.tLogin = setTimeout(sondearLoginYt, ytc.login.cada);
    }, function (e) { ytc.login = { estado: 'error', error: e }; log('youtube · login error ' + e); pintarYtb(); });
  }
  function sondearLoginYt() {
    var L = ytc.login, c = clienteYt(); if (!L || L.estado !== 'codigo' || !c) return;
    if (ahora() > L.fin) { ytc.login = { estado: 'error', error: 'expired_token' }; pintarYtb(); return; }
    postGoogle('https://oauth2.googleapis.com/token', { client_id: c.id, client_secret: c.secreto, device_code: L.device, grant_type: 'urn:ietf:params:oauth:grant-type:device_code' },
      function (d) {
        almacen.guardar('ytToken', { r: d.refresh_token, a: d.access_token, exp: ahora() + (d.expires_in || 3600) * 1000 });
        ytc.login = null; ytc.recien = true; log('youtube · sesión iniciada');
        avisarBreve('✓ Sesión iniciada en YouTube');
        ytc.datos = { t: 0, filas: [] }; cargarCuentaYt(); vigilarEstado();
        if (pantalla === 'ytb') { construirFilasYt(); pintarYtb(); }
      },
      function (e) {
        if (e === 'authorization_pending' || e === 'red') { ytc.tLogin = setTimeout(sondearLoginYt, L.cada); return; }
        if (e === 'slow_down') { L.cada += 5000; ytc.tLogin = setTimeout(sondearLoginYt, L.cada); return; }
        ytc.login = { estado: 'error', error: e }; log('youtube · login error ' + e); pintarYtb();
      });
  }
  function cancelarLoginYt() { clearTimeout(ytc.tLogin); ytc.login = null; }
  function textoLoginYt(e) {
    if (e === 'access_denied') return 'Has pulsado «Cancelar» en Google. Pulsa OK para intentarlo otra vez.';
    if (e === 'expired_token') return 'El código ha caducado. Pulsa OK para pedir otro.';
    if (/invalid_client|unauthorized_client/.test(e)) return 'Google no reconoce el cliente: revisa en el mando del móvil el ID y el secreto (tipo «TV y dispositivos de entrada limitada»).';
    if (e === 'red') return 'No hay conexión con Google. Pulsa OK para reintentar.';
    return 'Google ha contestado: ' + e + '. Pulsa OK para reintentar.';
  }

  // ---- token de acceso (dura 1 h; se renueva solo con el de refresco)
  function conTokenYt(ok, ko) {
    var t = tokenGuardadoYt(), c = clienteYt();
    if (!t || !t.r || !c) { ko('sin sesión'); return; }
    if (t.a && ahora() < t.exp - 60000) { ok(t.a); return; }
    postGoogle('https://oauth2.googleapis.com/token', { client_id: c.id, client_secret: c.secreto, refresh_token: t.r, grant_type: 'refresh_token' },
      function (d) { t.a = d.access_token; t.exp = ahora() + (d.expires_in || 3600) * 1000; almacen.guardar('ytToken', t); ok(t.a); },
      function (e) { if (e === 'invalid_grant') { log('youtube · permiso retirado'); cerrarSesionYt(); } ko(e); });
  }
  function pedirYtCuenta(ruta, ok, ko) {
    conTokenYt(function (a) {
      var x = new XMLHttpRequest();
      x.open('GET', 'https://www.googleapis.com/youtube/v3/' + ruta, true);
      x.setRequestHeader('Authorization', 'Bearer ' + a);
      x.timeout = 20000;
      x.onload = function () { var d = null; try { d = JSON.parse(x.responseText); } catch (e) {} if (x.status === 200 && d && !d.error) ok(d); else ko(d && d.error ? (d.error.status || 'error') : 'HTTP ' + x.status); };
      x.onerror = x.ontimeout = function () { ko('red'); };
      x.send();
    }, ko);
  }

  // ---- filas de la cuenta: Novedades de tus suscripciones · Tus «Me gusta» · tus listas (hasta 4)
  // Gasto aproximado: ~25 unidades cada 2 h (de 10.000 al día).
  function cargarCuentaYt(forzar) {
    if (!sesionYt() || ytc.cargando) return;
    if (!forzar && ahora() - ytc.datos.t < YT_CADUCA && ytc.datos.filas.length && ytc.datos.canales && ytc.datos.v === 2) return;   // datos de una versión anterior: se cargan ya
    ytc.cargando = true; ytc.error = '';
    var filas = [], pasos = [];
    function detalles(ids, cb) {   // datos completos (duración, vistas) en una sola petición
      if (!ids.length) { cb([]); return; }
      pedirYtCuenta('videos?part=snippet,contentDetails,statistics&hl=es&id=' + ids.slice(0, 50).join(','), function (d) {
        var por = {}; (d.items || []).forEach(function (x) { por[x.id] = videoDeApi(x); });
        cb(ids.map(function (i) { return por[i]; }).filter(Boolean));
      }, function () { cb([]); });
    }
    // Novedades de tus suscripciones: los 15 canales más relevantes, sus 5 últimos vídeos, juntos y por fecha.
    pasos.push(function (sig) {
      pedirYtCuenta('subscriptions?part=snippet&mine=true&maxResults=15&order=relevance', function (d) {
        var canales = (d.items || []).map(function (x) { return x.snippet && x.snippet.resourceId && x.snippet.resourceId.channelId; }).filter(Boolean);
        if (!canales.length) { sig(); return; }
        pedirYtCuenta('channels?part=contentDetails&id=' + canales.join(','), function (c) {
          var listas = (c.items || []).map(function (x) { return x.contentDetails && x.contentDetails.relatedPlaylists && x.contentDetails.relatedPlaylists.uploads; }).filter(Boolean);
          // Cada canal tiene una lista aparte solo con sus vídeos, sin Shorts (UULF…): se usa esa.
          var nuevos = [], j = 0;
          function porFecha(a, b) { return b.f < a.f ? -1 : b.f > a.f ? 1 : 0; }
          function meter(dest) { return function (p) { (p.items || []).forEach(function (x) { var cd = x.contentDetails || {}; if (cd.videoId) dest.push({ id: cd.videoId, f: cd.videoPublishedAt || '' }); }); }; }
          (function otra() {
            if (j >= listas.length) {
              nuevos.sort(porFecha);
              detalles(nuevos.slice(0, 25).map(function (x) { return x.id; }), function (l) {
                l = sinShortsYt(l);
                if (l.length) filas.push({ id: 'subs', titulo: 'Novedades de tus suscripciones', items: l });
                sig();
              });
              return;
            }
            var up = listas[j++], base = up.slice(2);
            pedirYtCuenta('playlistItems?part=contentDetails&maxResults=5&playlistId=UULF' + base, function (p) {
              meter(nuevos)(p); otra();
            }, function () {   // sin lista de vídeos aparte: todo lo subido
              pedirYtCuenta('playlistItems?part=contentDetails&maxResults=5&playlistId=' + up, function (p) { meter(nuevos)(p); otra(); }, function () { otra(); });
            });
          })();
        }, function () { sig(); });
      }, function (e) { ytc.error = e; sig(); });
    });
    // Tus canales: la lista entera (de 50 en 50, hasta 200), con su foto. 1 unidad por página.
    var canales = [];
    pasos.push(function (sig) {
      var pagina = '', vueltas = 0;
      (function otra() {
        pedirYtCuenta('subscriptions?part=snippet&mine=true&maxResults=50&order=relevance' + (pagina ? '&pageToken=' + pagina : ''), function (d) {
          (d.items || []).forEach(function (x) {
            var sn = x.snippet || {}, id = sn.resourceId && sn.resourceId.channelId, th = sn.thumbnails || {};
            var foto = (th.medium || th['default'] || {}).url || '';
            if (id) { canales.push({ canalId: id, nombre: sn.title || '', foto: foto }); if (foto) ytAvatar[id] = foto; }
          });
          pagina = d.nextPageToken || '';
          if (pagina && ++vueltas < 4) otra(); else { almacen.guardar('ytAvatar', ytAvatar); sig(); }
        }, function () { sig(); });
      })();
    });
    pasos.push(function (sig) {
      pedirYtCuenta('videos?part=snippet,contentDetails,statistics&hl=es&myRating=like&maxResults=25', function (d) {
        var l = sinShortsYt((d.items || []).map(videoDeApi)); if (l.length) filas.push({ id: 'likes', titulo: 'Tus «Me gusta»', items: l }); sig();
      }, function () { sig(); });
    });
    pasos.push(function (sig) {
      pedirYtCuenta('playlists?part=snippet,contentDetails&mine=true&maxResults=10', function (d) {
        var ls = (d.items || []).filter(function (x) { return x.contentDetails && x.contentDetails.itemCount > 0; }).slice(0, 4), j = 0;
        (function otra() {
          if (j >= ls.length) { sig(); return; }
          var pl = ls[j++];
          pedirYtCuenta('playlistItems?part=contentDetails&maxResults=25&playlistId=' + pl.id, function (p) {
            detalles((p.items || []).map(function (x) { return x.contentDetails && x.contentDetails.videoId; }).filter(Boolean), function (l) {
              l = sinShortsYt(l); if (l.length) filas.push({ id: 'pl' + pl.id, titulo: 'Tu lista: ' + ((pl.snippet && pl.snippet.title) || ''), items: l });
              otra();
            });
          }, function () { otra(); });
        })();
      }, function () { sig(); });
    });
    var i = 0;
    (function sig() {
      if (i < pasos.length) { pasos[i++](sig); return; }
      ytc.cargando = false;
      if (filas.length || !ytc.error) { ytc.datos = { t: ahora(), filas: filas, canales: canales, v: 2 }; almacen.guardar('ytCuentaFilas', ytc.datos); }
      log('youtube · cuenta: filas=' + filas.length + (ytc.error ? ' · error ' + ytc.error : ''));
      if (pantalla === 'ytb') {
        // Recién iniciada la sesión: a Suscripciones.
        if (ytc.recien && filas.length && ytb.sec !== 'subs') { ytb.sec = 'subs'; ytb.f = 0; ytb.sel = []; }
        construirFilasYt(); pintarYtb();
      }
      ytc.recien = false;
    })();
  }

  // ---- en la pantalla: panel de inicio de sesión (en Suscripciones y Tú, sin sesión)
  function panelLoginYt() {
    var L = ytc.login;
    if (!clienteYt()) return '<div class="ybPanel"><div class="ybPT">Conecta tu cuenta</div><div class="ybPD">Primero pega el ID de cliente y el secreto en el mando del móvil (pestaña YouTube → «Tu cuenta de YouTube en la tele»).</div></div>';
    if (L && L.estado === 'codigo') {
      var qr = ''; try { var q = qrcode(0, 'M'); q.addData(L.url); q.make(); qr = q.createSvgTag(5, 2); } catch (e) {}
      return '<div class="ybPanel"><div class="ybPT">Entra en ' + esc(L.url.replace(/^https?:\/\/(www\.)?/, '')) + '</div>' +
             '<div class="ybPD">Desde el móvil o el ordenador (o escanea el QR), escribe este código y acepta. Te lo he mandado también al mando del móvil.</div>' +
             '<div id="ybCodigo">' + esc(L.codigo) + '</div><div id="ybQR">' + qr + '</div></div>';
    }
    var t = L && L.estado === 'error' ? textoLoginYt(L.error) : L && L.estado === 'pidiendo' ? 'Pidiendo el código a Google…' :
            'Verás las novedades de tus suscripciones, tus «Me gusta» y tus listas. (Google no deja ver tu Inicio ni tu historial fuera de su app).';
    return '<div class="ybPanel"><div class="ybPT">Inicia sesión con tu cuenta</div><div class="ybPD">' + esc(t) + '</div>' +
           '<div class="ybBtn sel">Iniciar sesión</div></div>';
  }
  // El móvil también recibe el código, con un botón para abrir google.com/device.
  function avisarMovilCodigoYt() {
    var L = ytc.login; if (!L || !L.codigo) return;
    try { enviarAlMovil({ t: 'ytcodigo', codigo: L.codigo, url: L.url }); } catch (e) {}
  }
  // ─── pieza 06-buscar.js: motor de búsqueda (sin tildes, por palabras, con puntuación). Se une con las demás en salon.js (herramientas/construir.sh); no es un archivo suelto.
  // ================================================================ motor de búsqueda (lo usan la tele y el móvil)
  var SIN_TILDES = { 'á': 'a', 'à': 'a', 'ä': 'a', 'â': 'a', 'ã': 'a', 'é': 'e', 'è': 'e', 'ë': 'e', 'ê': 'e', 'í': 'i', 'ì': 'i', 'ï': 'i', 'î': 'i',
                     'ó': 'o', 'ò': 'o', 'ö': 'o', 'ô': 'o', 'õ': 'o', 'ú': 'u', 'ù': 'u', 'ü': 'u', 'û': 'u', 'ç': 'c', 'ñ': 'n' };
  // «El Camión (2021) – 4K» → «el camion 2021 4k»
  function normalizar(t) {
    t = String(t == null ? '' : t);
    if (t.normalize) { try { t = t.normalize('NFKC'); } catch (e) {} }   // letras de adorno → normales
    t = t.toLowerCase();
    t = t.replace(/[áàäâãéèëêíìïîóòöôõúùüûçñ]/g, function (c) { return SIN_TILDES[c]; });
    return t.replace(/[^a-z0-9]+/g, ' ').replace(/^\s+|\s+$/g, '');
  }
  // Puntuación de un nombre normalizado frente a lo buscado (menor = mejor; -1 = no coincide):
  //   0 empieza por lo buscado como palabra(s) completa(s) · 1 contiene todas las palabras completas
  //   2 empieza por esas letras · 3 todas las palabras empiezan alguna del título · 4 aparecen dentro de palabras
  function puntuar(nn, consulta, palabras) {
    for (var i = 0; i < palabras.length; i++) if (nn.indexOf(palabras[i]) < 0) return -1;
    var conEsp = ' ' + nn + ' ';
    if (nn.indexOf(consulta) === 0 && (nn.length === consulta.length || nn.charAt(consulta.length) === ' ')) return 0;
    var completas = true, inicios = true;
    for (var j = 0; j < palabras.length; j++) {
      if (conEsp.indexOf(' ' + palabras[j] + ' ') < 0) completas = false;
      if (conEsp.indexOf(' ' + palabras[j]) < 0) inicios = false;
    }
    if (completas) return 1;
    if (nn.indexOf(consulta) === 0) return 2;
    return inicios ? 3 : 4;
  }
  // indice: [{ tipo, nombre, nn (normalizado), nota, … }] → los mejores «max» de cada tipo.
  function buscarEnIndice(indice, texto, max) {
    var consulta = normalizar(texto), palabras = consulta ? consulta.split(' ') : [], res = [];
    if (consulta.replace(/ /g, '').length < 2) return { consulta: consulta, canales: [], pelis: [], series: [] };
    for (var i = 0; i < indice.length; i++) {
      var it = indice[i], p = puntuar(it.nn, consulta, palabras);
      if (p >= 0) res.push({ it: it, p: p });
    }
    res.sort(function (a, b) { return a.p - b.p || a.it.nn.length - b.it.nn.length || (b.it.nota || 0) - (a.it.nota || 0); });
    var r = { consulta: consulta, canales: [], pelis: [], series: [] }, cupo = max || 30;
    for (var j = 0; j < res.length; j++) {
      var x = res[j].it, l = x.tipo === 'canal' ? r.canales : (x.tipo === 'serie' ? r.series : r.pelis);
      if (l.length < cupo) l.push(x);
    }
    return r;
  }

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
  function cerrarBuscar() { mostrar($('buscar'), false); abrirInicio(); }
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

  // ─── pieza 07-enlace.js: enlace con el móvil (mensajería MQTT por WebSocket seguro + cifrado AES-GCM). Se une con las demás en salon.js (herramientas/construir.sh); no es un archivo suelto.
  // ================================================================ enlace con el móvil: piezas básicas
  // El móvil y la tele se encuentran en un servidor público de mensajería (MQTT sobre wss).
  // Todo lo que viaja va cifrado con una clave que solo tienen la tele y el móvil (nunca pasa por el servidor).
  var SERVIDORES_MENSAJERIA = [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://test.mosquitto.org:8081/',
    'wss://broker.hivemq.com:8884/mqtt'
  ];

  // ---- texto ⇄ bytes (UTF-8)
  function aBytes(t) {
    if (window.TextEncoder) return new TextEncoder().encode(t);
    var s = unescape(encodeURIComponent(t)), b = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return b;
  }
  function deBytes(b) {
    if (window.TextDecoder) return new TextDecoder('utf-8').decode(b);
    var s = ''; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return decodeURIComponent(escape(s));
  }
  function unir(a, b) { var r = new Uint8Array(a.length + b.length); r.set(a, 0); r.set(b, a.length); return r; }
  function azar(n) { var b = new Uint8Array(n); window.crypto.getRandomValues(b); return b; }
  function aHex(b) { var s = ''; for (var i = 0; i < b.length; i++) s += (b[i] < 16 ? '0' : '') + b[i].toString(16); return s; }
  function b64url(b) { var s = ''; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function deB64url(t) { var s = atob(t.replace(/-/g, '+').replace(/_/g, '/')), b = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; }

  // ---- cliente MQTT 3.1.1 mínimo sobre WebSocket
  function Mensajeria(url, op) {
    var self = this;
    this.url = url; this.op = op || {}; this.abierto = false; this.buf = new Uint8Array(0); this.pid = 1;
    try { this.ws = new WebSocket(url, ['mqtt']); } catch (e) { setTimeout(function () { self._estado('error', 'websocket: ' + e.message); }, 0); return; }
    this.ws.binaryType = 'arraybuffer';
    this.ws.onopen = function () {
      var id = 'et' + aHex(azar(6));
      var cuerpo = unir(unir(Mensajeria.cad('MQTT'), new Uint8Array([4, 2, 0, 60])), Mensajeria.cad(id));
      self._enviar(0x10, cuerpo);
    };
    this.ws.onmessage = function (ev) { self.buf = unir(self.buf, new Uint8Array(ev.data)); self._leer(); };
    this.ws.onerror = function () { self._estado('error', 'websocket'); };
    this.ws.onclose = function () { clearInterval(self.ping); var era = self.abierto; self.abierto = false; self._estado('cerrado', era ? 'cerrado' : 'no conectó'); };
  }
  Mensajeria.cad = function (t) { var b = aBytes(t); return unir(new Uint8Array([b.length >> 8, b.length & 255]), b); };
  Mensajeria.prototype._estado = function (e, d) { if (this.op.estado) this.op.estado(e, d); };
  Mensajeria.prototype._enviar = function (tipo, cuerpo) {
    var n = cuerpo.length, lon = [];
    do { var x = n % 128; n = Math.floor(n / 128); lon.push(n ? x | 128 : x); } while (n);
    var p = unir(unir(new Uint8Array([tipo]), new Uint8Array(lon)), cuerpo);
    try { this.ws.send(p.buffer); } catch (e) {}
  };
  Mensajeria.prototype._leer = function () {
    for (;;) {
      var b = this.buf; if (b.length < 2) return;
      var mult = 1, lon = 0, i = 1, x;
      do { if (i >= b.length) return; x = b[i++]; lon += (x & 127) * mult; mult *= 128; } while (x & 128);
      if (b.length < i + lon) return;
      var tipo = b[0] >> 4, cuerpo = b.subarray(i, i + lon);
      this.buf = b.subarray(i + lon);
      if (tipo === 2) {                       // CONNACK
        if (cuerpo[1] === 0) {
          var self = this; this.abierto = true;
          this.ping = setInterval(function () { self._enviar(0xC0, new Uint8Array(0)); }, 30000);
          this._estado('abierto');
        } else this._estado('error', 'rechazado ' + cuerpo[1]);
      } else if (tipo === 3) {                // PUBLISH (QoS 0)
        var lt = (cuerpo[0] << 8) | cuerpo[1], tema = deBytes(cuerpo.subarray(2, 2 + lt));
        if (this.op.mensaje) this.op.mensaje(tema, cuerpo.subarray(2 + lt));
      }
    }
  };
  Mensajeria.prototype.suscribir = function (tema) {
    var id = this.pid++;
    this._enviar(0x82, unir(unir(new Uint8Array([id >> 8, id & 255]), Mensajeria.cad(tema)), new Uint8Array([0])));
  };
  Mensajeria.prototype.publicar = function (tema, datos, retener) { this._enviar(retener ? 0x31 : 0x30, unir(Mensajeria.cad(tema), datos)); };
  Mensajeria.prototype.cerrar = function () { try { this._enviar(0xE0, new Uint8Array(0)); this.ws.close(); } catch (e) {} };

  // ---- cifrado AES-GCM (WebCrypto)
  function hayCifrado() { return !!(window.crypto && window.crypto.subtle && window.crypto.getRandomValues); }
  function claveCifrado(bytes) { return window.crypto.subtle.importKey('raw', bytes, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']); }
  function cifrar(clave, texto) {
    var iv = azar(12);
    return window.crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, clave, aBytes(texto)).then(function (c) { return unir(iv, new Uint8Array(c)); });
  }
  function descifrar(clave, datos) {
    return window.crypto.subtle.decrypt({ name: 'AES-GCM', iv: datos.subarray(0, 12) }, clave, datos.subarray(12)).then(function (p) { return deBytes(new Uint8Array(p)); });
  }

  // ================================================================ diagnóstico del enlace (solo en la β)
  // Comprueba en la tele real: cifrado disponible y conexión + ida y vuelta cifrada con cada servidor. Solo datos técnicos.
  function diagnosticoEnlace() {
    if (!hayCifrado()) { log('enlace diag · cifrado=NO (crypto.subtle no disponible) · websocket=' + !!window.WebSocket); return; }
    var claveB = azar(16), i = 0;
    claveCifrado(claveB).then(function (k) {
      return cifrar(k, 'prueba ñ €').then(function (c) { return descifrar(k, c); }).then(function (t) {
        log('enlace diag · cifrado=' + (t === 'prueba ñ €' ? 'ok' : 'MAL') + ' · websocket=' + !!window.WebSocket + ' · TextEncoder=' + !!window.TextEncoder);
        siguiente(k);
      });
    }).catch(function (e) { log('enlace diag · cifrado=ERROR ' + (e && e.name)); });
    function siguiente(k) {
      if (i >= SERVIDORES_MENSAJERIA.length) return;
      var url = SERVIDORES_MENSAJERIA[i++], t0 = ahora(), tema = 'elterron/diag/' + aHex(azar(8)), hecho = false, m;
      var limite = setTimeout(function () { if (!hecho) { hecho = true; log('enlace diag · servidor ' + i + ' · SIN RESPUESTA en 15 s'); try { m.cerrar(); } catch (e) {} siguiente(k); } }, 15000);
      m = new Mensajeria(url, {
        estado: function (e, d) {
          if (e === 'abierto') {
            var tc = ahora() - t0;
            m.suscribir(tema);
            setTimeout(function () { m.t1 = ahora(); cifrar(k, 'eco').then(function (c) { m.publicar(tema, c); }); m.tc = tc; }, 300);
          } else if (!hecho && e !== 'abierto') { hecho = true; clearTimeout(limite); log('enlace diag · servidor ' + i + ' · ' + e + ' (' + (d || '') + ') · ' + (ahora() - t0) + ' ms'); siguiente(k); }
        },
        mensaje: function (t, datos) {
          descifrar(k, datos).then(function (txt) {
            if (hecho) return; hecho = true; clearTimeout(limite);
            log('enlace diag · servidor ' + i + ' · OK · conecta ' + m.tc + ' ms · ida y vuelta ' + (ahora() - m.t1) + ' ms · descifrado=' + (txt === 'eco'));
            m.cerrar(); siguiente(k);
          });
        }
      });
    }
  }

  // ─── pieza 08-mando.js: el móvil como mando (emparejar con QR, conexión, órdenes). Se une con las demás en salon.js (herramientas/construir.sh); no es un archivo suelto.
  // ================================================================ mando desde el móvil
  // Emparejamiento = identificador de sala (12 bytes) + clave de cifrado (16 bytes), aleatorios, guardados en la tele.
  // El QR lleva ambos tras '#' (no llegan a ningún servidor). Nunca se escriben en el registro.
  var enlace = almacen.leer('enlace', null);       // { i: id, k: clave } en base64url
  var conexiones = [], kEnlace = null, movilVisto = 0, vistos = {}, ordenVistos = [];
  var TECLAS_MOVIL = /^(arriba|abajo|izquierda|derecha|ok|atras|canal\+|canal-|play|pausa|playpausa|stop|ff|rew|d\d)$/;

  function tema(x) { return 'elterron/v1/' + enlace.i + '/' + x; }
  function urlMando() {
    var dir = location.pathname.replace(/[^\/]*$/, '');      // …/salon-tv/  o  …/salon-tv/beta/
    return location.protocol + '//' + location.hostname + dir + 'mando/#i=' + enlace.i + '&k=' + enlace.k;
  }
  function crearEnlace() {
    enlace = { i: b64url(azar(12)), k: b64url(azar(16)), creado: ahora() };
    almacen.guardar('enlace', enlace);
    log('mando · emparejamiento nuevo creado');
  }

  function iniciarEnlace() {
    cerrarConexiones();
    if (!enlace || !hayCifrado() || !window.WebSocket) { if (enlace) log('mando · esta tele no puede cifrar o no tiene WebSocket'); return; }
    claveCifrado(deB64url(enlace.k)).then(function (k) {
      kEnlace = k;
      // Conectar a todos los servidores a la vez: el móvil puede llegar solo a uno de ellos.
      for (var i = 0; i < SERVIDORES_MENSAJERIA.length; i++) conectar(i, 0);
    }, function () { log('mando · no se pudo preparar la clave'); });
  }
  function conectar(i, espera) {
    var c = conexiones[i] = { i: i, m: null, abierta: false, espera: espera };
    c.m = new Mensajeria(SERVIDORES_MENSAJERIA[i], {
      estado: function (e) {
        if (conexiones[i] !== c) return;
        if (e === 'abierto') {
          c.abierta = true; c.espera = 0;
          c.m.suscribir(tema('m'));
          log('mando · servidor ' + (i + 1) + ' conectado');
          pintarEmparejar();
        } else {
          c.abierta = false;
          // Reconexión con espera creciente: 5 s, 10 s, 20 s… hasta 2 min.
          var sig = Math.min(120000, Math.max(5000, (espera || 2500) * 2));
          c.t = setTimeout(function () { if (conexiones[i] === c && enlace) conectar(i, sig); }, sig);
          pintarEmparejar();
        }
      },
      mensaje: function (t, datos) { recibir(datos); }
    });
  }
  function cerrarConexiones() {
    for (var i = 0; i < conexiones.length; i++) { var c = conexiones[i]; if (c) { clearTimeout(c.t); try { c.m.cerrar(); } catch (e) {} } }
    conexiones = [];
  }
  function servidoresAbiertos() { var n = 0; for (var i = 0; i < conexiones.length; i++) if (conexiones[i] && conexiones[i].abierta) n++; return n; }

  function recibir(datos) {
    if (!kEnlace) return;
    descifrar(kEnlace, datos).then(function (txt) {
      var m; try { m = JSON.parse(txt); } catch (e) { return; }
      // El mismo mensaje puede llegar por varios servidores: se atiende una sola vez.
      if (!m || !m.n || vistos[m.n]) return;
      vistos[m.n] = 1; ordenVistos.push(m.n); if (ordenVistos.length > 200) delete vistos[ordenVistos.shift()];
      atenderMovil(m);
    }, function () { /* mensaje de otra sala o manipulado: se ignora */ });
  }
  function atenderMovil(m) {
    var primera = ahora() - movilVisto > 60000;
    movilVisto = ahora();
    if (m.t === 'ver' && m.tipo !== 'youtube') { pararYoutube(); if (pantalla === 'ytb') cerrarYtb(); }   // otra cosa elegida en el móvil: se deja YouTube
    if (m.t === 'hola') {
      if (primera) { log('mando · móvil conectado'); if (pantalla !== 'emparejar') avisarBreve('📱 Móvil conectado'); }
      enviarEstado(); pintarEmparejar();
    } else if (m.t === 'tecla' && TECLAS_MOVIL.test(m.k || '')) {
      procesarTecla(m.k);
    } else if (m.t === 'ytclave' && typeof m.k === 'string') {
      guardarClaveYt(m.k);           // nunca va al registro
    } else if (m.t === 'ytcliente' && typeof m.id === 'string' && typeof m.secreto === 'string') {
      guardarClienteYt(m.id, m.secreto);   // nunca va al registro
    } else if (m.t === 'ytsalir') {
      cerrarSesionYt();
    } else if (m.t === 'ytbusqueda' && m.l && m.l.length !== undefined) {
      busquedaDesdeMovil(m);
    } else if (m.t === 'ver' && m.tipo === 'youtube' && typeof m.id === 'string') {
      verYoutube(m.id, m.titulo, m.canal);
    } else if (m.t === 'accion') {
      if (m.a !== 'apagar') pararYoutube();
      accionMovil(m.a);
    } else if (m.t === 'texto' && typeof m.v === 'string') {
      // Lo que se escribe en el móvil sustituye el contenido del campo activo de la tele (nunca va al registro).
      var campo = campoActivo();
      if (campo) { campo.el.value = m.v.slice(0, 300); vigilarEstado(); }
    } else if (m.t === 'texto_hecho') {
      if (pantalla === 'buscar') { if (busc.res.length) { busc.zona = 'res'; busc.sel = primeraSeleccionable(0, 1); pintarBuscar(); } }   // «Hecho» en el móvil: a los resultados
      else if (campoActivo()) procesarTecla('ok');     // igual que OK con el mando: confirma y pasa al siguiente
    } else if (m.t === 'editar') {
      // «Escribir» en el móvil con un campo seleccionado pero sin abrir: lo abre.
      if (pantalla === 'ajustes' && !aj.editando && campoSeleccionado()) procesarTecla('ok');
    } else if (m.t === 'pedir_cuenta') {
      pedirPermisoCuenta();
    } else if (m.t === 'ver' && m.tipo === 'canal' && typeof m.k === 'string') {
      verCanalDesdeMovil(m.k, m.cat);
    } else if (m.t === 'ver' && m.tipo === 'peli' && m.id) {
      verPeliDesdeMovil(m);
    } else if (m.t === 'ver' && m.tipo === 'ep' && m.serie && m.ep) {
      verEpisodioDesdeMovil(m);
    } else if (m.t === 'avisar' && typeof m.k === 'string' && m.ini) {
      // Aviso puesto (o quitado) desde la parrilla del móvil: lo guarda la tele, que es quien avisa.
      var c = canales[buscarClave(m.k)];
      if (c) {
        var clave = c.sid + ':' + m.ini;
        if (avisos[clave]) delete avisos[clave];
        else avisos[clave] = { k: c.k, ini: +m.ini, fin: +m.fin, titulo: String(m.titulo || ''), n: c.n, nombre: c.nombre };
        almacen.guardar('avisos', avisos);
        log('mando · aviso cambiado desde el móvil · avisos=' + Object.keys(avisos).length);
        if (pantalla === 'parrilla') pintarParrilla();
      }
    } else if (m.t === 'progreso') {
      enviarProgreso();
    } else if (m.t === 'fav' && typeof m.k === 'string' && buscarClave(m.k) >= 0) {
      if (favs[m.k]) delete favs[m.k]; else favs[m.k] = 1;
      almacen.guardar('favs', favs);
      log('mando · favorito cambiado desde el móvil');
      if (pantalla === 'guia') pintarGuia();
    } else if (m.t === 'canal' && /^\d{1,4}$/.test(m.v || '')) {
      // Número de canal entero en un solo mensaje (si fueran sueltos podrían llegar desordenados).
      if (pantalla === 'peli') salirVod();
      if (pantalla !== 'tv' && pantalla !== 'guia') irATab('directo');
      for (var i = 0; i < m.v.length; i++) procesarTecla('d' + m.v.charAt(i));
    }
    vigilarEstado();
  }
  // Órdenes que solo existen en el móvil (botones que el mando físico no tiene).
  function accionMovil(a) {
    log('mando · acción ' + a);
    if (a === 'inicio') {
      if (pantalla === 'peli') salirVod();
      irATab('inicio');
    } else if (a === 'guia') {
      if (pantalla === 'peli') salirVod();
      if (pantalla !== 'guia') irATab('directo');
    } else if (a === 'ajustes') {
      if (pantalla === 'peli') salirVod();
      irATab('ajustes');
    } else if ((a === 'audio' || a === 'subs') && pantalla === 'peli') {
      mostrarCtl(); abrirMenu(a);
    } else if (a === 'anterior' && pantalla === 'tv' && anterior >= 0) {
      reproducir(anterior);
    } else if (a === 'via' && pantalla === 'tv') {
      procesarTecla('play');
    } else if (a === 'apagar' && puedeApagar) {
      // LG: la app va dentro del lanzador del icono (lg/app/index.html), que tiene permiso para apagar la tele.
      log('mando · apagar la tele');
      try { window.parent.postMessage({ elterron: 'apagar' }, '*'); } catch (e) {}
    }
  }
  // ---- apagar la tele (solo LG): el lanzador avisa al cargar de que sabe apagarla.
  var puedeApagar = false;
  var MARCA_TELE = /Web0S/i.test((window.navigator && navigator.userAgent) || '') ? 'LG' : 'Hisense';
  window.addEventListener('message', function (e) {
    var d = e.data;
    if (window.parent === window || e.source !== window.parent || !d || d.elterron !== 'hola') return;
    if (!puedeApagar) { puedeApagar = !!d.apagar; log('lanzador LG · apagar=' + puedeApagar); vigilarEstado(); }
  });

  // ---- ver un canal elegido en el móvil (y que ▲▼ sigan la lista desde la que se eligió)
  function verCanalDesdeMovil(k, cat) {
    var idx = buscarClave(k);
    if (idx < 0) return;
    if (cat && (cat === '*todos' || cat === '*fav' || nombreCategoria(cat))) { zapCat = cat; almacen.guardar('zapcat', zapCat); }
    if (pantalla === 'peli') salirVod();
    mostrar($('bib'), false); mostrar($('serie'), false); mostrar($('ajustes'), false); mostrar($('emparejar'), false);
    if (pantalla === 'guia') cerrarGuia();
    ocultarTabs(); pantalla = 'tv';
    log('mando · canal elegido desde el móvil');
    reproducir(idx);
  }

  // ---- películas y episodios elegidos en el móvil
  function volverDesde() { return pantalla === 'bib' ? 'bib' : (pantalla === 'serie' ? 'serie' : 'directo'); }
  function prepararVerDesdeMovil() {
    mostrar($('ajustes'), false); mostrar($('emparejar'), false);
    if (pantalla === 'guia') cerrarGuia();
  }
  function verPeliDesdeMovil(m) {
    var it = { nombre: String(m.nombre || 'Película'), tipo: 'peli', id: m.id, ext: String(m.ext || 'mp4'), k: 'm' + m.id, img: urlImg(m.img) };
    if (!compatible(it)) { avisarBreve('Ese archivo (' + esc(it.ext.toUpperCase()) + ') no lo reproduce esta tele'); return; }
    var volver = pantalla === 'peli' ? (vod ? vod.volver : 'directo') : volverDesde();
    if (m.desdeInicio && progreso[it.k]) { delete progreso[it.k]; almacen.guardar('progreso', progreso); }
    prepararVerDesdeMovil();
    log('mando · película elegida desde el móvil');
    verVod([it], 0, { volver: volver });
  }
  function verEpisodioDesdeMovil(m) {
    var volver = pantalla === 'peli' ? (vod ? vod.volver : 'directo') : volverDesde();
    pedir('get_series_info&series_id=' + encodeURIComponent(m.serie), function (d) {
      var info = (d && d.info) || {}, eps = normalizarEpisodios(d && d.episodes), nombre = String(m.nombreSerie || info.name || ''), img = urlImg(m.img) || urlImg(info.cover);
      for (var t in eps) for (var j = 0; j < eps[t].length; j++) if (String(eps[t][j].id) === String(m.ep)) {
        var lista = eps[t].map(function (ep, x) {
          var inf = ep.info || {};
          return { nombre: limpiarNombre(ep.title) || ('Episodio ' + (x + 1)), num: ep.episode_num || (x + 1), tipo: 'ep', id: ep.id, ext: ep.container_extension || 'mp4', k: 'e' + ep.id,
                   serie: nombre, temp: t, sid: m.serie, img: img, cod: ((inf.video || {}).codec_name || '?') + '/' + ((inf.audio || {}).codec_name || '?'), kbps: parseInt(inf.bitrate, 10) || 0 };
        });
        if (!compatible(lista[j])) { avisarBreve('Ese episodio no lo reproduce esta tele'); return; }
        if (m.desdeInicio && progreso[lista[j].k]) { delete progreso[lista[j].k]; almacen.guardar('progreso', progreso); }
        prepararVerDesdeMovil();
        log('mando · episodio elegido desde el móvil');
        verVod(lista, j, { volver: volver });
        return;
      }
      avisarBreve('No encuentro ese episodio');
    }, function () { avisarBreve('No se pudo cargar la serie'); });
  }
  // «Seguir viendo»: lo que hay a medias en la tele (viaja cifrado; nunca va al registro)
  function enviarProgreso() {
    var l = [];
    for (var k in progreso) { var p = progreso[k]; l.push({ k: k, t: p.t, d: p.d, ts: p.ts, nombre: p.nombre, tipo: p.tipo, id: p.id, ext: p.ext, serie: p.serie || '', img: p.img || '', sid: p.sid || '' }); }
    l.sort(function (a, b) { return b.ts - a.ts; });
    enviarAlMovil({ t: 'progreso', l: l.slice(0, 40) });
  }

  // ---- datos de la cuenta para el móvil: doble permiso (en el móvil y aquí, con el mando)
  var permiso = null;
  function pedirPermisoCuenta() {
    if (cfg.fuente !== 'xtream' || !cfg.servidor) { enviarAlMovil({ t: 'cuenta_no', motivo: 'sin cuenta' }); return; }
    if (permiso) return;
    permiso = { sel: 0, t: setTimeout(function () { responderPermiso(false); }, 60000) };
    pintarPermiso();
    mostrar($('permiso'), true);
    log('mando · el móvil pide los datos de la cuenta (esperando permiso)');
  }
  function pintarPermiso() {
    var b = ['Permitir', 'No'], h = '';
    for (var i = 0; i < b.length; i++) h += '<div class="bt' + (i === permiso.sel ? ' sel' : '') + '">' + b[i] + '</div>';
    $('permBotones').innerHTML = h;
  }
  function responderPermiso(si) {
    if (!permiso) return;
    clearTimeout(permiso.t); permiso = null; mostrar($('permiso'), false);
    if (si) { enviarAlMovil({ t: 'cuenta', s: base(), u: cfg.usuario, p: cfg.clave }); log('mando · datos de la cuenta enviados al móvil (cifrados)'); avisarBreve('✓ Datos enviados al móvil'); }
    else { enviarAlMovil({ t: 'cuenta_no', motivo: 'rechazado' }); log('mando · permiso de cuenta rechazado'); }
  }
  // Teclas mientras se muestra la pregunta (tienen prioridad sobre la pantalla de debajo).
  function teclaPermiso(k) {
    if (!permiso) return false;
    if (k === 'izquierda') permiso.sel = 0; else if (k === 'derecha') permiso.sel = 1;
    else if (k === 'ok') { responderPermiso(permiso.sel === 0); return true; }
    else if (k === 'atras') { responderPermiso(false); return true; }
    pintarPermiso(); return true;
  }

  // ---- campos de texto de la tele (ajustes; más adelante el buscador)
  var ETIQUETAS = { servidor: 'Servidor', usuario: 'Usuario', clave: 'Contraseña' };
  function campoDeFila(fila) {
    var n = fila && fila.getAttribute && fila.getAttribute('data-campo'), inp = fila && fila.querySelector && fila.querySelector('input');
    return n && inp ? { id: n, etiqueta: ETIQUETAS[n] || n, el: inp, clave: n === 'clave' } : null;
  }
  function campoActivo() {
    if (pantalla === 'buscar') return { id: 'buscar', etiqueta: 'Buscar', el: campoBuscar, clave: false };   // en Buscar siempre se puede escribir
    return pantalla === 'ajustes' && aj.editando ? campoDeFila(aj.filas[aj.sel]) : null;
  }
  function campoSeleccionado() { return pantalla === 'ajustes' ? campoDeFila(aj.filas[aj.sel]) : null; }

  // ---- lo que se está viendo, para enseñarlo en el móvil (viaja cifrado; nunca va al registro)
  function construirEstado() {
    var s = { t: 'estado', pantalla: pantalla, tele: MARCA_TELE, apagar: puedeApagar, ytk: !!claveYt(), ytc: !!clienteYt(), yts: sesionYt() };
    if ((pantalla === 'tv' || pantalla === 'guia' || pantalla === 'parrilla') && actual >= 0 && canales[actual] && !vivoParado && !vivoSilenciado) {
      var c = canales[actual], ep = c.sid && epgMemo[c.sid] && vigentes(epgMemo[c.sid].l);
      s.vivo = { n: c.n, k: c.k, nombre: c.nombre, logo: c.logo || '', lista: nombreZap(), zap: zapCat };
      if (ep) s.vivo.prog = { titulo: ep[0].titulo, ini: ep[0].ini, fin: ep[0].fin };
    }
    if (pantalla === 'peli' && vod) {
      var it = vod.it, d = Math.floor(dVod());
      s.peli = { titulo: it.nombre, sup: it.tipo === 'ep' ? (it.serie + (it.temp ? ' · T' + it.temp + ' · E' + it.num : '')) : 'Película',
                 img: it.img || '', d: d, t: Math.floor(tVod()), pausa: !!video.paused, ep: it.tipo === 'ep' };
    }
    var fl = []; for (var fk in favs) fl.push(fk); s.favs = fl;
    var av = []; for (var ak in avisos) av.push(avisos[ak].k + ':' + avisos[ak].ini); s.avisos = av;   // para marcar 🔔 en la parrilla del móvil
    var ca = campoActivo(), cs = campoSeleccionado();
    if (ca) s.campo = { id: ca.id, etiqueta: ca.etiqueta, clave: ca.clave, valor: ca.el.value || '' };
    else if (cs) s.campoSel = { id: cs.id, etiqueta: cs.etiqueta };
    s.prog = 0; for (var pk in progreso) s.prog = Math.max(s.prog, progreso[pk].ts || 0);   // marca de cambio de «Seguir viendo»
    if (pantalla === 'bib') s.menu = bib.modo === 'pelis' ? 'Películas' : 'Series';
    if (pantalla === 'serie') s.menu = se.info ? se.info.nombre : 'Serie';
    if (pantalla === 'buscar') s.menu = 'Buscar';
    if (pantalla === 'parrilla') s.menu = 'Parrilla de programación';
    if (pantalla === 'ytb') s.menu = 'YouTube';
    if (pantalla === 'youtube') { var yx = datosYoutube(); s.menu = 'YouTube'; s.yt = { titulo: yt.titulo, canal: yt.canal, id: yt.id, t: Math.floor(yx.t), d: Math.floor(yx.d), pausa: yx.pausa }; }
    return s;
  }
  var ultimoEstado = '', ultimoEnvio = 0;
  // Se comprueba cada segundo mientras el móvil esté activo; solo se envía si algo cambia (o cada 10 s en una película, por el tiempo).
  function vigilarEstado() {
    if (!kEnlace || ahora() - movilVisto > 120000) return;
    var s = construirEstado(), firma = JSON.stringify(s).replace(/"t":\d+,/, '');
    if (firma !== ultimoEstado || (s.peli && ahora() - ultimoEnvio > 10000)) { ultimoEstado = firma; ultimoEnvio = ahora(); enviarAlMovil(s); }
  }
  setInterval(vigilarEstado, 1000);
  function enviarAlMovil(obj) {
    if (!kEnlace || !servidoresAbiertos()) return;
    obj.n = aHex(azar(8));
    cifrar(kEnlace, JSON.stringify(obj)).then(function (c) {
      for (var i = 0; i < conexiones.length; i++) if (conexiones[i] && conexiones[i].abierta) conexiones[i].m.publicar(tema('t'), c);
    });
  }
  function enviarEstado() { var s = construirEstado(); ultimoEstado = JSON.stringify(s).replace(/"t":\d+,/, ''); ultimoEnvio = ahora(); enviarAlMovil(s); }

  // ---- pantalla «Emparejar móvil»
  var emp = { sel: 0, confirmar: false };
  function abrirEmparejar() {
    if (!hayCifrado()) { $('ajEstado').innerHTML = '✘ Esta tele no permite el cifrado necesario para el mando del móvil.'; return; }
    if (!enlace) { crearEnlace(); iniciarEnlace(); }
    else if (!conexiones.length) iniciarEnlace();
    pantalla = 'emparejar'; emp.sel = 0; emp.confirmar = false;
    mostrar($('ajustes'), false); mostrar($('emparejar'), true);
    var qr = qrcode(0, 'M'); qr.addData(urlMando()); qr.make();
    $('empQR').innerHTML = qr.createSvgTag(7, 4);
    pintarEmparejar();
    log('mando · pantalla de emparejar abierta');
  }
  function pintarEmparejar() {
    if (pantalla !== 'emparejar') return;
    var n = servidoresAbiertos(), conectado = ahora() - movilVisto < 120000;
    $('empEstado').innerHTML = conectado ? '<span style="color:#7ee0a1">✓ Móvil conectado. Ya puedes usarlo como mando.</span>'
      : (n ? 'Esperando al móvil… <span class="gris">(conectada a ' + n + ' de ' + SERVIDORES_MENSAJERIA.length + ' servidores)</span>'
           : 'Conectando con los servidores…');
    var b = emp.confirmar ? ['Sí, crear uno nuevo', 'Cancelar'] : ['Volver', 'Cambiar emparejamiento'], h = '';
    for (var i = 0; i < b.length; i++) h += '<div class="bt' + (i === emp.sel ? ' sel' : '') + '">' + b[i] + '</div>';
    $('empBotones').innerHTML = h;
    $('empNota').innerHTML = emp.confirmar ? 'El móvil emparejado ahora <b>dejará de funcionar</b> y tendrás que volver a escanear el código.' : '';
  }
  function cerrarEmparejar() { mostrar($('emparejar'), false); abrirAjustes(); }
  function teclaEmparejar(k) {
    if (k === 'izquierda') emp.sel = 0;
    else if (k === 'derecha') emp.sel = 1;
    else if (k === 'atras') { if (emp.confirmar) { emp.confirmar = false; emp.sel = 0; } else { cerrarEmparejar(); return; } }
    else if (k === 'ok') {
      if (!emp.confirmar && emp.sel === 0) { cerrarEmparejar(); return; }
      if (!emp.confirmar && emp.sel === 1) { emp.confirmar = true; emp.sel = 1; }
      else if (emp.confirmar && emp.sel === 0) { movilVisto = 0; crearEnlace(); iniciarEnlace(); emp.confirmar = false; abrirEmparejar(); return; }
      else { emp.confirmar = false; emp.sel = 0; }
    }
    pintarEmparejar();
  }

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
    $('ajEstado').innerHTML = (cfg.fuente === 'xtream' ? 'Ahora mismo: tus canales.' : 'Ahora mismo: canales públicos de prueba.') + ' <span class="gris">· versión ' + VERSION + '</span>' +
      (BETA ? '<br><span class="gris">Versión de pruebas: aquí no se guardan cambios de la cuenta (hazlos en la app normal).</span>' : '');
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
  var VERSION = '20261208-1952';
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
