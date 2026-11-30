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
    if (m.t === 'hola') {
      if (primera) { log('mando · móvil conectado'); if (pantalla !== 'emparejar') avisarBreve('📱 Móvil conectado'); }
      enviarEstado(); pintarEmparejar();
    } else if (m.t === 'tecla' && TECLAS_MOVIL.test(m.k || '')) {
      procesarTecla(m.k);
    } else if (m.t === 'accion') {
      accionMovil(m.a);
    } else if (m.t === 'texto' && typeof m.v === 'string') {
      // Lo que se escribe en el móvil sustituye el contenido del campo activo de la tele (nunca va al registro).
      var campo = campoActivo();
      if (campo) { campo.el.value = m.v.slice(0, 300); vigilarEstado(); }
    } else if (m.t === 'texto_hecho') {
      if (campoActivo()) procesarTecla('ok');          // igual que OK con el mando: confirma y pasa al siguiente
    } else if (m.t === 'editar') {
      // «Escribir» en el móvil con un campo seleccionado pero sin abrir: lo abre.
      if (pantalla === 'ajustes' && !aj.editando && campoSeleccionado()) procesarTecla('ok');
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
    if (a === 'guia' || a === 'inicio') {
      if (pantalla === 'peli') salirVod();
      if (pantalla !== 'guia') irATab('directo');
      if (a === 'inicio' && pantalla === 'guia') { tabs.foco = true; pintarTabs(); pintarGuia(); }
    } else if (a === 'ajustes') {
      if (pantalla === 'peli') salirVod();
      irATab('ajustes');
    } else if ((a === 'audio' || a === 'subs') && pantalla === 'peli') {
      mostrarCtl(); abrirMenu(a);
    } else if (a === 'anterior' && pantalla === 'tv' && anterior >= 0) {
      reproducir(anterior);
    } else if (a === 'via' && pantalla === 'tv') {
      procesarTecla('play');
    }
  }

  // ---- campos de texto de la tele (ajustes; más adelante el buscador)
  var ETIQUETAS = { servidor: 'Servidor', usuario: 'Usuario', clave: 'Contraseña' };
  function campoDeFila(fila) {
    var n = fila && fila.getAttribute && fila.getAttribute('data-campo'), inp = fila && fila.querySelector && fila.querySelector('input');
    return n && inp ? { id: n, etiqueta: ETIQUETAS[n] || n, el: inp, clave: n === 'clave' } : null;
  }
  function campoActivo() { return pantalla === 'ajustes' && aj.editando ? campoDeFila(aj.filas[aj.sel]) : null; }
  function campoSeleccionado() { return pantalla === 'ajustes' ? campoDeFila(aj.filas[aj.sel]) : null; }

  // ---- lo que se está viendo, para enseñarlo en el móvil (viaja cifrado; nunca va al registro)
  function construirEstado() {
    var s = { t: 'estado', pantalla: pantalla };
    if ((pantalla === 'tv' || pantalla === 'guia') && actual >= 0 && canales[actual] && !vivoParado) {
      var c = canales[actual], ep = c.sid && epgMemo[c.sid] && vigentes(epgMemo[c.sid].l);
      s.vivo = { n: c.n, nombre: c.nombre, logo: c.logo || '', lista: nombreZap() };
      if (ep) s.vivo.prog = { titulo: ep[0].titulo, ini: ep[0].ini, fin: ep[0].fin };
    }
    if (pantalla === 'peli' && vod) {
      var it = vod.it, d = video.duration > 0 && video.duration !== Infinity ? Math.floor(video.duration) : 0;
      s.peli = { titulo: it.nombre, sup: it.tipo === 'ep' ? (it.serie + (it.temp ? ' · T' + it.temp + ' · E' + it.num : '')) : 'Película',
                 img: it.img || '', d: d, t: Math.floor(video.currentTime || 0), pausa: !!video.paused, ep: it.tipo === 'ep' };
    }
    var ca = campoActivo(), cs = campoSeleccionado();
    if (ca) s.campo = { id: ca.id, etiqueta: ca.etiqueta, clave: ca.clave, valor: ca.el.value || '' };
    else if (cs) s.campoSel = { id: cs.id, etiqueta: cs.etiqueta };
    if (pantalla === 'bib') s.menu = bib.modo === 'pelis' ? 'Películas' : 'Series';
    if (pantalla === 'serie') s.menu = se.info ? se.info.nombre : 'Serie';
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

