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
