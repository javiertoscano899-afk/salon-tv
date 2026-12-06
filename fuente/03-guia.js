  // ─── pieza 03-guia.js: pestañas y guía de canales. Se une con las demás en salon.js (herramientas/construir.sh); no es un archivo suelto.
  // ================================================================ pestañas
  var TABS = [{ id: 'inicio', nombre: 'Inicio' }, { id: 'directo', nombre: 'En directo' }, { id: 'parrilla', nombre: 'Parrilla' }, { id: 'pelis', nombre: 'Películas' }, { id: 'series', nombre: 'Series' }, { id: 'youtube', nombre: 'YouTube' }, { id: 'buscar', nombre: 'Buscar' }, { id: 'ajustes', nombre: 'Ajustes' }];
  var tabs = { act: 0, sel: 0, foco: false };
  function tabsDisponibles() { return cfg.fuente === 'xtream' ? TABS : TABS.filter(function (t) { return t.id === 'inicio' || t.id === 'directo' || t.id === 'ajustes'; }); }
  function pintarTabs() {
    var t = tabsDisponibles(), h = '<div id="logoApp">ElTerrón<span>TV</span>' + (BETA ? ' <b class="beta">β pruebas</b>' : '') + '</div>';
    for (var i = 0; i < t.length; i++) h += '<div class="tab' + (i === tabs.act ? ' act' : '') + (i === tabs.sel ? ' sel' : '') + '">' + t[i].nombre + '</div>';
    h += '<div id="reloj">' + horaDe(ahora()) + '</div>';
    h += '<div id="conex" class="oculto"></div>';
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
    if (!forzar && ahora() - conexT < 30000) return;
    conexT = ahora();
    comprobarCuenta(function (c) { if (c) { conexInfo = c; pintarConex(); } });
  }
  setInterval(function () { if ($('tabs') && $('tabs').className.indexOf('oculto') < 0) actualizarConex(true); }, 60000);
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

