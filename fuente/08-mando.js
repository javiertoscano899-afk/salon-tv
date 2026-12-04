  // ─── pieza 08-mando.js: el móvil como mando (emparejar con QR, conexión, órdenes). Se une con las demás en salon.js (herramientas/construir.sh); no es un archivo suelto.
  // ================================================================ mando desde el móvil
  // Emparejamiento = identificador de sala (12 bytes) + clave de cifrado (16 bytes), aleatorios, guardados en la tele.
  // El QR lleva ambos tras '#' (no llegan a ningún servidor). Nunca se escriben en el registro.
  var enlace = almacen.leer('enlace', null);       // { i: id, k: clave } en base64url
  var conexiones = [], kEnlace = null, movilVisto = 0, vistos = {}, ordenVistos = [];
  var TECLAS_MOVIL = /^(arriba|abajo|izquierda|derecha|ok|atras|canal\+|canal-|play|pausa|playpausa|stop|ff|rew|d\d)$/;

  function tema(x) { return 'elterron/v1/' + enlace.i + '/' + x; }
  function urlMando() {
    var dir = location.pathname.replace(/[^\/]*$/, '');      // …/salon-tv/  o  …/salon-tv/beta/
    return location.protocol + '//' + location.hostname + dir + 'mando/#i=' + enlace.i + '&k=' + enlace.k;
  }
  function crearEnlace() {
    enlace = { i: b64url(azar(12)), k: b64url(azar(16)), creado: ahora() };
    almacen.guardar('enlace', enlace);
    log('mando · emparejamiento nuevo creado');
  }

  function iniciarEnlace() {
    cerrarConexiones();
    if (!enlace || !hayCifrado() || !window.WebSocket) { if (enlace) log('mando · esta tele no puede cifrar o no tiene WebSocket'); return; }
    claveCifrado(deB64url(enlace.k)).then(function (k) {
      kEnlace = k;
      // Conectar a todos los servidores a la vez: el móvil puede llegar solo a uno de ellos.
      for (var i = 0; i < SERVIDORES_MENSAJERIA.length; i++) conectar(i, 0);
    }, function () { log('mando · no se pudo preparar la clave'); });
  }
  function conectar(i, espera) {
    var c = conexiones[i] = { i: i, m: null, abierta: false, espera: espera };
    c.m = new Mensajeria(SERVIDORES_MENSAJERIA[i], {
      estado: function (e) {
        if (conexiones[i] !== c) return;
        if (e === 'abierto') {
          c.abierta = true; c.espera = 0;
          c.m.suscribir(tema('m'));
          log('mando · servidor ' + (i + 1) + ' conectado');
          pintarEmparejar();
        } else {
          c.abierta = false;
          // Reconexión con espera creciente: 5 s, 10 s, 20 s… hasta 2 min.
          var sig = Math.min(120000, Math.max(5000, (espera || 2500) * 2));
          c.t = setTimeout(function () { if (conexiones[i] === c && enlace) conectar(i, sig); }, sig);
          pintarEmparejar();
        }
      },
      mensaje: function (t, datos) { recibir(datos); }
    });
  }
  function cerrarConexiones() {
    for (var i = 0; i < conexiones.length; i++) { var c = conexiones[i]; if (c) { clearTimeout(c.t); try { c.m.cerrar(); } catch (e) {} } }
    conexiones = [];
  }
  function servidoresAbiertos() { var n = 0; for (var i = 0; i < conexiones.length; i++) if (conexiones[i] && conexiones[i].abierta) n++; return n; }

  function recibir(datos) {
    if (!kEnlace) return;
    descifrar(kEnlace, datos).then(function (txt) {
      var m; try { m = JSON.parse(txt); } catch (e) { return; }
      // El mismo mensaje puede llegar por varios servidores: se atiende una sola vez.
      if (!m || !m.n || vistos[m.n]) return;
      vistos[m.n] = 1; ordenVistos.push(m.n); if (ordenVistos.length > 200) delete vistos[ordenVistos.shift()];
      atenderMovil(m);
    }, function () { /* mensaje de otra sala o manipulado: se ignora */ });
  }
  function atenderMovil(m) {
    var primera = ahora() - movilVisto > 60000;
    movilVisto = ahora();
    if (m.t === 'ver' && m.tipo !== 'youtube') { pararYoutube(); if (pantalla === 'ytb') cerrarYtb(); }   // otra cosa elegida en el móvil: se deja YouTube
    if (m.t === 'hola') {
      if (primera) { log('mando · móvil conectado'); if (pantalla !== 'emparejar') avisarBreve('📱 Móvil conectado'); }
      enviarEstado(); pintarEmparejar();
    } else if (m.t === 'tecla' && TECLAS_MOVIL.test(m.k || '')) {
      procesarTecla(m.k);
    } else if (m.t === 'ytclave' && typeof m.k === 'string') {
      guardarClaveYt(m.k);           // nunca va al registro
    } else if (m.t === 'ytcliente' && typeof m.id === 'string' && typeof m.secreto === 'string') {
      guardarClienteYt(m.id, m.secreto);   // nunca va al registro
    } else if (m.t === 'ytsalir') {
      cerrarSesionYt();
    } else if (m.t === 'ytbusqueda' && m.l && m.l.length !== undefined) {
      busquedaDesdeMovil(m);
    } else if (m.t === 'ver' && m.tipo === 'youtube' && typeof m.id === 'string') {
      verYoutube(m.id, m.titulo, m.canal);
    } else if (m.t === 'accion') {
      if (m.a !== 'apagar') pararYoutube();
      accionMovil(m.a);
    } else if (m.t === 'texto' && typeof m.v === 'string') {
      // Lo que se escribe en el móvil sustituye el contenido del campo activo de la tele (nunca va al registro).
      var campo = campoActivo();
      if (campo) { campo.el.value = m.v.slice(0, 300); vigilarEstado(); }
    } else if (m.t === 'texto_hecho') {
      if (pantalla === 'buscar') { if (busc.res.length) { busc.zona = 'res'; busc.sel = primeraSeleccionable(0, 1); pintarBuscar(); } }   // «Hecho» en el móvil: a los resultados
      else if (campoActivo()) procesarTecla('ok');     // igual que OK con el mando: confirma y pasa al siguiente
    } else if (m.t === 'editar') {
      // «Escribir» en el móvil con un campo seleccionado pero sin abrir: lo abre.
      if (pantalla === 'ajustes' && !aj.editando && campoSeleccionado()) procesarTecla('ok');
    } else if (m.t === 'pedir_cuenta') {
      pedirPermisoCuenta();
    } else if (m.t === 'ver' && m.tipo === 'canal' && typeof m.k === 'string') {
      verCanalDesdeMovil(m.k, m.cat);
    } else if (m.t === 'ver' && m.tipo === 'peli' && m.id) {
      verPeliDesdeMovil(m);
    } else if (m.t === 'ver' && m.tipo === 'ep' && m.serie && m.ep) {
      verEpisodioDesdeMovil(m);
    } else if (m.t === 'avisar' && typeof m.k === 'string' && m.ini) {
      // Aviso puesto (o quitado) desde la parrilla del móvil: lo guarda la tele, que es quien avisa.
      var c = canales[buscarClave(m.k)];
      if (c) {
        var clave = c.sid + ':' + m.ini;
        if (avisos[clave]) delete avisos[clave];
        else avisos[clave] = { k: c.k, ini: +m.ini, fin: +m.fin, titulo: String(m.titulo || ''), n: c.n, nombre: c.nombre };
        almacen.guardar('avisos', avisos);
        log('mando · aviso cambiado desde el móvil · avisos=' + Object.keys(avisos).length);
        if (pantalla === 'parrilla') pintarParrilla();
      }
    } else if (m.t === 'progreso') {
      enviarProgreso();
    } else if (m.t === 'fav' && typeof m.k === 'string' && buscarClave(m.k) >= 0) {
      if (favs[m.k]) delete favs[m.k]; else favs[m.k] = 1;
      almacen.guardar('favs', favs);
      log('mando · favorito cambiado desde el móvil');
      if (pantalla === 'guia') pintarGuia();
    } else if (m.t === 'canal' && /^\d{1,4}$/.test(m.v || '')) {
      // Número de canal entero en un solo mensaje (si fueran sueltos podrían llegar desordenados).
      if (pantalla === 'peli') salirVod();
      if (pantalla !== 'tv' && pantalla !== 'guia') irATab('directo');
      for (var i = 0; i < m.v.length; i++) procesarTecla('d' + m.v.charAt(i));
    }
    vigilarEstado();
  }
  // Órdenes que solo existen en el móvil (botones que el mando físico no tiene).
  function accionMovil(a) {
    log('mando · acción ' + a);
    if (a === 'inicio') {
      if (pantalla === 'peli') salirVod();
      irATab('inicio');
    } else if (a === 'guia') {
      if (pantalla === 'peli') salirVod();
      if (pantalla !== 'guia') irATab('directo');
    } else if (a === 'ajustes') {
      if (pantalla === 'peli') salirVod();
      irATab('ajustes');
    } else if ((a === 'audio' || a === 'subs') && pantalla === 'peli') {
      mostrarCtl(); abrirMenu(a);
    } else if (a === 'anterior' && pantalla === 'tv' && anterior >= 0) {
      reproducir(anterior);
    } else if (a === 'via' && pantalla === 'tv') {
      procesarTecla('play');
    } else if (a === 'apagar' && puedeApagar) {
      // LG: la app va dentro del lanzador del icono (lg/app/index.html), que tiene permiso para apagar la tele.
      log('mando · apagar la tele');
      try { window.parent.postMessage({ elterron: 'apagar' }, '*'); } catch (e) {}
    }
  }
  // ---- apagar la tele (solo LG): el lanzador avisa al cargar de que sabe apagarla.
  var puedeApagar = false;
  var MARCA_TELE = /Web0S/i.test((window.navigator && navigator.userAgent) || '') ? 'LG' : 'Hisense';
  window.addEventListener('message', function (e) {
    var d = e.data;
    if (window.parent === window || e.source !== window.parent || !d || d.elterron !== 'hola') return;
    if (!puedeApagar) { puedeApagar = !!d.apagar; log('lanzador LG · apagar=' + puedeApagar); vigilarEstado(); }
  });

  // ---- ver un canal elegido en el móvil (y que ▲▼ sigan la lista desde la que se eligió)
  function verCanalDesdeMovil(k, cat) {
    var idx = buscarClave(k);
    if (idx < 0) return;
    if (cat && (cat === '*todos' || cat === '*fav' || nombreCategoria(cat))) { zapCat = cat; almacen.guardar('zapcat', zapCat); }
    if (pantalla === 'peli') salirVod();
    mostrar($('bib'), false); mostrar($('serie'), false); mostrar($('ajustes'), false); mostrar($('emparejar'), false);
    if (pantalla === 'guia') cerrarGuia();
    ocultarTabs(); pantalla = 'tv';
    log('mando · canal elegido desde el móvil');
    reproducir(idx);
  }

  // ---- películas y episodios elegidos en el móvil
  function volverDesde() { return pantalla === 'bib' ? 'bib' : (pantalla === 'serie' ? 'serie' : 'directo'); }
  function prepararVerDesdeMovil() {
    mostrar($('ajustes'), false); mostrar($('emparejar'), false);
    if (pantalla === 'guia') cerrarGuia();
  }
  function verPeliDesdeMovil(m) {
    var it = { nombre: String(m.nombre || 'Película'), tipo: 'peli', id: m.id, ext: String(m.ext || 'mp4'), k: 'm' + m.id, img: urlImg(m.img) };
    if (!compatible(it)) { avisarBreve('Ese archivo (' + esc(it.ext.toUpperCase()) + ') no lo reproduce esta tele'); return; }
    var volver = pantalla === 'peli' ? (vod ? vod.volver : 'directo') : volverDesde();
    if (m.desdeInicio && progreso[it.k]) { delete progreso[it.k]; almacen.guardar('progreso', progreso); }
    prepararVerDesdeMovil();
    log('mando · película elegida desde el móvil');
    verVod([it], 0, { volver: volver });
  }
  function verEpisodioDesdeMovil(m) {
    var volver = pantalla === 'peli' ? (vod ? vod.volver : 'directo') : volverDesde();
    pedir('get_series_info&series_id=' + encodeURIComponent(m.serie), function (d) {
      var info = (d && d.info) || {}, eps = normalizarEpisodios(d && d.episodes), nombre = String(m.nombreSerie || info.name || ''), img = urlImg(m.img) || urlImg(info.cover);
      for (var t in eps) for (var j = 0; j < eps[t].length; j++) if (String(eps[t][j].id) === String(m.ep)) {
        var lista = eps[t].map(function (ep, x) {
          var inf = ep.info || {};
          return { nombre: limpiarNombre(ep.title) || ('Episodio ' + (x + 1)), num: ep.episode_num || (x + 1), tipo: 'ep', id: ep.id, ext: ep.container_extension || 'mp4', k: 'e' + ep.id,
                   serie: nombre, temp: t, sid: m.serie, img: img, cod: ((inf.video || {}).codec_name || '?') + '/' + ((inf.audio || {}).codec_name || '?'), kbps: parseInt(inf.bitrate, 10) || 0 };
        });
        if (!compatible(lista[j])) { avisarBreve('Ese episodio no lo reproduce esta tele'); return; }
        if (m.desdeInicio && progreso[lista[j].k]) { delete progreso[lista[j].k]; almacen.guardar('progreso', progreso); }
        prepararVerDesdeMovil();
        log('mando · episodio elegido desde el móvil');
        verVod(lista, j, { volver: volver });
        return;
      }
      avisarBreve('No encuentro ese episodio');
    }, function () { avisarBreve('No se pudo cargar la serie'); });
  }
  // «Seguir viendo»: lo que hay a medias en la tele (viaja cifrado; nunca va al registro)
  function enviarProgreso() {
    var l = [];
    for (var k in progreso) { var p = progreso[k]; l.push({ k: k, t: p.t, d: p.d, ts: p.ts, nombre: p.nombre, tipo: p.tipo, id: p.id, ext: p.ext, serie: p.serie || '', img: p.img || '', sid: p.sid || '' }); }
    l.sort(function (a, b) { return b.ts - a.ts; });
    enviarAlMovil({ t: 'progreso', l: l.slice(0, 40) });
  }

  // ---- datos de la cuenta para el móvil: doble permiso (en el móvil y aquí, con el mando)
  var permiso = null;
  function pedirPermisoCuenta() {
    if (cfg.fuente !== 'xtream' || !cfg.servidor) { enviarAlMovil({ t: 'cuenta_no', motivo: 'sin cuenta' }); return; }
    if (permiso) return;
    permiso = { sel: 0, t: setTimeout(function () { responderPermiso(false); }, 60000) };
    pintarPermiso();
    mostrar($('permiso'), true);
    log('mando · el móvil pide los datos de la cuenta (esperando permiso)');
  }
  function pintarPermiso() {
    var b = ['Permitir', 'No'], h = '';
    for (var i = 0; i < b.length; i++) h += '<div class="bt' + (i === permiso.sel ? ' sel' : '') + '">' + b[i] + '</div>';
    $('permBotones').innerHTML = h;
  }
  function responderPermiso(si) {
    if (!permiso) return;
    clearTimeout(permiso.t); permiso = null; mostrar($('permiso'), false);
    if (si) { enviarAlMovil({ t: 'cuenta', s: base(), u: cfg.usuario, p: cfg.clave }); log('mando · datos de la cuenta enviados al móvil (cifrados)'); avisarBreve('✓ Datos enviados al móvil'); }
    else { enviarAlMovil({ t: 'cuenta_no', motivo: 'rechazado' }); log('mando · permiso de cuenta rechazado'); }
  }
  // Teclas mientras se muestra la pregunta (tienen prioridad sobre la pantalla de debajo).
  function teclaPermiso(k) {
    if (!permiso) return false;
    if (k === 'izquierda') permiso.sel = 0; else if (k === 'derecha') permiso.sel = 1;
    else if (k === 'ok') { responderPermiso(permiso.sel === 0); return true; }
    else if (k === 'atras') { responderPermiso(false); return true; }
    pintarPermiso(); return true;
  }

  // ---- campos de texto de la tele (ajustes; más adelante el buscador)
  var ETIQUETAS = { servidor: 'Servidor', usuario: 'Usuario', clave: 'Contraseña' };
  function campoDeFila(fila) {
    var n = fila && fila.getAttribute && fila.getAttribute('data-campo'), inp = fila && fila.querySelector && fila.querySelector('input');
    return n && inp ? { id: n, etiqueta: ETIQUETAS[n] || n, el: inp, clave: n === 'clave' } : null;
  }
  function campoActivo() {
    if (pantalla === 'buscar') return { id: 'buscar', etiqueta: 'Buscar', el: campoBuscar, clave: false };   // en Buscar siempre se puede escribir
    return pantalla === 'ajustes' && aj.editando ? campoDeFila(aj.filas[aj.sel]) : null;
  }
  function campoSeleccionado() { return pantalla === 'ajustes' ? campoDeFila(aj.filas[aj.sel]) : null; }

  // ---- lo que se está viendo, para enseñarlo en el móvil (viaja cifrado; nunca va al registro)
  function construirEstado() {
    var s = { t: 'estado', pantalla: pantalla, tele: MARCA_TELE, apagar: puedeApagar, ytk: !!claveYt(), ytc: !!clienteYt(), yts: sesionYt() };
    if ((pantalla === 'tv' || pantalla === 'guia' || pantalla === 'parrilla') && actual >= 0 && canales[actual] && !vivoParado && !vivoSilenciado) {
      var c = canales[actual], ep = c.sid && epgMemo[c.sid] && vigentes(epgMemo[c.sid].l);
      s.vivo = { n: c.n, k: c.k, nombre: c.nombre, logo: c.logo || '', lista: nombreZap(), zap: zapCat };
      if (ep) s.vivo.prog = { titulo: ep[0].titulo, ini: ep[0].ini, fin: ep[0].fin };
    }
    if (pantalla === 'peli' && vod) {
      var it = vod.it, d = Math.floor(dVod());
      s.peli = { titulo: it.nombre, sup: it.tipo === 'ep' ? (it.serie + (it.temp ? ' · T' + it.temp + ' · E' + it.num : '')) : 'Película',
                 img: it.img || '', d: d, t: Math.floor(tVod()), pausa: !!video.paused, ep: it.tipo === 'ep' };
    }
    var fl = []; for (var fk in favs) fl.push(fk); s.favs = fl;
    var av = []; for (var ak in avisos) av.push(avisos[ak].k + ':' + avisos[ak].ini); s.avisos = av;   // para marcar 🔔 en la parrilla del móvil
    var ca = campoActivo(), cs = campoSeleccionado();
    if (ca) s.campo = { id: ca.id, etiqueta: ca.etiqueta, clave: ca.clave, valor: ca.el.value || '' };
    else if (cs) s.campoSel = { id: cs.id, etiqueta: cs.etiqueta };
    s.prog = 0; for (var pk in progreso) s.prog = Math.max(s.prog, progreso[pk].ts || 0);   // marca de cambio de «Seguir viendo»
    if (pantalla === 'bib') s.menu = bib.modo === 'pelis' ? 'Películas' : 'Series';
    if (pantalla === 'serie') s.menu = se.info ? se.info.nombre : 'Serie';
    if (pantalla === 'buscar') s.menu = 'Buscar';
    if (pantalla === 'parrilla') s.menu = 'Parrilla de programación';
    if (pantalla === 'ytb') s.menu = 'YouTube';
    if (pantalla === 'youtube') { var yx = datosYoutube(); s.menu = 'YouTube'; s.yt = { titulo: yt.titulo, canal: yt.canal, id: yt.id, t: Math.floor(yx.t), d: Math.floor(yx.d), pausa: yx.pausa }; }
    return s;
  }
  var ultimoEstado = '', ultimoEnvio = 0;
  // Se comprueba cada segundo mientras el móvil esté activo; solo se envía si algo cambia (o cada 10 s en una película, por el tiempo).
  function vigilarEstado() {
    if (!kEnlace || ahora() - movilVisto > 120000) return;
    var s = construirEstado(), firma = JSON.stringify(s).replace(/"t":\d+,/, '');
    if (firma !== ultimoEstado || (s.peli && ahora() - ultimoEnvio > 10000)) { ultimoEstado = firma; ultimoEnvio = ahora(); enviarAlMovil(s); }
  }
  setInterval(vigilarEstado, 1000);
  function enviarAlMovil(obj) {
    if (!kEnlace || !servidoresAbiertos()) return;
    obj.n = aHex(azar(8));
    cifrar(kEnlace, JSON.stringify(obj)).then(function (c) {
      for (var i = 0; i < conexiones.length; i++) if (conexiones[i] && conexiones[i].abierta) conexiones[i].m.publicar(tema('t'), c);
    });
  }
  function enviarEstado() { var s = construirEstado(); ultimoEstado = JSON.stringify(s).replace(/"t":\d+,/, ''); ultimoEnvio = ahora(); enviarAlMovil(s); }

  // ---- pantalla «Emparejar móvil»
  var emp = { sel: 0, confirmar: false };
  function abrirEmparejar() {
    if (!hayCifrado()) { $('ajEstado').innerHTML = '✘ Esta tele no permite el cifrado necesario para el mando del móvil.'; return; }
    if (!enlace) { crearEnlace(); iniciarEnlace(); }
    else if (!conexiones.length) iniciarEnlace();
    pantalla = 'emparejar'; emp.sel = 0; emp.confirmar = false;
    mostrar($('ajustes'), false); mostrar($('emparejar'), true);
    var qr = qrcode(0, 'M'); qr.addData(urlMando()); qr.make();
    $('empQR').innerHTML = qr.createSvgTag(7, 4);
    pintarEmparejar();
    log('mando · pantalla de emparejar abierta');
  }
  function pintarEmparejar() {
    if (pantalla !== 'emparejar') return;
    var n = servidoresAbiertos(), conectado = ahora() - movilVisto < 120000;
    $('empEstado').innerHTML = conectado ? '<span style="color:#7ee0a1">✓ Móvil conectado. Ya puedes usarlo como mando.</span>'
      : (n ? 'Esperando al móvil… <span class="gris">(conectada a ' + n + ' de ' + SERVIDORES_MENSAJERIA.length + ' servidores)</span>'
           : 'Conectando con los servidores…');
    var b = emp.confirmar ? ['Sí, crear uno nuevo', 'Cancelar'] : ['Volver', 'Cambiar emparejamiento'], h = '';
    for (var i = 0; i < b.length; i++) h += '<div class="bt' + (i === emp.sel ? ' sel' : '') + '">' + b[i] + '</div>';
    $('empBotones').innerHTML = h;
    $('empNota').innerHTML = emp.confirmar ? 'El móvil emparejado ahora <b>dejará de funcionar</b> y tendrás que volver a escanear el código.' : '';
  }
  function cerrarEmparejar() { mostrar($('emparejar'), false); abrirAjustes(); }
  function teclaEmparejar(k) {
    if (k === 'izquierda') emp.sel = 0;
    else if (k === 'derecha') emp.sel = 1;
    else if (k === 'atras') { if (emp.confirmar) { emp.confirmar = false; emp.sel = 0; } else { cerrarEmparejar(); return; } }
    else if (k === 'ok') {
      if (!emp.confirmar && emp.sel === 0) { cerrarEmparejar(); return; }
      if (!emp.confirmar && emp.sel === 1) { emp.confirmar = true; emp.sel = 1; }
      else if (emp.confirmar && emp.sel === 0) { movilVisto = 0; crearEnlace(); iniciarEnlace(); emp.confirmar = false; abrirEmparejar(); return; }
      else { emp.confirmar = false; emp.sel = 0; }
    }
    pintarEmparejar();
  }

