  // ================================================================ YouTube: tu cuenta (suscripciones, «Me gusta», listas)
  // Inicio de sesión como en las apps de tele (OAuth «dispositivo»): la tele enseña un código, se escribe en google.com/device
  // desde el móvil y se acepta. Solo lectura (youtube.readonly). El cliente (ID y secreto) lo pega el usuario en el mando del
  // móvil y llega cifrado; el permiso queda guardado en la tele. Nada de esto va nunca al registro.
  // Google no da a otras apps el Inicio personalizado, el historial ni «Ver más tarde».
  var YT_SCOPE = 'https://www.googleapis.com/auth/youtube.readonly';
  var ytc = { login: null, tLogin: null, datos: almacen.leer('ytCuentaFilas', { t: 0, filas: [] }), cargando: false, error: '' };

  function clienteYt() { return almacen.leer('ytCliente', null); }            // { id, secreto }
  function tokenGuardadoYt() { return almacen.leer('ytToken', null); }        // { r: refresco, a: acceso, exp }
  function sesionYt() { return !!(tokenGuardadoYt() && tokenGuardadoYt().r); }
  function guardarClienteYt(id, secreto) {
    if (!/\.apps\.googleusercontent\.com$/.test(String(id || '')) || !/^[\w-]{10,}$/.test(String(secreto || ''))) return;
    var c = clienteYt(); if (c && c.id === id && c.secreto === secreto) return;
    almacen.guardar('ytCliente', { id: id, secreto: secreto }); log('youtube · cliente de cuenta recibido del móvil');
    if (pantalla === 'ytb') { construirFilasYt(); pintarYtb(); }
  }
  function cerrarSesionYt() {
    almacen.guardar('ytToken', null); ytc.datos = { t: 0, filas: [] }; almacen.guardar('ytCuentaFilas', ytc.datos);
    log('youtube · sesión cerrada');
    if (pantalla === 'ytb') { construirFilasYt(); pintarYtb(); }
  }

  function postGoogle(url, campos, ok, ko) {
    var x = new XMLHttpRequest(), b = [];
    for (var k in campos) b.push(encodeURIComponent(k) + '=' + encodeURIComponent(campos[k]));
    x.open('POST', url, true);
    x.setRequestHeader('Content-Type', 'application/x-www-form-urlencoded');
    x.timeout = 20000;
    x.onload = function () { var d = {}; try { d = JSON.parse(x.responseText); } catch (e) {} if (x.status === 200) ok(d); else ko(d.error || ('HTTP ' + x.status), d); };
    x.onerror = x.ontimeout = function () { ko('red', {}); };
    x.send(b.join('&'));
  }

  // ---- iniciar sesión: código en la tele (y en el móvil)
  function empezarLoginYt() {
    var c = clienteYt(); if (!c) return;
    clearTimeout(ytc.tLogin);
    ytc.login = { estado: 'pidiendo' }; pintarYtb();
    postGoogle('https://oauth2.googleapis.com/device/code', { client_id: c.id, scope: YT_SCOPE }, function (d) {
      ytc.login = { estado: 'codigo', codigo: d.user_code, url: d.verification_url || 'https://www.google.com/device', device: d.device_code,
                    fin: ahora() + (d.expires_in || 1800) * 1000, cada: Math.max(5, d.interval || 5) * 1000 };
      log('youtube · login: código mostrado');
      avisarMovilCodigoYt();
      pintarYtb();
      ytc.tLogin = setTimeout(sondearLoginYt, ytc.login.cada);
    }, function (e) { ytc.login = { estado: 'error', error: e }; log('youtube · login error ' + e); pintarYtb(); });
  }
  function sondearLoginYt() {
    var L = ytc.login, c = clienteYt(); if (!L || L.estado !== 'codigo' || !c) return;
    if (ahora() > L.fin) { ytc.login = { estado: 'error', error: 'expired_token' }; pintarYtb(); return; }
    postGoogle('https://oauth2.googleapis.com/token', { client_id: c.id, client_secret: c.secreto, device_code: L.device, grant_type: 'urn:ietf:params:oauth:grant-type:device_code' },
      function (d) {
        almacen.guardar('ytToken', { r: d.refresh_token, a: d.access_token, exp: ahora() + (d.expires_in || 3600) * 1000 });
        ytc.login = null; ytc.recien = true; log('youtube · sesión iniciada');
        avisarBreve('✓ Sesión iniciada en YouTube');
        ytc.datos = { t: 0, filas: [] }; cargarCuentaYt(); vigilarEstado();
        if (pantalla === 'ytb') { construirFilasYt(); pintarYtb(); }
      },
      function (e) {
        if (e === 'authorization_pending' || e === 'red') { ytc.tLogin = setTimeout(sondearLoginYt, L.cada); return; }
        if (e === 'slow_down') { L.cada += 5000; ytc.tLogin = setTimeout(sondearLoginYt, L.cada); return; }
        ytc.login = { estado: 'error', error: e }; log('youtube · login error ' + e); pintarYtb();
      });
  }
  function cancelarLoginYt() { clearTimeout(ytc.tLogin); ytc.login = null; }
  function textoLoginYt(e) {
    if (e === 'access_denied') return 'Has pulsado «Cancelar» en Google. Pulsa OK para intentarlo otra vez.';
    if (e === 'expired_token') return 'El código ha caducado. Pulsa OK para pedir otro.';
    if (/invalid_client|unauthorized_client/.test(e)) return 'Google no reconoce el cliente: revisa en el mando del móvil el ID y el secreto (tipo «TV y dispositivos de entrada limitada»).';
    if (e === 'red') return 'No hay conexión con Google. Pulsa OK para reintentar.';
    return 'Google ha contestado: ' + e + '. Pulsa OK para reintentar.';
  }

  // ---- token de acceso (dura 1 h; se renueva solo con el de refresco)
  function conTokenYt(ok, ko) {
    var t = tokenGuardadoYt(), c = clienteYt();
    if (!t || !t.r || !c) { ko('sin sesión'); return; }
    if (t.a && ahora() < t.exp - 60000) { ok(t.a); return; }
    postGoogle('https://oauth2.googleapis.com/token', { client_id: c.id, client_secret: c.secreto, refresh_token: t.r, grant_type: 'refresh_token' },
      function (d) { t.a = d.access_token; t.exp = ahora() + (d.expires_in || 3600) * 1000; almacen.guardar('ytToken', t); ok(t.a); },
      function (e) { if (e === 'invalid_grant') { log('youtube · permiso retirado'); cerrarSesionYt(); } ko(e); });
  }
  function pedirYtCuenta(ruta, ok, ko) {
    conTokenYt(function (a) {
      var x = new XMLHttpRequest();
      x.open('GET', 'https://www.googleapis.com/youtube/v3/' + ruta, true);
      x.setRequestHeader('Authorization', 'Bearer ' + a);
      x.timeout = 20000;
      x.onload = function () { var d = null; try { d = JSON.parse(x.responseText); } catch (e) {} if (x.status === 200 && d && !d.error) ok(d); else ko(d && d.error ? (d.error.status || 'error') : 'HTTP ' + x.status); };
      x.onerror = x.ontimeout = function () { ko('red'); };
      x.send();
    }, ko);
  }

  // ---- filas de la cuenta: Novedades de tus suscripciones · Tus «Me gusta» · tus listas (hasta 4)
  // Gasto aproximado: ~25 unidades cada 2 h (de 10.000 al día).
  function cargarCuentaYt(forzar) {
    if (!sesionYt() || ytc.cargando) return;
    if (!forzar && ahora() - ytc.datos.t < YT_CADUCA && ytc.datos.filas.length && ytc.datos.canales && ytc.datos.v === 2) return;   // datos de una versión anterior: se cargan ya
    ytc.cargando = true; ytc.error = '';
    var filas = [], pasos = [];
    function detalles(ids, cb) {   // datos completos (duración, vistas) en una sola petición
      if (!ids.length) { cb([]); return; }
      pedirYtCuenta('videos?part=snippet,contentDetails,statistics&hl=es&id=' + ids.slice(0, 50).join(','), function (d) {
        var por = {}; (d.items || []).forEach(function (x) { por[x.id] = videoDeApi(x); });
        cb(ids.map(function (i) { return por[i]; }).filter(Boolean));
      }, function () { cb([]); });
    }
    // Novedades de tus suscripciones: los 15 canales más relevantes, sus 5 últimos vídeos, juntos y por fecha.
    pasos.push(function (sig) {
      pedirYtCuenta('subscriptions?part=snippet&mine=true&maxResults=15&order=relevance', function (d) {
        var canales = (d.items || []).map(function (x) { return x.snippet && x.snippet.resourceId && x.snippet.resourceId.channelId; }).filter(Boolean);
        if (!canales.length) { sig(); return; }
        pedirYtCuenta('channels?part=contentDetails&id=' + canales.join(','), function (c) {
          var listas = (c.items || []).map(function (x) { return x.contentDetails && x.contentDetails.relatedPlaylists && x.contentDetails.relatedPlaylists.uploads; }).filter(Boolean);
          // Cada canal tiene una lista aparte solo con sus vídeos, sin Shorts (UULF…): se usa esa.
          var nuevos = [], j = 0;
          function porFecha(a, b) { return b.f < a.f ? -1 : b.f > a.f ? 1 : 0; }
          function meter(dest) { return function (p) { (p.items || []).forEach(function (x) { var cd = x.contentDetails || {}; if (cd.videoId) dest.push({ id: cd.videoId, f: cd.videoPublishedAt || '' }); }); }; }
          (function otra() {
            if (j >= listas.length) {
              nuevos.sort(porFecha);
              detalles(nuevos.slice(0, 25).map(function (x) { return x.id; }), function (l) {
                l = sinShortsYt(l);
                if (l.length) filas.push({ id: 'subs', titulo: 'Novedades de tus suscripciones', items: l });
                sig();
              });
              return;
            }
            var up = listas[j++], base = up.slice(2);
            pedirYtCuenta('playlistItems?part=contentDetails&maxResults=5&playlistId=UULF' + base, function (p) {
              meter(nuevos)(p); otra();
            }, function () {   // sin lista de vídeos aparte: todo lo subido
              pedirYtCuenta('playlistItems?part=contentDetails&maxResults=5&playlistId=' + up, function (p) { meter(nuevos)(p); otra(); }, function () { otra(); });
            });
          })();
        }, function () { sig(); });
      }, function (e) { ytc.error = e; sig(); });
    });
    // Tus canales: la lista entera (de 50 en 50, hasta 200), con su foto. 1 unidad por página.
    var canales = [];
    pasos.push(function (sig) {
      var pagina = '', vueltas = 0;
      (function otra() {
        pedirYtCuenta('subscriptions?part=snippet&mine=true&maxResults=50&order=relevance' + (pagina ? '&pageToken=' + pagina : ''), function (d) {
          (d.items || []).forEach(function (x) {
            var sn = x.snippet || {}, id = sn.resourceId && sn.resourceId.channelId, th = sn.thumbnails || {};
            var foto = (th.medium || th['default'] || {}).url || '';
            if (id) { canales.push({ canalId: id, nombre: sn.title || '', foto: foto }); if (foto) ytAvatar[id] = foto; }
          });
          pagina = d.nextPageToken || '';
          if (pagina && ++vueltas < 4) otra(); else { almacen.guardar('ytAvatar', ytAvatar); sig(); }
        }, function () { sig(); });
      })();
    });
    pasos.push(function (sig) {
      pedirYtCuenta('videos?part=snippet,contentDetails,statistics&hl=es&myRating=like&maxResults=25', function (d) {
        var l = sinShortsYt((d.items || []).map(videoDeApi)); if (l.length) filas.push({ id: 'likes', titulo: 'Tus «Me gusta»', items: l }); sig();
      }, function () { sig(); });
    });
    pasos.push(function (sig) {
      pedirYtCuenta('playlists?part=snippet,contentDetails&mine=true&maxResults=10', function (d) {
        var ls = (d.items || []).filter(function (x) { return x.contentDetails && x.contentDetails.itemCount > 0; }).slice(0, 4), j = 0;
        (function otra() {
          if (j >= ls.length) { sig(); return; }
          var pl = ls[j++];
          pedirYtCuenta('playlistItems?part=contentDetails&maxResults=25&playlistId=' + pl.id, function (p) {
            detalles((p.items || []).map(function (x) { return x.contentDetails && x.contentDetails.videoId; }).filter(Boolean), function (l) {
              l = sinShortsYt(l); if (l.length) filas.push({ id: 'pl' + pl.id, titulo: 'Tu lista: ' + ((pl.snippet && pl.snippet.title) || ''), items: l });
              otra();
            });
          }, function () { otra(); });
        })();
      }, function () { sig(); });
    });
    var i = 0;
    (function sig() {
      if (i < pasos.length) { pasos[i++](sig); return; }
      ytc.cargando = false;
      if (filas.length || !ytc.error) { ytc.datos = { t: ahora(), filas: filas, canales: canales, v: 2 }; almacen.guardar('ytCuentaFilas', ytc.datos); }
      log('youtube · cuenta: filas=' + filas.length + (ytc.error ? ' · error ' + ytc.error : ''));
      if (pantalla === 'ytb') {
        // Recién iniciada la sesión: a Suscripciones.
        if (ytc.recien && filas.length && ytb.sec !== 'subs') { ytb.sec = 'subs'; ytb.f = 0; ytb.sel = []; }
        construirFilasYt(); pintarYtb();
      }
      ytc.recien = false;
    })();
  }

  // ---- en la pantalla: panel de inicio de sesión (en Suscripciones y Tú, sin sesión)
  function panelLoginYt() {
    var L = ytc.login;
    if (!clienteYt()) return '<div class="ybPanel"><div class="ybPT">Conecta tu cuenta</div><div class="ybPD">Primero pega el ID de cliente y el secreto en el mando del móvil (pestaña YouTube → «Tu cuenta de YouTube en la tele»).</div></div>';
    if (L && L.estado === 'codigo') {
      var qr = ''; try { var q = qrcode(0, 'M'); q.addData(L.url); q.make(); qr = q.createSvgTag(5, 2); } catch (e) {}
      return '<div class="ybPanel"><div class="ybPT">Entra en ' + esc(L.url.replace(/^https?:\/\/(www\.)?/, '')) + '</div>' +
             '<div class="ybPD">Desde el móvil o el ordenador (o escanea el QR), escribe este código y acepta. Te lo he mandado también al mando del móvil.</div>' +
             '<div id="ybCodigo">' + esc(L.codigo) + '</div><div id="ybQR">' + qr + '</div></div>';
    }
    var t = L && L.estado === 'error' ? textoLoginYt(L.error) : L && L.estado === 'pidiendo' ? 'Pidiendo el código a Google…' :
            'Verás las novedades de tus suscripciones, tus «Me gusta» y tus listas. (Google no deja ver tu Inicio ni tu historial fuera de su app).';
    return '<div class="ybPanel"><div class="ybPT">Inicia sesión con tu cuenta</div><div class="ybPD">' + esc(t) + '</div>' +
           '<div class="ybBtn sel">Iniciar sesión</div></div>';
  }
  // El móvil también recibe el código, con un botón para abrir google.com/device.
  function avisarMovilCodigoYt() {
    var L = ytc.login; if (!L || !L.codigo) return;
    try { enviarAlMovil({ t: 'ytcodigo', codigo: L.codigo, url: L.url }); } catch (e) {}
  }
