/* Datos de ejemplo de la maqueta. Todas las personas, médicos y montos son inventados. */
(function () {
  const hoy = new Date();
  hoy.setHours(12, 0, 0, 0);

  /** Fecha ISO (aaaa-mm-dd) a n días de hoy. */
  function dia(n) {
    const f = new Date(hoy);
    f.setDate(f.getDate() + n);
    return f.toISOString().slice(0, 10);
  }

  const EQUIPO = ['Marta', 'Diego', 'Lucía', 'Raúl'];

  // Porcentaje que cubre cada obra social en la maqueta.
  const COBERTURAS = {
    Particular: 0,
    OSDE: 70,
    'Swiss Medical': 60,
    PAMI: 100,
    IOMA: 80,
    Galeno: 50,
  };

  const CATALOGO = {
    plantillas: {
      nombre: 'Plantillas a medida',
      precio: 185000,
      medicion: true, taller: true, prueba: true,
      materiales: [{ id: 'eva', cant: 1 }, { id: 'forro', cant: 1 }],
      medidas: ['Talle', 'Largo pie izquierdo (cm)', 'Largo pie derecho (cm)', 'Tipo de arco'],
      claves: ['plantilla'],
    },
    afo: {
      nombre: 'Ortesis tobillo-pie (AFO) a medida',
      precio: 640000,
      medicion: true, taller: true, prueba: true,
      materiales: [{ id: 'polipropileno', cant: 1 }, { id: 'velcro', cant: 2 }, { id: 'plastazote', cant: 1 }],
      medidas: ['Lado', 'Largo de pierna (cm)', 'Contorno de pantorrilla (cm)', 'Largo de pie (cm)'],
      claves: ['afo', 'tobillo', 'ortesis'],
    },
    corse: {
      nombre: 'Corsé TLSO a medida',
      precio: 980000,
      medicion: true, taller: true, prueba: true,
      materiales: [{ id: 'polipropileno', cant: 2 }, { id: 'velcro', cant: 4 }, { id: 'plastazote', cant: 2 }],
      medidas: ['Contorno de tórax (cm)', 'Contorno de cintura (cm)', 'Contorno de cadera (cm)', 'Altura axila a cresta (cm)'],
      claves: ['corse', 'tlso', 'escoliosis'],
    },
    reparacion: {
      nombre: 'Reparación de prótesis',
      precio: 240000,
      medicion: false, taller: true, prueba: true,
      materiales: [],
      medidas: [],
      claves: ['reparacion', 'reparar', 'protesis'],
    },
    ferula: {
      nombre: 'Férula de muñeca con pulgar',
      precio: 78000,
      stock: 'ferula',
      claves: ['ferula', 'muneca'],
    },
    walker: {
      nombre: 'Bota walker larga',
      precio: 165000,
      stock: 'walker',
      claves: ['walker', 'bota'],
    },
    rodillera: {
      nombre: 'Rodillera articulada',
      precio: 210000,
      stock: 'rodillera',
      claves: ['rodillera', 'rodilla'],
    },
    silla: {
      nombre: 'Silla de ruedas plegable',
      precio: 720000,
      stock: 'silla',
      claves: ['silla'],
    },
  };

  function stockInicial() {
    return [
      { id: 'eva', nombre: 'Plancha de EVA 8 mm', unidad: 'planchas', cantidad: 14, minimo: 6, proveedor: 'Insumos Ortopédicos del Sur' },
      { id: 'forro', nombre: 'Forro de cuero para plantillas', unidad: 'pares', cantidad: 1, minimo: 5, proveedor: 'Curtiembre La Paternal' },
      { id: 'polipropileno', nombre: 'Plancha de polipropileno 4 mm', unidad: 'planchas', cantidad: 1, minimo: 4, proveedor: 'Plásticos Técnicos SRL' },
      { id: 'velcro', nombre: 'Velcro 50 mm', unidad: 'metros', cantidad: 40, minimo: 15, proveedor: 'Insumos Ortopédicos del Sur' },
      { id: 'plastazote', nombre: 'Plastazote 6 mm', unidad: 'planchas', cantidad: 7, minimo: 4, proveedor: 'Plásticos Técnicos SRL' },
      { id: 'yeso', nombre: 'Venda de yeso 15 cm', unidad: 'unidades', cantidad: 30, minimo: 12, proveedor: 'Droguería Central' },
      { id: 'ferula', nombre: 'Férula de muñeca con pulgar', unidad: 'unidades', cantidad: 5, minimo: 3, proveedor: 'Ortho Import' },
      { id: 'walker', nombre: 'Bota walker larga', unidad: 'unidades', cantidad: 0, minimo: 2, proveedor: 'Ortho Import' },
      { id: 'rodillera', nombre: 'Rodillera articulada', unidad: 'unidades', cantidad: 4, minimo: 2, proveedor: 'Ortho Import' },
      { id: 'silla', nombre: 'Silla de ruedas plegable', unidad: 'unidades', cantidad: 2, minimo: 1, proveedor: 'Movilidad Total' },
    ];
  }

  function pacientesIniciales() {
    const p = (id, nombre, dni, nac, tel, obra, afiliado, extra) =>
      Object.assign({ id, nombre, dni, nacimiento: nac, tel, obra, afiliado, notas: '', medidas: [], documentos: [] }, extra || {});
    return [
      p(1, 'Juan Pérez', '24.118.530', '1975-03-14', '11 5234-8871', 'OSDE', '61 248830 1 01', {
        notas: 'Pie plano bilateral. Usa calzado deportivo ancho.',
        medidas: [{ fecha: dia(-190), tipo: 'Plantillas a medida', valores: { Talle: '42', 'Largo pie izquierdo (cm)': '27,1', 'Largo pie derecho (cm)': '27,4', 'Tipo de arco': 'Plano' } }],
        documentos: [{ nombre: 'Receta Dr. Gómez.jpg', fecha: dia(-3) }, { nombre: 'Credencial OSDE.pdf', fecha: dia(-190) }],
      }),
      p(2, 'Elena Sosa', '11.402.977', '1951-09-02', '11 4788-1203', 'PAMI', '150 4402977 00', {
        notas: 'Viene con su hija Paula (11 6120-4455). Prefiere turnos de mañana.',
        documentos: [{ nombre: 'Orden médica PAMI.pdf', fecha: dia(-12) }],
      }),
      p(3, 'Tomás Ibarra', '52.660.184', '2013-06-21', '11 3390-7742', 'Swiss Medical', '800 1166 0184', {
        notas: 'Menor de edad, contacto con su madre Carla. Escoliosis idiopática en seguimiento.',
        medidas: [{ fecha: dia(-9), tipo: 'Corsé TLSO a medida', valores: { 'Contorno de tórax (cm)': '71', 'Contorno de cintura (cm)': '62', 'Contorno de cadera (cm)': '74', 'Altura axila a cresta (cm)': '29' } }],
        documentos: [{ nombre: 'Radiografía columna.jpg', fecha: dia(-15) }, { nombre: 'Receta Dra. Ferreyra.jpg', fecha: dia(-15) }],
      }),
      p(4, 'Marcelo Ruiz', '20.775.316', '1968-11-30', '11 6541-2290', 'Particular', '', {
        notas: 'Amputación transtibial derecha. Prótesis con pie de carbono desde 2023.',
      }),
      p(5, 'Silvia Acosta', '27.930.652', '1980-01-08', '11 2255-9034', 'IOMA', '2 27930652 00'),
      p(6, 'Ramón Giménez', '14.205.118', '1960-05-17', '11 4912-6670', 'Galeno', '44 14205118 3', {
        notas: 'Secuela de ACV, pie equino izquierdo.',
        medidas: [{ fecha: dia(-16), tipo: 'Ortesis tobillo-pie (AFO) a medida', valores: { Lado: 'Izquierdo', 'Largo de pierna (cm)': '41', 'Contorno de pantorrilla (cm)': '36', 'Largo de pie (cm)': '26' } }],
      }),
      p(7, 'Carolina Méndez', '33.418.209', '1988-07-25', '11 5870-3316', 'OSDE', '61 334182 0 02'),
      p(8, 'Héctor Villalba', '10.877.441', '1954-02-11', '11 4633-5128', 'PAMI', '150 0877441 00'),
      p(9, 'Lautaro Benítez', '40.215.873', '1997-10-03', '11 3745-8102', 'Particular', ''),
      p(10, 'Norma Castillo', '13.650.294', '1958-12-19', '11 4204-7719', 'IOMA', '2 13650294 00', {
        notas: 'Artrosis de rodilla derecha.',
      }),
    ];
  }

  function pedidosIniciales() {
    let n = 1030;
    function pedido(o) {
      n += 1;
      const precio = CATALOGO[o.producto].precio;
      const pct = COBERTURAS[o.cobertura];
      const cubre = Math.round((precio * pct) / 100);
      return Object.assign({
        id: n,
        total: precio,
        cubre,
        copago: precio - cubre,
        sub: '',
        autorizacion: '',
        responsable: 'Diego',
        medidas: null,
        copagoPago: false,
        medioPago: '',
        os: 'no-aplica', // no-aplica | a-presentar | presentado | cobrado
        entregado: '',
        eventos: [{ fecha: o.creado, texto: 'Pedido creado por Marta' }],
      }, o);
    }
    return [
      pedido({ pacienteId: 6, producto: 'afo', medico: 'Dr. Luis Paredes', diagnostico: 'Pie equino izquierdo, secuela de ACV', cobertura: 'Galeno', etapa: 'fabricacion', sub: 'en-curso', autorizacion: 'GA-558201', creado: dia(-21), prometido: dia(-2), responsable: 'Diego',
        medidas: { Lado: 'Izquierdo', 'Largo de pierna (cm)': '41', 'Contorno de pantorrilla (cm)': '36', 'Largo de pie (cm)': '26' } }),
      pedido({ pacienteId: 3, producto: 'corse', medico: 'Dra. Ana Ferreyra', diagnostico: 'Escoliosis idiopática, curva torácica 28°', cobertura: 'Swiss Medical', etapa: 'fabricacion', sub: '', autorizacion: 'SM-9920417', creado: dia(-15), prometido: dia(4), responsable: 'Lucía',
        medidas: { 'Contorno de tórax (cm)': '71', 'Contorno de cintura (cm)': '62', 'Contorno de cadera (cm)': '74', 'Altura axila a cresta (cm)': '29' } }),
      pedido({ pacienteId: 2, producto: 'silla', medico: 'Dr. Jorge Blanco', diagnostico: 'Movilidad reducida por artrosis de cadera', cobertura: 'PAMI', etapa: 'autorizacion', sub: 'pedida', autPedida: dia(-11), creado: dia(-12), prometido: dia(-1), responsable: 'Marta' }),
      pedido({ pacienteId: 1, producto: 'plantillas', medico: 'Dr. Pablo Gómez', diagnostico: 'Pie plano bilateral con fascitis plantar', cobertura: 'OSDE', etapa: 'medicion', autorizacion: 'OS-4471902', creado: dia(-3), prometido: dia(7), responsable: 'Lucía' }),
      pedido({ pacienteId: 4, producto: 'reparacion', medico: '', diagnostico: 'Encaje con holgura, cambiar liner y alinear', cobertura: 'Particular', etapa: 'prueba', creado: dia(-6), prometido: dia(0), responsable: 'Diego' }),
      pedido({ pacienteId: 5, producto: 'ferula', medico: 'Dra. Inés Maldonado', diagnostico: 'Tendinitis de De Quervain, mano derecha', cobertura: 'IOMA', etapa: 'listo', autorizacion: 'IO-220871', creado: dia(-5), prometido: dia(0), responsable: 'Marta' }),
      pedido({ pacienteId: 7, producto: 'plantillas', medico: 'Dr. Pablo Gómez', diagnostico: 'Metatarsalgia', cobertura: 'OSDE', etapa: 'listo', autorizacion: 'OS-4460077', creado: dia(-14), prometido: dia(-1), responsable: 'Lucía',
        medidas: { Talle: '38', 'Largo pie izquierdo (cm)': '24,3', 'Largo pie derecho (cm)': '24,2', 'Tipo de arco': 'Cavo' } }),
      pedido({ pacienteId: 9, producto: 'walker', medico: 'Dr. Martín Quiroga', diagnostico: 'Esguince grado II de tobillo derecho', cobertura: 'Particular', etapa: 'preparacion', creado: dia(-1), prometido: dia(1), responsable: 'Marta' }),
      pedido({ pacienteId: 10, producto: 'rodillera', medico: 'Dra. Inés Maldonado', diagnostico: 'Gonartrosis derecha', cobertura: 'IOMA', etapa: 'autorizacion', sub: '', creado: dia(0), prometido: dia(6), responsable: 'Marta' }),
      pedido({ pacienteId: 8, producto: 'plantillas', medico: 'Dr. Jorge Blanco', diagnostico: 'Pie diabético, descarga de antepié', cobertura: 'PAMI', etapa: 'presupuesto', creado: dia(0), prometido: dia(10), responsable: 'Lucía' }),
      // Entregados: alimentan Cobros y las consultas de ventas.
      pedido({ pacienteId: 8, producto: 'walker', medico: 'Dr. Martín Quiroga', diagnostico: 'Fractura de maléolo', cobertura: 'PAMI', etapa: 'entregado', autorizacion: 'PA-7781120', creado: dia(-16), prometido: dia(-9), entregado: dia(-9), copagoPago: true, os: 'a-presentar', responsable: 'Marta' }),
      pedido({ pacienteId: 7, producto: 'ferula', medico: 'Dra. Inés Maldonado', diagnostico: 'Síndrome del túnel carpiano', cobertura: 'OSDE', etapa: 'entregado', autorizacion: 'OS-4399514', creado: dia(-13), prometido: dia(-10), entregado: dia(-10), copagoPago: true, medioPago: 'Débito', os: 'a-presentar', responsable: 'Marta' }),
      pedido({ pacienteId: 5, producto: 'plantillas', medico: 'Dr. Pablo Gómez', diagnostico: 'Pie cavo', cobertura: 'IOMA', etapa: 'entregado', autorizacion: 'IO-219004', creado: dia(-17), prometido: dia(-8), entregado: dia(-8), copagoPago: true, medioPago: 'Transferencia', os: 'presentado', responsable: 'Lucía' }),
      pedido({ pacienteId: 1, producto: 'rodillera', medico: 'Dr. Luis Paredes', diagnostico: 'Lesión de ligamento colateral', cobertura: 'OSDE', etapa: 'entregado', autorizacion: 'OS-4380266', creado: dia(-15), prometido: dia(-12), entregado: dia(-12), copagoPago: true, medioPago: 'Efectivo', os: 'presentado', responsable: 'Marta' }),
      pedido({ pacienteId: 9, producto: 'plantillas', medico: '', diagnostico: 'Plantillas deportivas', cobertura: 'Particular', etapa: 'entregado', creado: dia(-11), prometido: dia(-4), entregado: dia(-4), copagoPago: true, medioPago: 'Crédito', responsable: 'Lucía' }),
      pedido({ pacienteId: 2, producto: 'ferula', medico: 'Dr. Jorge Blanco', diagnostico: 'Artrosis de pulgar', cobertura: 'PAMI', etapa: 'entregado', autorizacion: 'PA-7765031', creado: dia(-14), prometido: dia(-11), entregado: dia(-11), copagoPago: true, os: 'cobrado', responsable: 'Marta' }),
    ];
  }

  function estadoInicial() {
    return {
      version: 1,
      pacientes: pacientesIniciales(),
      pedidos: pedidosIniciales(),
      stock: stockInicial(),
      compras: [{ id: 1, stockId: 'polipropileno', cant: 6, fecha: dia(-2), estado: 'pedido' }],
    };
  }

  window.Datos = { dia, EQUIPO, COBERTURAS, CATALOGO, estadoInicial };
})();
