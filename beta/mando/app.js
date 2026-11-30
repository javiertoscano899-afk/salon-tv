/* ElTerrónTV · app del móvil: mando + segunda pantalla (directo; películas y series en el siguiente paso).
 * Habla con la tele por mensajería cifrada de extremo a extremo (enlace.js) y, con permiso, consulta
 * directamente el servidor IPTV para las listas. Nada de esto sale del móvil salvo hacia la tele y el servidor IPTV.
 */
(function () {
  'use strict';
  var E = window.Enlace, $ = function (id) { return document.getElementById(id); };
  var BETA = /\/beta\//.test(location.pathname);
  if (BETA) $('marcaBeta').style.display = '';
  var GUARDA = { enlace: 'elterron.enlace', cuenta: 'elterron.cuenta', canales: 'elterron.canales', cat: 'elterron.cat', vista: 'elterron.vista' };
  function leer(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function guardar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function borrar(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function esc(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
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
    pintarMini(); window.scrollTo(0, 0);
  }
  var navs = document.querySelectorAll('nav button');
  for (var n = 0; n < navs.length; n++) navs[n].addEventListener('click', function () { irVista(this.getAttribute('data-v')); vibrar(); });

  // ================================================================ modo demostración (capturas de diseño, sin conexión)
  var demo = /[#&]demo=(\w+)/.exec(location.hash || '');

  // ================================================================ emparejamiento y conexión con la tele
  var m = /[#&]i=([A-Za-z0-9_-]+)&k=([A-Za-z0-9_-]+)/.exec(location.hash || ''), enlace = null;
  if (m) { enlace = { i: m[1], k: m[2] }; guardar(GUARDA.enlace, enlace); history.replaceState(null, '', location.pathname); }
  else enlace = leer(GUARDA.enlace, null);
  var clave = null, con = null, idx = 0, teleVista = 0, tHola = null;
  function tema(x) { return 'elterron/v1/' + enlace.i + '/' + x; }
  function estado(clase, txt) { $('punto').className = clase; $('estadoTxt').textContent = txt; }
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
    else if (msg.t === 'cuenta') recibirCuenta(msg);
    else if (msg.t === 'cuenta_no') { esperandoCuenta = false; pintarDirecto(); aviso(msg.motivo === 'rechazado' ? 'En la tele se ha elegido «No»' : 'La tele no tiene cuenta configurada'); }
  }

  // ================================================================ lo que se ve en la tele
  var est = null, recibido = 0;
  function recibirEstado(s) { est = s; recibido = Date.now(); teleVista = Date.now(); estado('ok', 'Conectado a la tele'); pintarAhora(); pintarMini(); campoTele(s); marcarCanales(); }
  function datosAhora() {
    if (!est) return null;
    var r = { sup: '', tit: '', sub: '', img: '', txtImg: '', portada: false, pct: -1 };
    if (est.peli) {
      var p = est.peli, t = p.t + (p.pausa ? 0 : (Date.now() - recibido) / 1000);
      r.sup = p.sup; r.tit = p.titulo; r.sub = p.d ? hhmm(t) + ' / ' + hhmm(p.d) + (p.pausa ? ' · en pausa' : '') : (p.pausa ? 'En pausa' : 'Cargando…');
      r.img = urlImg(p.img); r.portada = true; r.txtImg = '▶'; if (p.d) r.pct = Math.min(100, 100 * t / p.d);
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
    var r = datosAhora(), mostrarla = r && vistaActual !== 'vMando' && est && (est.vivo || est.peli);
    $('mini').className = mostrarla ? 'si' : '';
    if (!mostrarla) return;
    pintarCaja($('mini'), r);
    $('miniA').textContent = est.peli ? '« 10' : '▼'; $('miniB').textContent = est.peli ? (est.peli.pausa ? '▶' : '❚❚') : '▲';
  }
  $('miniA').addEventListener('click', function () { enviar({ t: 'tecla', k: est && est.peli ? 'rew' : 'canal-' }); vibrar(); });
  $('miniB').addEventListener('click', function () { enviar({ t: 'tecla', k: est && est.peli ? 'playpausa' : 'canal+' }); vibrar(); });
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
    if (cuenta && !canales) { var c = leer(GUARDA.canales, null); if (c && c.ch) canales = c; if (!c || Date.now() - c.t > 12 * 3600000) cargarCanales(!canales); }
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
          for (var i = 0; i < (ls || []).length; i++) { var s = ls[i]; if (!vistos[s.stream_id]) { vistos[s.stream_id] = 1; todos.push([parseInt(s.num, 10) || 0, s.name || '', String(s.category_id), String(s.stream_id), urlImg(s.stream_icon)]); } }
          hecha();
        }, hecha);
      }
      function hecha() { if (--pend > 0) { una(); return; } todos.sort(function (a, b) { return a[0] - b[0]; });
        canales = { t: Date.now(), cats: lc.map(function (c) { return { id: String(c.category_id), nombre: c.category_name }; }), ch: todos };
        guardar(GUARDA.canales, canales); cargando = false; pintarDirecto(); }
      for (var k = 0; k < 4; k++) una();
    }, function () { cargando = false; pintarDirecto(); aviso('No se pudo cargar la lista de canales'); });
  }
  function favsTele() { var r = {}; if (est && est.favs) for (var i = 0; i < est.favs.length; i++) r[est.favs[i]] = 1; return r; }
  function pintarDirecto() {
    var L = $('dLista'), C = $('dCats');
    if (!cuenta) {
      C.innerHTML = '';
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
    api('get_short_epg&stream_id=' + encodeURIComponent(s) + '&limit=2', function (d) {
      activas--; var l = (d && d.epg_listings) || [], p = null, ahora = Date.now();
      for (var i = 0; i < l.length; i++) { var ini = l[i].start_timestamp * 1000, fin = l[i].stop_timestamp * 1000; if (fin > ahora && ini <= ahora + 60000) { p = { ini: ini, fin: fin, titulo: b64(l[i].title) }; break; } }
      epg[s] = { t: Date.now(), p: p }; if (document.body.contains(fila)) pintarEpg(fila, p); siguienteEpg();
    }, function () { activas--; siguienteEpg(); }, 2);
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
    D.directo = D.mando;
    if (demo[1] === 'sincuenta') { cuenta = null; D.sincuenta = D.mando; }
    catSel = '*todos';
    setTimeout(function () { recibirEstado(D[demo[1]] || D.mando); if (demo[1] === 'directo' || demo[1] === 'sincuenta') irVista('vDirecto'); }, 50);
    return;
  }
  if (!enlace) { $('sinEmparejar').style.display = 'block'; $('vMando').className = 'vista'; document.querySelector('nav').style.display = 'none'; estado('', 'Sin emparejar'); return; }
  if (!E.hayCifrado()) { estado('', 'Este navegador no permite el cifrado'); return; }
  E.claveCifrado(E.deB64url(enlace.k)).then(function (k) { clave = k; conectar(); });
  irVista(leer(GUARDA.vista, 'vMando'));
  document.addEventListener('visibilitychange', function () { if (document.hidden) return; if (!con || !con.abierto) conectar(); else hola(); });
  window.olvidarCuenta = olvidarCuenta;   // (se usará desde un menú de ajustes del móvil)
})();
