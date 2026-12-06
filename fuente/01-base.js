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

