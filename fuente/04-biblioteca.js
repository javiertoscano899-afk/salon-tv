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

