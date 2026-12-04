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
