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
  function cerrarParrilla() { mostrar($('parrilla'), false); ocultarTabs(); pantalla = 'tv'; reanudarVivo(); abrirGuia(); }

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

