// Qué decir al entrar a cada rubro. Sin precios ni promesas: solo lo que el sistema hace.
{
  const citas = ['¿Cómo anota las citas hoy: cuaderno, WhatsApp o un sistema?', '¿Le pasa que reservan y no vienen?', '¿Cuántas personas atienden?'];
  const verCitas = 'Haz una reserva en la demo con su nombre y enséñale cómo le aparece al dueño.';
  // rubro: [al entrar, preguntas, qué mostrar]
  const G = {
    barberia: ['Vi que atienden a varios a la vez. ¿Quién contesta los mensajes mientras cortan?', citas, verCitas],
    unas: ['Un juego de uñas toma una hora. ¿Quién responde los mensajes mientras trabaja?', citas, verCitas],
    cejas: ['¿Sus clientas reservan antes o llegan nomás?', citas, verCitas],
    laser: ['¿Cómo les recuerda a sus clientes la siguiente sesión?', ['¿Cuántas sesiones lleva un tratamiento?', ...citas.slice(0, 2)], verCitas],
    masajes: ['Mientras da un masaje no puede contestar. ¿Cómo hace con las reservas?', citas, verCitas],
    maquillaje: ['En fin de semana se juntan los eventos. ¿Cómo separa las fechas?', ['¿Atiende a domicilio?', ...citas.slice(0, 2)], verCitas],
    podologia: ['¿Cómo sabe cuándo le toca volver a cada paciente?', citas, verCitas],
    tatuajes: ['¿Cómo coordina el diseño y la fecha con cada cliente?', ['¿Pide adelanto para separar?', ...citas.slice(0, 2)], verCitas],
    estetica: ['¿Cómo organiza las citas cuando una persona lleva varias sesiones?', citas, verCitas],
    spa: ['¿Sus clientes pueden separar hora de noche, cuando ya cerró?', citas, verCitas],
    salon: ['¿Cómo reparten las citas entre las estilistas?', citas, verCitas],
    mascotas: ['¿Cómo sabe a qué hora llega cada mascota y qué servicio le toca?', citas, verCitas],
    turismo: ['Hacemos páginas web para agencias y negocios de turismo. ¿Cómo le piden hoy una cotización?', ['¿Por dónde le llegan más clientes?', '¿Dónde anota sus reservas y adelantos?', '¿Tiene una web con sus paquetes?'], 'Enseña el catálogo de sistemas y pregunta cuál se parece a su forma de trabajar.'],
    empresa: ['Hacemos páginas web y sistemas para oficinas y servicios. ¿Cómo lleva hoy a sus clientes y pendientes?', ['¿Usa Excel, cuaderno o un sistema?', '¿Qué trabajo repite todos los días?', '¿Su web le trae consultas?'], 'Enseña el catálogo de sistemas y anota qué tarea quiere dejar de hacer a mano.'],
    institucion: ['Buenos días. Hacemos páginas web y sistemas para instituciones. ¿Quién ve esos temas aquí?', ['¿Quién decide y cómo se presenta una propuesta?', '¿Cómo informan sus actividades?', '¿Qué trámite les quita más tiempo?'], 'Deja el enlace del catálogo y pide el nombre y correo de quien decide.'],
    otros: ['Hacemos páginas web y sistemas para negocios de la zona. ¿A qué se dedica usted exactamente?', ['¿Cómo lo encuentran sus clientes?', '¿Dónde anota ventas o pedidos?', '¿Qué le quita más tiempo?'], 'Corrige en la ficha qué hace el negocio y enseña el sistema que más se parezca.'],
    funeraria: ['Buenos días. Hacemos páginas web para negocios como el suyo. ¿Con quién puedo hablar un momento?', ['¿Cómo los encuentra una familia que los necesita de noche?', '¿Quién responde los mensajes fuera de hora?', '¿Tiene sus servicios y planes publicados?'], 'Entra con tacto: si hay una familia dentro, vuelve en otro momento. Muestra una web sobria, con sus servicios y su WhatsApp.'],
    dentista: ['¿Dónde guarda la historia y el presupuesto de cada paciente?', ['¿Usa algún sistema para las citas?', '¿Cómo lleva los pagos por partes?', '¿Cuántos doctores atienden?'], 'Abre la demo de Dentiko y enséñale el odontograma y el presupuesto de un paciente.'],
    hotel: ['¿Cómo sabe ahora mismo qué habitaciones están libres y cuáles falta limpiar?', ['¿Recibe reservas por Booking, por WhatsApp o en persona?', '¿Cómo lleva la cuenta de cada huésped?', '¿Cuántas habitaciones tiene?'], 'Abre la demo y enséñale el cuadro de habitaciones y una reserva.'],
    hospital: ['Vengo de ELEKA, hacemos sistemas a medida. ¿Con quién puedo hablar de sistemas o de atención al paciente?', ['¿Qué trámite les quita más tiempo?', '¿Qué sistema usan hoy?', '¿Quién decide las compras de sistemas?'], 'Aquí no se vende en la puerta: consigue el nombre, el cargo y el correo de quien decide.'],
    consultorio: ['¿Dónde guarda las historias clínicas: en papel o en la computadora?', ['¿Quién agenda las citas?', '¿Usa algún sistema hoy?', '¿Cuántos doctores atienden?'], 'Enséñale en la demo cómo se abre la historia de un paciente desde su cita.'],
    gimnasio: ['¿Cómo sabe quién ya debe la mensualidad cuando entra?', ['¿Cuántos socios tiene?', '¿Cómo controla el ingreso?', '¿Dan clases con horario?'], 'Enséñale en la demo una membresía vencida y el ingreso de un socio.'],
    canchas: ['¿Cómo evita que dos grupos separen la misma hora?', ['¿Cobra adelanto?', '¿Tiene grupos con turno fijo?', '¿Cuántas canchas son?'], 'Enséñale en la demo cómo un cliente separa su cancha.'],
    colegio: ['¿Cómo llevan las pensiones y las matrículas?', ['¿Cómo avisan las notas a los padres?', '¿Qué sistema usan hoy?', '¿Quién ve el tema: dirección o administración?'], 'Enséñale en la demo el estado de pensiones de un alumno.'],
    lavanderia: ['¿Cómo ubica la ropa de un cliente cuando viene a recogerla?', ['¿Anota los pedidos en boletas?', '¿Le han reclamado por una prenda perdida?', '¿Hace recojo a domicilio?'], 'Enséñale en la demo un pedido, desde que entra hasta que se entrega.'],
    taller: ['¿Cómo sabe qué se le hizo a un carro la última vez que vino?', ['¿Anota los repuestos que usa?', '¿Cómo avisa al cliente que ya está listo?', '¿Cuántos carros atiende al día?'], 'Busca una placa en la demo y enséñale su historial.'],
    pasteleria: ['¿Cómo recibe los pedidos para fechas especiales?', ['¿Vende por WhatsApp o por aplicaciones?', '¿Hace entregas?', '¿Tiene catálogo con fotos?'], 'Haz un pedido en la demo desde tu celular, como si fueras su cliente.'],
    restaurante: ['¿Cómo pasan el pedido de la mesa a la cocina?', ['¿Se le han cruzado comandas?', '¿Cómo cierra la caja?', '¿Cuántas mesas tiene?'], 'Toma un pedido en la demo y enséñale cómo llega a cocina.'],
    courier: ['¿Cómo sabe un cliente por dónde va su envío?', ['¿Cuántos envíos mueve al día?', '¿Cómo arma el manifiesto?', '¿Qué sistema usa hoy?'], 'Enséñale en la demo el seguimiento de un envío.'],
    distribuidora: ['¿Cómo le pasan los pedidos sus vendedores desde la calle?', ['¿Cómo controla lo que falta cobrar?', '¿Cuántos vendedores tiene?', '¿Qué sistema usa hoy?'], 'Haz un pedido en la demo como si fueras vendedor en ruta.'],
    prestamos: ['¿Cómo sabe quién debe pagar hoy?', ['¿Lleva los cronogramas en Excel?', '¿Cuántos cobradores tiene?', '¿Cómo registra un pago en la calle?'], 'Enséñale en la demo el cronograma de un préstamo.'],
    contador: ['¿Cómo controla los vencimientos de todos sus clientes?', ['¿Cuántos clientes lleva?', '¿Cómo les pide los documentos?', '¿Trabaja solo o con equipo?'], 'Enséñale en la demo los vencimientos del mes.'],
    eventos: ['¿Cómo controla las entradas en la puerta?', ['¿Vende entradas por adelantado?', '¿Cada cuánto hace eventos?', '¿Le han pasado entradas repetidas?'], 'Compra una entrada en la demo y enséñale el QR del ingreso.'],
    tienda: ['¿Cómo sabe qué producto se le está acabando?', ['¿Anota las ventas en cuaderno?', '¿Cómo cierra la caja?', '¿Alguien más atiende cuando usted no está?'], 'Haz una venta en la demo y enséñale cómo baja el inventario.'],
  };
  const resto = ['Hacemos páginas web y sistemas para negocios de la zona. ¿Qué es lo que más tiempo le quita?', ['¿Usa algún sistema hoy?', '¿Cómo le escriben sus clientes?', '¿Tiene página web?'], 'Abre el catálogo de sistemas y busca con el dueño el que más se parece a lo que necesita.'];
  globalThis.guion = key => { const [abre, preguntas, muestra] = G[key] || resto; return { abre, preguntas, muestra }; };
  globalThis.RESPUESTAS = [
    ['¿Cuánto cuesta?', 'Depende de lo que necesite. Primero se lo muestro y, si le sirve, le paso una propuesta clara por escrito.'],
    ['Está caro', 'Entiendo. Veamos primero si le sirve: ¿cuánto tiempo le quita esto cada semana? Si no le ahorra trabajo, no le conviene.'],
    ['Ya tengo sistema', 'Qué bueno. ¿Qué es lo que más usa y qué le falta? Si el suyo ya lo hace todo, se lo digo.'],
    ['Con WhatsApp me basta', 'WhatsApp sigue igual, para conversar. El sistema guarda lo que acordaron y usted lo encuentra después.'],
    ['No tengo tiempo', 'Le dejo la demo y la ve cuando pueda. ¿A qué número se la envío?'],
    ['Lo tengo que consultar', 'Claro. Le envío la demo para que la vean juntos. ¿Qué día vuelvo?'],
    ['El dueño no está', '¿A qué hora lo encuentro? ¿Me ayuda con su nombre, para preguntar por él o ella?'],
  ];
}
