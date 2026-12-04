  // ================================================================ YouTube (vídeos elegidos en el móvil)
  // Reproductor oficial de YouTube (IFrame API) a pantalla completa. Probado en la LG (webOS 4, Chrome 53): 1080p.
  // Mando: OK/▶❚❚ pausa · ◀ ▶ 10 s atrás/adelante · ▲▼ muestra la barra · ATRÁS/■ sale a Inicio.
  // El reproductor no recibe nunca el foco: las teclas siguen llegando a la app.
  var yt = { volver: 'inicio', desde: 0, player: null, listo: false, cargando: false, pendiente: null, titulo: '', canal: '', tBarra: null, tFoco: null, id: '' };
  var YT_ERRORES = { '2': 'El enlace del vídeo no es válido', '5': 'Este vídeo no se puede reproducir en la tele',
                     '100': 'El vídeo no existe o es privado', '101': 'Este vídeo no se puede ver fuera de YouTube',
                     '150': 'Este vídeo no se puede ver fuera de YouTube', '152': 'YouTube no deja ver este vídeo aquí', '153': 'YouTube no deja ver este vídeo aquí' };

  function cargarApiYoutube() {
    if (yt.cargando || (window.YT && window.YT.Player)) return;
    yt.cargando = true;
    window.onYouTubeIframeAPIReady = function () { log('youtube · API lista'); crearPlayerYoutube(); };
    try {
      var s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = function () { yt.cargando = false; cerrarYoutube(); avisarBreve('No se pudo conectar con YouTube'); };
      (document.head || document.body).appendChild(s);
    } catch (e) { yt.cargando = false; }
  }
  function crearPlayerYoutube() {
    if (yt.player || !yt.pendiente) return;
    var id = yt.pendiente; yt.pendiente = null;
    yt.player = new window.YT.Player('ytPlayer', {
      width: 1280, height: 720, videoId: id,
      playerVars: { start: Math.floor(yt.desde || 0), autoplay: 1, controls: 0, disablekb: 1, cc_load_policy: 0, hl: 'es', fs: 0, rel: 0, iv_load_policy: 3, playsinline: 1, modestbranding: 1,
                    origin: location.protocol + '//' + location.host },
      events: {
        onReady: function () { yt.listo = true; protegerFocoYoutube(); quitarSubsYt(); try { yt.player.playVideo(); } catch (e) {} },
        onApiChange: function () { quitarSubsYt(); },
        onStateChange: function (e) {
          if (e.data === 1) {
            avisar(''); log('youtube · reproduciendo'); quitarSubsYt();
            // Vídeo llegado por enlace (sin título): lo da el propio reproductor.
            try { var vd = yt.player.getVideoData() || {}; if (!yt.titulo && vd.title) yt.titulo = vd.title; if (!yt.canal && vd.author) yt.canal = vd.author; } catch (x) {}
          }
          if (e.data === 3) avisar('Cargando…');
          if (e.data === 0) { log('youtube · terminado'); apuntarHistYt(yt.id, yt.titulo, yt.canal, 1e9, 1); yt.id = ''; if (!siguienteYt()) cerrarYoutube(); return; }
          pintarBarraYoutube(e.data !== 1);
          vigilarEstado();
        },
        onError: function (e) {
          log('youtube · error ' + e.data);
          cerrarYoutube();
          avisarBreve(YT_ERRORES[String(e.data)] || 'YouTube no pudo reproducir este vídeo');
        }
      }
    });
  }
  // Que el marco de YouTube no se quede con las teclas del mando.
  function protegerFocoYoutube() {
    var f = $('ytPlayer');
    if (f && f.setAttribute) { f.setAttribute('tabindex', '-1'); f.setAttribute('allow', 'autoplay; encrypted-media'); }
    clearInterval(yt.tFoco);
    yt.tFoco = setInterval(function () {
      if (pantalla !== 'youtube') { clearInterval(yt.tFoco); return; }
      var a = document.activeElement;
      if (a && a.tagName === 'IFRAME') { try { a.blur(); } catch (e) {} try { window.focus(); } catch (e) {} }
    }, 500);
  }

  // Subtítulos: apagados siempre (YouTube los enciende solo según el idioma). ▼ los enciende y apaga.
  function quitarSubsYt() { if (yt.subs) return; try { yt.player.unloadModule('captions'); } catch (e) {} try { yt.player.unloadModule('cc'); } catch (e) {} }
  function alternarSubsYt() {
    yt.subs = !yt.subs;
    try { if (yt.subs) { yt.player.loadModule('captions'); yt.player.setOption('captions', 'track', { languageCode: 'es' }); } else quitarSubsYt(); } catch (e) {}
    avisarBreve(yt.subs ? 'Subtítulos activados' : 'Subtítulos desactivados');
  }
  // Al terminar: el siguiente de la fila desde la que se eligió (como en YouTube), tras 6 s. OK = ya · ATRÁS = no.
  function siguienteYt() {
    var l = yt.lista, i = yt.pos + 1;
    if (!l || !l[i]) return false;
    var v = l[i], quedan = 6;
    yt.esperando = true;
    (function cuenta() {
      if (!yt.esperando) return;
      $('ytBarra').innerHTML = '<div class="ytSig"><div class="ytSigSup">A continuación · ' + quedan + ' s</div><div class="ytSigT">' + esc(v.titulo) + '</div>' +
        '<div class="ytSigC">' + esc(v.canal || '') + '</div><div class="ytAyuda2">OK ver ahora · ATRÁS cancelar</div></div>';
      mostrar($('ytBarra'), true);
      if (quedan-- <= 0) { yt.esperando = false; verYoutube(v.id, v.titulo, v.canal, { volver: yt.volver, lista: l, pos: i }); return; }
      yt.tSig = setTimeout(cuenta, 1000);
    })();
    return true;
  }
  function verYoutube(id, titulo, canal, op) {
    if (!/^[\w-]{11}$/.test(String(id || ''))) return;
    op = op || {};
    log('youtube · ver');
    yt.esperando = false; clearTimeout(yt.tSig);
    yt.lista = op.lista || null; yt.pos = op.pos || 0;
    if (pantalla === 'youtube') guardarPosYt();
    yt.volver = op.volver || (pantalla === 'ytb' || (pantalla === 'youtube' && yt.volver === 'ytb') ? 'ytb' : 'inicio');
    if (pantalla === 'ytb') cerrarYtb();
    // Por dónde ibas (si lo dejaste a medias): se retoma ahí.
    yt.desde = op.desde || posicionHistYt(id) || 0;
    if (pantalla === 'peli') salirVod();
    apartarVivo();
    mostrar($('guia'), false); mostrar($('barra'), false); mostrar($('bib'), false); mostrar($('serie'), false); mostrar($('ajustes'), false);
    mostrar($('emparejar'), false); mostrar($('buscar'), false); mostrar($('parrilla'), false); mostrar($('inicio'), false);
    ocultarTabs();
    pantalla = 'youtube';
    yt.titulo = String(titulo || ''); yt.canal = String(canal || ''); yt.id = id;
    mostrar($('yt'), true);
    avisar('Cargando…');
    pintarBarraYoutube(true);
    if (yt.player && yt.listo) { try { yt.player.loadVideoById({ videoId: id, startSeconds: Math.floor(yt.desde) }); } catch (e) {} protegerFocoYoutube(); }
    else { yt.pendiente = id; if (window.YT && window.YT.Player) crearPlayerYoutube(); else cargarApiYoutube(); }
    vigilarEstado();
  }
  function guardarPosYt() {
    var x = datosYoutube();
    if (yt.id && x.d) apuntarHistYt(yt.id, yt.titulo, yt.canal, x.t, x.d);
  }
  function pararYoutube() {
    if (pantalla !== 'youtube') return;
    yt.esperando = false; clearTimeout(yt.tSig);
    guardarPosYt();
    try { if (yt.player && yt.listo) yt.player.stopVideo(); } catch (e) {}
    clearInterval(yt.tFoco); clearTimeout(yt.tBarra);
    mostrar($('yt'), false); avisar('');
    pantalla = 'tv';
  }
  function cerrarYoutube() {
    if (pantalla !== 'youtube') return;
    yt.esperando = false; clearTimeout(yt.tSig);
    guardarPosYt();
    try { if (yt.player && yt.listo) yt.player.stopVideo(); } catch (e) {}
    clearInterval(yt.tFoco); clearTimeout(yt.tBarra);
    mostrar($('yt'), false);
    avisar('');
    if (yt.volver === 'ytb') abrirYtb(); else abrirInicio();
  }

  function datosYoutube() {
    var p = yt.player, t = 0, d = 0, pausa = true;
    try { if (p && yt.listo) { t = p.getCurrentTime() || 0; d = p.getDuration() || 0; pausa = p.getPlayerState() !== 1; } } catch (e) {}
    return { t: t, d: d, pausa: pausa };
  }
  // Barra de abajo con el título y el tiempo. Se queda fija en pausa; si no, se esconde a los 4 s.
  function pintarBarraYoutube(fija) {
    var x = datosYoutube(), pc = x.d ? Math.min(100, 100 * x.t / x.d) : 0;
    $('ytBarra').innerHTML = '<div class="ytTit">' + esc(yt.titulo || 'YouTube') + '</div>' +
      '<div class="ytSub">' + (yt.canal ? esc(yt.canal) + ' · ' : '') + (x.pausa ? '❚❚ En pausa' : '▶ Reproduciendo') + '</div>' +
      '<div class="ytLinea"><span>' + hhmm(x.t) + '</span><div class="ytPb"><div style="width:' + pc.toFixed(1) + '%"></div></div><span>' + (x.d ? hhmm(x.d) : '') + '</span></div>' +
      '<div class="ytAyuda">OK pausa · ◀ ▶ 10 s · ▼ subtítulos · ATRÁS salir</div>';
    mostrar($('ytBarra'), true);
    clearTimeout(yt.tBarra);
    if (!fija && !x.pausa) yt.tBarra = setTimeout(function () { mostrar($('ytBarra'), false); }, 4000);
  }

  function teclaYoutube(k) {
    var p = yt.player;
    if (yt.esperando) {
      if (k === 'ok') { yt.esperando = false; clearTimeout(yt.tSig); var v = yt.lista[yt.pos + 1]; verYoutube(v.id, v.titulo, v.canal, { volver: yt.volver, lista: yt.lista, pos: yt.pos + 1 }); }
      else if (k === 'atras' || k === 'stop') { yt.esperando = false; clearTimeout(yt.tSig); cerrarYoutube(); }
      return;
    }
    if (k === 'atras' || k === 'stop') { cerrarYoutube(); return; }
    if (k === 'abajo') { alternarSubsYt(); pintarBarraYoutube(false); return; }
    if (!p || !yt.listo) return;
    try {
      if (k === 'ok' || k === 'playpausa' || k === 'play' || k === 'pausa') {
        var enPausa = p.getPlayerState() !== 1;
        if (k === 'pausa' || (!enPausa && k !== 'play')) p.pauseVideo(); else p.playVideo();
      } else if (k === 'izquierda' || k === 'rew') p.seekTo(Math.max(0, p.getCurrentTime() - (k === 'rew' ? 30 : 10)), true);
      else if (k === 'derecha' || k === 'ff') p.seekTo(p.getCurrentTime() + (k === 'ff' ? 30 : 10), true);
    } catch (e) {}
    pintarBarraYoutube(false);
    vigilarEstado();
  }
