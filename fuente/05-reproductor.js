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

