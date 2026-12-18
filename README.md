# OrtopediaMaqueta

Maqueta navegable de un sistema de gestión para una ortopedia. Muestra el recorrido completo de un pedido: carga por dictado o receta, presupuesto, autorización de la obra social, medición, taller, prueba, entrega y cobro.

Desarrollado por **Innovación digital mza**.

## Cómo abrirla

Abrir `index.html` en el navegador. No necesita instalación ni servidor.

## Qué incluye

- **Hoy**: lo que necesita atención (atrasados, entregas, trámites, stock bajo, cobros).
- **Pedidos**: lista filtrable; cada fila trae su próxima acción.
- **Pacientes**: ficha con pedidos, medidas, cobertura, notas y documentos.
- **Taller**: tablero por etapa con responsable.
- **Stock**: niveles, pedidos frenados por faltantes y reposición.
- **Cobros**: lo que deben las obras sociales y los copagos pendientes.
- **Buscar o preguntar** (`Ctrl K` o `/`): busca pacientes, pedidos y materiales, y responde preguntas de ejemplo.
- Modo claro y oscuro. Tecla `N` para un pedido nuevo.

## Qué está simulado

- Todos los datos son inventados y se guardan solo en el navegador. "Restablecer datos de ejemplo" los vuelve al inicio.
- El asistente no usa un modelo de IA: interpreta el texto con reglas (`js/asistente.js`).
- El dictado y la lectura de recetas usan textos de ejemplo en lugar de micrófono y cámara.

## Archivos

- `js/data.js`: catálogo, coberturas y datos de ejemplo.
- `js/store.js`: estado y reglas del recorrido del pedido.
- `js/asistente.js`: interpretación del dictado y de las preguntas.
- `js/app.js`: pantallas e interacción.
- `css/app.css`: estilos y temas.
