/* ElTerrónTV · app del móvil: mando + segunda pantalla (directo; películas y series en el siguiente paso).
 * Habla con la tele por mensajería cifrada de extremo a extremo (enlace.js) y, con permiso, consulta
 * directamente el servidor IPTV para las listas. Nada de esto sale del móvil salvo hacia la tele y el servidor IPTV.
 */
(function () {
  'use strict';
  var E = window.Enlace, $ = function (id) { return document.getElementById(id); };
  var BETA = /\/beta\//.test(location.pathname);
  // La β del mando se deja oculta (coherente con la tele, que ya no la muestra).
  var GUARDA = { enlace: 'elterron.enlace', cuenta: 'elterron.cuenta', canales: 'elterron.canales', cat: 'elterron.cat', vista: 'elterron.vista' };
  function leer(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function guardar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function borrar(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function esc(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  // Nombres "de adorno" (𝗟𝗔 𝟭 ᴴᴰ, Ｃａｎａｌ…) → letras normales; títulos TODO EN MAYÚSCULAS → formato normal,
  // respetando siglas cortas (HD, TV, T2, 4K…) y las conocidas (DAZN, NCIS…).
  var SIGLAS = /^(f?hd|uhd|sd|4k|8k|hevc|h26[45]|tv|dazn|ncis|espn|fifa|uefa|nba|nfl|ufc|wwe|mtv|cnn|bbc|hbo|amc|tnt|axn|tcm|rtve|ccma|vip|dj|usa|uk|eeuu|csi|uci|fbi|cia|ovni|nasa|onu|ue|ee|bbva|psg|cat|ii|iii|iv|vi|vii|viii|ix|xi|xii|es|mx|ar|pt|fr|latam|lat|vo|vose)$/i;
  var MINUSC = { de: 1, del: 1, la: 1, las: 1, el: 1, los: 1, y: 1, e: 1, o: 1, u: 1, a: 1, en: 1, con: 1, por: 1, para: 1, un: 1, una: 1, al: 1, of: 1, the: 1, and: 1 };
  function limpiarNombre(t) {
    t = String(t == null ? '' : t);
    if (t.normalize) { try { t = t.normalize('NFKC'); } catch (e) {} }
    t = t.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
    var letras = t.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g, '');
    if (letras.length >= 6 && letras === letras.toUpperCase()) {
      var ws = t.split(' ');
      t = ws.map(function (w, i) {
        var lw = w.toLowerCase(), trasDosPuntos = i > 0 && /[:.\-–]$/.test(ws[i - 1]);
        if (/\d/.test(w) || SIGLAS.test(w.replace(/[^A-Za-z0-9]/g, ''))) return w;
        if (i > 0 && MINUSC[lw] && !trasDosPuntos) return lw;
        return lw.replace(/^([^a-záéíóúüñ]*)([a-záéíóúüñ])/, function (m, a, b) { return a + b.toUpperCase(); });
      }).join(' ');
    }
    return t.replace(/\b(f?hd|uhd|sd|4k|8k)\b/gi, function (s) { return s.toUpperCase(); });
  }
  function urlImg(u) { u = String(Object.prototype.toString.call(u) === '[object Array]' ? (u[0] || '') : (u || '')); return /^(https?:\/\/|data:image\/)/i.test(u) ? u.replace(/^http:\/\//i, 'https://') : ''; }
  function hhmm(s) { s = Math.max(0, Math.floor(s)); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (x < 10 ? '0' : '') + x; }
  function hora(ms) { var d = new Date(ms); return (d.getHours() < 10 ? '0' : '') + d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes(); }
  function b64(t) { if (!t) return ''; try { return decodeURIComponent(escape(atob(t))); } catch (e) { return String(t); } }
  var tAviso = null;
  function aviso(t) { var a = $('aviso'); a.textContent = t; a.style.display = 'block'; clearTimeout(tAviso); tAviso = setTimeout(function () { a.style.display = 'none'; }, 2200); }
  function vibrar() { if (navigator.vibrate) navigator.vibrate(10); }

  // ================================================================ pestañas
  var vistaActual = 'vMando';
  function irVista(v) {
    vistaActual = v;
    var ss = document.querySelectorAll('.vista'); for (var i = 0; i < ss.length; i++) ss[i].className = 'vista' + (ss[i].id === v ? ' si' : '');
    var bs = document.querySelectorAll('nav button'); for (var j = 0; j < bs.length; j++) bs[j].className = bs[j].getAttribute('data-v') === v ? 'on' : '';
    guardar(GUARDA.vista, v);
    if (v === 'vDirecto') abrirDirecto();
    if (v === 'vPelis') abrirBibM('pelis');
    if (v === 'vSeries') abrirBibM('series');
    if (v === 'vBuscar') abrirBuscarM();
    if (v === 'vYoutube') abrirYoutubeM();
    pintarMini(); window.scrollTo(0, 0);
  }
  var navs = document.querySelectorAll('nav button');
  for (var n = 0; n < navs.length; n++) navs[n].addEventListener('click', function () { irVista(this.getAttribute('data-v')); vibrar(); });

  // ================================================================ modo demostración (capturas de diseño, sin conexión)
  var demo = /[#&]demo=(\w+)/.exec(location.hash || '');

  // ================================================================ emparejamiento y conexión con la tele
  // Varias teles: el móvil recuerda todas las emparejadas ({ i, k, nombre }) y manda a la elegida.
  var TELES = 'elterron.teles', ACTUAL = 'elterron.teleActual';
  var teles = leer(TELES, null), actual = leer(ACTUAL, 0);
  if (!teles) { var viejo = leer(GUARDA.enlace, null); teles = viejo ? [{ i: viejo.i, k: viejo.k, nombre: '' }] : []; }
  var m = /[#&]i=([A-Za-z0-9_-]+)&k=([A-Za-z0-9_-]+)/.exec(location.hash || ''), enlace = null;
  if (m) {   // código nuevo escaneado: se añade (o se actualiza su clave) y pasa a ser la elegida
    var ya = -1; teles.forEach(function (t, j) { if (t.i === m[1]) ya = j; });
    if (ya < 0) { teles.push({ i: m[1], k: m[2], nombre: '' }); ya = teles.length - 1; } else teles[ya].k = m[2];
    actual = ya;
    // Normalmente limpiamos el código de la URL. Pero si lleva «fijo=1» es un acceso directo de
    // la pantalla de inicio (memoria aislada): lo dejamos para que al abrir el icono siga emparejado.
    if (!/[#&]fijo=1/.test(location.hash || '')) history.replaceState(null, '', location.pathname);
  }
  actual = Math.max(0, Math.min(actual, teles.length - 1));
  guardar(TELES, teles); guardar(ACTUAL, actual);
  enlace = teles[actual] || null;
  if (enlace) guardar(GUARDA.enlace, { i: enlace.i, k: enlace.k });
  function nombreTele(t, j) { return t.nombre || 'Tele ' + (j + 1); }
  function ponerNombreTele(marca) {   // la tele dice su marca (LG/Hisense) la primera vez que contesta
    if (!enlace || enlace.nombre || !marca) return;
    var n = marca, iguales = teles.filter(function (t) { return t !== enlace && t.nombre && t.nombre.indexOf(marca) === 0; }).length;
    if (iguales) n += ' ' + (iguales + 1);
    enlace.nombre = n; guardar(TELES, teles);
  }
  function cambiarTele(j) { guardar(ACTUAL, j); guardar(GUARDA.enlace, { i: teles[j].i, k: teles[j].k }); location.replace(location.pathname); }
  function pintarTeles() {
    $('telesLista').innerHTML = teles.map(function (t, j) {
      return '<div class="teleFila' + (j === actual ? ' si' : '') + '" data-j="' + j + '"><span class="n">📺 ' + esc(nombreTele(t, j)) + '</span>' +
        '<span class="x">' + (j === actual ? 'elegida' : 'tocar para elegir') + '</span>' +
        '<button class="ren" data-j="' + j + '" aria-label="Cambiar nombre">✏️</button></div>';
    }).join('');
    [].forEach.call(document.querySelectorAll('.teleFila .ren'), function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation(); var j = +b.getAttribute('data-j'); vibrar();
        var nuevo = prompt('Nombre de esta tele:', teles[j].nombre || '');
        if (nuevo == null) return;
        teles[j].nombre = nuevo.replace(/^\s+|\s+$/g, '');
        guardar(TELES, teles); pintarTeles();
      });
    });
    [].forEach.call(document.querySelectorAll('.teleFila'), function (f) {
      f.addEventListener('click', function () { var j = +f.getAttribute('data-j'); vibrar(); if (j === actual) { $('teles').className = 'capa'; return; } cambiarTele(j); });
    });
  }
  var clave = null, con = null, idx = 0, teleVista = 0, tHola = null;
  function tema(x) { return 'elterron/v1/' + enlace.i + '/' + x; }
  function estado(clase, txt) {
    $('punto').className = clase;
    $('estadoTxt').innerHTML = (teles.length > 1 && enlace ? '<b>' + esc(nombreTele(enlace, actual)) + '</b> · ' : '') + esc(txt);
    $('flechaTele').style.display = teles.length > 1 ? '' : 'none';
  }
  $('estado').addEventListener('click', function () { if (!teles.length) return; pintarTeles(); $('teles').className = 'capa si'; vibrar(); });
  $('telesCerrar').addEventListener('click', function () { $('teles').className = 'capa'; });
  $('telesInicio').addEventListener('click', function () {
    if (!teles.length) return; var t = teles[actual]; vibrar();
    // Dejamos el emparejado (con «fijo=1») en la URL para que «Añadir a pantalla de inicio» lo capture
    // y el icono abra el mando siempre emparejado, pese a tener memoria aislada de Safari.
    location.hash = 'i=' + t.i + '&k=' + t.k + '&fijo=1';
    var ios = /iP(hone|ad|od)/.test(navigator.userAgent);
    alert('Para crear el icono YA emparejado con «' + nombreTele(t, actual) + '»:\n\n'
      + (ios ? '1) Pulsa Compartir (el cuadrado con la flecha ↑, abajo en Safari)\n'
             : '1) Abre el menú del navegador\n')
      + '2) «Añadir a pantalla de inicio»\n3) Guardar\n\n'
      + 'Ese icono abrirá el mando siempre emparejado. (Si ya tenías un icono antiguo sin emparejar, bórralo y crea este.)');
  });
  function conectar() {
    var url = E.SERVIDORES[idx % E.SERVIDORES.length], abierto = false, yo;
    estado('espera', 'Conectando…');
    yo = con = new E.Mensajeria(url, {
      estado: function (e) {
        if (con !== yo) return;
        if (e === 'abierto') { abierto = true; con.suscribir(tema('t')); hola(); clearInterval(tHola); tHola = setInterval(hola, 25000); }
        else { clearInterval(tHola); estado('', 'Sin conexión · reintentando…'); idx++; setTimeout(conectar, abierto ? 1500 : 800); }
      },
      mensaje: function (t, datos) { E.descifrar(clave, datos).then(function (txt) { recibir(JSON.parse(txt)); }, function () {}); }
    });
    setTimeout(function () { if (con === yo && !abierto) { try { yo.cerrar(); } catch (e) {} } }, 7000);
  }
  function enviar(obj) {
    if (demo || !clave || !con || !con.abierto) return;
    obj.n = E.aHex(E.azar(8));
    E.cifrar(clave, JSON.stringify(obj)).then(function (c) { con.publicar(tema('m'), c); });
  }
  function hola() {
    enviar({ t: 'hola' });
    setTimeout(function () { if (Date.now() - teleVista > 6000) estado('espera', 'Esperando a la tele… ¿está ElTerrónTV abierta?'); }, 4000);
  }
  function recibir(msg) {
    if (msg.t === 'estado') recibirEstado(msg);
    else if (msg.t === 'aviso') {
      if (navigator.vibrate) navigator.vibrate([60, 80, 60]);
      var a = $('aviso'); a.innerHTML = '🔔 Empieza <b>' + esc(msg.titulo) + '</b> en ' + esc(msg.canal) + ' · <u>toca para verlo</u>'; a.style.display = 'block';
      a.onclick = function () { enviar({ t: 'ver', tipo: 'canal', k: msg.k }); a.style.display = 'none'; };
      clearTimeout(tAviso); tAviso = setTimeout(function () { a.style.display = 'none'; a.onclick = null; }, 30000);
    }
    else if (msg.t === 'cuenta') recibirCuenta(msg);
    else if (msg.t === 'ytcodigo' && msg.codigo) recibirCodigoYt(msg);
    else if (msg.t === 'progreso') { progresoTele = msg.l || []; if (vistaActual === 'vPelis') pintarBibM('pelis'); if (vistaActual === 'vSeries') pintarBibM('series'); if (fichaAbierta) fichaAbierta(); }
    else if (msg.t === 'cuenta_no') { esperandoCuenta = false; pintarDirecto(); aviso(msg.motivo === 'rechazado' ? 'En la tele se ha elegido «No»' : 'La tele no tiene cuenta configurada'); }
  }

  // ================================================================ lo que se ve en la tele
  var est = null, recibido = 0;
  var progresoTele = [], marcaProg = -1;
  var firmaAvisos = '';
  function recibirEstado(s) { if (s.prog !== undefined && s.prog !== marcaProg) { marcaProg = s.prog; enviar({ t: 'progreso' }); }
    var fa = (s.avisos || []).join(','); if (fa !== firmaAvisos) { firmaAvisos = fa; setTimeout(function () { var fs = document.querySelectorAll('.gFila'); for (var i = 0; i < fs.length; i++) { var e = epgP[fs[i].getAttribute('data-s')]; if (e) pintarFilaP(fs[i], e.l); } }, 0); }
    est = s; recibido = Date.now(); teleVista = Date.now(); ponerNombreTele(s.tele);
    // La tele aún no tiene la clave de YouTube y este móvil sí: se la pasa (va cifrada, como todo lo demás).
    if (s.ytk === false && leer(YTK, '') && Date.now() - ytClaveEnviada > 20000) { ytClaveEnviada = Date.now(); enviar({ t: 'ytclave', k: leer(YTK, '') }); }
    if (s.ytc === false && leer(YTC, null) && Date.now() - ytCliEnviado > 20000) { ytCliEnviado = Date.now(); var cl = leer(YTC, null); enviar({ t: 'ytcliente', id: cl.id, secreto: cl.secreto }); }
    if (vistaActual === 'vYoutube') pintarCuentaYtM();
    if (ytPendiente) { var yp = ytPendiente; ytPendiente = null; mandarYoutube(yp.id, yp.titulo, yp.canal); } estado('ok', 'Conectado'); if (panelEncAbierto()) pintarEncender(); pintarAhora(); pintarMini(); campoTele(s); marcarCanales(); }
  function datosAhora() {
    if (!est) return null;
    var r = { sup: '', tit: '', sub: '', img: '', txtImg: '', portada: false, pct: -1 };
    if (est.peli) {
      var p = est.peli, t = p.t + (p.pausa ? 0 : (Date.now() - recibido) / 1000);
      r.sup = p.sup; r.tit = p.titulo; r.sub = p.d ? hhmm(t) + ' / ' + hhmm(p.d) + (p.pausa ? ' · en pausa' : '') : (p.pausa ? 'En pausa' : 'Cargando…');
      r.img = urlImg(p.img); r.portada = true; r.txtImg = '▶'; if (p.d) r.pct = Math.min(100, 100 * t / p.d);
    } else if (est.yt) {
      var y = est.yt, ty = y.t + (y.pausa ? 0 : (Date.now() - recibido) / 1000);
      r.sup = 'En la tele · YouTube'; r.tit = y.titulo || 'YouTube';
      r.sub = y.d ? hhmm(ty) + ' / ' + hhmm(y.d) + (y.pausa ? ' · en pausa' : '') : (y.pausa ? 'En pausa' : 'Cargando…');
      r.img = y.id ? 'https://i.ytimg.com/vi/' + y.id + '/mqdefault.jpg' : ''; r.txtImg = '▶'; if (y.d) r.pct = Math.min(100, 100 * ty / y.d);
    } else if (est.vivo) {
      var v = est.vivo;
      r.sup = 'En la tele · ' + (v.lista || 'Directo'); r.tit = v.n + ' · ' + v.nombre;
      r.sub = v.prog ? hora(v.prog.ini) + '–' + hora(v.prog.fin) + '  ' + v.prog.titulo : (est.pantalla === 'guia' ? 'Guía abierta en la tele' : '');
      r.img = urlImg(v.logo); r.txtImg = v.n;
      if (v.prog) r.pct = Math.max(0, Math.min(100, 100 * (Date.now() - v.prog.ini) / (v.prog.fin - v.prog.ini)));
    } else {
      var nombres = { guia: 'Guía de canales', bib: 'Biblioteca', serie: 'Serie', ajustes: 'Ajustes', emparejar: 'Emparejar móvil', tv: 'ElTerrónTV' };
      r.sup = 'En la tele'; r.tit = est.menu || nombres[est.pantalla] || 'ElTerrónTV'; r.txtImg = '📺';
    }
    return r;
  }
  function pintarCaja(caja, r) {
    var img = caja.querySelector('.img');
    img.className = 'img' + (r.img && r.portada ? ' portada' : ''); img.style.backgroundImage = r.img ? 'url("' + r.img.replace(/"/g, '') + '")' : ''; img.textContent = r.img ? '' : r.txtImg;
    caja.querySelector('.tit').textContent = r.tit; caja.querySelector('.sub').textContent = r.sub;
    var sup = caja.querySelector('.sup'); if (sup) sup.textContent = r.sup;
    var barra = caja.querySelector('.barra'); if (barra) { barra.style.display = r.pct >= 0 ? 'block' : 'none'; barra.firstChild.style.width = Math.max(0, r.pct) + '%'; }
  }
  function pintarAhora() {
    var r = datosAhora(); if (!r) return;
    pintarCaja($('ahora'), r);
    var peli = !!(est && est.peli), sv = document.querySelectorAll('.sv'), sp = document.querySelectorAll('.sp');
    for (var i = 0; i < sv.length; i++) sv[i].style.display = peli ? 'none' : '';
    for (var j = 0; j < sp.length; j++) sp[j].style.display = peli ? '' : 'none';
    if (peli) $('btPlay').innerHTML = '<b>' + (est.peli.pausa ? '▶' : '❚❚') + '</b><small>' + (est.peli.pausa ? 'Seguir' : 'Pausa') + '</small>';
  }
  function pintarMini() {
    var r = datosAhora(), mostrarla = r && vistaActual !== 'vMando' && est && (est.vivo || est.peli || est.yt);
    $('mini').className = mostrarla ? 'si' : '';
    if (!mostrarla) return;
    pintarCaja($('mini'), r);
    var rp = est.peli || est.yt;
    $('miniA').textContent = rp ? '« 10' : '▼'; $('miniB').textContent = rp ? (rp.pausa ? '▶' : '❚❚') : '▲';
  }
  $('miniA').addEventListener('click', function () { enviar({ t: 'tecla', k: est && est.peli ? 'rew' : est && est.yt ? 'izquierda' : 'canal-' }); vibrar(); });
  $('miniB').addEventListener('click', function () { enviar({ t: 'tecla', k: est && (est.peli || est.yt) ? 'playpausa' : 'canal+' }); vibrar(); });
  setInterval(function () { pintarAhora(); pintarMini(); }, 1000);

  // ================================================================ botones del mando (mantener pulsado repite)
  function pulsar(b) {
    var k = b.getAttribute('data-k'), a = b.getAttribute('data-a');
    if (k) enviar({ t: 'tecla', k: k }); else if (a) enviar({ t: 'accion', a: a });
    vibrar();
  }
  var rep = null, repT = null, repB = null;
  function soltar() { clearTimeout(repT); clearInterval(rep); rep = repT = null; if (repB) { repB.classList.remove('pulsado'); repB = null; } }
  var bs = document.querySelectorAll('[data-k],[data-a]');
  for (var i = 0; i < bs.length; i++) (function (b) {
    if (b.hasAttribute('data-rep')) {
      b.addEventListener('pointerdown', function (e) {
        e.preventDefault(); soltar(); repB = b; b.classList.add('pulsado'); pulsar(b);
        repT = setTimeout(function () { rep = setInterval(function () { pulsar(b); }, 140); }, 420);
      });
      b.addEventListener('pointerup', soltar); b.addEventListener('pointerleave', soltar); b.addEventListener('pointercancel', soltar);
      b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    } else b.addEventListener('click', function () { pulsar(b); });
  })(bs[i]);

  // ---- ir a un canal por número
  var num = '';
  $('btNum').addEventListener('click', function () { num = ''; $('numPant').textContent = ''; $('numeros').className = 'capa si'; vibrar(); });
  $('numCerrar').addEventListener('click', function () { $('numeros').className = 'capa'; });
  var ns = document.querySelectorAll('[data-n]');
  for (var j = 0; j < ns.length; j++) ns[j].addEventListener('click', function () { if (num.length < 4) { num += this.getAttribute('data-n'); $('numPant').textContent = num; vibrar(); } });
  $('numIr').addEventListener('click', function () { if (num) enviar({ t: 'canal', v: num }); $('numeros').className = 'capa'; vibrar(); });

  // ---- escribir en los campos de la tele
  var hojaCampo = null, ultimaTecla = 0, cerradaPara = null, tEnvio = null;
  function campoTele(s) {
    var c = s.campo, b = $('btEscribir');
    b.disabled = !(c || s.campoSel);
    b.querySelector('small').textContent = c ? c.etiqueta : (s.campoSel ? s.campoSel.etiqueta : 'Escribir');
    if (!c) { cerradaPara = null; if (hojaCampo) cerrarHoja(); return; }
    if (cerradaPara === c.id) return;
    if (hojaCampo !== c.id) abrirHoja(c);
    else if (Date.now() - ultimaTecla > 1500 && $('texto').value !== c.valor) $('texto').value = c.valor;
  }
  function abrirHoja(c) {
    hojaCampo = c.id; $('hojaEt').textContent = 'Escribir · ' + c.etiqueta;
    var t = $('texto'); t.type = c.clave ? 'password' : (c.id === 'servidor' ? 'url' : 'text'); t.value = c.valor || '';
    $('ver').style.display = c.clave ? 'block' : 'none'; $('ver').textContent = '👁';
    $('hoja').className = 'si';
    setTimeout(function () { try { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } catch (e) {} }, 60);
  }
  function cerrarHoja() { hojaCampo = null; $('hoja').className = ''; try { $('texto').blur(); } catch (e) {} }
  $('texto').addEventListener('input', function () { ultimaTecla = Date.now(); clearTimeout(tEnvio); var v = this.value; tEnvio = setTimeout(function () { enviar({ t: 'texto', v: v }); }, 80); });
  function hecho() { clearTimeout(tEnvio); enviar({ t: 'texto', v: $('texto').value }); setTimeout(function () { enviar({ t: 'texto_hecho' }); }, 150); cerrarHoja(); vibrar(); }
  $('texto').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); hecho(); } });
  $('hecho').addEventListener('click', hecho);
  $('cerrarHoja').addEventListener('click', function () { cerradaPara = hojaCampo; cerrarHoja(); });
  $('ver').addEventListener('click', function () { var t = $('texto'); t.type = t.type === 'password' ? 'text' : 'password'; this.textContent = t.type === 'password' ? '👁' : '🙈'; t.focus(); });
  $('btEscribir').addEventListener('click', function () {
    if (est && est.campo) { cerradaPara = null; abrirHoja(est.campo); } else if (est && est.campoSel) { cerradaPara = null; enviar({ t: 'editar' }); }
    vibrar();
  });

  // ================================================================ parrilla en el móvil
  var PXM = 4, epgP = {}, colaP = [], actP = 0, progsM = [];   // 4 px por minuto
  // (igual que en la tele) La programación del proveedor a veces se pisa (1:00–2:00 y 1:30–2:30 en el mismo canal).
  // Regla: cada programa dura hasta que empieza el siguiente; el mismo programa repetido seguido se une;
  // lo que queda con menos de 2 min (duplicados recortados) se descarta.
  function limpiarEpg(l) {
    var o = l.filter(function (p) { return p.fin > p.ini; }).sort(function (a, b) { return a.ini - b.ini || b.fin - a.fin; }), r = [];
    for (var i = 0; i < o.length; i++) {
      var p = o[i], prev = r[r.length - 1];
      if (prev && p.ini < prev.fin) {
        if (String(p.titulo).toLowerCase() === String(prev.titulo).toLowerCase()) { prev.fin = Math.max(prev.fin, p.fin); continue; }
        prev.fin = p.ini;
        if (prev.fin - prev.ini < 2 * 60000) r.pop();
      }
      r.push({ ini: p.ini, fin: p.fin, titulo: p.titulo, desc: p.desc });
    }
    return r;
  }
  function treinta(t) { return Math.floor(t / 1800000) * 1800000; }
  function pintarParrillaM(lista) {
    var P = $('dParrilla'), t0 = treinta(Date.now()) - 1800000, horas = 14, ancho = horas * 60 * PXM, h = '<div class="gTiempo" style="width:' + (ancho + 78) + 'px"><div class="gEsq"></div>';
    for (var t = t0; t < t0 + horas * 3600000; t += 1800000) h += '<div class="gHora" style="left:' + (78 + (t - t0) / 60000 * PXM) + 'px">' + hora(t) + '</div>';
    h += '</div>';
    for (var i = 0; i < lista.length; i++) {
      var c = lista[i];
      h += '<div class="gFila" data-s="' + c[3] + '" data-k="x' + c[3] + '" style="width:' + (ancho + 78) + 'px"><div class="gCan">' +
           (c[4] ? '<div class="lg" style="background-image:url(&quot;' + esc(c[4]) + '&quot;)"></div>' : '<div class="lg sin">' + c[0] + '</div>') + '<small>' + c[0] + '</small></div></div>';
    }
    h += '<div class="gAhora" style="left:' + (78 + (Date.now() - t0) / 60000 * PXM) + 'px"></div>';
    P.innerHTML = h; P._t0 = t0; P._fin = t0 + horas * 3600000;
    P.scrollLeft = Math.max(0, (Date.now() - t0) / 60000 * PXM - 20 * PXM);   // «ahora» con 20 min de margen a la izquierda
    P.scrollTop = 0; titulosVisibles();
    filasPedidas = {}; pedirFilasVisibles();
  }
  // Pide la programación de las filas que caen dentro de la caja (más un margen), al abrir y al deslizar.
  var filasPedidas = {};
  function pedirFilasVisibles() {
    var P = $('dParrilla'); if (P.style.display === 'none') return;
    var arriba = P.scrollTop - 200, abajo = P.scrollTop + P.clientHeight + 400, fs = P.querySelectorAll('.gFila');
    for (var i = 0; i < fs.length; i++) {
      var y = fs[i].offsetTop, s = fs[i].getAttribute('data-s');
      if (y > abajo) break;
      if (y + 56 >= arriba && !filasPedidas[s]) { filasPedidas[s] = 1; pedirEpgP(fs[i]); }
    }
  }
  function pedirEpgP(fila) {
    var s = fila.getAttribute('data-s'), e = epgP[s];
    if (e && Date.now() - e.t < 1800000) { pintarFilaP(fila, e.l); return; }
    colaP.push(fila); sigP();
  }
  function sigP() {
    if (actP >= 4 || !colaP.length || !cuenta) return;
    var fila = colaP.shift(), s = fila.getAttribute('data-s'); actP++;
    api('get_short_epg&stream_id=' + encodeURIComponent(s) + '&limit=40', function (d) {
      actP--; var l = limpiarEpg(((d && d.epg_listings) || []).map(function (x) { return { ini: x.start_timestamp * 1000, fin: x.stop_timestamp * 1000, titulo: limpiarNombre(b64(x.title)), desc: b64(x.description) }; }));
      epgP[s] = { t: Date.now(), l: l }; if (document.body.contains(fila)) pintarFilaP(fila, l); sigP();
    }, function () { actP--; sigP(); }, 2);
  }
  function pintarFilaP(fila, l) {
    var P = $('dParrilla'), t0 = P._t0, t1 = P._fin, ahora = Date.now(), h = '', k = fila.getAttribute('data-k'), av = {};
    if (est && est.avisos) est.avisos.forEach(function (x) { av[x] = 1; });
    var viejos = fila.querySelectorAll('.gProg'); for (var v = 0; v < viejos.length; v++) viejos[v].remove();
    if (!l.length) { fila.insertAdjacentHTML('beforeend', '<div class="gProg pasado" style="left:82px;width:240px"><span>Sin programación</span></div>'); return; }
    for (var i = 0; i < l.length; i++) {
      var p = l[i]; if (p.fin <= t0 || p.ini >= t1) continue;
      var a = Math.max(p.ini, t0), b = Math.min(p.fin, t1), idx = progsM.length; progsM.push({ p: p, k: k });
      var x = 78 + (a - t0) / 60000 * PXM + 2, w = Math.max(8, (b - a) / 60000 * PXM - 4);
      h += '<div class="gProg' + (p.ini <= ahora && ahora < p.fin ? ' ya' : '') + (p.fin <= ahora ? ' pasado' : '') + '" data-p="' + idx + '" data-x="' + x + '" data-w="' + w + '" style="left:' + x + 'px;width:' + w + 'px">' +
           '<div class="gTxt"><b>' + (av[k + ':' + p.ini] ? '🔔 ' : '') + esc(p.titulo) + '</b><span>' + hora(p.ini) + '</span></div></div>';
    }
    fila.insertAdjacentHTML('beforeend', h);
    titulosVisibles();
  }
  // Si un programa empezó antes de lo que se ve, su título se desplaza para seguir leyéndose entero.
  var rafT = 0;
  function titulosVisibles() {
    if (rafT) return;
    rafT = requestAnimationFrame(function () {
      rafT = 0; var P = $('dParrilla'), borde = P.scrollLeft + 78, gs = P.querySelectorAll('.gProg[data-x]');
      for (var i = 0; i < gs.length; i++) {
        var x = +gs[i].getAttribute('data-x'), w = +gs[i].getAttribute('data-w'), d = Math.max(0, Math.min(borde - x, w - 70));
        gs[i].firstChild.style.transform = d > 0 ? 'translateX(' + d + 'px)' : '';
      }
    });
  }
  $('dParrilla').addEventListener('scroll', function () { titulosVisibles(); pedirFilasVisibles(); }, { passive: true });
  $('dParrilla').addEventListener('click', function (e) {
    var g = e.target.closest('[data-p]'); if (g) { abrirFichaProg(progsM[+g.getAttribute('data-p')]); vibrar(); return; }
    var f = e.target.closest('.gCan'); if (f) { enviar({ t: 'ver', tipo: 'canal', k: f.parentNode.getAttribute('data-k'), cat: catSel }); aviso('Poniendo el canal en la tele…'); vibrar(); }
  });
  function abrirFichaProg(x) {
    var p = x.p, ahora = Date.now(), ya = p.ini <= ahora && ahora < p.fin, c = (canales.ch.filter(function (z) { return 'x' + z[3] === x.k; })[0]) || [],
        avisado = est && est.avisos && est.avisos.indexOf(x.k + ':' + p.ini) >= 0;
    mostrarFicha('', '<div class="sup" style="margin-bottom:6px">' + esc((c[0] || '') + ' · ' + (c[1] || '')) + ' · ' + hora(p.ini) + '–' + hora(p.fin) + '</div><h2>' + esc(p.titulo) + '</h2>' +
      (ya ? '<button class="boton" data-acc="ver">▶ Ver en la tele</button>' : (p.fin <= ahora ? '<button class="boton sec" disabled>Ya emitido</button>'
        : '<button class="boton' + (avisado ? ' sec' : '') + '" data-acc="avisar">' + (avisado ? 'Quitar el aviso' : '🔔 Avisarme en la tele cuando empiece') + '</button>')) +
      '<div class="fplot">' + esc(p.desc || '') + '</div>');
    fichaAbierta = null;
    $('fCont').onclick = function (e) { var b = e.target.closest('[data-acc]'); if (!b) return;
      if (b.getAttribute('data-acc') === 'ver') { enviar({ t: 'ver', tipo: 'canal', k: x.k, cat: catSel }); aviso('Poniendo el canal en la tele…'); }
      else { enviar({ t: 'avisar', k: x.k, ini: p.ini, fin: p.fin, titulo: p.titulo }); aviso(avisado ? 'Aviso quitado' : '🔔 La tele te avisará a las ' + hora(p.ini)); }
      cerrarFicha(); vibrar(); };
  }

  // ================================================================ cuenta IPTV en el móvil (con permiso doble)
  var cuenta = leer(GUARDA.cuenta, null), esperandoCuenta = false;
  function pedirCuenta() { esperandoCuenta = true; pintarDirecto(); enviar({ t: 'pedir_cuenta' }); setTimeout(function () { if (esperandoCuenta) { esperandoCuenta = false; pintarDirecto(); } }, 70000); }
  function recibirCuenta(msg) {
    if (!msg.s || !msg.u || !msg.p) return;
    esperandoCuenta = false; cuenta = { s: msg.s, u: msg.u, p: msg.p }; guardar(GUARDA.cuenta, cuenta);
    aviso('✓ Listo: ya puedes ver la guía en el móvil'); cargarCanales(true);
  }
  function olvidarCuenta() { cuenta = null; borrar(GUARDA.cuenta); borrar(GUARDA.canales); canales = null; pintarDirecto(); aviso('Datos de la cuenta borrados de este móvil'); }

  // ---- consultas al servidor IPTV (por categoría y con reintentos: el servidor da permisos CORS a ratos)
  function api(accion, ok, ko, intentos) {
    if (demo) { setTimeout(function () { ok(datosDemo(accion)); }, 10); return; }
    intentos = intentos || 4;
    var x = new XMLHttpRequest();
    x.open('GET', cuenta.s + '/player_api.php?username=' + encodeURIComponent(cuenta.u) + '&password=' + encodeURIComponent(cuenta.p) + (accion ? '&action=' + accion : ''), true);
    x.timeout = 30000;
    var fallo = function () { if (intentos > 1) setTimeout(function () { api(accion, ok, ko, intentos - 1); }, 700); else if (ko) ko(); };
    x.onload = function () { if (x.status !== 200) return fallo(); var d; try { d = JSON.parse(x.responseText); } catch (e) { return fallo(); } ok(d); };
    x.onerror = fallo; x.ontimeout = fallo; x.send();
  }

  // ================================================================ pestaña Directo
  var canales = null, catSel = leer(GUARDA.cat, '*fav'), cargando = false, epg = {};
  function abrirDirecto() {
    if (cuenta && !canales) { var c = leer(GUARDA.canales, null); if (c && c.ch) { c.ch.forEach(function (x) { x[1] = limpiarNombre(x[1]); }); (c.cats || []).forEach(function (k) { k.nombre = limpiarNombre(k.nombre); }); canales = c; } if (!c || Date.now() - c.t > 12 * 3600000) cargarCanales(!canales); }
    pintarDirecto();
  }
  function cargarCanales(mostrarCarga) {
    if (cargando || !cuenta) return;
    cargando = true; if (mostrarCarga) pintarDirecto();
    api('get_live_categories', function (lc) {
      lc = lc || []; var todos = [], vistos = {}, pend = lc.length, sig = 0;
      if (!pend) { cargando = false; pintarDirecto(); return; }
      function una() {
        if (sig >= lc.length) return;
        var id = lc[sig++].category_id;
        api('get_live_streams&category_id=' + encodeURIComponent(id), function (ls) {
          for (var i = 0; i < (ls || []).length; i++) { var s = ls[i]; if (!vistos[s.stream_id]) { vistos[s.stream_id] = 1; todos.push([parseInt(s.num, 10) || 0, limpiarNombre(s.name), String(s.category_id), String(s.stream_id), urlImg(s.stream_icon)]); } }
          hecha();
        }, hecha);
      }
      function hecha() { if (--pend > 0) { una(); return; } todos.sort(function (a, b) { return a[0] - b[0]; });
        canales = { t: Date.now(), cats: lc.map(function (c) { return { id: String(c.category_id), nombre: limpiarNombre(c.category_name) }; }), ch: todos };
        guardar(GUARDA.canales, canales); cargando = false; pintarDirecto(); }
      for (var k = 0; k < 4; k++) una();
    }, function () { cargando = false; pintarDirecto(); aviso('No se pudo cargar la lista de canales'); });
  }
  function favsTele() { var r = {}; if (est && est.favs) for (var i = 0; i < est.favs.length; i++) r[est.favs[i]] = 1; return r; }
  var modoGuia = leer('elterron.modoGuia', 'lista');
  function ponerModoGuia(m) { modoGuia = m; guardar('elterron.modoGuia', m); $('modoLista').className = 'chip' + (m === 'lista' ? ' on' : ''); $('modoParrilla').className = 'chip' + (m === 'parrilla' ? ' on' : ''); pintarDirecto(); }
  $('modoLista').addEventListener('click', function () { ponerModoGuia('lista'); vibrar(); });
  $('modoParrilla').addEventListener('click', function () { ponerModoGuia('parrilla'); vibrar(); });
  function pintarDirecto() {
    var L = $('dLista'), C = $('dCats');
    $('modoLista').className = 'chip' + (modoGuia === 'lista' ? ' on' : ''); $('modoParrilla').className = 'chip' + (modoGuia === 'parrilla' ? ' on' : '');
    L.style.display = modoGuia === 'lista' || !cuenta || !canales ? '' : 'none'; $('dParrilla').style.display = modoGuia === 'parrilla' && cuenta && canales ? '' : 'none';
    if (!cuenta) {
      C.innerHTML = '';
      L.innerHTML = tarjetaCuenta(); activarTarjetaCuenta(); return;
      L.innerHTML = '<div class="tarjeta"><h3>Ver la guía en el móvil</h3>Para enseñarte aquí los canales, la programación, las películas y las series, este móvil necesita los datos de tu cuenta IPTV.<br><br>' +
        '• Viajan <b>cifrados</b> desde la tele y solo se guardan <b>en este móvil</b>.<br>• La tele te preguntará si lo permites (responde con el mando).<br>• Puedes borrarlos cuando quieras.' +
        (esperandoCuenta ? '<button class="boton sec" disabled>Esperando a que aceptes en la tele…</button>' : '<button class="boton" id="btPedir">Permitir y pedir a la tele</button>') + '</div>';
      var bp = $('btPedir'); if (bp) bp.addEventListener('click', function () { pedirCuenta(); vibrar(); });
      return;
    }
    if (!canales) { C.innerHTML = ''; L.innerHTML = '<div class="vacio">' + (cargando ? 'Cargando canales…' : 'No hay canales todavía.') + '</div>'; return; }
    var fv = favsTele(), cs = [{ id: '*fav', nombre: '★ Favoritos' }, { id: '*todos', nombre: 'Todos' }].concat(canales.cats), h = '';
    for (var i = 0; i < cs.length; i++) h += '<button class="chip' + (cs[i].id === catSel ? ' on' : '') + '" data-c="' + esc(cs[i].id) + '">' + esc(cs[i].nombre) + '</button>';
    C.innerHTML = h;
    var lista = canales.ch.filter(function (c) { return catSel === '*todos' || (catSel === '*fav' ? fv['x' + c[3]] : c[2] === catSel); });
    if (!lista.length) { L.innerHTML = '<div class="vacio">' + (catSel === '*fav' ? 'Aún no tienes favoritos.<br>Mantén pulsado un canal para añadirlo.' : 'Sin canales') + '</div>'; return; }
    h = '';
    for (var j = 0; j < lista.length; j++) {
      var c = lista[j];
      h += '<div class="canal" data-k="x' + c[3] + '" data-s="' + c[3] + '">' +
           '<div class="lg' + (c[4] ? ' conimg' : '') + '"' + (c[4] ? ' style="background-image:url(&quot;' + esc(c[4]) + '&quot;)"' : '') + '>' + (c[4] ? '' : c[0]) + '</div>' +
           '<div class="fl"><div class="nom"><span class="num">' + c[0] + '</span>' + esc(c[1]) + (fv['x' + c[3]] ? ' <span class="ac">★</span>' : '') + '</div>' +
           '<div class="sub">&nbsp;</div><div class="barra" style="display:none"><i></i></div></div><div class="flecha">›</div></div>';
    }
    L.innerHTML = h;
    marcarCanales(); observarFilas();
    if (modoGuia === 'parrilla') pintarParrillaM(lista);
  }
  // Pulsar una categoría
  $('dCats').addEventListener('click', function (e) { var b = e.target.closest('[data-c]'); if (!b) return; catSel = b.getAttribute('data-c'); guardar(GUARDA.cat, catSel); pintarDirecto(); vibrar(); });
  // Tocar un canal = verlo en la tele; mantener pulsado = favorito
  var pulsoT = null, pulsoLargo = false;
  $('dLista').addEventListener('pointerdown', function (e) {
    var f = e.target.closest('.canal'); if (!f) return; pulsoLargo = false;
    pulsoT = setTimeout(function () { pulsoLargo = true; enviar({ t: 'fav', k: f.getAttribute('data-k') }); if (navigator.vibrate) navigator.vibrate(30); aviso('Favorito cambiado en la tele'); }, 550);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { $('dLista').addEventListener(ev, function () { clearTimeout(pulsoT); }); });
  $('dLista').addEventListener('click', function (e) {
    var f = e.target.closest('.canal'); if (!f || pulsoLargo) return;
    enviar({ t: 'ver', tipo: 'canal', k: f.getAttribute('data-k'), cat: catSel }); vibrar();
    aviso('Poniendo el canal en la tele…');
  });
  $('dLista').addEventListener('contextmenu', function (e) { e.preventDefault(); });
  function marcarCanales() {
    var k = est && est.vivo ? est.vivo.k : null, fs = document.querySelectorAll('.canal');
    for (var i = 0; i < fs.length; i++) {
      var tele = fs[i].getAttribute('data-k') === k;
      if (tele !== fs[i].classList.contains('tele')) { fs[i].classList.toggle('tele', tele); fs[i].lastChild.outerHTML = tele ? '<div class="marca">EN LA TELE</div>' : '<div class="flecha">›</div>'; }
    }
  }
  // Programación (ahora) solo de las filas que se ven, 4 consultas a la vez
  var obs = null, colaEpg = [], activas = 0;
  function observarFilas() {
    if (!window.IntersectionObserver) return;
    if (obs) obs.disconnect();
    obs = new IntersectionObserver(function (ents) { ents.forEach(function (en) { if (en.isIntersecting) { obs.unobserve(en.target); pedirEpg(en.target); } }); }, { rootMargin: '200px' });
    var fs = document.querySelectorAll('.canal'); for (var i = 0; i < fs.length; i++) obs.observe(fs[i]);
  }
  function pintarEpg(fila, p) {
    if (!p) return;
    fila.querySelector('.sub').textContent = hora(p.ini) + '  ' + p.titulo;
    var b = fila.querySelector('.barra'); b.style.display = 'block'; b.firstChild.style.width = Math.max(0, Math.min(100, 100 * (Date.now() - p.ini) / (p.fin - p.ini))) + '%';
  }
  function pedirEpg(fila) {
    var s = fila.getAttribute('data-s'), e = epg[s];
    if (e && Date.now() - e.t < 600000) { pintarEpg(fila, e.p); return; }
    colaEpg.push(fila); siguienteEpg();
  }
  function siguienteEpg() {
    if (activas >= 4 || !colaEpg.length || !cuenta) return;
    var fila = colaEpg.shift(), s = fila.getAttribute('data-s'); activas++;
    api('get_short_epg&stream_id=' + encodeURIComponent(s) + '&limit=4', function (d) {
      activas--; var p = null, ahora = Date.now();
      var l = limpiarEpg(((d && d.epg_listings) || []).map(function (x) { return { ini: x.start_timestamp * 1000, fin: x.stop_timestamp * 1000, titulo: limpiarNombre(b64(x.title)) }; }));
      for (var i = 0; i < l.length; i++) { if (l[i].fin > ahora && l[i].ini <= ahora + 60000) { p = l[i]; break; } }
      epg[s] = { t: Date.now(), p: p }; if (document.body.contains(fila)) pintarEpg(fila, p); siguienteEpg();
    }, function () { activas--; siguienteEpg(); }, 2);
  }

  function tarjetaCuenta() {
    return '<div class="tarjeta"><h3>Ver la guía en el móvil</h3>Para enseñarte aquí los canales, la programación, las películas y las series, este móvil necesita los datos de tu cuenta IPTV.<br><br>' +
      '• Viajan <b>cifrados</b> desde la tele y solo se guardan <b>en este móvil</b>.<br>• La tele te preguntará si lo permites (responde con el mando).<br>• Puedes borrarlos cuando quieras.' +
      (esperandoCuenta ? '<button class="boton sec" disabled>Esperando a que aceptes en la tele…</button>' : '<button class="boton btPedir">Permitir y pedir a la tele</button>') + '</div>';
  }
  function activarTarjetaCuenta() { var b = document.querySelectorAll('.btPedir'); for (var i = 0; i < b.length; i++) b[i].addEventListener('click', function () { pedirCuenta(); vibrar(); pintarBibM('pelis'); pintarBibM('series'); }); }

  // ================================================================ películas y series
  var COMPATIBLES = { mkv: 1, mp4: 1, m4v: 1, mov: 1, ts: 1, webm: 1 };
  function compatible(ext) { return !ext || !!COMPATIBLES[String(ext).toLowerCase()]; }
  function anio(t) { var x = /(\d{4})/.exec(String(t || '')); return x ? x[1] : ''; }
  var B = { pelis: { cats: null, sel: leer('elterron.pcat', '*seguir'), listas: {}, cargando: false },
            series: { cats: null, sel: leer('elterron.scat', '*seguir'), listas: {}, cargando: false } };
  function anioNombre(t) { var x = /\((19\d\d|20\d\d)\)/.exec(String(t || '')) || /[\s\-–](19\d\d|20\d\d)\s*$/.exec(String(t || '')); return x ? x[1] : ''; }
  // Mismo orden que la tele (sin botón): mezcla nota y novedad; un 10 «perfecto» cuenta 6,5; sin nota, 5,5.
  function ordenarM(l, modo, esSeguir) {
    var r = l.map(function (x, i) { x._i = i; return x; });
    if (esSeguir) return r;
    var rec = 0; r.forEach(function (x) { if (x.fecha > rec) rec = x.fecha; });
    r.forEach(function (x) { var n = x.nota || 0, ef = !n ? 5.5 : n >= 9.6 ? 6.5 : n, an = rec && x.fecha ? (rec - x.fecha) / 31536000 : 0; x._p = ef - Math.min(2, Math.max(0, an) * 0.5); });
    r.sort(function (a, c) { return (c._p - a._p) || (c.fecha || 0) - (a.fecha || 0) || a._i - c._i; });
    return r;
  }
  function nodos(modo) { return modo === 'pelis' ? { C: $('pCats'), L: $('pLista') } : { C: $('sCats'), L: $('sLista') }; }
  function abrirBibM(modo) {
    var b = B[modo];
    if (cuenta && !b.cats && !b.cargando) {
      b.cargando = true;
      api(modo === 'pelis' ? 'get_vod_categories' : 'get_series_categories', function (lc) {
        b.cargando = false; b.cats = (lc || []).map(function (c) { return { id: String(c.category_id), nombre: limpiarNombre(c.category_name) }; }); pintarBibM(modo);
      }, function () { b.cargando = false; aviso('No se pudieron cargar las categorías'); pintarBibM(modo); });
    }
    pintarBibM(modo);
  }
  function itemsSeguir(modo) {
    return progresoTele.filter(function (p) { return (modo === 'pelis') === (p.tipo === 'peli'); }).map(function (p) {
      return { tipo: p.tipo, id: p.id, ext: p.ext, nombre: p.nombre, img: urlImg(p.img), serie: p.serie, sid: p.sid, k: p.k, t: p.t, d: p.d };
    });
  }
  function pintarBibM(modo) {
    var b = B[modo], n = nodos(modo);
    if (!cuenta) { n.C.innerHTML = ''; n.L.innerHTML = tarjetaCuenta(); activarTarjetaCuenta(); return; }
    var cs = [{ id: '*seguir', nombre: 'Seguir viendo' }, { id: '*todas', nombre: 'Todas' }].concat(b.cats || []), h = '';
    for (var i = 0; i < cs.length; i++) h += '<button class="chip' + (cs[i].id === b.sel ? ' on' : '') + '" data-c="' + esc(cs[i].id) + '">' + esc(cs[i].nombre) + '</button>';
    n.C.innerHTML = h;
    var items;
    if (b.sel === '*seguir') items = ordenarM(itemsSeguir(modo), modo, true);   // aquí no se filtra por nota (no la traen)
    else if (b.sel === '*todas') {
      // Todo el catálogo: sale del índice del buscador (se descarga por categorías y se guarda 24 h).
      prepararIndiceM();
      if (!indiceM) { n.L.innerHTML = '<div class="vacio">Preparando el catálogo completo… ' + (cargandoIndice ? cargandoIndice.hechas + ' de ' + (cargandoIndice.total || '…') : '') + '<br><span class="gris">Solo la primera vez.</span></div>'; n.L._items = []; return; }
      var tipo = modo === 'pelis' ? 'peli' : 'serie';
      items = ordenarM(indiceM.l.filter(function (x) { return x.tipo === tipo; }), modo);
    }
    else if (b.listas[b.sel]) items = ordenarM(b.listas[b.sel], modo);
    else { n.L.innerHTML = '<div class="vacio">Cargando…</div>'; cargarLista(modo, b.sel); return; }
    if (!items.length) { n.L.innerHTML = '<div class="vacio">' + (b.sel === '*seguir' ? 'Aquí aparecerá lo que dejes a medias en la tele.' : (b.cats ? 'Categoría vacía' : 'Cargando…')) + '</div>'; n.L._items = []; return; }
    var prog = {}; for (var p = 0; p < progresoTele.length; p++) prog[progresoTele[p].k] = progresoTele[p];
    var limite = b.limite || 240, total = items.length; if (total > limite) items = items.slice(0, limite);
    h = '<div class="rejP">';
    for (var j = 0; j < items.length; j++) {
      var it = items[j], pr = prog[it.k], ok = it.tipo === 'serie' || compatible(it.ext);
      h += '<div class="it" data-i="' + j + '"><div class="pos" data-img="' + esc(it.img) + '"><div class="alt">' + esc(it.serie || it.nombre) + '</div>' +
           (it.nota ? '<div class="nota">★ ' + it.nota.toFixed(1) + '</div>' : '') +
           (pr && pr.d ? '<div class="pr"><i style="width:' + Math.round(100 * pr.t / pr.d) + '%"></i></div>' : '') +
           (ok ? '' : '<div class="mal">No compatible</div>') + '</div>' +
           '<div class="ptit">' + esc(it.serie || it.nombre) + '</div>' + (it.serie ? '<div class="psub">' + esc(it.nombre) + '</div>' : '') + '</div>';
    }
    n.L.innerHTML = h + '</div>' + (total > limite ? '<div style="padding:16px"><button class="boton sec" data-mas="1">Ver más (' + (total - limite) + ' restantes)</button></div>' : '');
    n.L._items = items;
    imagenesPerezosas(n.L);
  }
  function cargarLista(modo, cat) {
    var b = B[modo];
    api((modo === 'pelis' ? 'get_vod_streams' : 'get_series') + '&category_id=' + encodeURIComponent(cat), function (l) {
      b.listas[cat] = (l || []).map(function (x) {
        return modo === 'pelis'
          ? { tipo: 'peli', id: x.stream_id, ext: x.container_extension || 'mp4', nombre: limpiarNombre(x.name) || '?', img: urlImg(x.stream_icon), nota: parseFloat(x.rating) || 0, k: 'm' + x.stream_id,
              fecha: parseInt(x.added, 10) || 0, anio: anioNombre(x.name) }
          : { tipo: 'serie', id: x.series_id, nombre: limpiarNombre(x.name) || '?', img: urlImg(x.cover), fondo: urlImg(x.backdrop_path), nota: parseFloat(x.rating) || 0, plot: x.plot || '', genero: x.genre || '', anio: anio(x.releaseDate) || anioNombre(x.name), fecha: parseInt(x.last_modified, 10) || 0, k: 's' + x.series_id };
      });
      if (b.sel === cat) pintarBibM(modo);
    }, function () { aviso('No se pudo cargar la categoría'); });
  }
  var obsImg = null;
  function imagenesPerezosas(raiz) {
    var ps = raiz.querySelectorAll('[data-img]');
    var poner = function (el) { var u = el.getAttribute('data-img'); if (u) { var im = new Image(); im.onload = function () { el.style.backgroundImage = 'url("' + u.replace(/"/g, '') + '")'; var a = el.querySelector('.alt'); if (a) a.style.display = 'none'; }; im.src = u; } el.removeAttribute('data-img'); };
    if (!window.IntersectionObserver) { for (var i = 0; i < ps.length; i++) poner(ps[i]); return; }
    if (!obsImg) obsImg = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { obsImg.unobserve(e.target); poner(e.target); } }); }, { rootMargin: '300px' });
    for (var j = 0; j < ps.length; j++) obsImg.observe(ps[j]);
  }
  ['pelis', 'series'].forEach(function (modo) {
    var n = nodos(modo);
    n.C.addEventListener('click', function (e) { var c = e.target.closest('[data-c]'); if (!c) return; B[modo].sel = c.getAttribute('data-c'); B[modo].limite = 240; guardar(modo === 'pelis' ? 'elterron.pcat' : 'elterron.scat', B[modo].sel); pintarBibM(modo); window.scrollTo(0, 0); vibrar(); });
    n.L.addEventListener('click', function (e) { if (e.target.closest('[data-mas]')) { B[modo].limite = (B[modo].limite || 240) + 240; var y = window.scrollY; pintarBibM(modo); window.scrollTo(0, y); vibrar(); return; }
      var c = e.target.closest('.it'); if (!c || !n.L._items) return; var it = n.L._items[+c.getAttribute('data-i')]; vibrar();
      if (it.tipo === 'serie') abrirFichaSerie(it); else if (it.tipo === 'ep') abrirFichaSerie({ id: it.sid, nombre: it.serie, img: it.img }, it.k); else abrirFichaPeli(it); });
  });

  // ---- fichas
  var fichaAbierta = null;
  function cerrarFicha() { $('ficha').className = ''; fichaAbierta = null; }
  $('fCerrar').addEventListener('click', function () { cerrarFicha(); vibrar(); });
  function mostrarFicha(fondo, html) { $('fFondo').style.backgroundImage = fondo ? 'url("' + fondo.replace(/"/g, '') + '")' : ''; $('fCont').innerHTML = html; $('ficha').className = 'si'; $('ficha').scrollTop = 0; imagenesPerezosas($('fCont')); }
  function progresoDe(k) { for (var i = 0; i < progresoTele.length; i++) if (progresoTele[i].k === k) return progresoTele[i]; return null; }
  function botonesVer(ok, pr) {
    if (!ok) return '<button class="boton sec" disabled>Esta tele no reproduce este formato</button>';
    return pr ? '<button class="boton" data-ver="seguir">▶ Continuar en la tele · ' + hhmm(pr.t) + '</button><button class="boton sec" data-ver="inicio">Desde el principio</button>'
              : '<button class="boton" data-ver="seguir">▶ Ver en la tele</button>';
  }
  function abrirFichaPeli(it) {
    var pintar = function (inf) {
      inf = inf || {};
      var pr = progresoDe(it.k), meta = [];
      if (it.nota) meta.push('<span class="nota">★ ' + it.nota.toFixed(1) + '</span>');
      if (anio(inf.releasedate)) meta.push(anio(inf.releasedate));
      var d = /(\d+):(\d+):/.exec(inf.duration || ''); if (d) meta.push((+d[1] ? +d[1] + ' h ' : '') + (+d[2]) + ' min');
      if (inf.genre) meta.push(esc(inf.genre));
      if (pr) meta.push('<span class="ac">Vas por ' + hhmm(pr.t) + ' de ' + hhmm(pr.d) + '</span>');
      mostrarFicha(urlImg(inf.backdrop_path) || it.img,
        '<div class="fcab"><div class="pos" data-img="' + esc(it.img) + '"><div class="alt"></div></div><div><h2>' + esc(it.nombre) + '</h2><div class="fmeta">' + meta.join(' · ') + '</div></div></div>' +
        botonesVer(compatible(it.ext), pr) + '<div class="fplot">' + esc(inf.plot || inf.description || '') + '</div>');
      $('fCont').onclick = function (e) { var b = e.target.closest('[data-ver]'); if (!b) return;
        enviar({ t: 'ver', tipo: 'peli', id: it.id, ext: it.ext, nombre: it.nombre, img: it.img, desdeInicio: b.getAttribute('data-ver') === 'inicio' });
        aviso('Poniendo la película en la tele…'); cerrarFicha(); vibrar(); };
    };
    fichaAbierta = function () { pintar(it._inf); };
    pintar(null);
    if (!it._inf) api('get_vod_info&vod_id=' + encodeURIComponent(it.id), function (d) { it._inf = (d && d.info) || {}; if (fichaAbierta) pintar(it._inf); }, null, 2);
  }
  var memoSerie = {};
  function abrirFichaSerie(it, irA) {
    var temp = null;
    var pintar = function () {
      var d = memoSerie[it.id];
      var info = d ? d.info : {}, temps = d ? d.temps : [], meta = [];
      var nota = parseFloat(info.rating) || it.nota; if (nota) meta.push('<span class="nota">★ ' + nota.toFixed(1) + '</span>');
      var a = anio(info.releaseDate) || it.anio; if (a) meta.push(a);
      if (temps.length) meta.push(temps.length + (temps.length === 1 ? ' temporada' : ' temporadas'));
      if (info.genre || it.genero) meta.push(esc(info.genre || it.genero));
      if (temp === null && temps.length) { temp = 0; for (var x = 0; x < temps.length; x++) for (var y = 0; y < temps[x].eps.length; y++) if (temps[x].eps[y].k === irA || (!irA && progresoDe(temps[x].eps[y].k))) temp = x; }
      var h = '<div class="fcab"><div class="pos" data-img="' + esc(urlImg(info.cover) || it.img) + '"><div class="alt"></div></div><div><h2>' + esc(it.nombre || info.name) + '</h2><div class="fmeta">' + meta.join(' · ') + '</div></div></div>' +
              '<div class="fplot">' + esc(info.plot || it.plot || '') + '</div>';
      if (!d) h += '<div class="vacio">Cargando temporadas…</div>';
      else {
        h += '<div class="chips" style="padding:16px 0 10px;margin:0">';
        for (var i = 0; i < temps.length; i++) h += '<button class="chip' + (i === temp ? ' on' : '') + '" data-t="' + i + '">Temporada ' + esc(temps[i].num) + '</button>';
        h += '</div>';
        var eps = temps[temp] ? temps[temp].eps : [];
        for (var j = 0; j < eps.length; j++) {
          var e = eps[j], pr = progresoDe(e.k), ok = compatible(e.ext);
          h += '<div class="ep" data-e="' + j + '"><div class="mini" data-img="' + esc(e.mini) + '">' + esc(e.num) + (pr && pr.d ? '<div class="pr"><i style="width:' + Math.round(100 * pr.t / pr.d) + '%"></i></div>' : '') + '</div>' +
               '<div style="min-width:0"><div class="t1">' + esc(e.num) + '. ' + esc(e.nombre) + '</div><div class="t2">' + (e.dur || '') + (pr ? ' · <span class="ac">Vas por ' + hhmm(pr.t) + '</span>' : '') + (ok ? '' : ' · <span style="color:#ff8a80">no compatible</span>') + '</div></div></div>';
        }
      }
      mostrarFicha(urlImg(info.backdrop_path) || it.fondo || it.img, h);
      $('fCont').onclick = function (ev) {
        var t = ev.target.closest('[data-t]'); if (t) { temp = +t.getAttribute('data-t'); pintar(); vibrar(); return; }
        var en = ev.target.closest('[data-e]'); if (!en || !d) return;
        var ep = d.temps[temp].eps[+en.getAttribute('data-e')];
        if (!compatible(ep.ext)) { aviso('Esta tele no reproduce ese formato'); return; }
        enviar({ t: 'ver', tipo: 'ep', serie: it.id, ep: ep.id, nombreSerie: it.nombre || info.name, img: urlImg(info.cover) || it.img });
        aviso('Poniendo el episodio en la tele…'); cerrarFicha(); vibrar();
      };
    };
    fichaAbierta = pintar;
    pintar();
    if (!memoSerie[it.id]) api('get_series_info&series_id=' + encodeURIComponent(it.id), function (d) {
      var eps = normalizarEpisodios(d && d.episodes), nums = [];
      for (var k in eps) nums.push(k);
      nums.sort(function (a, b) { return (parseInt(a, 10) || 0) - (parseInt(b, 10) || 0); });
      memoSerie[it.id] = { info: (d && d.info) || {}, temps: nums.map(function (n) { return { num: n, eps: eps[n].map(function (e, x) {
        var inf = e.info || {}, dur = inf.duration_secs || inf.duration;
        return { id: e.id, num: e.episode_num || (x + 1), nombre: limpiarNombre(e.title) || ('Episodio ' + (x + 1)), ext: e.container_extension || 'mp4', k: 'e' + e.id,
                 mini: urlImg(inf.movie_image), dur: typeof dur === 'number' ? hhmm(dur) : String(dur || '').replace(/^00:/, '') }; }) }; }) };
      if (fichaAbierta === pintar) pintar();
    }, function () { aviso('No se pudo cargar la serie'); }, 3);
  }
  // Mismo criterio que la tele para leer las temporadas (el servidor las manda de varias formas).
  function esLista(x) { return Object.prototype.toString.call(x) === '[object Array]'; }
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
  function normalizarEpisodios(e) {
    var r = {}, k, i;
    function meter(ep, temp) {
      if (!ep || typeof ep !== 'object') return;
      if (esLista(ep)) { for (var j = 0; j < ep.length; j++) meter(ep[j], temp); return; }
      if (ep.id === undefined && ep.episode_num === undefined) { for (var x in ep) meter(ep[x], temp); return; }
      var t = String(temp || ep.season || 1); (r[t] = r[t] || []).push(ep);
    }
    function grupo(lista, porDefecto) {
      var cuenta = {}, mejor = '', n = 0;
      for (var j = 0; j < lista.length; j++) { var s = lista[j] && lista[j].season; if (s !== undefined && s !== null && s !== '') { cuenta[s] = (cuenta[s] || 0) + 1; if (cuenta[s] > n) { n = cuenta[s]; mejor = String(s); } } }
      return mejor && !r[mejor] ? mejor : porDefecto;
    }
    if (esLista(e)) { var hay = false; for (i = 0; i < e.length; i++) if (esLista(e[i])) hay = true;
      if (hay) { for (i = 0; i < e.length; i++) meter(e[i], esLista(e[i]) ? grupo(e[i], String(i + 1)) : ''); } else for (i = 0; i < e.length; i++) meter(e[i], ''); }
    else if (e && typeof e === 'object') { for (k in e) meter(e[k], /^\d+$/.test(k) ? k : ''); }
    for (k in r) r[k].sort(function (a, b) { return (parseInt(a.episode_num, 10) || 0) - (parseInt(b.episode_num, 10) || 0); });
    for (k in r) r[k] = quitarEpisodiosRepetidos(r[k], function (ep) { return (/^(mp4|mkv|m4v|mov|ts|m3u8)$/i.test(ep.container_extension || '') ? 10 : 0) + ((ep.info && ep.info.video && ep.info.video.height) || 0) / 10000; });
    return r;
  }

  // ================================================================ buscar en el móvil (mismo motor que la tele)
  var S = window.Buscador, indiceM = null, cargandoIndice = null, tBusca = null;
  function abrirBuscarM() {
    if (!cuenta) { $('qRes').innerHTML = tarjetaCuenta(); activarTarjetaCuenta(); $('qEstado').textContent = ''; return; }
    prepararIndiceM();
    setTimeout(function () { try { $('qMovil').focus(); } catch (e) {} }, 80);
    buscarM();
  }
  function entradasCanales() {
    var c = canales || leer(GUARDA.canales, null); if (!c || !c.ch) return [];
    return c.ch.map(function (x) { return { tipo: 'canal', nombre: x[1], nn: S.normalizar(x[1]), n: x[0], k: 'x' + x[3], img: x[4] }; });
  }
  function prepararIndiceM() {
    if (!indiceM) { var g = leer('elterron.indice', null); if (g && g.p) usarIndiceM(g); }
    if (!canales && cuenta) cargarCanales(false);
    if ((indiceM && indiceM.v === 2 && Date.now() - indiceM.t < 24 * 3600000) || cargandoIndice) return;   // los índices sin fechas (v1) se renuevan
    cargandoIndice = { hechas: 0, total: 0 };
    var p = [], s = [], tareas = [], vistos = {};
    api('get_vod_categories', function (vc) { api('get_series_categories', function (sc) {
      (vc || []).forEach(function (c) { tareas.push('get_vod_streams&category_id=' + encodeURIComponent(c.category_id)); });
      (sc || []).forEach(function (c) { tareas.push('get_series&category_id=' + encodeURIComponent(c.category_id)); });
      cargandoIndice.total = tareas.length; var sig = 0, pend = tareas.length; pintarEstadoQ();
      function una() { if (sig >= tareas.length) return; var t = tareas[sig++], pel = /^get_vod/.test(t);
        api(t, function (l) { (l || []).forEach(function (x) { var k = pel ? 'm' + x.stream_id : 's' + x.series_id; if (vistos[k]) return; vistos[k] = 1;
          if (pel) p.push([x.stream_id, limpiarNombre(x.name) || '?', x.container_extension || 'mp4', parseFloat(x.rating) || 0, urlImg(x.stream_icon), parseInt(x.added, 10) || 0, anioNombre(x.name)]);
          else s.push([x.series_id, limpiarNombre(x.name) || '?', parseFloat(x.rating) || 0, urlImg(x.cover), parseInt(x.last_modified, 10) || 0, anio(x.releaseDate) || anioNombre(x.name)]); }); hecha(); }, hecha, 3); }
      function hecha() { cargandoIndice.hechas++; pintarEstadoQ(); if (vistaActual === 'vPelis' && B.pelis.sel === '*todas' && !indiceM) pintarBibM('pelis'); if (vistaActual === 'vSeries' && B.series.sel === '*todas' && !indiceM) pintarBibM('series'); if (--pend > 0) { una(); return; }
        var g = { v: 2, t: Date.now(), p: p, s: s }; guardar('elterron.indice', g); usarIndiceM(g); cargandoIndice = null; pintarEstadoQ(); buscarM();
        if (B.pelis.sel === '*todas') pintarBibM('pelis'); if (B.series.sel === '*todas') pintarBibM('series'); }
      if (!tareas.length) hecha(); else for (var n = 0; n < 4; n++) una();
    }, function () { cargandoIndice = null; pintarEstadoQ(); }); }, function () { cargandoIndice = null; pintarEstadoQ(); });
  }
  function usarIndiceM(g) {
    indiceM = { v: g.v || 1, t: g.t, l: g.p.map(function (x) { x[1] = limpiarNombre(x[1]); return { tipo: 'peli', id: x[0], nombre: x[1], nn: S.normalizar(x[1]), ext: x[2], nota: x[3], img: x[4], k: 'm' + x[0], fecha: x[5] || 0, anio: x[6] || '' }; })
      .concat(g.s.map(function (x) { x[1] = limpiarNombre(x[1]); return { tipo: 'serie', id: x[0], nombre: x[1], nn: S.normalizar(x[1]), nota: x[2], img: x[3], k: 's' + x[0], fecha: x[4] || 0, anio: x[5] || '' }; })) };
  }
  function pintarEstadoQ() {
    $('qEstado').textContent = cargandoIndice ? 'Preparando la búsqueda… ' + cargandoIndice.hechas + ' de ' + (cargandoIndice.total || '…') + (indiceM ? ' (actualizando)' : ' · solo la primera vez')
                                              : (indiceM ? indiceM.l.length + ' películas y series' : '');
  }
  $('qMovil').addEventListener('input', function () { clearTimeout(tBusca); tBusca = setTimeout(buscarM, 120); });
  $('qMovil').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); this.blur(); } });
  var resM = [];
  function buscarM() {
    if (!S || !cuenta) return;
    pintarEstadoQ();
    var q = $('qMovil').value, r = S.buscar((indiceM ? indiceM.l : []).concat(entradasCanales()), q, 25), h = '';
    resM = [];
    function seccion(t, l) { if (!l.length) return; h += '<div class="qCab">' + t + '</div>'; l.forEach(function (it) { resM.push(it); var i = resM.length - 1, p = progresoDe(it.k), ok = it.tipo !== 'peli' || compatible(it.ext);
      h += '<div class="qIt" data-q="' + i + '">' + (it.tipo === 'canal' ? (it.img ? '<div class="lg" style="background-image:url(&quot;' + esc(it.img) + '&quot;)"></div>' : '<div class="lg" style="background:var(--caja2);display:flex;align-items:center;justify-content:center;font-weight:800;color:var(--gris)">' + it.n + '</div>') : '<div class="pos" data-img="' + esc(it.img) + '"><div class="alt"></div></div>') +
           '<div style="min-width:0"><div class="t1">' + (it.tipo === 'canal' ? '<span class="gris">' + it.n + '</span> ' : '') + esc(it.nombre) + '</div><div class="t2">' +
           (it.tipo === 'canal' ? 'Canal · tocar para verlo en la tele' : (it.tipo === 'serie' ? 'Serie' : 'Película')) + (it.nota ? ' · <span class="ac">★ ' + it.nota.toFixed(1) + '</span>' : '') +
           (p ? ' · <span class="ac">Vas por ' + hhmm(p.t) + '</span>' : '') + (ok ? '' : ' · <span style="color:#ff8a80">no compatible</span>') + '</div></div></div>'; }); }
    seccion('Canales', r.canales.slice(0, 8)); seccion('Películas', r.pelis); seccion('Series', r.series);
    if (!h) h = '<div class="vacio">' + (S.normalizar(q).length < 2 ? 'Escribe al menos 2 letras (o dicta con el micrófono del teclado).' : (indiceM || !cargandoIndice ? 'Sin resultados para «' + esc(q) + '».' : 'Preparando la búsqueda…')) + '</div>';
    $('qRes').innerHTML = h; imagenesPerezosas($('qRes'));
  }
  $('qRes').addEventListener('click', function (e) {
    var f = e.target.closest('[data-q]'); if (!f) return; var it = resM[+f.getAttribute('data-q')]; vibrar();
    if (it.tipo === 'canal') { enviar({ t: 'ver', tipo: 'canal', k: it.k, cat: '*todos' }); aviso('Poniendo el canal en la tele…'); }
    else if (it.tipo === 'serie') abrirFichaSerie(it); else abrirFichaPeli(it);
  });

  // ---- datos inventados para el modo demostración (capturas de diseño)
  function datosDemo(a) {
    var tit = ['La última ola', 'Puerto de sombras', 'Atardecer rojo', 'El faro', 'Marea alta', 'Redes', 'Sal y arena', 'El pescador', 'Horizonte', 'Mar de fondo', 'La barca', 'Levante'];
    var svg = function (t, c1, c2) { return 'data:image/svg+xml;base64,' + btoa('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + c2 + '"/></linearGradient></defs><rect width="200" height="300" fill="url(#g)"/></svg>'); };
    var col = [['#e63946', '#457b9d'], ['#2a9d8f', '#264653'], ['#f4a261', '#e76f51'], ['#8338ec', '#3a86ff'], ['#06d6a0', '#118ab2'], ['#ffb703', '#fb8500']];
    if (/^get_vod_categories/.test(a)) return [{ category_id: 1, category_name: 'Estrenos' }, { category_id: 2, category_name: 'Acción' }, { category_id: 3, category_name: 'Comedia' }, { category_id: 4, category_name: 'Drama' }];
    if (/^get_series_categories/.test(a)) return [{ category_id: 5, category_name: 'Populares' }, { category_id: 6, category_name: 'Drama' }];
    if (/^get_vod_streams/.test(a)) return tit.map(function (t, i) { return { name: t, stream_id: 500 + i, container_extension: i === 4 ? 'avi' : 'mkv', rating: (6 + i % 4) + '.' + i % 9, stream_icon: svg(t, col[i % 6][0], col[i % 6][1]) }; });
    if (/^get_series&/.test(a)) return tit.slice(0, 9).map(function (t, i) { return { name: 'Serie ' + t, series_id: 800 + i, cover: svg(t, col[(i + 2) % 6][0], col[(i + 2) % 6][1]), rating: '7.' + i, releaseDate: '2023', genre: 'Drama' }; });
    if (/^get_short_epg/.test(a)) { var n0 = Math.floor(Date.now() / 1800000) * 1800, sid = +(/stream_id=(\d+)/.exec(a) || [0, 0])[1], nom = ['Informativo', 'Partido en directo', 'Cine: El faro', 'Documental: El mar', 'Magacín', 'Concurso', 'Serie: Mareas', 'Noticias noche'];
      return { epg_listings: [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { var d = 1800 * (1 + (i + sid) % 3), ini = n0 - 1200 + i * 3000 + (sid % 4) * 600; return { title: btoa(unescape(encodeURIComponent(nom[(i + sid) % 8]))), description: btoa('Programa de ejemplo'), start_timestamp: ini, stop_timestamp: ini + d }; }) }; }
    if (/^get_vod_info/.test(a)) return { info: { plot: 'Un pescador de El Terrón encuentra algo inesperado en sus redes y su vida cambia para siempre.', genre: 'Drama, Aventura', releasedate: '2024-06-14', duration: '01:48:00' } };
    if (/^get_series_info/.test(a)) return { info: { name: 'Serie Atardecer rojo', plot: 'Una historia en un pequeño pueblo pesquero junto al mar.', genre: 'Drama', releaseDate: '2023', rating: '8.1' },
      episodes: { '1': [1, 2, 3, 4, 5].map(function (n) { return { id: '9' + n, episode_num: n, title: 'Capítulo ' + n, container_extension: 'mkv', info: { duration_secs: 2700 } }; }), '2': [{ id: '921', episode_num: 1, title: 'Capítulo 1', container_extension: 'mkv' }] } };
    return [];
  }

  // ================================================================ arranque
  if (demo) {
    $('sinEmparejar').style.display = 'none';
    var ahoraMs = Date.now();
    cuenta = { s: 'demo', u: 'demo', p: 'demo' };
    var nombres = ['La Uno HD', 'Deportes FHD', 'Cine Clásico', 'Noticias 24', 'Peques', 'Naturaleza HD', 'Andalucía TV', 'Música Pop', 'Series Plus', 'Comedia'];
    canales = { t: ahoraMs, cats: [{ id: '1', nombre: 'Generalistas' }, { id: '2', nombre: 'Deportes' }, { id: '3', nombre: 'Cine' }, { id: '4', nombre: 'Noticias' }],
                ch: nombres.map(function (n, i) { return [i + 1, n, String(1 + i % 4), String(100 + i), '']; }) };
    var progs = ['Telediario', 'Fútbol: Liga', 'El faro (1958)', 'Al día', 'Dibujos', 'El océano', 'Andalucía directo', 'Top 40', 'Episodio 5', 'Monólogos'];
    canales.ch.forEach(function (c, i) { epg[c[3]] = { t: ahoraMs, p: { ini: ahoraMs - (i + 2) * 600000, fin: ahoraMs + (8 - i % 5) * 600000, titulo: progs[i] } }; });
    var D = {
      mando: { t: 'estado', pantalla: 'tv', favs: ['x101', 'x104'], vivo: { n: 2, k: 'x101', nombre: 'Deportes FHD', logo: '', lista: '★ Favoritos', prog: { titulo: 'Fútbol: Liga', ini: ahoraMs - 1500000, fin: ahoraMs + 2100000 } } },
      peli: { t: 'estado', pantalla: 'peli', favs: [], peli: { titulo: 'Película de ejemplo', sup: 'Película', img: '', d: 6480, t: 2400, pausa: false } },
      directo: null, sincuenta: null };
    D.directo = D.mando; D.pelis = D.mando; D.series = D.mando; D.ficha = D.mando; D.fichaserie = D.mando; D.orden = D.mando; D.buscar = D.mando; D.parrilla = D.mando;
    progresoTele = [{ k: 'm502', t: 2400, d: 6480, ts: 1, nombre: 'Atardecer rojo', tipo: 'peli', id: 502, ext: 'mkv', img: '' }];
    if (demo[1] === 'sincuenta') { cuenta = null; D.sincuenta = D.mando; }
    catSel = '*todos';
    setTimeout(function () { recibirEstado(D[demo[1]] || D.mando); if (demo[1] === 'directo' || demo[1] === 'sincuenta') irVista('vDirecto');
      if (demo[1] === 'pelis' || demo[1] === 'ficha' || demo[1] === 'orden') { B.pelis.sel = '1'; irVista('vPelis'); }
      if (demo[1] === 'parrilla') { modoGuia = 'parrilla'; irVista('vDirecto'); }
      if (demo[1] === 'buscar') { irVista('vBuscar'); usarIndiceM({ t: Date.now(), p: datosDemo('get_vod_streams').map(function (x) { return [x.stream_id, x.name, x.container_extension, parseFloat(x.rating), x.stream_icon]; }), s: datosDemo('get_series&').map(function (x) { return [x.series_id, x.name, parseFloat(x.rating), x.cover]; }) }); $('qMovil').value = 'pe'; buscarM(); }
      if (demo[1] === 'series' || demo[1] === 'fichaserie') { B.series.sel = '5'; irVista('vSeries'); }
      if (demo[1] === 'ficha') setTimeout(function () { abrirFichaPeli({ tipo: 'peli', id: 502, ext: 'mkv', nombre: 'Atardecer rojo', img: datosDemo('get_vod_streams')[2].stream_icon, nota: 7.2, k: 'm502' }); }, 100);
      if (demo[1] === 'fichaserie') setTimeout(function () { abrirFichaSerie({ id: 802, nombre: 'Serie Atardecer rojo', img: datosDemo('get_series&')[2].cover }); }, 100); }, 50);
    return;
  }
  if (!enlace) { $('sinEmparejar').style.display = 'block'; $('vMando').className = 'vista'; document.querySelector('nav').style.display = 'none'; estado('', 'Sin emparejar'); return; }
  if (!E.hayCifrado()) { estado('', 'Este navegador no permite el cifrado'); return; }
  E.claveCifrado(E.deB64url(enlace.k)).then(function (k) { clave = k; conectar(); });
  // ================================================================ YouTube: buscar en el móvil y ver en la tele
  // Búsqueda con la API oficial (YouTube Data API v3) y la clave del usuario, guardada solo en este móvil.
  // Cada búsqueda gasta 100 de las 10.000 unidades gratis al día (≈100 búsquedas): por eso se busca al pulsar «Buscar», no al escribir.
  var YTK = 'elterron.ytclave', YTC = 'elterron.ytcliente', ytResM = [], ytClaveEnviada = 0, ytCliEnviado = 0, ytQ = '';
  function idYoutube(t) {
    t = String(t || ''); try { t = decodeURIComponent(t); } catch (e) {}
    var x = /(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/|[?&#]v=)([\w-]{11})/.exec(t);
    return x ? x[1] : (/^[\w-]{11}$/.test(t.trim()) ? t.trim() : '');
  }
  function textoHtml(t) { var d = document.createElement('textarea'); d.innerHTML = t || ''; return d.value; }
  function mandarYoutube(id, titulo, canal) {
    enviar({ t: 'ver', tipo: 'youtube', id: id, titulo: titulo || '', canal: canal || '' });
    aviso('Poniendo el vídeo en la tele…');
  }
  function abrirYoutubeM() {
    var k = leer(YTK, '');
    $('ytClaveCaja').style.display = k ? 'none' : 'block'; $('ytBusca').style.display = k ? 'block' : 'none';
    pintarCuentaYtM();
  }
  // ---- tu cuenta en la tele: datos del cliente OAuth (se pegan una vez) y estado de la sesión
  var ytCliForm = false;
  function pintarCuentaYtM() {
    var cl = leer(YTC, null), conTele = est && Date.now() - teleVista < 40000;
    $('ytCuentaForm').style.display = !cl || ytCliForm ? 'block' : 'none';
    $('ytCuentaBotones').style.display = cl && !ytCliForm ? 'flex' : 'none';
    $('ytSalir').style.display = conTele && est.yts ? 'block' : 'none';
    $('ytCuentaEstado').innerHTML = !cl ? 'Para ver tus suscripciones, «Me gusta» y listas en la tele.'
      : !conTele ? 'Abre ElTerrónTV en la tele para ver el estado.'
      : est.yts ? '<span style="color:var(--verde)">✓ Sesión iniciada en la tele.</span> En su pestaña YouTube salen tus suscripciones, «Me gusta» y listas.'
      : est.ytc ? 'En la tele: pestaña <b>YouTube</b> → «Iniciar sesión» → OK. Aquí te llegará el código.' : 'Mandando los datos a la tele…';
  }
  $('ytCliGuardar').addEventListener('click', function () {
    var id = $('ytCliId').value.replace(/\s+/g, ''), sec = $('ytCliSec').value.replace(/\s+/g, '');
    if (!/\.apps\.googleusercontent\.com$/.test(id)) { aviso('El ID de cliente acaba en «.apps.googleusercontent.com»'); return; }
    if (!/^[\w-]{10,}$/.test(sec)) { aviso('El secreto no parece correcto (suele empezar por «GOCSPX-»)'); return; }
    guardar(YTC, { id: id, secreto: sec }); $('ytCliId').value = ''; $('ytCliSec').value = ''; ytCliForm = false;
    ytCliEnviado = Date.now(); enviar({ t: 'ytcliente', id: id, secreto: sec }); vibrar(); aviso('Datos guardados y mandados a la tele');
    pintarCuentaYtM();
  });
  $('ytCliCambiar').addEventListener('click', function () { ytCliForm = true; pintarCuentaYtM(); });
  $('ytSalir').addEventListener('click', function () { if (!confirm('¿Cerrar la sesión de YouTube en la tele?')) return; enviar({ t: 'ytsalir' }); vibrar(); aviso('Sesión cerrada en la tele'); });
  // Código para iniciar sesión (lo manda la tele): se copia y se abre google.com/device.
  function recibirCodigoYt(msg) {
    if (navigator.vibrate) navigator.vibrate([40, 60, 40]);
    var a = $('aviso');
    a.innerHTML = '▶ YouTube: tu código es <b style="font-size:20px;letter-spacing:2px">' + esc(msg.codigo) + '</b><br><u>Toca para copiarlo y abrir ' + esc(String(msg.url).replace(/^https?:\/\/(www\.)?/, '')) + '</u>';
    a.style.display = 'block';
    a.onclick = function () {
      try { navigator.clipboard && navigator.clipboard.writeText(msg.codigo); } catch (e) {}
      a.style.display = 'none'; a.onclick = null;
      window.open(/^https:\/\/(www\.)?google\.com\//.test(msg.url) ? msg.url : 'https://www.google.com/device', '_blank');
    };
    clearTimeout(tAviso); tAviso = setTimeout(function () { a.style.display = 'none'; a.onclick = null; }, 120000);
  }
  $('ytGuardar').addEventListener('click', function () {
    var v = $('ytClave').value.replace(/\s+/g, '');
    if (!/^AIza[\w-]{30,}$/.test(v)) { aviso('Esa clave no parece correcta: empieza por «AIza»'); return; }
    guardar(YTK, v); $('ytClave').value = ''; abrirYoutubeM(); vibrar();
    setTimeout(function () { try { $('ytQ').focus(); } catch (e) {} }, 80);
  });
  $('ytCambiarClave').addEventListener('click', function () { $('ytClave').value = ''; $('ytClaveCaja').style.display = 'block'; $('ytBusca').style.display = 'none'; });
  $('ytForm').addEventListener('submit', function (e) { e.preventDefault(); $('ytQ').blur(); buscarYoutube($('ytQ').value); });
  function segsIso(d) { var x = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(d || ''); return x ? (+x[1] || 0) * 3600 + (+x[2] || 0) * 60 + (+x[3] || 0) : 0; }
  // Lo buscado también aparece en la pestaña YouTube de la tele (primera fila), sin gastar cupo allí.
  function mandarBusquedaTele() {
    if (!ytQ || !ytResM.length) return;
    enviar({ t: 'ytbusqueda', q: ytQ, l: ytResM.slice(0, 20).map(function (x) { return { id: x.id, titulo: x.titulo, canal: x.canal, dur: x.segs || 0, vivo: !!x.vivo, fecha: x.fecha || '' }; }) });
  }
  function duracionIso(d) { var x = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(d || ''); return x ? hhmm((+x[1] || 0) * 3600 + (+x[2] || 0) * 60 + (+x[3] || 0)) : ''; }
  function haceCuanto(f) {
    var d = (Date.now() - new Date(f).getTime()) / 86400000; if (!(d >= 0)) return '';
    return d < 1 ? 'hoy' : d < 2 ? 'ayer' : d < 30 ? 'hace ' + Math.floor(d) + ' días' : d < 365 ? 'hace ' + Math.floor(d / 30) + ' meses' : 'hace ' + Math.floor(d / 365) + (d < 730 ? ' año' : ' años');
  }
  function errorYoutube(d) {
    var r = d && d.error && ((d.error.errors && d.error.errors[0] && d.error.errors[0].reason) || (d.error.details && d.error.details[0] && d.error.details[0].reason) || d.error.status) || '';
    if (/quota/i.test(r)) return 'Se ha acabado el cupo de búsquedas de hoy (se renueva cada día a las 9:00). Mientras, puedes compartir vídeos desde la app de YouTube.';
    if (/REFERRER|referer/i.test(r) || /referer/i.test(d && d.error && d.error.message || '')) return 'La clave no acepta búsquedas desde aquí: revisa en Google Cloud la restricción de «Sitios web» (https://javiertoscano899-afk.github.io/*).';
    if (/keyInvalid|API_KEY_INVALID|badRequest/i.test(r)) return 'La clave no es válida. Pulsa «Cambiar la clave de YouTube» y pégala de nuevo.';
    if (/accessNotConfigured|SERVICE_DISABLED/i.test(r)) return 'La «YouTube Data API v3» no está habilitada en tu proyecto de Google Cloud.';
    return 'YouTube no ha contestado (' + (r || 'error') + ').';
  }
  function buscarYoutube(q) {
    q = String(q || '').trim(); if (!q) return;
    var id = idYoutube(q);
    if (id) { ytResM = [{ id: id, titulo: 'Vídeo del enlace', canal: '', mini: 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg' }]; pintarYoutubeM(); $('ytEstado').textContent = 'Enlace reconocido: toca para verlo en la tele.'; return; }
    var k = leer(YTK, ''); if (!k) { abrirYoutubeM(); return; }
    $('ytEstado').textContent = 'Buscando…'; $('ytRes').innerHTML = '';
    var base = 'https://www.googleapis.com/youtube/v3/';
    fetch(base + 'search?part=snippet&type=video&maxResults=25&regionCode=ES&relevanceLanguage=es&safeSearch=none&q=' + encodeURIComponent(q) + '&key=' + encodeURIComponent(k))
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d.error) { $('ytEstado').textContent = errorYoutube(d); return; }
        ytResM = (d.items || []).filter(function (x) { return x.id && x.id.videoId; }).map(function (x) {
          var s = x.snippet || {};
          return { id: x.id.videoId, titulo: textoHtml(s.title), canal: textoHtml(s.channelTitle), fecha: s.publishedAt, vivo: s.liveBroadcastContent === 'live',
                   mini: (s.thumbnails && (s.thumbnails.medium || s.thumbnails['default']) || {}).url || ('https://i.ytimg.com/vi/' + x.id.videoId + '/mqdefault.jpg') };
        });
        $('ytEstado').textContent = ytResM.length ? ytResM.length + ' vídeos · toca uno para verlo en la tele (también salen en la pestaña YouTube de la tele)' : 'Sin resultados para «' + q + '».';
        ytQ = q; pintarYoutubeM(); mandarBusquedaTele();
        if (!ytResM.length) return;
        // Duraciones (1 unidad): se añaden cuando llegan.
        fetch(base + 'videos?part=contentDetails&id=' + ytResM.map(function (x) { return x.id; }).join(',') + '&key=' + encodeURIComponent(k))
          .then(function (r) { return r.json(); })
          .then(function (v) { (v.items || []).forEach(function (it) { ytResM.forEach(function (x) { if (x.id === it.id) { x.dur = duracionIso(it.contentDetails && it.contentDetails.duration); x.segs = segsIso(it.contentDetails && it.contentDetails.duration); } }); }); pintarYoutubeM(); mandarBusquedaTele(); }, function () {});
      }, function () { $('ytEstado').textContent = 'No se pudo conectar con YouTube. ¿Hay Internet en el móvil?'; });
  }
  function pintarYoutubeM() {
    $('ytRes').innerHTML = ytResM.map(function (x, i) {
      return '<div class="ytIt" data-y="' + i + '"><div class="mini" style="background-image:url(&quot;' + esc(x.mini) + '&quot;)">' +
             (x.vivo ? '<span class="dur vivo">EN DIRECTO</span>' : x.dur && x.dur !== '0:00' ? '<span class="dur">' + esc(x.dur) + '</span>' : '') + '</div>' +
             '<div style="min-width:0"><div class="t1">' + esc(x.titulo) + '</div><div class="t2">' + esc(x.canal) + (x.fecha ? ' · ' + haceCuanto(x.fecha) : '') + '</div></div></div>';
    }).join('');
  }
  $('ytRes').addEventListener('click', function (e) {
    var f = e.target.closest('[data-y]'); if (!f) return; var x = ytResM[+f.getAttribute('data-y')]; vibrar();
    mandarYoutube(x.id, x.titulo, x.canal);
  });
  // Compartido desde la app de YouTube (atajo «Ver en ElTerrónTV»): …/mando/#yt=<enlace>. Se manda en cuanto la tele conteste.
  var ytPendiente = null;
  (function () {
    var h = /[#&]yt=(.+)$/.exec(location.hash || ''); if (!h) return;
    var id = idYoutube(h[1]); history.replaceState(null, '', location.pathname);
    if (!id) { setTimeout(function () { aviso('Ese enlace no es de un vídeo de YouTube'); }, 300); return; }
    ytPendiente = { id: id, titulo: '', canal: '' }; guardar(GUARDA.vista, 'vYoutube');
    setTimeout(function () { aviso('Enviando el vídeo a la tele…'); }, 300);
  })();

  irVista(leer(GUARDA.vista, 'vMando'));
  // Al volver a la página (p. ej. después de abrir Atajos para encender la tele), iOS puede haber cortado la conexión
  // sin avisar: si hemos estado fuera más de 3 s, se abre una conexión nueva en vez de fiarse de la vieja.
  var ocultaDesde = 0;
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { ocultaDesde = Date.now(); return; }
    if (!con || !con.abierto || (ocultaDesde && Date.now() - ocultaDesde > 3000)) {
      var vieja = con; con = null; try { if (vieja) vieja.cerrar(); } catch (e) {}
      conectar();
    } else hola();
    ocultaDesde = 0;
  });
  // ---- Ajustes del móvil: qué se guarda aquí y cómo borrarlo
  function pintarAjMovil() {
    $('ajResumen').innerHTML = '<b>Qué guarda este móvil</b><br>• El emparejamiento con la tele (identificador y clave de cifrado).<br>' +
      (cuenta ? '• Los datos de tu cuenta IPTV, para ver la guía, las películas y las series.<br>' : '• No guarda los datos de tu cuenta IPTV.<br>') +
      '• Preferencias de esta app (pestaña y categorías).<br><br>Todo lo que viaja entre el móvil y la tele va <b>cifrado de extremo a extremo</b>.' +
      (BETA ? '<br><br><span class="gris">Versión de pruebas (β).</span>' : '');
    $('ajBorrarCuenta').style.display = cuenta ? 'block' : 'none';
  }
  // ---- encender la tele (desde el iPhone, con un atajo de la app Atajos; la página web no puede despertar la tele por sí sola)
  // Si el móvil ve la tele (ElTerrónTV abierta) y esa tele sabe apagarse (LG), ofrece «Apagar»; si no, encender.
  function pintarEncender() {
    var vista = est && Date.now() - teleVista < (panelEncAbierto() ? 8000 : 40000) && Date.now() - apagadaEn > 15000, marca = vista && est.tele;
    var nom = vista ? ((enlace && enlace.nombre) || marca || 'tele') : 'tele';   // nombre que le pusiste a esta tele (o la marca)
    $('encEstado').textContent = vista ? (nom + ' está encendida con ElTerrónTV.') : 'No veo ninguna tele con ElTerrónTV abierta.';
    var puede = vista && (est.apagar || marca === 'Hisense');   // Hisense: se apaga con el programa de Scriptable
    $('encTitulo').textContent = puede ? '⏻ Apagar o encender' : '⏻ Encender la tele';
    $('btApagar').style.display = puede ? 'block' : 'none';
    $('btApagar').textContent = 'Apagar ' + nom;
    [].forEach.call(document.querySelectorAll('[data-atajo]'), function (b) { b.style.display = vista && b.getAttribute('data-atajo') === 'Encender ' + marca ? 'none' : 'block'; });
  }
  // Con el panel abierto: preguntar a la tele cada 3 s y repintar (si deja de contestar, pasa a «Encender»).
  var tPanelEnc = null, apagadaEn = 0;   // tras «Apagar», 15 s sin hacer caso a lo que diga la tele mientras se apaga
  function panelEncAbierto() { return $('encender').className === 'capa si'; }
  function vigilarPanelEnc() {
    clearInterval(tPanelEnc);
    tPanelEnc = setInterval(function () { if (!panelEncAbierto()) { clearInterval(tPanelEnc); return; } enviar({ t: 'hola' }); pintarEncender(); }, 3000);
  }
  $('btEncender').addEventListener('click', function () { enviar({ t: 'hola' }); pintarEncender(); $('encender').className = 'capa si'; vigilarPanelEnc(); vibrar(); });
  $('btApagar').addEventListener('click', function () {
    if (est && est.tele === 'Hisense' && !est.apagar) {   // VIDAA: la app no puede apagar la tele; lo hace Scriptable por la red de casa
      vibrar(); teleVista = 0; apagadaEn = Date.now(); $('encender').className = 'capa';
      location.href = 'scriptable:///run/' + encodeURIComponent('Apagar Hisense'); return;   // programa aparte: el ?accion= no viaja bien en iPhone
    }
    enviar({ t: 'accion', a: 'apagar' }); vibrar(); teleVista = 0; apagadaEn = Date.now(); estado('', 'Tele apagada'); pintarEncender(); aviso('Apagando la tele…'); });
  $('encCerrar').addEventListener('click', function () { $('encender').className = 'capa'; });
  [].forEach.call(document.querySelectorAll('[data-atajo]'), function (b) {
    b.addEventListener('click', function () {
      vibrar(); $('encender').className = 'capa';
      location.href = 'shortcuts://run-shortcut?name=' + encodeURIComponent(b.getAttribute('data-atajo'));
    });
  });
  $('btAjMovil').addEventListener('click', function () { pintarAjMovil(); $('ajMovil').className = 'capa si'; vibrar(); });
  $('ajCerrar').addEventListener('click', function () { $('ajMovil').className = 'capa'; });
  $('ajBorrarCuenta').addEventListener('click', function () {
    if (!confirm('¿Borrar de este móvil los datos de tu cuenta IPTV? Podrás volver a pedirlos a la tele cuando quieras.')) return;
    olvidarCuenta(); B.pelis.cats = B.series.cats = null; B.pelis.listas = {}; B.series.listas = {}; pintarAjMovil(); $('ajMovil').className = 'capa';
  });
  $('ajOlvidar').addEventListener('click', function () {
    var otras = teles.length > 1;
    if (!confirm(otras ? '¿Olvidar la ' + nombreTele(enlace, actual) + '? Para volver a usarla habrá que escanear su código otra vez. Las demás teles se quedan.'
                       : '¿Olvidar el emparejamiento? Este móvil dejará de funcionar como mando hasta que vuelvas a escanear el código de la tele. También se borrarán los datos de la cuenta.')) return;
    teles.splice(actual, 1); guardar(TELES, teles); guardar(ACTUAL, 0);
    if (otras) { borrar(GUARDA.enlace); try { con && con.cerrar(); } catch (e) {} location.replace(location.pathname); return; }
    [GUARDA.enlace, GUARDA.cuenta, GUARDA.canales, GUARDA.cat, GUARDA.vista, 'elterron.pcat', 'elterron.scat', TELES, ACTUAL].forEach(borrar);
    try { con && con.cerrar(); } catch (e) {}
    location.replace(location.pathname);
  });
})();
