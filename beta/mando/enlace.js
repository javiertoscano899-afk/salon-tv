/* ⚠ ARCHIVO GENERADO desde app/fuente/07-enlace.js (herramientas/construir.sh). No editar aquí. */
(function () {
  'use strict';
  function log() {} function ahora() { return new Date().getTime(); }
  // ─── pieza 07-enlace.js: enlace con el móvil (mensajería MQTT por WebSocket seguro + cifrado AES-GCM). Se une con las demás en salon.js (herramientas/construir.sh); no es un archivo suelto.
  // ================================================================ enlace con el móvil: piezas básicas
  // El móvil y la tele se encuentran en un servidor público de mensajería (MQTT sobre wss).
  // Todo lo que viaja va cifrado con una clave que solo tienen la tele y el móvil (nunca pasa por el servidor).
  var SERVIDORES_MENSAJERIA = [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://test.mosquitto.org:8081/',
    'wss://broker.hivemq.com:8884/mqtt'
  ];

  // ---- texto ⇄ bytes (UTF-8)
  function aBytes(t) {
    if (window.TextEncoder) return new TextEncoder().encode(t);
    var s = unescape(encodeURIComponent(t)), b = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return b;
  }
  function deBytes(b) {
    if (window.TextDecoder) return new TextDecoder('utf-8').decode(b);
    var s = ''; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return decodeURIComponent(escape(s));
  }
  function unir(a, b) { var r = new Uint8Array(a.length + b.length); r.set(a, 0); r.set(b, a.length); return r; }
  function azar(n) { var b = new Uint8Array(n); window.crypto.getRandomValues(b); return b; }
  function aHex(b) { var s = ''; for (var i = 0; i < b.length; i++) s += (b[i] < 16 ? '0' : '') + b[i].toString(16); return s; }
  function b64url(b) { var s = ''; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function deB64url(t) { var s = atob(t.replace(/-/g, '+').replace(/_/g, '/')), b = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; }

  // ---- cliente MQTT 3.1.1 mínimo sobre WebSocket
  function Mensajeria(url, op) {
    var self = this;
    this.url = url; this.op = op || {}; this.abierto = false; this.buf = new Uint8Array(0); this.pid = 1;
    try { this.ws = new WebSocket(url, ['mqtt']); } catch (e) { setTimeout(function () { self._estado('error', 'websocket: ' + e.message); }, 0); return; }
    this.ws.binaryType = 'arraybuffer';
    this.ws.onopen = function () {
      var id = 'et' + aHex(azar(6));
      var cuerpo = unir(unir(Mensajeria.cad('MQTT'), new Uint8Array([4, 2, 0, 60])), Mensajeria.cad(id));
      self._enviar(0x10, cuerpo);
    };
    this.ws.onmessage = function (ev) { self.buf = unir(self.buf, new Uint8Array(ev.data)); self._leer(); };
    this.ws.onerror = function () { self._estado('error', 'websocket'); };
    this.ws.onclose = function () { clearInterval(self.ping); var era = self.abierto; self.abierto = false; self._estado('cerrado', era ? 'cerrado' : 'no conectó'); };
  }
  Mensajeria.cad = function (t) { var b = aBytes(t); return unir(new Uint8Array([b.length >> 8, b.length & 255]), b); };
  Mensajeria.prototype._estado = function (e, d) { if (this.op.estado) this.op.estado(e, d); };
  Mensajeria.prototype._enviar = function (tipo, cuerpo) {
    var n = cuerpo.length, lon = [];
    do { var x = n % 128; n = Math.floor(n / 128); lon.push(n ? x | 128 : x); } while (n);
    var p = unir(unir(new Uint8Array([tipo]), new Uint8Array(lon)), cuerpo);
    try { this.ws.send(p.buffer); } catch (e) {}
  };
  Mensajeria.prototype._leer = function () {
    for (;;) {
      var b = this.buf; if (b.length < 2) return;
      var mult = 1, lon = 0, i = 1, x;
      do { if (i >= b.length) return; x = b[i++]; lon += (x & 127) * mult; mult *= 128; } while (x & 128);
      if (b.length < i + lon) return;
      var tipo = b[0] >> 4, cuerpo = b.subarray(i, i + lon);
      this.buf = b.subarray(i + lon);
      if (tipo === 2) {                       // CONNACK
        if (cuerpo[1] === 0) {
          var self = this; this.abierto = true;
          this.ping = setInterval(function () { self._enviar(0xC0, new Uint8Array(0)); }, 30000);
          this._estado('abierto');
        } else this._estado('error', 'rechazado ' + cuerpo[1]);
      } else if (tipo === 3) {                // PUBLISH (QoS 0)
        var lt = (cuerpo[0] << 8) | cuerpo[1], tema = deBytes(cuerpo.subarray(2, 2 + lt));
        if (this.op.mensaje) this.op.mensaje(tema, cuerpo.subarray(2 + lt));
      }
    }
  };
  Mensajeria.prototype.suscribir = function (tema) {
    var id = this.pid++;
    this._enviar(0x82, unir(unir(new Uint8Array([id >> 8, id & 255]), Mensajeria.cad(tema)), new Uint8Array([0])));
  };
  Mensajeria.prototype.publicar = function (tema, datos, retener) { this._enviar(retener ? 0x31 : 0x30, unir(Mensajeria.cad(tema), datos)); };
  Mensajeria.prototype.cerrar = function () { try { this._enviar(0xE0, new Uint8Array(0)); this.ws.close(); } catch (e) {} };

  // ---- cifrado AES-GCM (WebCrypto)
  function hayCifrado() { return !!(window.crypto && window.crypto.subtle && window.crypto.getRandomValues); }
  function claveCifrado(bytes) { return window.crypto.subtle.importKey('raw', bytes, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']); }
  function cifrar(clave, texto) {
    var iv = azar(12);
    return window.crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, clave, aBytes(texto)).then(function (c) { return unir(iv, new Uint8Array(c)); });
  }
  function descifrar(clave, datos) {
    return window.crypto.subtle.decrypt({ name: 'AES-GCM', iv: datos.subarray(0, 12) }, clave, datos.subarray(12)).then(function (p) { return deBytes(new Uint8Array(p)); });
  }

  // ================================================================ diagnóstico del enlace (solo en la β)
  // Comprueba en la tele real: cifrado disponible y conexión + ida y vuelta cifrada con cada servidor. Solo datos técnicos.
  function diagnosticoEnlace() {
    if (!hayCifrado()) { log('enlace diag · cifrado=NO (crypto.subtle no disponible) · websocket=' + !!window.WebSocket); return; }
    var claveB = azar(16), i = 0;
    claveCifrado(claveB).then(function (k) {
      return cifrar(k, 'prueba ñ €').then(function (c) { return descifrar(k, c); }).then(function (t) {
        log('enlace diag · cifrado=' + (t === 'prueba ñ €' ? 'ok' : 'MAL') + ' · websocket=' + !!window.WebSocket + ' · TextEncoder=' + !!window.TextEncoder);
        siguiente(k);
      });
    }).catch(function (e) { log('enlace diag · cifrado=ERROR ' + (e && e.name)); });
    function siguiente(k) {
      if (i >= SERVIDORES_MENSAJERIA.length) return;
      var url = SERVIDORES_MENSAJERIA[i++], t0 = ahora(), tema = 'elterron/diag/' + aHex(azar(8)), hecho = false, m;
      var limite = setTimeout(function () { if (!hecho) { hecho = true; log('enlace diag · servidor ' + i + ' · SIN RESPUESTA en 15 s'); try { m.cerrar(); } catch (e) {} siguiente(k); } }, 15000);
      m = new Mensajeria(url, {
        estado: function (e, d) {
          if (e === 'abierto') {
            var tc = ahora() - t0;
            m.suscribir(tema);
            setTimeout(function () { m.t1 = ahora(); cifrar(k, 'eco').then(function (c) { m.publicar(tema, c); }); m.tc = tc; }, 300);
          } else if (!hecho && e !== 'abierto') { hecho = true; clearTimeout(limite); log('enlace diag · servidor ' + i + ' · ' + e + ' (' + (d || '') + ') · ' + (ahora() - t0) + ' ms'); siguiente(k); }
        },
        mensaje: function (t, datos) {
          descifrar(k, datos).then(function (txt) {
            if (hecho) return; hecho = true; clearTimeout(limite);
            log('enlace diag · servidor ' + i + ' · OK · conecta ' + m.tc + ' ms · ida y vuelta ' + (ahora() - m.t1) + ' ms · descifrado=' + (txt === 'eco'));
            m.cerrar(); siguiente(k);
          });
        }
      });
    }
  }

  window.Enlace = { Mensajeria: Mensajeria, SERVIDORES: SERVIDORES_MENSAJERIA, hayCifrado: hayCifrado, claveCifrado: claveCifrado,
                    cifrar: cifrar, descifrar: descifrar, azar: azar, aHex: aHex, b64url: b64url, deB64url: deB64url };
})();
