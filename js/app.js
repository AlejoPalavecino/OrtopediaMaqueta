/* Pantallas e interacción. Se redibuja toda la app en cada cambio: es una maqueta chica
   y así cada vista siempre refleja el estado real. */
(function () {
  const { EQUIPO, COBERTURAS, CATALOGO, dia } = window.Datos;
  const S = window.Store;
  const A = window.Asistente;
  const pesos = A.pesos;

  const VISTAS = [
    ['hoy', 'Hoy'],
    ['pedidos', 'Pedidos'],
    ['pacientes', 'Pacientes'],
    ['taller', 'Taller'],
    ['stock', 'Stock'],
    ['cobros', 'Cobros'],
  ];

  const ui = {
    vista: 'hoy',
    pacienteId: null,
    pedidoId: null, // pedido abierto en el panel lateral
    form: null,     // formulario abierto dentro del panel (id de la acción)
    modal: null,
    paleta: false,
    consulta: '',
    sel: 0,
    filtro: 'activos',
    textoPedidos: '',
    textoPacientes: '',
    aviso: null,
    enfocar: null,
  };

  // ---------- Utilidades ----------

  const h = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const plural = (n, uno, muchos) => n + ' ' + (n === 1 ? uno : muchos);
  const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

  function fecha(iso) {
    if (!iso) return '';
    if (iso === dia(0)) return 'Hoy';
    if (iso === dia(1)) return 'Mañana';
    if (iso === dia(-1)) return 'Ayer';
    const f = new Date(iso + 'T12:00:00');
    return `${DIAS[f.getDay()]} ${f.getDate()} ${MESES[f.getMonth()]}`;
  }

  function edad(nac) {
    if (!nac) return '';
    const años = Math.floor((new Date(S.hoy()) - new Date(nac)) / (365.25 * 864e5));
    return años + ' años';
  }

  const ICONOS = {
    buscar: '<circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5 14 14"/>',
    mic: '<rect x="5.5" y="1.5" width="5" height="8" rx="2.5"/><path d="M3 7.5a5 5 0 0 0 10 0M8 12.5v2"/>',
    foto: '<rect x="1.5" y="4" width="13" height="9.5" rx="1.5"/><circle cx="8" cy="8.7" r="2.6"/><path d="M5.5 4l1-1.8h3l1 1.8"/>',
    luna: '<path d="M13.5 9.5A6 6 0 0 1 6.5 2.5a6 6 0 1 0 7 7z"/>',
    sol: '<circle cx="8" cy="8" r="3"/><path d="M8 1v1.6M8 13.4V15M1 8h1.6M13.4 8H15M3 3l1.2 1.2M11.8 11.8 13 13M3 13l1.2-1.2M11.8 4.2 13 3"/>',
    cerrar: '<path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/>',
  };
  const icono = (n) => `<svg class="icono" viewBox="0 0 16 16" aria-hidden="true">${ICONOS[n]}</svg>`;

  function avisar(texto, deshacer) {
    ui.aviso = { texto, deshacer: deshacer !== false };
    clearTimeout(avisar.t);
    avisar.t = setTimeout(() => { ui.aviso = null; dibujar(); }, 7000);
  }

  // ---------- Piezas compartidas ----------

  /** Recorrido del pedido: un tramo por etapa. `completo` muestra el nombre de cada una. */
  function pista(p, completo) {
    const lista = S.pasos(p);
    const i = lista.indexOf(p.etapa);
    const cobrado = p.etapa === 'entregado';
    const tramos = lista.map((e, n) => {
      const clase = n < i || cobrado ? 'hecho' : n === i ? 'actual' : '';
      return `<li class="${clase}"${n === i ? ' aria-current="step"' : ''}>${completo ? `<span>${S.ETAPAS[e]}</span>` : ''}</li>`;
    }).join('');
    return `<ol class="pista${completo ? ' pista-completa' : ''}" aria-label="Etapa ${i + 1} de ${lista.length}: ${S.ETAPAS[p.etapa]}">${tramos}</ol>`;
  }

  function botonAccion(p, clase) {
    const a = S.proxima(p);
    if (!a) return '';
    if (a.bloqueo && a.bloqueo.length) {
      return `<a class="bloqueo" href="#stock">Falta ${h(a.bloqueo[0].nombre.toLowerCase())}</a>`;
    }
    return `<button type="button" class="btn ${clase || ''}" data-a="accion" data-id="${p.id}" data-accion="${a.id}"${a.form ? ' data-form="1"' : ''}>${h(a.texto)}</button>`;
  }

  function cuando(p) {
    if (p.etapa === 'entregado') return `<span class="tenue">Entregado ${fecha(p.entregado).toLowerCase()}</span>`;
    if (S.atrasado(p)) return `<span class="mal">${plural(S.diasAtraso(p), 'día', 'días')} de atraso</span>`;
    return `<span>${fecha(p.prometido)}</span>`;
  }

  function filaPedido(p) {
    const pac = S.paciente(p.pacienteId);
    return `<li class="fila" data-a="abrir-pedido" data-id="${p.id}">
      <span class="fila-n">${p.id}</span>
      <span class="fila-quien"><a href="#pedido-${p.id}">${h(pac.nombre)}</a><small>${h(S.prod(p).nombre)}</small></span>
      <span class="fila-etapa">${pista(p)}<small>${h(S.situacion(p))}</small></span>
      <span class="fila-cob">${h(p.cobertura)}</span>
      <span class="fila-cuando">${cuando(p)}</span>
      <span class="fila-accion">${botonAccion(p)}</span>
    </li>`;
  }

  const listaPedidos = (lista, vacio) =>
    lista.length ? `<ul class="filas">${lista.map(filaPedido).join('')}</ul>` : `<p class="vacio">${vacio}</p>`;

  // ---------- Hoy ----------

  function vistaHoy() {
    const e = S.estado;
    const vistos = new Set();
    const tomar = (f) => e.pedidos.filter((p) => S.activo(p) && !vistos.has(p.id) && f(p)).map((p) => (vistos.add(p.id), p));

    const atrasados = tomar(S.atrasado).sort((a, b) => a.prometido.localeCompare(b.prometido));
    const entregas = tomar((p) => p.etapa === 'listo' || p.prometido === S.hoy());
    const tramites = tomar((p) => p.etapa === 'presupuesto' || (p.etapa === 'autorizacion' && p.sub !== 'pedida'));
    const esperando = tomar((p) => p.etapa === 'autorizacion');
    const criticos = e.stock.filter(S.critico);

    const f = new Date();
    const titulo = f.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
    const resumen = [
      atrasados.length && plural(atrasados.length, 'pedido atrasado', 'pedidos atrasados'),
      entregas.length && plural(entregas.length, 'entrega para hoy', 'entregas para hoy'),
      criticos.length && plural(criticos.length, 'material bajo el mínimo', 'materiales bajo el mínimo'),
    ].filter(Boolean);

    const bloque = (nombre, lista, nota) => lista.length ? `<section class="bloque">
        <h2>${nombre} <span class="cuenta">${lista.length}</span></h2>
        ${nota ? `<p class="nota">${nota}</p>` : ''}
        ${listaPedidos(lista)}
      </section>` : '';

    const porCobrar = Object.keys(COBERTURAS).map((obra) => {
      const lista = e.pedidos.filter((p) => p.cobertura === obra && ['a-presentar', 'presentado'].includes(p.os));
      return { obra, total: lista.reduce((s, p) => s + p.cubre, 0), sin: lista.filter((p) => p.os === 'a-presentar').length };
    }).filter((x) => x.total > 0);

    const carga = EQUIPO.map((persona) => ({
      persona,
      n: e.pedidos.filter((p) => S.activo(p) && p.responsable === persona && ['medicion', 'fabricacion', 'prueba'].includes(p.etapa)).length,
    })).filter((x) => x.n);

    return `<header class="cabecera">
        <h1>${h(titulo.charAt(0).toUpperCase() + titulo.slice(1))}</h1>
        <p>${resumen.length ? h(resumen.join(', ')) + '.' : 'No hay nada urgente para hoy.'}</p>
      </header>
      <div class="dos-columnas">
        <div class="columna">
          ${bloque('Atrasados', atrasados, 'La fecha prometida al paciente ya pasó.')}
          ${bloque('Para entregar hoy', entregas)}
          ${bloque('Trámites por hacer', tramites)}
          ${bloque('Esperando a la obra social', esperando)}
          ${!vistos.size ? '<p class="vacio">No hay pedidos que necesiten atención. Los pedidos en curso están en Pedidos.</p>' : ''}
        </div>
        <aside class="columna lateral">
          <section class="bloque">
            <h2>Stock bajo el mínimo <span class="cuenta">${criticos.length}</span></h2>
            ${criticos.length ? `<ul class="lista-simple">${criticos.map((s) => {
              const c = S.compraPendiente(s.id);
              const frena = S.pedidosFrenados(s.id).length;
              return `<li><div><strong>${h(s.nombre)}</strong><small>Stock: ${S.cant(s, s.cantidad)}${frena ? `, frena ${plural(frena, 'pedido', 'pedidos')}` : ''}</small></div>
                ${c ? `<button type="button" class="btn" data-a="recibir" data-id="${c.id}">Marcar recibido</button>`
                    : `<button type="button" class="btn" data-a="reponer" data-id="${s.id}">Pedir reposición</button>`}</li>`;
            }).join('')}</ul>` : '<p class="vacio">Todo el stock está por encima del mínimo.</p>'}
          </section>
          <section class="bloque">
            <h2>Por cobrar a obras sociales</h2>
            ${porCobrar.length ? `<ul class="lista-simple">${porCobrar.map((x) => `<li><div><strong>${h(x.obra)}</strong>
              <small>${x.sin ? plural(x.sin, 'pedido sin presentar', 'pedidos sin presentar') : 'Todo presentado'}</small></div><span class="monto">${pesos(x.total)}</span></li>`).join('')}</ul>
              <a class="enlace" href="#cobros">Ver cobros</a>` : '<p class="vacio">No hay cobros pendientes.</p>'}
          </section>
          <section class="bloque">
            <h2>Trabajo en el taller</h2>
            ${carga.length ? `<ul class="lista-simple">${carga.map((x) => `<li><strong>${x.persona}</strong><span>${plural(x.n, 'pedido', 'pedidos')}</span></li>`).join('')}</ul>
              <a class="enlace" href="#taller">Ver taller</a>` : '<p class="vacio">No hay trabajos en el taller.</p>'}
          </section>
        </aside>
      </div>`;
  }

  // ---------- Pedidos ----------

  const FILTROS = [
    ['activos', 'En curso', S.activo],
    ['atrasados', 'Atrasados', S.atrasado],
    ['autorizacion', 'Esperan autorización', (p) => p.etapa === 'autorizacion'],
    ['taller', 'En taller', (p) => ['medicion', 'fabricacion', 'prueba'].includes(p.etapa)],
    ['listos', 'Para entregar', (p) => p.etapa === 'listo'],
    ['entregados', 'Entregados', (p) => p.etapa === 'entregado'],
  ];

  function vistaPedidos() {
    const todos = S.estado.pedidos;
    const filtro = FILTROS.find((f) => f[0] === ui.filtro) || FILTROS[0];
    const t = A.norm(ui.textoPedidos);
    const lista = todos.filter(filtro[2]).filter((p) => !t ||
      A.norm(S.paciente(p.pacienteId).nombre + ' ' + S.prod(p).nombre + ' ' + p.cobertura + ' ' + p.id).includes(t))
      .sort((a, b) => (ui.filtro === 'entregados' ? b.entregado.localeCompare(a.entregado) : a.prometido.localeCompare(b.prometido)));

    return `<header class="cabecera">
        <h1>Pedidos</h1>
      </header>
      <div class="barra">
        <div class="pestañas" role="tablist">${FILTROS.map(([id, nombre, f]) =>
          `<button type="button" role="tab" aria-selected="${id === ui.filtro}" data-a="filtro" data-id="${id}">${nombre} <span class="cuenta">${todos.filter(f).length}</span></button>`).join('')}</div>
        <input type="search" id="texto-pedidos" class="campo" placeholder="Filtrar por paciente, producto o número" value="${h(ui.textoPedidos)}" aria-label="Filtrar pedidos">
      </div>
      ${listaPedidos(lista, t ? `Ningún pedido coincide con «${h(ui.textoPedidos)}».` : 'No hay pedidos en este estado.')}`;
  }

  // ---------- Panel de pedido ----------

  function formAccion(p) {
    const pac = S.paciente(p.pacienteId);
    const pie = (texto) => `<div class="acciones"><button type="submit" class="btn primario">${texto}</button>
      <button type="button" class="btn plano" data-a="cancelar-form">Cancelar</button></div>`;

    if (ui.form === 'registrar-autorizacion') {
      return `<form data-f="accion" data-id="${p.id}" data-accion="${ui.form}">
        <label for="fa-numero">Número de autorización de ${h(p.cobertura)}</label>
        <input id="fa-numero" name="numero" class="campo" autocomplete="off" required>
        ${pie('Guardar autorización')}</form>`;
    }
    if (ui.form === 'cargar-medidas') {
      const campos = S.prod(p).medidas;
      const previas = pac.medidas.find((m) => m.tipo === S.prod(p).nombre);
      return `<form data-f="accion" data-id="${p.id}" data-accion="${ui.form}">
        ${previas ? `<p class="nota">Cargamos las medidas del ${fecha(previas.fecha).toLowerCase()}. Revisalas antes de guardar.</p>` : ''}
        <div class="grilla-campos">${campos.map((c, i) => `<div><label for="fm-${i}">${h(c)}</label>
          <input id="fm-${i}" name="${h(c)}" class="campo" autocomplete="off" required value="${h(previas ? previas.valores[c] || '' : '')}"></div>`).join('')}</div>
        ${pie('Guardar medidas')}</form>`;
    }
    if (ui.form === 'registrar-prueba') {
      return `<form data-f="accion" data-id="${p.id}" data-accion="${ui.form}">
        <fieldset><legend>Resultado de la prueba con ${h(pac.nombre)}</legend>
          <label class="opcion"><input type="radio" name="resultado" id="fp-ok" value="ok" checked> Quedó bien, pasa a entrega</label>
          <label class="opcion"><input type="radio" name="resultado" id="fp-ajuste" value="ajuste"> Necesita ajuste, vuelve al taller</label>
        </fieldset>
        <label for="fp-nota">Qué se observó (opcional)</label>
        <input id="fp-nota" name="nota" class="campo" autocomplete="off">
        ${pie('Guardar prueba')}</form>`;
    }
    if (ui.form === 'registrar-entrega') {
      return `<form data-f="accion" data-id="${p.id}" data-accion="${ui.form}">
        ${p.copago > 0 ? `<p class="nota">El paciente paga ${pesos(p.copago)}.</p>
          <label for="fe-medio">Medio de pago</label>
          <select id="fe-medio" name="medio" class="campo">${['Efectivo', 'Débito', 'Crédito', 'Transferencia'].map((m) => `<option>${m}</option>`).join('')}</select>`
          : `<p class="nota">${h(p.cobertura)} cubre el total. El paciente no paga nada.</p>`}
        ${pie('Confirmar entrega')}</form>`;
    }
    return '';
  }

  function panelPedido() {
    const p = S.pedido(ui.pedidoId);
    if (!p) return '';
    const pac = S.paciente(p.pacienteId);
    const c = S.prod(p);
    const a = S.proxima(p);
    const necesita = c.stock ? [{ id: c.stock, cant: 1 }] : c.materiales || [];
    const yaConsumio = ['prueba', 'listo', 'entregado'].includes(p.etapa) || p.sub === 'en-curso';

    let paso;
    if (!a) paso = '<p class="nota">Pedido cerrado: entregado y cobrado.</p>';
    else if (ui.form) paso = formAccion(p);
    else if (a.bloqueo && a.bloqueo.length) {
      paso = `<p class="mal">No se puede avanzar: falta ${h(a.bloqueo.map((s) => s.nombre.toLowerCase()).join(' y '))}.</p>
        <a class="btn" href="#stock">Ver stock y pedir reposición</a>`;
    } else paso = botonAccion(p, 'primario');

    const cobro = { 'no-aplica': '', 'a-presentar': 'Falta presentar', presentado: 'Presentado, falta cobrar', cobrado: 'Cobrado' }[p.os];

    return `<div class="velo" data-a="cerrar-panel"></div>
    <aside class="panel" role="dialog" aria-label="Pedido ${p.id}">
      <header class="panel-cabecera">
        <div>
          <p class="panel-n">Pedido <b>${p.id}</b> creado ${fecha(p.creado).toLowerCase()}</p>
          <h2>${h(c.nombre)}</h2>
          <p><a href="#paciente-${pac.id}">${h(pac.nombre)}</a>${pac.tel ? `, ${h(pac.tel)}` : ''}</p>
        </div>
        <button type="button" class="btn plano icono-btn" data-a="cerrar-panel" aria-label="Cerrar">${icono('cerrar')}</button>
      </header>
      <div class="panel-cuerpo">
        ${pista(p, true)}
        <section class="paso">
          <h3>${a ? 'Próximo paso' : 'Estado'}</h3>
          ${paso}
        </section>
        <dl class="datos">
          <div><dt>Prometido</dt><dd>${cuando(p)}</dd></div>
          <div><dt><label for="resp-${p.id}">Responsable</label></dt><dd><select id="resp-${p.id}" class="campo chico" data-c="asignar" data-id="${p.id}">${EQUIPO.map((x) => `<option${x === p.responsable ? ' selected' : ''}>${x}</option>`).join('')}</select></dd></div>
          ${p.medico ? `<div><dt>Médico</dt><dd>${h(p.medico)}</dd></div>` : ''}
          ${p.diagnostico ? `<div><dt>Diagnóstico</dt><dd>${h(p.diagnostico)}</dd></div>` : ''}
        </dl>
        <section>
          <h3>Presupuesto</h3>
          <dl class="datos">
            <div><dt>Total</dt><dd class="monto">${pesos(p.total)}</dd></div>
            ${p.cobertura !== 'Particular' ? `<div><dt>Cubre ${h(p.cobertura)}</dt><dd class="monto">${pesos(p.cubre)}${cobro ? ` <small>${cobro}</small>` : ''}</dd></div>` : ''}
            <div><dt>Paga el paciente</dt><dd class="monto">${pesos(p.copago)}${p.copagoPago && p.copago > 0 ? ` <small>Cobrado${p.medioPago ? ', ' + p.medioPago.toLowerCase() : ''}</small>` : ''}</dd></div>
            ${p.autorizacion ? `<div><dt>Autorización</dt><dd>${h(p.autorizacion)}</dd></div>` : ''}
          </dl>
        </section>
        ${p.medidas ? `<section><h3>Medidas</h3><dl class="datos">${Object.entries(p.medidas).map(([k, v]) => `<div><dt>${h(k)}</dt><dd>${h(v)}</dd></div>`).join('')}</dl></section>` : ''}
        ${necesita.length ? `<section><h3>${c.stock ? 'Producto de stock' : 'Materiales'}</h3><ul class="lista-simple">${necesita.map((m) => {
          const s = S.item(m.id);
          const estado = yaConsumio ? 'Ya descontado' : s.cantidad >= m.cant ? `Hay ${S.cant(s, s.cantidad)}` : `<span class="mal">Hay ${s.cantidad}, falta</span>`;
          return `<li><span>${m.cant} × ${h(s.nombre)}</span><small>${estado}</small></li>`;
        }).join('')}</ul></section>` : ''}
        <section>
          <h3>Historial</h3>
          <ol class="historial">${p.eventos.slice().reverse().map((ev) => `<li><time>${fecha(ev.fecha)}</time><span>${h(ev.texto)}</span></li>`).join('')}</ol>
          <form class="en-linea" data-f="nota" data-id="${p.id}">
            <input id="nota-pedido" name="nota" class="campo" placeholder="Agregar una nota al pedido" aria-label="Nota" autocomplete="off" required>
            <button type="submit" class="btn">Agregar nota</button>
          </form>
        </section>
      </div>
    </aside>`;
  }

  // ---------- Pacientes ----------

  function vistaPacientes() {
    const t = A.norm(ui.textoPacientes);
    const lista = S.estado.pacientes.filter((p) => !t || A.norm(p.nombre + ' ' + p.dni + ' ' + p.obra).includes(t))
      .sort((a, b) => a.nombre.localeCompare(b.nombre));
    return `<header class="cabecera con-accion">
        <h1>Pacientes</h1>
        <button type="button" class="btn" data-a="nuevo-paciente">Agregar paciente</button>
      </header>
      <div class="barra">
        <input type="search" id="texto-pacientes" class="campo ancho" placeholder="Buscar por nombre, DNI u obra social" value="${h(ui.textoPacientes)}" aria-label="Buscar pacientes">
      </div>
      ${lista.length ? `<ul class="filas filas-pacientes">${lista.map((p) => {
        const pedidos = S.estado.pedidos.filter((x) => x.pacienteId === p.id);
        const activos = pedidos.filter(S.activo).length;
        return `<li class="fila" data-a="ir" data-hash="paciente-${p.id}">
          <span class="fila-quien"><a href="#paciente-${p.id}">${h(p.nombre)}</a><small>DNI ${h(p.dni || 'sin cargar')}</small></span>
          <span>${h(p.obra)}</span>
          <span>${h(p.tel)}</span>
          <span class="tenue">${activos ? plural(activos, 'pedido en curso', 'pedidos en curso') : pedidos.length ? 'Sin pedidos en curso' : 'Sin pedidos'}</span>
          <span class="fila-accion"><button type="button" class="btn" data-a="nuevo-pedido" data-paciente="${p.id}">Nuevo pedido</button></span>
        </li>`;
      }).join('')}</ul>` : `<p class="vacio">Ningún paciente coincide con «${h(ui.textoPacientes)}». <button type="button" class="enlace" data-a="nuevo-paciente">Agregar paciente</button></p>`}`;
  }

  function vistaPaciente() {
    const p = S.paciente(ui.pacienteId);
    if (!p) return '<p class="vacio">Ese paciente no existe. <a href="#pacientes">Volver a Pacientes</a></p>';
    const pedidos = S.estado.pedidos.filter((x) => x.pacienteId === p.id).sort((a, b) => b.id - a.id);
    return `<header class="cabecera con-accion">
        <div>
          <p class="miga"><a href="#pacientes">Pacientes</a></p>
          <h1>${h(p.nombre)}</h1>
          <p>${[edad(p.nacimiento), p.dni && 'DNI ' + p.dni, p.tel].filter(Boolean).map(h).join(', ')}</p>
        </div>
        <div class="acciones">
          <button type="button" class="btn" data-a="editar-paciente" data-id="${p.id}">Editar datos</button>
          <button type="button" class="btn primario" data-a="nuevo-pedido" data-paciente="${p.id}">Nuevo pedido</button>
        </div>
      </header>
      <div class="dos-columnas">
        <div class="columna">
          <section class="bloque">
            <h2>Pedidos <span class="cuenta">${pedidos.length}</span></h2>
            ${listaPedidos(pedidos, 'Todavía no tiene pedidos.')}
          </section>
          <section class="bloque">
            <h2>Medidas</h2>
            ${p.medidas.length ? p.medidas.map((m) => `<div class="medida"><p><strong>${h(m.tipo)}</strong> <span class="tenue">${fecha(m.fecha)}</span></p>
              <dl class="datos">${Object.entries(m.valores).map(([k, v]) => `<div><dt>${h(k)}</dt><dd>${h(v)}</dd></div>`).join('')}</dl></div>`).join('')
              : '<p class="vacio">Sin medidas. Se guardan acá cuando se cargan en un pedido a medida.</p>'}
          </section>
        </div>
        <aside class="columna lateral">
          <section class="bloque">
            <h2>Cobertura</h2>
            <dl class="datos"><div><dt>Obra social</dt><dd>${h(p.obra)}</dd></div>
            ${p.afiliado ? `<div><dt>Afiliado</dt><dd>${h(p.afiliado)}</dd></div>` : ''}</dl>
          </section>
          <section class="bloque">
            <h2>Notas</h2>
            <form data-f="notas-paciente" data-id="${p.id}">
              <textarea id="notas-paciente" name="notas" class="campo" rows="3" aria-label="Notas del paciente">${h(p.notas)}</textarea>
              <button type="submit" class="btn">Guardar notas</button>
            </form>
          </section>
          <section class="bloque">
            <h2>Recetas y documentos</h2>
            ${p.documentos.length ? `<ul class="lista-simple">${p.documentos.map((d) => `<li><span>${h(d.nombre)}</span><small>${fecha(d.fecha)}</small></li>`).join('')}</ul>` : '<p class="vacio">Sin documentos.</p>'}
            <label class="btn" for="adjunto">Adjuntar archivo</label>
            <input type="file" id="adjunto" class="oculto" data-c="adjuntar" data-id="${p.id}">
          </section>
        </aside>
      </div>`;
  }

  // ---------- Taller ----------

  function vistaTaller() {
    const columnas = [
      ['Medición', (p) => p.etapa === 'medicion'],
      ['En cola', (p) => p.etapa === 'fabricacion' && p.sub !== 'en-curso'],
      ['En el taller', (p) => p.etapa === 'fabricacion' && p.sub === 'en-curso'],
      ['Prueba con paciente', (p) => p.etapa === 'prueba'],
      ['Para entregar', (p) => p.etapa === 'listo'],
    ];
    const activos = S.estado.pedidos.filter(S.activo);
    return `<header class="cabecera">
        <h1>Taller</h1>
        <p>Cada trabajo avanza con su botón. Los materiales se descuentan del stock al iniciar.</p>
      </header>
      <div class="tablero">${columnas.map(([nombre, f]) => {
        const lista = activos.filter(f).sort((a, b) => a.prometido.localeCompare(b.prometido));
        return `<section class="columna-taller"><h2>${nombre} <span class="cuenta">${lista.length}</span></h2>
          ${lista.map((p) => `<article class="tarjeta" data-a="abrir-pedido" data-id="${p.id}">
            <p class="tarjeta-titulo"><a href="#pedido-${p.id}">${h(S.paciente(p.pacienteId).nombre)}</a><span>${p.id}</span></p>
            <p>${h(S.prod(p).nombre)}</p>
            <p class="tarjeta-pie">${cuando(p)}
              <select class="campo chico" aria-label="Responsable del pedido ${p.id}" id="taller-resp-${p.id}" data-c="asignar" data-id="${p.id}">${EQUIPO.map((x) => `<option${x === p.responsable ? ' selected' : ''}>${x}</option>`).join('')}</select></p>
            ${botonAccion(p)}
          </article>`).join('') || '<p class="vacio">Nada acá.</p>'}
        </section>`;
      }).join('')}</div>`;
  }

  // ---------- Stock ----------

  function vistaStock() {
    const lista = S.estado.stock.slice().sort((a, b) => (S.critico(b) - S.critico(a)) || a.nombre.localeCompare(b.nombre));
    return `<header class="cabecera">
        <h1>Stock</h1>
        <p>${plural(lista.filter(S.critico).length, 'material está', 'materiales están')} por debajo del mínimo.</p>
      </header>
      <ul class="filas filas-stock">${lista.map((s) => {
        const c = S.compraPendiente(s.id);
        const frena = S.pedidosFrenados(s.id);
        const tope = Math.max(s.minimo * 2.5, s.cantidad);
        return `<li class="fila">
          <span class="fila-quien"><strong>${h(s.nombre)}</strong><small>${h(s.proveedor)}</small></span>
          <span class="nivel">
            <span class="nivel-texto"><b class="${S.critico(s) ? 'mal' : ''}">${s.cantidad}</b> ${S.cant(s, s.cantidad).replace(/^\d+ /, '')}, mínimo ${s.minimo}</span>
            <span class="medidor${S.critico(s) ? ' bajo' : ''}" role="img" aria-label="${s.cantidad} de un mínimo de ${s.minimo}"><i style="width:${(s.cantidad / tope) * 100}%"></i><u style="left:${(s.minimo / tope) * 100}%"></u></span>
          </span>
          <span class="tenue">${frena.length ? `<span class="mal">Frena ${plural(frena.length, 'pedido', 'pedidos')}:</span> ${frena.map((p) => `<a href="#pedido-${p.id}">${p.id}</a>`).join(', ')}` : c ? `Reposición en camino: ${S.cant(s, c.cant)}, pedida ${fecha(c.fecha).toLowerCase()}` : ''}</span>
          <span class="fila-accion">
            <button type="button" class="btn plano" data-a="ajustar" data-id="${s.id}">Ajustar</button>
            ${c ? `<button type="button" class="btn" data-a="recibir" data-id="${c.id}">Marcar recibido</button>`
                : `<button type="button" class="btn${S.critico(s) ? '' : ' plano'}" data-a="reponer" data-id="${s.id}">Pedir ${S.cant(s, S.sugerido(s))}</button>`}
          </span>
        </li>`;
      }).join('')}</ul>`;
  }

  // ---------- Cobros ----------

  function vistaCobros() {
    const e = S.estado;
    const pendientes = e.pedidos.filter((p) => ['a-presentar', 'presentado'].includes(p.os));
    const total = pendientes.reduce((s, p) => s + p.cubre, 0);
    const copagos = e.pedidos.filter((p) => S.activo(p) && p.copago > 0 && p.etapa !== 'presupuesto');
    const mes = S.hoy().slice(0, 7);
    const cobradoMes = e.pedidos.filter((p) => p.entregado.slice(0, 7) === mes)
      .reduce((s, p) => s + (p.copagoPago ? p.copago : 0) + (p.os === 'cobrado' ? p.cubre : 0), 0);

    const grupos = Object.keys(COBERTURAS).map((obra) => ({ obra, lista: pendientes.filter((p) => p.cobertura === obra) })).filter((g) => g.lista.length);

    return `<header class="cabecera">
        <h1>Cobros</h1>
        <p>Las obras sociales deben ${pesos(total)}. Este mes ya entraron ${pesos(cobradoMes)}.</p>
      </header>
      ${grupos.map((g) => {
        const sin = g.lista.filter((p) => p.os === 'a-presentar');
        return `<section class="bloque">
          <div class="bloque-cabecera">
            <h2>${h(g.obra)} <span class="monto">${pesos(g.lista.reduce((s, p) => s + p.cubre, 0))}</span></h2>
            ${sin.length > 1 ? `<button type="button" class="btn" data-a="presentar-todos" data-obra="${h(g.obra)}">Presentar los ${sin.length} sin presentar</button>` : ''}
          </div>
          <ul class="filas filas-cobros">${g.lista.map((p) => `<li class="fila" data-a="abrir-pedido" data-id="${p.id}">
            <span class="fila-n">${p.id}</span>
            <span class="fila-quien"><a href="#pedido-${p.id}">${h(S.paciente(p.pacienteId).nombre)}</a><small>${h(S.prod(p).nombre)}</small></span>
            <span class="tenue">Entregado ${fecha(p.entregado).toLowerCase()}</span>
            <span>${p.os === 'presentado' ? 'Presentado' : 'Sin presentar'}</span>
            <span class="monto">${pesos(p.cubre)}</span>
            <span class="fila-accion">${botonAccion(p)}</span>
          </li>`).join('')}</ul>
        </section>`;
      }).join('') || '<p class="vacio">No hay cobros pendientes de obras sociales.</p>'}
      <section class="bloque">
        <h2>Copagos que se cobran en la entrega <span class="monto">${pesos(copagos.reduce((s, p) => s + p.copago, 0))}</span></h2>
        ${copagos.length ? `<ul class="filas filas-cobros">${copagos.map((p) => `<li class="fila" data-a="abrir-pedido" data-id="${p.id}">
          <span class="fila-n">${p.id}</span>
          <span class="fila-quien"><a href="#pedido-${p.id}">${h(S.paciente(p.pacienteId).nombre)}</a><small>${h(S.prod(p).nombre)}</small></span>
          <span class="tenue">${h(S.situacion(p))}</span>
          <span>${cuando(p)}</span>
          <span class="monto">${pesos(p.copago)}</span>
          <span class="fila-accion"></span>
        </li>`).join('')}</ul>` : '<p class="vacio">No hay copagos pendientes.</p>'}
      </section>`;
  }

  // ---------- Nuevo pedido ----------

  function abrirNuevoPedido(pacienteId) {
    ui.modal = pacienteId
      ? { tipo: 'pedido', paso: 2, texto: '', origen: '', ia: [], d: datosPedido({ pacienteId: Number(pacienteId), cobertura: S.paciente(Number(pacienteId)).obra, afiliado: S.paciente(Number(pacienteId)).afiliado }) }
      : { tipo: 'pedido', paso: 1, texto: '', origen: '', ia: [], d: null };
    ui.enfocar = pacienteId ? 'np-producto' : 'np-texto';
  }

  function datosPedido(r) {
    const producto = r.producto || '';
    return Object.assign({
      pacienteId: 0, nombre: '', dni: '', tel: '', medico: '', diagnostico: '', producto,
      cobertura: 'Particular', afiliado: '', responsable: 'Diego',
      prometido: dia(producto && CATALOGO[producto].stock ? 2 : 10), error: '',
    }, r);
  }

  function modalPedido() {
    const m = ui.modal;
    if (m.paso === 1) {
      return `<form class="modal" data-f="interpretar" role="dialog" aria-label="Nuevo pedido">
        <header><h2>Nuevo pedido</h2><button type="button" class="btn plano icono-btn" data-a="cerrar-modal" aria-label="Cerrar">${icono('cerrar')}</button></header>
        <div class="modal-cuerpo">
          <label for="np-texto">Contá el pedido como se lo dirías a un compañero</label>
          <textarea id="np-texto" name="texto" class="campo" rows="4" placeholder="Paciente, médico, diagnóstico, qué necesita y con qué obra social">${h(m.texto)}</textarea>
          <div class="acciones">
            <button type="button" class="btn" data-a="ejemplo" data-origen="dictado">${icono('mic')} Dictar un ejemplo</button>
            <button type="button" class="btn" data-a="ejemplo" data-origen="receta">${icono('foto')} Leer una receta de ejemplo</button>
          </div>
          ${m.origen === 'receta' ? `<figure class="receta" aria-label="Receta de ejemplo">
            <p>Paciente: Graciela Romero &nbsp; DNI 16.204.771</p><p>Dx: gonartrosis rodilla izq.</p><p>Rp/ Rodillera articulada</p><p>Swiss Medical 800 2041 7715</p><p class="firma">Dra. Ferreyra</p></figure>` : ''}
          <p class="nota">En esta maqueta el micrófono y la cámara están simulados con ejemplos. El texto también se puede escribir a mano.</p>
        </div>
        <footer><button type="button" class="btn plano" data-a="a-mano">Cargar todo a mano</button>
          <button type="submit" class="btn primario">Completar la ficha</button></footer>
      </form>`;
    }

    const d = m.d;
    const ia = (campo) => (m.ia.includes(campo) ? ' de-ia' : '');
    const $ = d.producto ? S.presupuesto(d.producto, d.cobertura) : null;
    const falta = d.producto ? S.faltantes({ producto: d.producto }) : [];
    const opciones = (lista, valor) => lista.map(([v, t]) => `<option value="${h(v)}"${String(v) === String(valor) ? ' selected' : ''}>${h(t)}</option>`).join('');

    return `<form class="modal ancho" data-f="crear-pedido" role="dialog" aria-label="Revisar pedido">
      <header><h2>Revisar y crear el pedido</h2><button type="button" class="btn plano icono-btn" data-a="cerrar-modal" aria-label="Cerrar">${icono('cerrar')}</button></header>
      <div class="modal-cuerpo">
        ${m.ia.length ? `<p class="nota"><span class="muestra-ia"></span> Los campos marcados se completaron desde ${m.origen === 'receta' ? 'la receta' : 'el dictado'}. Revisalos antes de crear el pedido.</p>` : ''}
        <div class="grilla-campos">
          <div class="${ia('paciente')}"><label for="np-paciente">Paciente</label>
            <select id="np-paciente" name="pacienteId" class="campo">${opciones([[0, 'Paciente nuevo']].concat(S.estado.pacientes.map((p) => [p.id, p.nombre])), d.pacienteId)}</select></div>
          ${!Number(d.pacienteId) ? `<div class="${ia('paciente')}"><label for="np-nombre">Nombre y apellido</label><input id="np-nombre" name="nombre" class="campo" value="${h(d.nombre)}" autocomplete="off"></div>
            <div class="${ia('dni')}"><label for="np-dni">DNI (opcional)</label><input id="np-dni" name="dni" class="campo" value="${h(d.dni)}" autocomplete="off"></div>
            <div><label for="np-tel">Teléfono (opcional)</label><input id="np-tel" name="tel" class="campo" value="${h(d.tel)}" autocomplete="off"></div>` : ''}
          <div class="${ia('producto')}"><label for="np-producto">Producto</label>
            <select id="np-producto" name="producto" class="campo">${opciones([['', 'Elegir producto']].concat(Object.entries(CATALOGO).map(([id, c]) => [id, c.nombre])), d.producto)}</select></div>
          <div class="${ia('cobertura')}"><label for="np-cobertura">Cobertura</label>
            <select id="np-cobertura" name="cobertura" class="campo">${opciones(Object.keys(COBERTURAS).map((o) => [o, o]), d.cobertura)}</select></div>
          ${d.cobertura !== 'Particular' ? `<div class="${ia('afiliado')}"><label for="np-afiliado">Número de afiliado</label><input id="np-afiliado" name="afiliado" class="campo" value="${h(d.afiliado)}" autocomplete="off"></div>` : ''}
          <div class="${ia('medico')}"><label for="np-medico">Médico (opcional)</label><input id="np-medico" name="medico" class="campo" value="${h(d.medico)}" autocomplete="off"></div>
          <div class="doble${ia('diagnostico')}"><label for="np-diagnostico">Diagnóstico o motivo</label><input id="np-diagnostico" name="diagnostico" class="campo" value="${h(d.diagnostico)}" autocomplete="off"></div>
          <div><label for="np-prometido">Fecha prometida</label><input type="date" id="np-prometido" name="prometido" class="campo" value="${h(d.prometido)}" min="${dia(0)}"></div>
          <div><label for="np-responsable">Responsable</label><select id="np-responsable" name="responsable" class="campo">${opciones(EQUIPO.map((x) => [x, x]), d.responsable)}</select></div>
        </div>
        ${$ ? `<dl class="datos resumen">
          <div><dt>Total</dt><dd class="monto">${pesos($.total)}</dd></div>
          ${d.cobertura !== 'Particular' ? `<div><dt>Cubre ${h(d.cobertura)} (${COBERTURAS[d.cobertura]} %)</dt><dd class="monto">${pesos($.cubre)}</dd></div>` : ''}
          <div><dt>Paga el paciente</dt><dd class="monto">${pesos($.copago)}</dd></div>
        </dl>` : ''}
        ${falta.length ? `<p class="nota mal">Hoy no alcanza el stock de ${h(falta.map((s) => s.nombre.toLowerCase()).join(' y '))}. El pedido se puede crear igual y pedir la reposición desde Stock.</p>` : ''}
        ${d.error ? `<p class="mal" role="alert">${h(d.error)}</p>` : ''}
      </div>
      <footer>${m.texto ? '<button type="button" class="btn plano" data-a="volver-dictado">Volver al dictado</button>' : '<span></span>'}
        <button type="submit" class="btn primario">Crear pedido</button></footer>
    </form>`;
  }

  function modalPaciente() {
    const m = ui.modal;
    const p = m.id ? S.paciente(m.id) : { nombre: '', dni: '', nacimiento: '', tel: '', obra: 'Particular', afiliado: '' };
    return `<form class="modal" data-f="paciente" role="dialog" aria-label="${m.id ? 'Editar paciente' : 'Agregar paciente'}">
      <header><h2>${m.id ? 'Editar datos de ' + h(p.nombre) : 'Agregar paciente'}</h2><button type="button" class="btn plano icono-btn" data-a="cerrar-modal" aria-label="Cerrar">${icono('cerrar')}</button></header>
      <div class="modal-cuerpo"><div class="grilla-campos">
        <div class="doble"><label for="pa-nombre">Nombre y apellido</label><input id="pa-nombre" name="nombre" class="campo" value="${h(p.nombre)}" required autocomplete="off"></div>
        <div><label for="pa-dni">DNI (opcional)</label><input id="pa-dni" name="dni" class="campo" value="${h(p.dni)}" autocomplete="off"></div>
        <div><label for="pa-nac">Fecha de nacimiento (opcional)</label><input type="date" id="pa-nac" name="nacimiento" class="campo" value="${h(p.nacimiento)}"></div>
        <div><label for="pa-tel">Teléfono (opcional)</label><input id="pa-tel" name="tel" class="campo" value="${h(p.tel)}" autocomplete="off"></div>
        <div><label for="pa-obra">Cobertura</label><select id="pa-obra" name="obra" class="campo">${Object.keys(COBERTURAS).map((o) => `<option${o === p.obra ? ' selected' : ''}>${o}</option>`).join('')}</select></div>
        <div class="doble"><label for="pa-afiliado">Número de afiliado (opcional)</label><input id="pa-afiliado" name="afiliado" class="campo" value="${h(p.afiliado)}" autocomplete="off"></div>
      </div></div>
      <footer><span></span><button type="submit" class="btn primario">${m.id ? 'Guardar cambios' : 'Agregar paciente'}</button></footer>
    </form>`;
  }

  function modalStock() {
    const s = S.item(ui.modal.id);
    return `<form class="modal" data-f="ajustar" role="dialog" aria-label="Ajustar stock">
      <header><h2>Ajustar ${h(s.nombre.toLowerCase())}</h2><button type="button" class="btn plano icono-btn" data-a="cerrar-modal" aria-label="Cerrar">${icono('cerrar')}</button></header>
      <div class="modal-cuerpo"><div class="grilla-campos">
        <div><label for="st-cantidad">Cantidad contada (${s.unidad})</label><input type="number" min="0" id="st-cantidad" name="cantidad" class="campo" value="${s.cantidad}" required></div>
        <div><label for="st-minimo">Mínimo antes de reponer</label><input type="number" min="0" id="st-minimo" name="minimo" class="campo" value="${s.minimo}" required></div>
      </div></div>
      <footer><span></span><button type="submit" class="btn primario">Guardar ajuste</button></footer>
    </form>`;
  }

  // ---------- Buscador y asistente ----------

  function resultados() {
    const t = A.norm(ui.consulta.trim());
    const e = S.estado;
    const items = [];
    const acciones = [
      ['Nuevo pedido', 'nuevo-pedido'],
      ['Agregar paciente', 'nuevo-paciente'],
      ['Cambiar entre modo claro y oscuro', 'tema'],
    ];
    if (!t) {
      A.SUGERENCIAS.forEach((s) => items.push({ grupo: 'Probá preguntar', titulo: s, pregunta: s }));
      acciones.slice(0, 2).forEach(([titulo, a]) => items.push({ grupo: 'Acciones', titulo, accion: a }));
      return { respuesta: null, items };
    }
    const respuesta = A.responder(ui.consulta);
    if (respuesta) {
      (respuesta.pedidos || []).forEach((p) => items.push({ grupo: 'Respuesta', titulo: `${p.id} ${S.paciente(p.pacienteId).nombre}`, detalle: `${S.prod(p).nombre}. ${S.situacion(p)}`, hash: 'pedido-' + p.id }));
      (respuesta.filas || []).forEach((f) => items.push({ grupo: 'Respuesta', titulo: f.titulo, detalle: f.detalle, hash: f.hash }));
      if (respuesta.ir) items.push({ grupo: 'Respuesta', titulo: respuesta.ir.texto, hash: respuesta.ir.hash });
    }
    acciones.filter(([titulo]) => A.norm(titulo).includes(t)).forEach(([titulo, a]) => items.push({ grupo: 'Acciones', titulo, accion: a }));
    e.pacientes.filter((p) => A.norm(p.nombre + ' ' + p.dni).includes(t)).slice(0, 5)
      .forEach((p) => items.push({ grupo: 'Pacientes', titulo: p.nombre, detalle: p.obra, hash: 'paciente-' + p.id }));
    if (!respuesta) {
      e.pedidos.filter((p) => A.norm(p.id + ' ' + S.paciente(p.pacienteId).nombre + ' ' + S.prod(p).nombre).includes(t)).slice(0, 6)
        .forEach((p) => items.push({ grupo: 'Pedidos', titulo: `${p.id} ${S.paciente(p.pacienteId).nombre}`, detalle: `${S.prod(p).nombre}. ${S.situacion(p)}`, hash: 'pedido-' + p.id }));
      e.stock.filter((s) => A.norm(s.nombre).includes(t)).slice(0, 4)
        .forEach((s) => items.push({ grupo: 'Stock', titulo: s.nombre, detalle: S.cant(s, s.cantidad), hash: 'stock' }));
    }
    VISTAS.filter(([, nombre]) => A.norm(nombre).includes(t)).forEach(([id, nombre]) => items.push({ grupo: 'Ir a', titulo: nombre, hash: id }));
    return { respuesta, items };
  }

  function paleta() {
    const { respuesta, items } = resultados();
    ui.sel = Math.min(ui.sel, Math.max(items.length - 1, 0));
    let grupo = '';
    const lista = items.map((it, i) => {
      const cab = it.grupo !== grupo ? `<li class="paleta-grupo" role="presentation">${it.grupo}</li>` : '';
      grupo = it.grupo;
      return `${cab}<li role="option" aria-selected="${i === ui.sel}" data-a="elegir" data-i="${i}"><span>${h(it.titulo)}</span>${it.detalle ? `<small>${h(it.detalle)}</small>` : ''}</li>`;
    }).join('');
    return `<div class="velo" data-a="cerrar-paleta"></div>
      <div class="paleta" role="dialog" aria-label="Buscar o preguntar">
        <div class="paleta-entrada">${icono('buscar')}
          <input id="paleta-input" type="text" value="${h(ui.consulta)}" placeholder="Buscá un paciente o un pedido, o hacé una pregunta" autocomplete="off" aria-label="Buscar o preguntar">
        </div>
        ${respuesta ? `<p class="paleta-respuesta">${h(respuesta.texto)}</p>` : ''}
        ${items.length ? `<ul role="listbox">${lista}</ul>` : `<p class="vacio">Nada coincide con «${h(ui.consulta)}». Probá con un apellido, un número de pedido o una de las preguntas de ejemplo.</p>`}
        <p class="paleta-pie">El asistente de la maqueta responde con reglas sobre los datos de ejemplo.</p>
      </div>`;
  }

  function elegir(i) {
    const it = resultados().items[i];
    if (!it) return;
    if (it.pregunta) { ui.consulta = it.pregunta; ui.sel = 0; ui.enfocar = 'paleta-input'; return dibujar(); }
    ui.paleta = false;
    ui.consulta = '';
    if (it.accion) return acciones[it.accion]({});
    ir(it.hash);
  }

  // ---------- Marco ----------

  function temaActual() {
    const t = document.documentElement.dataset.theme;
    return t || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  }

  function dibujar() {
    const raiz = document.getElementById('app');
    const activoId = document.activeElement && document.activeElement.id;
    const sel = activoId && document.activeElement.selectionStart;
    const panelScroll = raiz.querySelector('.panel-cuerpo');
    const scroll = panelScroll ? panelScroll.scrollTop : 0;

    const vistas = { hoy: vistaHoy, pedidos: vistaPedidos, pacientes: vistaPacientes, paciente: vistaPaciente, taller: vistaTaller, stock: vistaStock, cobros: vistaCobros };
    const marcada = ui.vista === 'paciente' ? 'pacientes' : ui.vista;
    const atrasados = S.estado.pedidos.filter(S.atrasado).length;
    const criticos = S.estado.stock.filter(S.critico).length;
    const marcas = { pedidos: atrasados, stock: criticos };

    raiz.innerHTML = `
      <nav class="lateral-nav" aria-label="Secciones">
        <p class="marca">Ortopedia <span>maqueta</span></p>
        <ul>${VISTAS.map(([id, nombre]) => `<li><a href="#${id}"${id === marcada ? ' aria-current="page"' : ''}>${nombre}${marcas[id] ? `<span class="cuenta alerta" title="${id === 'pedidos' ? 'Atrasados' : 'Bajo el mínimo'}">${marcas[id]}</span>` : ''}</a></li>`).join('')}</ul>
        <div class="nav-pie">
          <button type="button" class="btn plano" data-a="tema">${icono(temaActual() === 'dark' ? 'sol' : 'luna')} ${temaActual() === 'dark' ? 'Modo claro' : 'Modo oscuro'}</button>
          <button type="button" class="btn plano" data-a="restablecer">Restablecer datos de ejemplo</button>
          <p class="autor">Desarrollado por <strong>Innovación digital mza</strong></p>
        </div>
      </nav>
      <div class="principal">
        <div class="superior">
          <button type="button" class="buscador" data-a="abrir-paleta">${icono('buscar')}<span>Buscar o preguntar</span><kbd>Ctrl K</kbd></button>
          <button type="button" class="btn primario" data-a="nuevo-pedido">Nuevo pedido</button>
        </div>
        <main id="contenido">${vistas[ui.vista]()}</main>
      </div>
      ${ui.pedidoId ? panelPedido() : ''}
      ${ui.modal ? `<div class="velo" data-a="cerrar-modal"></div>${{ pedido: modalPedido, paciente: modalPaciente, stock: modalStock }[ui.modal.tipo]()}` : ''}
      ${ui.paleta ? paleta() : ''}
      ${ui.aviso ? `<div class="aviso" role="status"><span>${h(ui.aviso.texto)}</span>${ui.aviso.deshacer ? '<button type="button" class="enlace" data-a="deshacer">Deshacer</button>' : ''}</div>` : ''}`;

    const nuevoPanel = raiz.querySelector('.panel-cuerpo');
    if (nuevoPanel) nuevoPanel.scrollTop = scroll;
    const foco = document.getElementById(ui.enfocar || activoId);
    if (foco) {
      foco.focus();
      if (!ui.enfocar && sel != null && foco.setSelectionRange) { try { foco.setSelectionRange(sel, sel); } catch (err) { /* tipos sin selección */ } }
      else if (ui.enfocar && foco.value && foco.setSelectionRange) { try { foco.setSelectionRange(foco.value.length, foco.value.length); } catch (err) { /* idem */ } }
    }
    ui.enfocar = null;
  }

  // ---------- Navegación ----------

  function ir(hash) {
    if (location.hash === '#' + hash) leerHash(); else location.hash = hash;
  }

  function leerHash() {
    const hash = location.hash.slice(1) || 'hoy';
    const pedido = hash.match(/^pedido-(\d+)$/);
    const paciente = hash.match(/^paciente-(\d+)$/);
    ui.form = ui.formPendiente || null;
    ui.formPendiente = null;
    if (pedido) {
      ui.pedidoId = Number(pedido[1]);
    } else {
      ui.pedidoId = null;
      if (paciente) { ui.vista = 'paciente'; ui.pacienteId = Number(paciente[1]); }
      else if (VISTAS.some(([id]) => id === hash)) ui.vista = hash;
      else ui.vista = 'hoy';
      window.scrollTo(0, 0);
    }
    dibujar();
  }

  const hashDeVista = () => (ui.vista === 'paciente' ? 'paciente-' + ui.pacienteId : ui.vista);

  // ---------- Acciones de la interfaz ----------

  function leerFormPedido(form) {
    const d = ui.modal.d;
    new FormData(form).forEach((v, k) => { d[k] = typeof v === 'string' ? v.trim() : v; });
    d.pacienteId = Number(d.pacienteId);
  }

  const acciones = {
    'abrir-pedido': (d) => ir('pedido-' + d.id),
    ir: (d) => ir(d.hash),
    'cerrar-panel': () => ir(hashDeVista()),
    'cancelar-form': () => { ui.form = null; dibujar(); },
    accion: (d) => {
      const id = Number(d.id);
      if (d.form) {
        ui.form = d.accion;
        const foco = { 'registrar-autorizacion': 'fa-numero', 'cargar-medidas': 'fm-0', 'registrar-prueba': 'fp-ok', 'registrar-entrega': 'fe-medio' }[d.accion];
        ui.enfocar = foco;
        if (ui.pedidoId === id) dibujar(); else { ui.formPendiente = d.accion; ir('pedido-' + id); }
        return;
      }
      avisar(S.accion(id, d.accion));
      dibujar();
    },
    filtro: (d) => { ui.filtro = d.id; dibujar(); },
    'nuevo-pedido': (d) => { abrirNuevoPedido(d.paciente); dibujar(); },
    'nuevo-paciente': () => { ui.modal = { tipo: 'paciente' }; ui.enfocar = 'pa-nombre'; dibujar(); },
    'editar-paciente': (d) => { ui.modal = { tipo: 'paciente', id: Number(d.id) }; ui.enfocar = 'pa-nombre'; dibujar(); },
    ajustar: (d) => { ui.modal = { tipo: 'stock', id: d.id }; ui.enfocar = 'st-cantidad'; dibujar(); },
    'cerrar-modal': () => { ui.modal = null; dibujar(); },
    ejemplo: (d) => {
      ui.modal.origen = d.origen;
      ui.modal.texto = d.origen === 'receta' ? A.EJEMPLO_RECETA : A.EJEMPLO_DICTADO;
      ui.enfocar = 'np-texto';
      dibujar();
    },
    'a-mano': () => { Object.assign(ui.modal, { paso: 2, texto: '', ia: [], d: datosPedido({}) }); ui.enfocar = 'np-paciente'; dibujar(); },
    'volver-dictado': () => { ui.modal.paso = 1; ui.enfocar = 'np-texto'; dibujar(); },
    reponer: (d) => {
      const c = S.pedirReposicion(d.id);
      const s = S.item(c.stockId);
      avisar(`Reposición pedida a ${s.proveedor}: ${S.cant(s, c.cant)}`);
      dibujar();
    },
    recibir: (d) => {
      const c = S.recibirCompra(Number(d.id));
      avisar(`Stock actualizado: entraron ${S.cant(S.item(c.stockId), c.cant)}`);
      dibujar();
    },
    'presentar-todos': (d) => { avisar(`${S.presentarTodos(d.obra)} pedidos presentados a ${d.obra}`); dibujar(); },
    deshacer: () => { if (S.deshacer()) avisar('Cambio deshecho', false); if (ui.pedidoId && !S.pedido(ui.pedidoId)) return ir(hashDeVista()); dibujar(); },
    restablecer: () => { S.restablecer(); avisar('Datos de ejemplo restablecidos'); ir('hoy'); },
    tema: () => {
      const nuevo = temaActual() === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = nuevo;
      try { localStorage.setItem('ortopedia-tema', nuevo); } catch (err) { /* sin almacenamiento */ }
      dibujar();
    },
    'abrir-paleta': () => { ui.paleta = true; ui.consulta = ''; ui.sel = 0; ui.enfocar = 'paleta-input'; dibujar(); },
    'cerrar-paleta': () => { ui.paleta = false; dibujar(); },
    elegir: (d) => elegir(Number(d.i)),
  };

  const formularios = {
    accion: (form, d) => {
      const id = Number(d.id);
      const datos = Object.fromEntries(new FormData(form));
      const carga = d.accion === 'cargar-medidas' ? { valores: datos } : datos;
      ui.form = null;
      avisar(S.accion(id, d.accion, carga));
      dibujar();
    },
    nota: (form, d) => { S.anotar(Number(d.id), new FormData(form).get('nota').trim()); avisar('Nota agregada'); dibujar(); },
    'notas-paciente': (form, d) => { S.editarPaciente(Number(d.id), { notas: new FormData(form).get('notas').trim() }); avisar('Notas guardadas'); dibujar(); },
    interpretar: (form) => {
      const m = ui.modal;
      m.texto = new FormData(form).get('texto').trim();
      if (!m.texto) { ui.enfocar = 'np-texto'; return acciones['a-mano'](); }
      const r = A.interpretar(m.texto);
      m.ia = r.encontrados;
      delete r.encontrados;
      m.d = datosPedido(r);
      m.paso = 2;
      ui.enfocar = 'np-paciente';
      dibujar();
    },
    'crear-pedido': (form) => {
      const m = ui.modal;
      leerFormPedido(form);
      const d = m.d;
      d.error = !d.pacienteId && !d.nombre ? 'Falta el nombre del paciente.' : !d.producto ? 'Falta elegir el producto.' : !d.prometido ? 'Falta la fecha prometida.' : '';
      if (d.error) { ui.enfocar = !d.pacienteId && !d.nombre ? 'np-nombre' : !d.producto ? 'np-producto' : 'np-prometido'; return dibujar(); }
      const p = S.crearPedido(Object.assign({}, d, {
        origen: m.ia.length ? (m.origen === 'receta' ? 'una receta' : 'un dictado') : '',
        adjunto: m.origen === 'receta' && m.ia.length ? 'Receta ' + (d.medico || 'médica') + '.jpg' : '',
      }));
      ui.modal = null;
      avisar(`Pedido ${p.id} creado`);
      ir('pedido-' + p.id);
    },
    paciente: (form) => {
      const datos = Object.fromEntries(new FormData(form));
      Object.keys(datos).forEach((k) => { datos[k] = datos[k].trim(); });
      const id = ui.modal.id;
      ui.modal = null;
      if (id) { S.editarPaciente(id, datos); avisar('Datos guardados'); return dibujar(); }
      const p = S.crearPaciente(datos);
      avisar(`${p.nombre} agregado a Pacientes`);
      ir('paciente-' + p.id);
    },
    ajustar: (form) => {
      const f = new FormData(form);
      S.ajustarStock(ui.modal.id, Math.max(0, Number(f.get('cantidad'))), Math.max(0, Number(f.get('minimo'))));
      ui.modal = null;
      avisar('Stock ajustado');
      dibujar();
    },
  };

  // ---------- Eventos ----------

  document.addEventListener('click', (ev) => {
    const control = ev.target.closest('a, button, select, input, textarea, label');
    const el = ev.target.closest('[data-a]');
    if (!el) return;
    // Un enlace o control dentro de una fila clicable manda sobre la fila.
    if (control && control !== el && el.contains(control) && !control.dataset.a) return;
    if (el.tagName === 'A') return;
    acciones[el.dataset.a](el.dataset, el);
  });

  document.addEventListener('submit', (ev) => {
    const form = ev.target.closest('[data-f]');
    if (!form) return;
    ev.preventDefault();
    formularios[form.dataset.f](form, form.dataset);
  });

  document.addEventListener('change', (ev) => {
    const el = ev.target;
    if (el.dataset.c === 'asignar') { S.asignar(Number(el.dataset.id), el.value); avisar('Pedido asignado a ' + el.value); return dibujar(); }
    if (el.dataset.c === 'adjuntar' && el.files[0]) { S.adjuntar(Number(el.dataset.id), el.files[0].name); avisar('Archivo adjuntado a la ficha'); return dibujar(); }
    // En el alta de pedido, paciente, producto y cobertura cambian campos y presupuesto.
    if (ui.modal && ui.modal.tipo === 'pedido' && ui.modal.paso === 2 && ['np-paciente', 'np-producto', 'np-cobertura'].includes(el.id)) {
      const d = ui.modal.d;
      leerFormPedido(el.form);
      if (el.id === 'np-paciente' && d.pacienteId) Object.assign(d, { cobertura: S.paciente(d.pacienteId).obra, afiliado: S.paciente(d.pacienteId).afiliado });
      if (el.id === 'np-producto' && d.producto) d.prometido = dia(CATALOGO[d.producto].stock ? 2 : 10);
      d.error = '';
      dibujar();
    }
  });

  document.addEventListener('input', (ev) => {
    const el = ev.target;
    if (el.id === 'texto-pedidos') { ui.textoPedidos = el.value; dibujar(); }
    else if (el.id === 'texto-pacientes') { ui.textoPacientes = el.value; dibujar(); }
    else if (el.id === 'paleta-input') { ui.consulta = el.value; ui.sel = 0; dibujar(); }
    else if (el.id === 'np-texto' && ui.modal) ui.modal.texto = el.value;
  });

  document.addEventListener('keydown', (ev) => {
    const escribiendo = /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName);
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') { ev.preventDefault(); return acciones['abrir-paleta'](); }
    if (ui.paleta) {
      const n = resultados().items.length;
      if (ev.key === 'ArrowDown') { ev.preventDefault(); ui.sel = (ui.sel + 1) % Math.max(n, 1); return dibujar(); }
      if (ev.key === 'ArrowUp') { ev.preventDefault(); ui.sel = (ui.sel - 1 + n) % Math.max(n, 1); return dibujar(); }
      if (ev.key === 'Enter') { ev.preventDefault(); return elegir(ui.sel); }
    }
    if (ev.key === 'Escape') {
      if (ui.paleta) return acciones['cerrar-paleta']();
      if (ui.modal) return acciones['cerrar-modal']();
      if (ui.form) return acciones['cancelar-form']();
      if (ui.pedidoId) return acciones['cerrar-panel']();
    }
    if (escribiendo || ui.modal || ui.paleta || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (ev.key === '/') { ev.preventDefault(); acciones['abrir-paleta'](); }
    if (ev.key.toLowerCase() === 'n') { ev.preventDefault(); acciones['nuevo-pedido']({}); }
  });

  window.addEventListener('hashchange', leerHash);

  // Si se publica una versión nueva mientras alguien carga un pedido, no pierde lo escrito.
  const caliente = window.claude && window.claude.hot;
  function iniciar(previo) {
    if (previo && previo.modal) ui.modal = previo.modal;
    leerHash();
  }
  if (caliente && caliente.snapshot) caliente.snapshot(() => ({ modal: ui.modal }));
  if (caliente && caliente.ready) caliente.ready(iniciar); else iniciar((caliente && caliente.data) || {});
})();
