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

