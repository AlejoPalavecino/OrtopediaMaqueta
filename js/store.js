/* Estado de la maqueta y reglas del recorrido del pedido. Sin backend: todo vive en memoria
   y se guarda en el navegador para que la demo no se pierda al recargar. */
(function () {
  const { dia, COBERTURAS, CATALOGO, estadoInicial } = window.Datos;
  const CLAVE = 'ortopedia-maqueta-v1';

  let estado = cargar();
  let anterior = null; // copia previa a la última acción, para "Deshacer"
  const oyentes = [];

  function cargar() {
    try {
      const crudo = localStorage.getItem(CLAVE);
      if (crudo) {
        const e = JSON.parse(crudo);
        if (e && e.version === 1) return e;
      }
    } catch (err) { /* sin almacenamiento: se usa el estado inicial */ }
    return estadoInicial();
  }

  function guardar() {
    try { localStorage.setItem(CLAVE, JSON.stringify(estado)); } catch (err) { /* la demo sigue en memoria */ }
    oyentes.forEach((f) => f());
  }

  /** Aplica un cambio guardando antes una copia para poder deshacerlo. */
  function cambiar(fn) {
    anterior = JSON.stringify(estado);
    const resultado = fn(estado);
    guardar();
    return resultado;
  }

  function deshacer() {
    if (!anterior) return false;
    estado = JSON.parse(anterior);
    anterior = null;
    guardar();
    return true;
  }

  function restablecer() {
    anterior = JSON.stringify(estado);
    estado = estadoInicial();
    guardar();
  }

  // ---------- Consultas ----------

  const hoy = () => dia(0);
  const paciente = (id) => estado.pacientes.find((p) => p.id === id);
  const pedido = (id) => estado.pedidos.find((p) => p.id === id);
  const item = (id) => estado.stock.find((s) => s.id === id);
  const prod = (p) => CATALOGO[p.producto];

  const ETAPAS = {
    presupuesto: 'Presupuesto',
    autorizacion: 'Autorización',
    medicion: 'Medición',
    fabricacion: 'Taller',
    preparacion: 'Preparación',
    prueba: 'Prueba',
    listo: 'Para entregar',
    entregado: 'Entregado',
  };

  /** Etapas que recorre un pedido según el producto y la cobertura. */
  function pasos(p) {
    const c = prod(p);
    return [
      'presupuesto',
      p.cobertura !== 'Particular' && 'autorizacion',
      c.medicion && 'medicion',
      c.taller && 'fabricacion',
      c.stock && 'preparacion',
      c.prueba && 'prueba',
      'listo',
      'entregado',
    ].filter(Boolean);
  }

  const activo = (p) => p.etapa !== 'entregado';
  const atrasado = (p) => activo(p) && p.prometido < hoy();
  const diasAtraso = (p) => Math.round((new Date(hoy()) - new Date(p.prometido)) / 864e5);

  /** Materiales que le faltan a un pedido para avanzar (lista vacía si alcanza). */
  function faltantes(p) {
    const c = prod(p);
    const necesita = c.stock ? [{ id: c.stock, cant: 1 }] : c.materiales || [];
    return necesita.filter((m) => item(m.id).cantidad < m.cant).map((m) => item(m.id));
  }

  /** Pedidos activos que todavía van a consumir este material y no lo tienen. */
  function pedidosFrenados(stockId) {
    return estado.pedidos.filter((p) => {
      if (!activo(p)) return false;
      const c = prod(p);
      const pendiente = (c.stock && ['presupuesto', 'autorizacion', 'preparacion'].includes(p.etapa)) ||
        (c.taller && ['presupuesto', 'autorizacion', 'medicion'].includes(p.etapa)) ||
        (p.etapa === 'fabricacion' && p.sub !== 'en-curso');
      return pendiente && faltantes(p).some((s) => s.id === stockId);
    });
  }

  /** "3 planchas", "1 par": cantidad con la unidad en singular o plural. */
  function cant(s, n) {
    const u = n === 1 ? s.unidad.replace(/([rd])es$/, '$1').replace(/s$/, '') : s.unidad;
    return n + ' ' + u;
  }

  const compraPendiente = (stockId) => estado.compras.find((c) => c.stockId === stockId && c.estado === 'pedido');
  const critico = (s) => s.cantidad < s.minimo;

  /**
   * Próxima acción de un pedido. `form` indica que hace falta cargar algo antes
   * (se abre en el detalle); el resto se resuelve con un clic.
   */
  function proxima(p) {
    switch (p.etapa) {
      case 'presupuesto': return { id: 'aprobar', texto: 'Aprobar presupuesto' };
      case 'autorizacion':
        return p.sub === 'pedida'
          ? { id: 'registrar-autorizacion', texto: 'Registrar autorización', form: true }
          : { id: 'pedir-autorizacion', texto: 'Pedir autorización a ' + p.cobertura };
      case 'medicion': return { id: 'cargar-medidas', texto: 'Cargar medidas', form: true };
      case 'fabricacion':
        if (p.sub === 'en-curso') return { id: 'terminar-fabricacion', texto: 'Terminar trabajo de taller' };
        return { id: 'iniciar-fabricacion', texto: 'Iniciar trabajo de taller', bloqueo: faltantes(p) };
      case 'preparacion': return { id: 'reservar', texto: 'Reservar del stock', bloqueo: faltantes(p) };
      case 'prueba': return { id: 'registrar-prueba', texto: 'Registrar prueba', form: true };
      case 'listo': return { id: 'registrar-entrega', texto: 'Registrar entrega', form: true };
      case 'entregado':
        if (p.os === 'a-presentar') return { id: 'presentar', texto: 'Presentar a ' + p.cobertura };
        if (p.os === 'presentado') return { id: 'cobrar', texto: 'Registrar cobro de ' + p.cobertura };
        return null;
    }
    return null;
  }

  /** Texto corto de qué se está esperando, para listas. */
  function situacion(p) {
    if (p.etapa === 'autorizacion') return p.sub === 'pedida' ? 'Esperando a ' + p.cobertura : 'Falta pedir autorización';
    if (p.etapa === 'fabricacion') return p.sub === 'en-curso' ? 'En el taller, ' + p.responsable : 'En cola del taller';
    if (p.etapa === 'entregado') {
      return { 'a-presentar': 'Falta presentar a ' + p.cobertura, presentado: 'Presentado a ' + p.cobertura, cobrado: 'Cobrado', 'no-aplica': 'Cobrado' }[p.os];
    }
    return ETAPAS[p.etapa];
  }

  // ---------- Acciones ----------

  function evento(p, texto) { p.eventos.push({ fecha: hoy(), texto }); }

  function avanzar(p) {
    const lista = pasos(p);
    p.etapa = lista[lista.indexOf(p.etapa) + 1];
    p.sub = '';
  }

  function consumir(p) {
    const c = prod(p);
    const necesita = c.stock ? [{ id: c.stock, cant: 1 }] : c.materiales || [];
    necesita.forEach((m) => { item(m.id).cantidad -= m.cant; });
    return necesita;
  }

  /** Ejecuta una acción del recorrido. Devuelve el texto de confirmación. */
  function accion(idPedido, idAccion, datos) {
    return cambiar(() => {
      const p = pedido(idPedido);
      datos = datos || {};
      switch (idAccion) {
        case 'aprobar':
          evento(p, 'Presupuesto aprobado por el paciente');
          avanzar(p);
          return 'Presupuesto aprobado';
        case 'pedir-autorizacion':
          p.sub = 'pedida';
          p.autPedida = hoy();
          evento(p, 'Autorización pedida a ' + p.cobertura);
          return 'Autorización pedida a ' + p.cobertura;
        case 'registrar-autorizacion':
          p.autorizacion = datos.numero || 'Sin número';
          evento(p, 'Autorización ' + p.autorizacion + ' aprobada por ' + p.cobertura);
          avanzar(p);
          return 'Autorización registrada';
        case 'cargar-medidas': {
          p.medidas = datos.valores;
          paciente(p.pacienteId).medidas.unshift({ fecha: hoy(), tipo: prod(p).nombre, valores: datos.valores });
          evento(p, 'Medidas cargadas por ' + p.responsable);
          avanzar(p);
          return 'Medidas guardadas en la ficha';
        }
        case 'iniciar-fabricacion': {
          const usados = consumir(p);
          p.sub = 'en-curso';
          evento(p, 'Taller iniciado por ' + p.responsable + (usados.length ? '. Se descontó del stock: ' + usados.map((m) => m.cant + ' × ' + item(m.id).nombre.toLowerCase()).join(', ') : ''));
          return usados.length ? 'Taller iniciado y materiales descontados' : 'Taller iniciado';
        }
        case 'terminar-fabricacion':
          evento(p, 'Trabajo de taller terminado');
          avanzar(p);
          return 'Trabajo de taller terminado';
        case 'reservar':
          consumir(p);
          evento(p, 'Producto reservado del stock');
          avanzar(p);
          return 'Producto reservado del stock';
        case 'registrar-prueba':
          if (datos.resultado === 'ajuste') {
            p.etapa = 'fabricacion';
            p.sub = 'en-curso';
            evento(p, 'Prueba con el paciente: necesita ajuste. ' + (datos.nota || ''));
            return 'Vuelve al taller para ajuste';
          }
          evento(p, 'Prueba con el paciente: quedó bien. ' + (datos.nota || ''));
          avanzar(p);
          return 'Prueba aprobada';
        case 'registrar-entrega':
          p.entregado = hoy();
          p.copagoPago = true;
          p.medioPago = p.copago > 0 ? datos.medio : '';
          p.os = p.cobertura === 'Particular' ? 'no-aplica' : 'a-presentar';
          evento(p, 'Entregado al paciente' + (p.copago > 0 ? '. Cobrado ' + datos.medio.toLowerCase() : ''));
          avanzar(p);
          return 'Entrega registrada';
        case 'presentar':
          p.os = 'presentado';
          evento(p, 'Presentado a ' + p.cobertura + ' para el cobro');
          return 'Presentado a ' + p.cobertura;
        case 'cobrar':
          p.os = 'cobrado';
          evento(p, 'Cobro de ' + p.cobertura + ' acreditado');
          return 'Cobro registrado';
      }
      return '';
    });
  }

  function presentarTodos(obra) {
    return cambiar(() => {
      const lista = estado.pedidos.filter((p) => p.cobertura === obra && p.os === 'a-presentar');
      lista.forEach((p) => { p.os = 'presentado'; evento(p, 'Presentado a ' + obra + ' para el cobro'); });
      return lista.length;
    });
  }

  function asignar(idPedido, persona) {
    cambiar(() => { const p = pedido(idPedido); p.responsable = persona; evento(p, 'Asignado a ' + persona); });
  }

  function anotar(idPedido, texto) {
    cambiar(() => evento(pedido(idPedido), 'Nota: ' + texto));
  }

  function presupuesto(producto, cobertura) {
    const total = CATALOGO[producto].precio;
    const cubre = Math.round((total * COBERTURAS[cobertura]) / 100);
    return { total, cubre, copago: total - cubre };
  }

  function crearPaciente(d) {
    return cambiar((e) => {
      const p = {
        id: Math.max(0, ...e.pacientes.map((x) => x.id)) + 1,
        nombre: d.nombre, dni: d.dni || '', nacimiento: d.nacimiento || '', tel: d.tel || '',
        obra: d.obra || 'Particular', afiliado: d.afiliado || '', notas: '', medidas: [], documentos: [],
      };
      e.pacientes.push(p);
      return p;
    });
  }

  function editarPaciente(id, d) {
    cambiar(() => Object.assign(paciente(id), d));
  }

  function adjuntar(idPaciente, nombre) {
    cambiar(() => paciente(idPaciente).documentos.unshift({ nombre, fecha: hoy() }));
  }

  /** Crea el pedido y, si hace falta, el paciente. Todo en un solo paso deshacible. */
  function crearPedido(d) {
    return cambiar((e) => {
      let pacienteId = d.pacienteId;
      if (!pacienteId) {
        const nuevo = {
          id: Math.max(0, ...e.pacientes.map((x) => x.id)) + 1,
          nombre: d.nombre, dni: d.dni || '', nacimiento: '', tel: d.tel || '',
          obra: d.cobertura, afiliado: d.afiliado || '', notas: '', medidas: [], documentos: [],
        };
        e.pacientes.push(nuevo);
        pacienteId = nuevo.id;
      } else if (d.cobertura !== 'Particular') {
        Object.assign(paciente(pacienteId), { obra: d.cobertura, afiliado: d.afiliado || paciente(pacienteId).afiliado });
      }
      if (d.adjunto) paciente(pacienteId).documentos.unshift({ nombre: d.adjunto, fecha: hoy() });
      const $ = presupuesto(d.producto, d.cobertura);
      const p = Object.assign({
        id: Math.max(...e.pedidos.map((x) => x.id)) + 1,
        pacienteId, producto: d.producto, medico: d.medico || '', diagnostico: d.diagnostico || '',
        cobertura: d.cobertura, etapa: 'presupuesto', sub: '', autorizacion: '',
        creado: hoy(), prometido: d.prometido, responsable: d.responsable,
        medidas: null, copagoPago: false, medioPago: '', os: 'no-aplica', entregado: '',
        eventos: [{ fecha: hoy(), texto: 'Pedido creado' + (d.origen ? ' desde ' + d.origen : '') }],
      }, $);
      e.pedidos.push(p);
      return p;
    });
  }

  // Stock y compras

  function sugerido(s) { return Math.max(s.minimo * 2 - s.cantidad, s.minimo); }

  function pedirReposicion(stockId) {
    return cambiar((e) => {
      const s = item(stockId);
      const c = { id: Math.max(0, ...e.compras.map((x) => x.id)) + 1, stockId, cant: sugerido(s), fecha: hoy(), estado: 'pedido' };
      e.compras.push(c);
      return c;
    });
  }

  function recibirCompra(idCompra) {
    return cambiar((e) => {
      const c = e.compras.find((x) => x.id === idCompra);
      c.estado = 'recibido';
      item(c.stockId).cantidad += c.cant;
      return c;
    });
  }

  function ajustarStock(stockId, cantidad, minimo) {
    cambiar(() => Object.assign(item(stockId), { cantidad, minimo }));
  }

  window.Store = {
    get estado() { return estado; },
    alCambiar: (f) => oyentes.push(f),
    deshacer, restablecer,
    hoy, paciente, pedido, item, prod, ETAPAS, pasos, activo, atrasado, diasAtraso,
    faltantes, pedidosFrenados, cant, compraPendiente, critico, proxima, situacion, presupuesto, sugerido,
    accion, presentarTodos, asignar, anotar, crearPaciente, editarPaciente, adjuntar, crearPedido,
    pedirReposicion, recibirCompra, ajustarStock,
  };
})();
