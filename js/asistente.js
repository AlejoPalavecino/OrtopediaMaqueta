/* Asistente de la maqueta. No llama a ningún modelo: interpreta el texto con reglas
   sobre los datos de ejemplo, para mostrar cómo se sentiría el producto real. */
(function () {
  const { COBERTURAS, CATALOGO } = window.Datos;
  const S = window.Store;

  const norm = (t) => (t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const pesos = (n) => '$ ' + Math.round(n).toLocaleString('es-AR');
  const NOMBRE = '[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+';

  const EJEMPLO_DICTADO =
    'Paciente Juan Pérez, trae receta del doctor Gómez por fascitis plantar. Necesita plantillas a medida, tiene OSDE.';
  const EJEMPLO_RECETA =
    'Paciente Graciela Romero, DNI 16.204.771. Dra. Ferreyra. Diagnóstico: gonartrosis de rodilla izquierda. Rodillera articulada. Swiss Medical, afiliado 800 2041 7715.';

  /** Extrae los datos de un pedido de un texto dictado o leído de una receta. */
  function interpretar(texto) {
    const t = norm(texto);
    const r = { encontrados: [] };
    const marca = (campo) => r.encontrados.push(campo);

    const existente = S.estado.pacientes.find((p) => t.includes(norm(p.nombre)));
    if (existente) {
      r.pacienteId = existente.id;
      marca('paciente');
    } else {
      const m = texto.match(new RegExp('[Pp]aciente:?\\s+(' + NOMBRE + '(?:\\s+' + NOMBRE + '){1,2})'));
      if (m) { r.nombre = m[1]; marca('paciente'); }
    }

    const med = texto.match(new RegExp('(Dra|Dr|[Dd]octora|[Dd]octor)\\.?\\s+(' + NOMBRE + '(?:\\s+' + NOMBRE + ')?)'));
    if (med) { r.medico = (/a$/i.test(med[1]) ? 'Dra. ' : 'Dr. ') + med[2]; marca('medico'); }

    const producto = Object.keys(CATALOGO).find((id) => CATALOGO[id].claves.some((c) => t.includes(c)));
    if (producto) { r.producto = producto; marca('producto'); }

    const obra = Object.keys(COBERTURAS).find((o) => t.includes(norm(o)));
    if (obra) { r.cobertura = obra; marca('cobertura'); }
    else if (existente) r.cobertura = existente.obra;

    const diag = texto.match(/(?:[Dd]iagn[oó]stico(?:\s+de)?:?|\bpor)\s+([^.,;]+)/);
    if (diag) { r.diagnostico = diag[1].trim().replace(/^./, (c) => c.toUpperCase()); marca('diagnostico'); }

    const dni = texto.match(/DNI\s*:?\s*([\d.]{7,})/i);
    if (dni) { r.dni = dni[1].replace(/\.$/, ''); marca('dni'); }

    const afi = texto.match(/afiliad[oa]\s*(?:n[°º.]*\s*)?:?\s*([\d ]{6,})/i);
    if (afi) { r.afiliado = afi[1].trim(); marca('afiliado'); }
    else if (existente && existente.obra === r.cobertura) r.afiliado = existente.afiliado;

    return r;
  }

  // ---------- Preguntas en lenguaje natural ----------

  const SUGERENCIAS = [
    '¿Qué pedidos de obra social están demorados?',
    '¿Qué entrego hoy?',
    '¿Cuántas plantillas vendimos este mes?',
    '¿Cuánto nos debe OSDE?',
    '¿Qué materiales faltan?',
  ];

  function responder(consulta) {
    const t = norm(consulta);
    if (t.length < 4) return null;
    const e = S.estado;
    const obra = Object.keys(COBERTURAS).find((o) => o !== 'Particular' && t.includes(norm(o)));
    const producto = Object.keys(CATALOGO).find((id) => CATALOGO[id].claves.some((c) => t.includes(c)));
    const esteMes = (f) => f && f.slice(0, 7) === S.hoy().slice(0, 7);

    if (/demorad|atrasad|vencid/.test(t)) {
      let lista = e.pedidos.filter(S.atrasado);
      let de = '';
      if (obra) { lista = lista.filter((p) => p.cobertura === obra); de = ' de ' + obra; }
      else if (/obra/.test(t)) { lista = lista.filter((p) => p.cobertura !== 'Particular'); de = ' de obra social'; }
      lista.sort((a, b) => a.prometido.localeCompare(b.prometido));
      return {
        texto: lista.length
          ? `Hay ${lista.length} ${lista.length === 1 ? 'pedido' : 'pedidos'}${de} con la fecha prometida vencida.`
          : `No hay pedidos${de} atrasados.`,
        pedidos: lista,
      };
    }

    if (/entreg/.test(t) && /hoy/.test(t)) {
      const lista = e.pedidos.filter((p) => S.activo(p) && (p.etapa === 'listo' || p.prometido === S.hoy()));
      const listos = lista.filter((p) => p.etapa === 'listo').length;
      return {
        texto: lista.length
          ? `${lista.length} ${lista.length === 1 ? 'pedido' : 'pedidos'} para entregar hoy, ${listos} ya ${listos === 1 ? 'está listo' : 'están listos'}.`
          : 'No hay entregas para hoy.',
        pedidos: lista,
      };
    }

    if (/autoriz/.test(t)) {
      const lista = e.pedidos.filter((p) => p.etapa === 'autorizacion');
      return { texto: `${lista.length} ${lista.length === 1 ? 'pedido espera' : 'pedidos esperan'} autorización de la obra social.`, pedidos: lista };
    }

    if (/debe|cobrar|adeuda/.test(t)) {
      const lista = e.pedidos.filter((p) => ['a-presentar', 'presentado'].includes(p.os) && (!obra || p.cobertura === obra));
      const total = lista.reduce((s, p) => s + p.cubre, 0);
      const sinPresentar = lista.filter((p) => p.os === 'a-presentar').length;
      return {
        texto: `${obra || 'Las obras sociales'} ${obra ? 'debe' : 'deben'} ${pesos(total)} por ${lista.length} ${lista.length === 1 ? 'pedido entregado' : 'pedidos entregados'}. ${sinPresentar} todavía sin presentar.`,
        pedidos: lista,
        ir: { texto: 'Abrir Cobros', hash: 'cobros' },
      };
    }

    if (/stock|falta|reponer|material/.test(t)) {
      const lista = e.stock.filter(S.critico);
      return {
        texto: lista.length
          ? `${lista.length} ${lista.length === 1 ? 'material está' : 'materiales están'} por debajo del mínimo.`
          : 'Todo el stock está por encima del mínimo.',
        filas: lista.map((s) => ({ titulo: s.nombre, detalle: `Stock: ${S.cant(s, s.cantidad)}, mínimo ${s.minimo}`, hash: 'stock' })),
        ir: { texto: 'Abrir Stock', hash: 'stock' },
      };
    }

    if (/cuant|vend|factur/.test(t)) {
      let lista = e.pedidos.filter((p) => esteMes(p.creado));
      if (producto) lista = lista.filter((p) => p.producto === producto);
      const total = lista.reduce((s, p) => s + p.total, 0);
      const que = producto ? CATALOGO[producto].nombre.toLowerCase() : 'pedidos';
      return {
        texto: `Este mes se tomaron ${lista.length} ${producto ? 'pedidos de ' + que : que} por ${pesos(total)}.`,
        pedidos: lista,
      };
    }

    return null;
  }

  window.Asistente = { interpretar, responder, SUGERENCIAS, EJEMPLO_DICTADO, EJEMPLO_RECETA, norm, pesos };
})();
