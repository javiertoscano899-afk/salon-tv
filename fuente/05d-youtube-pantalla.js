  // ================================================================ pestaña YouTube en la tele (como abrir YouTube dentro de la app)
  // Diseño igual que Inicio: escaparate arriba con lo elegido y una fila a la vista.
  // Filas: Buscado en el móvil · Seguir viendo · Tendencias en España · categorías (Música, Deportes…).
  // Las filas salen de la API oficial con la clave que manda el móvil (cifrada). Cuestan 1 unidad cada una y se guardan 2 h.
  var YT_CATS = [{ id: '', titulo: 'Tendencias en España' }, { id: '10', titulo: 'Música' }, { id: '17', titulo: 'Deportes' }, { id: '20', titulo: 'Videojuegos' },
                 { id: '24', titulo: 'Entretenimiento' }, { id: '23', titulo: 'Humor' }, { id: '25', titulo: 'Noticias' }, { id: '28', titulo: 'Ciencia y tecnología' }];
  var YT_CADUCA = 2 * 60 * 60 * 1000;
  var ytb = { filas: [], f: 0, sel: [], datos: almacen.leer('ytFilas', { t: 0, c: {} }), cargando: false, error: '', busqueda: null, tHero: null };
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
    return { id: x.id, titulo: l.title || s.title || '', canal: s.channelTitle || '', desc: String(l.description || s.description || '').slice(0, 260),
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

  function construirFilasYt() {
    var f = [], idAct = ytb.filas[ytb.f] && ytb.filas[ytb.f].id;
    if (ytb.busqueda && ytb.busqueda.l.length) f.push({ id: 'busq', titulo: 'Buscado en el móvil: «' + ytb.busqueda.q + '»', items: ytb.busqueda.l });
    var fc = filaCuentaYt(); if (fc) f.push(fc);
    if (ytHist.length) f.push({ id: 'hist', titulo: 'Seguir viendo', items: ytHist.slice(0, 20), seguir: true });
    if (sesionYt()) for (var c = 0; c < ytc.datos.filas.length; c++) f.push(ytc.datos.filas[c]);
    for (var i = 0; i < YT_CATS.length; i++) {
      var l = ytb.datos.c[YT_CATS[i].id];
      if (l && l.length) f.push({ id: 'c' + YT_CATS[i].id, titulo: YT_CATS[i].titulo, items: l });
    }
    ytb.filas = f;
    ytb.f = 0; for (var j = 0; j < f.length; j++) if (f[j].id === idAct) ytb.f = j;
    for (var k = 0; k < f.length; k++) ytb.sel[k] = Math.min(ytb.sel[k] || 0, f[k].items.length - 1);
  }

  // ---- pantalla
  function abrirYtb() {
    apartarVivo();
    mostrar($('guia'), false); mostrar($('barra'), false); mostrar($('bib'), false); mostrar($('serie'), false); mostrar($('inicio'), false);
    pantalla = 'ytb';
    construirFilasYt();
    mostrar($('ytb'), true);
    mostrarTabs('youtube');
    pintarYtb();
    cargarFilasYt();
    cargarCuentaYt();
  }
  function cerrarYtb() { mostrar($('ytb'), false); }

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

  function tarjetaYt(v, sel, x, fila) {
    var pc = fila.seguir && v.d ? Math.min(100, 100 * v.t / v.d) : 0;
    return '<div class="ybCard' + (sel ? ' sel' : '') + '" style="left:' + x + 'px">' +
      '<div class="ybMini"><img src="' + esc(miniYt(v.id)) + '" onerror="this.style.visibility=\'hidden\'">' +
      (v.vivo ? '<span class="ybDur vivo">EN DIRECTO</span>' : v.dur ? '<span class="ybDur">' + hhmm(v.dur) + '</span>' : '') +
      (pc ? '<div class="pb"><div style="width:' + pc.toFixed(0) + '%"></div></div>' : '') + '</div>' +
      '<div class="ybT">' + esc(v.titulo) + '</div><div class="ybC">' + esc(v.canal) + '</div></div>';
  }
  function pintarYtb() {
    var F = ytb.filas, h = '';
    if (!claveYt() && !clienteYt()) {
      $('ybHero').innerHTML = '<div id="ybSup">YouTube</div><div id="ybTitulo">Falta un paso</div>' +
        '<div id="ybDesc">Abre la pestaña <b>YouTube</b> en el mando del móvil (con la clave ya puesta). La tele la recibirá sola, cifrada.</div>';
      $('ybFilas').innerHTML = ''; ponerFondoYt('');
      return;
    }
    if (!F.length) {
      $('ybHero').innerHTML = '<div id="ybSup">YouTube</div><div id="ybTitulo">' + (ytb.cargando ? 'Cargando vídeos…' : 'Sin vídeos') + '</div>' +
        (ytb.error ? '<div id="ybDesc">' + esc(errorYtTexto(ytb.error)) + '</div>' : '');
      $('ybFilas').innerHTML = ''; ponerFondoYt('');
      return;
    }
    ytb.f = Math.min(ytb.f, F.length - 1);
    var fila = F[ytb.f], s = ytb.sel[ytb.f] || 0, ancho = 316, caben = 4, desde = Math.max(0, Math.min(s - 1, fila.items.length - caben));
    h += '<div class="iFila' + (!tabs.foco ? ' foco' : '') + '" style="top:0"><div class="iTit">' + esc(fila.titulo) +
         (fila.items.length > 1 ? '<span class="iCont">' + (s + 1) + ' de ' + fila.items.length + '</span>' : '') + '</div>';
    for (var i = desde; i < Math.min(fila.items.length, desde + caben + 1); i++) h += fila.items[i].login ? tarjetaLoginYt((i - desde) * ancho) : tarjetaYt(fila.items[i], i === s, (i - desde) * ancho, fila);
    h += '</div>';
    if (F[ytb.f + 1]) h += '<div class="iSig">' + esc(F[ytb.f + 1].titulo) + '</div>';
    $('ybFilas').innerHTML = h;
    if (fila.items[s] && fila.items[s].login) { $('ybHero').innerHTML = heroLoginYt(); ponerFondoYt(''); return; }
    pintarHeroYt(fila.items[s], fila);
  }
  function errorYtTexto(e) {
    if (/quota/i.test(e)) return 'Se ha acabado el cupo de YouTube de hoy. Se renueva cada día a las 9:00.';
    if (/REFERRER|forbidden/i.test(e)) return 'La clave no acepta peticiones desde la tele: revisa la restricción de «Sitios web» en Google Cloud.';
    if (/keyInvalid|API_KEY/i.test(e)) return 'La clave de YouTube no es válida: cámbiala en el mando del móvil.';
    if (e === 'red') return 'YouTube no contesta. ¿Hay Internet?';
    return 'YouTube no ha contestado (' + e + ').';
  }
  function pintarHeroYt(v, fila) {
    if (!v) return;
    var sup = fila.id === 'hist' ? 'Seguir viendo' : fila.id === 'busq' ? 'Buscado en el móvil' : fila.titulo;
    var meta = [];
    if (v.vivo) meta.push('<span class="iVivo">EN DIRECTO</span>');
    if (v.canal) meta.push('<b>' + esc(v.canal) + '</b>');
    if (v.vistas) meta.push(cifraVistas(v.vistas));
    if (v.fecha) meta.push(haceYt(v.fecha));
    if (v.dur && !v.vivo) meta.push(hhmm(v.dur));
    var acc = fila.seguir && v.t > 5
      ? '<span class="iBtn pri"><i class="ico"></i>Seguir viendo</span><span class="iSeg"><b style="width:' + Math.max(3, Math.round(v.d ? 100 * v.t / v.d : 0)) + '%"></b></span><span class="iSegT">Vas por ' + hhmm(v.t) + '</span>'
      : '<span class="iBtn pri"><i class="ico"></i>Ver</span>';
    $('ybHero').innerHTML = '<div id="ybSup">▶ YouTube · ' + esc(sup) + '</div><div id="ybTitulo">' + esc(v.titulo) + '</div>' +
      '<div id="ybMeta">' + meta.join('<i class="iPunto">·</i>') + '</div>' +
      (v.desc ? '<div id="ybDesc">' + esc(v.desc) + '</div>' : '') + '<div id="ybAcc">' + acc + '</div>';
    clearTimeout(ytb.tHero);
    ytb.tHero = setTimeout(function () { ponerFondoYt(v.id); }, 250);   // al pasar deprisa no se descargan todas las imágenes
  }
  // Fondo grande: maxresdefault si existe (si no, YouTube devuelve una miniatura gris de 120 px) y si no, hqdefault.
  function ponerFondoYt(id) {
    var el = $('ybImg');
    if (!id) { el.style.visibility = 'hidden'; el.setAttribute && el.setAttribute('data-u', ''); return; }
    var u = 'https://i.ytimg.com/vi/' + id + '/maxresdefault.jpg';
    if (el.getAttribute && el.getAttribute('data-u') === u) return;
    if (el.setAttribute) el.setAttribute('data-u', u);
    el.style.visibility = 'hidden';
    el.onload = function () {
      if (el.naturalWidth && el.naturalWidth < 200 && /maxres/.test(el.src)) { el.src = 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg'; return; }
      el.style.visibility = 'visible';
    };
    el.onerror = function () { if (/maxres/.test(el.src)) el.src = 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg'; else el.style.visibility = 'hidden'; };
    el.src = u;
  }

  function teclaYtb(k) {
    if (tabs.foco) { if (teclaTabs(k) === 'bajar') pintarYtb(); return; }
    var F = ytb.filas;
    if (k === 'atras') { if (ytb.f > 0) { ytb.f = 0; pintarYtb(); } else { cerrarYtb(); abrirInicio(); } return; }
    if (!F.length) { if (k === 'arriba') { tabs.foco = true; pintarTabs(); pintarYtb(); } return; }
    var n = F[ytb.f].items.length, s = ytb.sel[ytb.f] || 0;
    if (k === 'arriba') { if (ytb.f === 0) { tabs.foco = true; pintarTabs(); } else ytb.f--; }
    else if (k === 'abajo') { if (ytb.f < F.length - 1) ytb.f++; }
    else if (k === 'izquierda') { if (s > 0) ytb.sel[ytb.f] = s - 1; }
    else if (k === 'derecha') { if (s < n - 1) ytb.sel[ytb.f] = s + 1; }
    else if (k === 'ok' && F[ytb.f].items[s] && F[ytb.f].items[s].login) { if (!ytc.login || ytc.login.estado === 'error') empezarLoginYt(); return; }
    else if (k === 'ok') { var v = F[ytb.f].items[s]; if (v) { cerrarYtb(); verYoutube(v.id, v.titulo, v.canal, { volver: 'ytb', desde: F[ytb.f].seguir ? v.t : 0, d: v.dur || v.d }); } return; }
    pintarYtb();
  }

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
    var l = (m.l || []).slice(0, 25).filter(function (v) { return v && /^[\w-]{11}$/.test(v.id); }).map(function (v) {
      return { id: v.id, titulo: String(v.titulo || ''), canal: String(v.canal || ''), dur: +v.dur || 0, vivo: !!v.vivo, fecha: String(v.fecha || ''), vistas: 0, desc: '' };
    });
    ytb.busqueda = { q: String(m.q || '').slice(0, 60), l: l };
    if (pantalla === 'ytb') { construirFilasYt(); ytb.f = 0; ytb.sel[0] = 0; tabs.foco = false; pintarTabs(); pintarYtb(); }
  }
