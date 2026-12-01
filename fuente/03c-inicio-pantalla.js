  // ─── pieza 03c-inicio-pantalla.js: pantalla de Inicio (visión general al abrir la app). Se une con las demás en salon.js (herramientas/construir.sh); no es un archivo suelto.
  // ================================================================ inicio
  // Filas: Seguir viendo · Tus canales (favoritos con lo que echan ahora) · Próximos avisos ·
  //        Películas recién añadidas · Series con capítulos nuevos · Películas mejor valoradas.
  // Al abrir la app no se pone ningún canal: se pone cuando tú lo eliges.
  var ini = { filas: [], f: 0, sel: [], fIni: 0, indicePedido: false };
  var POR_FILA = 15;

  function filaSeguir() {
    var l = [];
    for (var k in progreso) {
      var p = progreso[k];
      l.push({ clase: 'poster', tipo: p.tipo, nombre: p.nombre, id: p.id, ext: p.ext, k: k, ts: p.ts, img: p.img || '', serie: p.serie, sid: p.sid,
               pct: p.d ? 100 * p.t / p.d : 0, t: p.t, seguir: true });
    }
    l.sort(function (a, b) { return b.ts - a.ts; });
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
    ini.f = 0; for (var j = 0; j < f.length; j++) if (f[j].id === idAct) ini.f = j;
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
  function pintarInicio() {
    if (pantalla !== 'inicio') return;
    var F = ini.filas, h = '';
    if (!F.length) { $('iFilas').innerHTML = '<div class="iVacio">Aún no hay nada que enseñar aquí.</div>'; $('iHero').innerHTML = ''; return; }
    ini.fIni = Math.max(0, Math.min(ini.f, F.length - 2));
    for (var r = ini.fIni; r < Math.min(F.length, ini.fIni + 2); r++) {
      var fila = F[r], ancho = fila.items[0] && fila.items[0].clase === 'canal' ? 256 : 132, caben = Math.floor(1180 / ancho);
      var s = ini.sel[r], desde = Math.max(0, Math.min(s - 1, fila.items.length - caben));
      h += '<div class="iFila' + (r === ini.f && !tabs.foco ? ' foco' : '') + '" style="top:' + ((r - ini.fIni) * 196) + 'px"><div class="iTit">' + esc(fila.titulo) +
           (fila.items.length > caben ? ' <span class="gris">' + (s + 1) + ' / ' + fila.items.length + '</span>' : '') + '</div>';
      if (!fila.items.length) h += '<div class="iVacio">' + esc(fila.vacio || '') + '</div>';
      for (var i = desde; i < Math.min(fila.items.length, desde + caben + 1); i++) h += tarjetaInicio(fila.items[i], i === s, (i - desde) * ancho);
      h += '</div>';
    }
    $('iFilas').innerHTML = h;
    pintarHeroInicio();
  }
  function tarjetaInicio(it, sel, x) {
    var cls = sel ? ' sel' : '';
    if (it.clase === 'poster') {
      return '<div class="card' + cls + '" style="left:' + x + 'px;top:40px"><div class="nm">' + esc(it.nombre) + '</div>' +
             (it.img ? '<img src="' + esc(it.img) + '" onerror="this.style.display=\'none\'">' : '') +
             (it.pct ? '<div class="pb"><div style="width:' + Math.round(it.pct) + '%"></div></div>' : '') + '</div>';
    }
    if (it.tipo === 'aviso') {
      var ya = it.ini <= ahora();
      return '<div class="iCanal iAviso' + cls + '" style="left:' + x + 'px"><div class="iHora">' + (ya ? '<span class="pfYa">EN EMISIÓN</span>' : horaDe(it.ini)) + '</div>' +
             '<div class="iProg">' + esc(it.titulo) + '</div><div class="iNom">' + esc(it.canal) + '</div></div>';
    }
    var v = ahoraEn(it.idx), p = v && v[0];
    return '<div class="iCanal' + cls + '" style="left:' + x + 'px">' +
           (it.logo ? '<img class="iLogo" src="' + esc(it.logo) + '" onerror="this.style.display=\'none\'">' : '<div class="iLogo iNum">' + it.n + '</div>') +
           '<div class="iNom">' + it.n + ' · ' + esc(it.nombre) + '</div>' +
           '<div class="iProg">' + (p ? esc(p.titulo) : '<span class="gris">Sin programación</span>') + '</div>' +
           (p ? '<div class="pb"><div style="width:' + Math.round(pct(p)) + '%"></div></div>' : '') + '</div>';
  }
  function pintarHeroInicio() {
    var F = ini.filas, fila = F[ini.f], it = fila && fila.items[ini.sel[ini.f]], t = '', m = '', d = '', img = '';
    if (!it) { t = horaSaludo(); m = fechaLarga(); }
    else if (it.tipo === 'canal') {
      var v = ahoraEn(it.idx);
      t = it.n + ' · ' + it.nombre; img = '';
      if (v) { m = 'Ahora: <b>' + esc(v[0].titulo) + '</b> · ' + horaDe(v[0].ini) + '–' + horaDe(v[0].fin) + (v[1] ? ' &nbsp;·&nbsp; Después: ' + esc(v[1].titulo) + ' (' + horaDe(v[1].ini) + ')' : ''); d = v[0].desc || ''; }
      else m = 'OK para verlo';
      t = esc(t);
    } else if (it.tipo === 'aviso') {
      t = esc(it.titulo); m = (it.ini <= ahora() ? 'En emisión ahora' : 'Empieza a las ' + horaDe(it.ini)) + ' en ' + esc(it.canal) + ' · OK ' + (it.ini <= ahora() ? 'para verlo' : 'para quitar el aviso');
    } else {
      t = esc(it.tipo === 'ep' ? it.serie || it.nombre : it.nombre); img = it.img;
      if (it.seguir) m = (it.tipo === 'ep' ? esc(it.nombre) + ' · ' : 'Película · ') + 'seguir desde ' + hhmm(it.t);
      else m = (it.nota ? nota(it.nota) + ' ' : '') + [it.tipo === 'serie' ? 'Serie' : 'Película', it.anio].filter(Boolean).join(' · ');
    }
    $('iHero').innerHTML = '<div id="iTitulo">' + t + '</div><div id="iMeta">' + m + '</div>' + (d ? '<div id="iDesc">' + esc(d) + '</div>' : '');
    var im = $('iImg');
    if (img) { if (im.getAttribute('src') !== img) im.src = img; im.style.visibility = 'visible'; } else im.style.visibility = 'hidden';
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
    if (k === 'arriba') { if (ini.f === 0) { tabs.foco = true; pintarTabs(); } else ini.f--; }
    else if (k === 'abajo') { if (ini.f < F.length - 1) ini.f++; }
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
