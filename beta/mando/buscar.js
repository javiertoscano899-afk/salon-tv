/* ⚠ ARCHIVO GENERADO desde app/fuente/06-buscar.js (herramientas/construir.sh). No editar aquí. */
(function () {
  'use strict';
  // ─── pieza 06-buscar.js: motor de búsqueda (sin tildes, por palabras, con puntuación). Se une con las demás en salon.js (herramientas/construir.sh); no es un archivo suelto.
  // ================================================================ motor de búsqueda (lo usan la tele y el móvil)
  var SIN_TILDES = { 'á': 'a', 'à': 'a', 'ä': 'a', 'â': 'a', 'ã': 'a', 'é': 'e', 'è': 'e', 'ë': 'e', 'ê': 'e', 'í': 'i', 'ì': 'i', 'ï': 'i', 'î': 'i',
                     'ó': 'o', 'ò': 'o', 'ö': 'o', 'ô': 'o', 'õ': 'o', 'ú': 'u', 'ù': 'u', 'ü': 'u', 'û': 'u', 'ç': 'c', 'ñ': 'n' };
  // «El Camión (2021) – 4K» → «el camion 2021 4k»
  function normalizar(t) {
    t = String(t == null ? '' : t);
    if (t.normalize) { try { t = t.normalize('NFKC'); } catch (e) {} }   // letras de adorno → normales
    t = t.toLowerCase();
    t = t.replace(/[áàäâãéèëêíìïîóòöôõúùüûçñ]/g, function (c) { return SIN_TILDES[c]; });
    return t.replace(/[^a-z0-9]+/g, ' ').replace(/^\s+|\s+$/g, '');
  }
  // Puntuación de un nombre normalizado frente a lo buscado (menor = mejor; -1 = no coincide):
  //   0 empieza por lo buscado como palabra(s) completa(s) · 1 contiene todas las palabras completas
  //   2 empieza por esas letras · 3 todas las palabras empiezan alguna del título · 4 aparecen dentro de palabras
  function puntuar(nn, consulta, palabras) {
    for (var i = 0; i < palabras.length; i++) if (nn.indexOf(palabras[i]) < 0) return -1;
    var conEsp = ' ' + nn + ' ';
    if (nn.indexOf(consulta) === 0 && (nn.length === consulta.length || nn.charAt(consulta.length) === ' ')) return 0;
    var completas = true, inicios = true;
    for (var j = 0; j < palabras.length; j++) {
      if (conEsp.indexOf(' ' + palabras[j] + ' ') < 0) completas = false;
      if (conEsp.indexOf(' ' + palabras[j]) < 0) inicios = false;
    }
    if (completas) return 1;
    if (nn.indexOf(consulta) === 0) return 2;
    return inicios ? 3 : 4;
  }
  // indice: [{ tipo, nombre, nn (normalizado), nota, … }] → los mejores «max» de cada tipo.
  function buscarEnIndice(indice, texto, max) {
    var consulta = normalizar(texto), palabras = consulta ? consulta.split(' ') : [], res = [];
    if (consulta.replace(/ /g, '').length < 2) return { consulta: consulta, canales: [], pelis: [], series: [] };
    for (var i = 0; i < indice.length; i++) {
      var it = indice[i], p = puntuar(it.nn, consulta, palabras);
      if (p >= 0) res.push({ it: it, p: p });
    }
    res.sort(function (a, b) { return a.p - b.p || a.it.nn.length - b.it.nn.length || (b.it.nota || 0) - (a.it.nota || 0); });
    var r = { consulta: consulta, canales: [], pelis: [], series: [] }, cupo = max || 30;
    for (var j = 0; j < res.length; j++) {
      var x = res[j].it, l = x.tipo === 'canal' ? r.canales : (x.tipo === 'serie' ? r.series : r.pelis);
      if (l.length < cupo) l.push(x);
    }
    return r;
  }

  window.Buscador = { normalizar: normalizar, buscar: buscarEnIndice };
})();
