// Rubros que atiende ELEKA: cómo reconocerlos en los datos públicos, qué ofrecer y qué demo enseñar.
// Lo usan el servidor y la app. Gana el primero que coincide. Los sistemas salen de service.eleka.me/sistemas.
// Aquí no van precios: cuando estén definidos, se agregan en un solo lugar.
{
  const reservas = 'Web propia con reservas en línea y agenda en el celular', d = s => `https://service.eleka.me/demos/${s}`, m = (s, p = '') => `https://demo-${s}.eleka.me/${p}`;
  const aMedida = 'Web propia y sistema a medida', medida = 'https://service.eleka.me/servicios/sistemas-web-a-medida/';
  globalThis.RUBROS = [
    // [clave, ícono, nombre, tipo en los datos, palabras en el nombre, qué ofrecer, demo]
    // Los de reservas tienen además demo personalizada con el logo del negocio (ver demos.js).
    ['barberia', 'scissors', 'Barbería', /^barber/, /barber/, reservas, d('don-bigote')],
    ['unas', 'hand', 'Uñas', /nail_salon/, /\bunas\b|\bnails?\b/, reservas, d('alba')],
    ['cejas', 'eye', 'Cejas y pestañas', /eyelash|eyebrow|brow_/, /pestana|cejas|lashes/, reservas, d('mirada')],
    ['laser', 'zap', 'Depilación láser', /hair_removal|waxing/, /depilaci/, reservas, d('lumen')],
    ['masajes', 'hand-heart', 'Masajes', /massage/, /masaje/, reservas, d('manos-de-sal')],
    ['maquillaje', 'brush', 'Maquillaje', /makeup_artist/, /maquilla|makeup/, reservas, d('rubor')],
    ['podologia', 'footprints', 'Podología', /podiat/, /podolog/, reservas, d('pasos')],
    ['tatuajes', 'pen-tool', 'Tatuajes', /tattoo/, /tattoo|tatuaj/, reservas, d('tinta')],
    ['dentista', 'smile', 'Dentista', /dentist|dental|orthodont/, /dental|odonto|dentist/, 'Dentiko: web con citas, pacientes, odontograma, presupuestos y caja', 'https://dentiko.eleka.me'],
    ['estetica', 'sparkles', 'Estética facial', /skin_care|medical_spa/, /estetica|facial|cosmiatr/, reservas, d('piel-clara')],
    ['spa', 'flower-2', 'Spa', /(^|_)spa$/, /\bspa\b/, reservas, d('cauce')],
    ['salon', 'wand-sparkles', 'Salón de belleza', /beauty_salon|hair_salon|personal_or_beauty_service|tanning_salon/, /peluquer|salon de belleza/, reservas, d('ambar')],
    ['mascotas', 'paw-print', 'Mascotas', /veterinar|pet_groom|animal_or_pet/, /grooming|veterinar/, reservas, d('huellitas')],
    ['funeraria', 'flower-2', 'Funeraria', /^funeral_service$/, /funerari|cremator|cremaci|velator/, 'Web propia con sus servicios, planes y WhatsApp a toda hora', 'https://service.eleka.me/servicios/sistemas-web-a-medida/'],
    ['hotel', 'bed-double', 'Hotel u hospedaje', /^(hotel|hostel|lodge|lodging|motel|inn|resort|beach_resort|bed_and_breakfast)$/, /\bhotel\b|\bhostal\b|\bhostel\b|hospedaje/, 'HospedaListo: reservas, habitaciones, cuentas y limpieza', m('hospedalisto', 'killa-wasi')],
    ['hospital', 'hospital', 'Hospital', /hospital/, /\bhospital\b/, 'Sistema a medida, chatbot de WhatsApp y lectura de documentos con IA', 'https://service.eleka.me/servicios/sistemas-web-a-medida/'],
    ['consultorio', 'stethoscope', 'Consultorio o clínica', /clinic|doctor|health_care|outpatient|medical_(service|center)|physical_therapy|psycholog|psychotherapy|psychiatry|nutrition_service/, /consultorio|policlinico|\bclinica\b|centro medico/, 'MiConsultorio: citas, historias clínicas y documentos', m('miconsultorio', 'login')],
    ['gimnasio', 'dumbbell', 'Gimnasio', /(^|_)gym$|fitness|yoga|pilates/, /\bgym\b|gimnasio|crossfit/, 'PulsoGym: membresías, ingresos y clases', m('pulsogym', 'musculo-andino')],
    ['canchas', 'volleyball', 'Canchas deportivas', /soccer_field|volleyball_court|tennis_court|basketball_court/, /\bcanchas?\b|grass sintetico|complejo deportivo/, 'CanchaYa: reservas de canchas, adelantos y turnos fijos', m('canchaya', 'el-potrero')],
    ['colegio', 'graduation-cap', 'Colegio o academia', /preschool|(elementary|middle|high|private|language|music|art|dance|driving|specialty|vocational\w*|cosmetology|cooking)_school|^school$|tutoring/, /\bcolegio\b|\bacademia\b|\bnido\b/, 'AulaClara: matrículas, pensiones, notas y asistencia', m('aulaclara')],
    ['lavanderia', 'washing-machine', 'Lavandería', /laundr|laundromat|dry_cleaning/, /lavander/, 'LavaListo: pedidos, prendas, pagos y entregas', m('lavalisto')],
    ['taller', 'wrench', 'Taller mecánico', /automotive_(repair|service)|motorcycle_repair|auto_body|tire_|auto_detailing|car_wash|auto_glass/, /\btaller mecanico\b|automotriz|llanteria|car ?wash/, 'TallerListo: órdenes de trabajo, repuestos y mantenimiento por placa', m('tallerlisto')],
    ['pasteleria', 'cake-slice', 'Pastelería o florería', /bakery|dessert|cupcake|florist|patisserie/, /pasteler|panaderia|floreria/, 'PedidoPropio: tienda en línea propia con entregas', m('pedidopropio', 'sabor-criollo')],
    ['restaurante', 'utensils', 'Restaurante', /restaurant|pizz|chicken|cafe$|coffee|(^|_)bar$/, /restaurante?\b|polleria|cevicheria|pizzeria|chifa/, 'Mestiva: mesas, comandas, cocina, caja e inventario', m('mesalista')],
    ['courier', 'truck', 'Courier y carga', /freight|courier|shipping_center/, /courier|encomiendas/, 'EnvíoListo: envíos, manifiestos y entregas con seguimiento', m('enviolisto')],
    ['distribuidora', 'package', 'Distribuidora', /distributor|distribution|wholesale|_supplier$/, /distribuidora|mayorista/, 'RutaVenta: pedidos, stock, despacho y cobranza en ruta', m('rutaventa')],
    ['prestamos', 'hand-coins', 'Préstamos', /pawn_shop|installment_loans/, /\bprestamos\b|casa de empeno/, 'CarteraClara: préstamos, cronogramas y cobranzas', m('carteraclara')],
    ['contador', 'calculator', 'Contador', /accountant|bookkeep|tax_service/, /\bcontable\b|\bcontadores?\b/, 'ContaAlDía: vencimientos y pendientes de sus clientes', m('contaaldia')],
    ['eventos', 'ticket', 'Eventos y locales', /event_planning|music_venue|dance_club|theatre_venue|karaoke/, /discoteca|\beventos\b|producciones/, 'Boletera: venta de entradas y control de ingreso con QR', m('boletera', 'nocturna-producciones')],
    ['tienda', 'store', 'Tienda', /store$|shop$|market$|grocery|pharmacy/, /bodega|minimarket|ferreteria|botica|farmacia/, 'CajaLista: ventas, caja e inventario', m('cajalista')],
    // Rubros generales: aún sin sistema propio, pero también se visitan.
    ['turismo', 'plane', 'Viajes y turismo', /^(travel|tour_operator|sightseeing|holiday_rental|service_apartment|car_rental)/, /\btours?\b|\bviajes\b|turismo/, aMedida, medida],
    ['empresa', 'briefcase-business', 'Oficina o servicio', /attorney|legal|law$|notary|real_estate|home_developer|advertis|marketing|printing|sign_making|graphic|architect|engineer|interior_design|consulting|insurance|financ|bank|credit_union|software|information_technology|web_designer|telecom|internet_service|employment_agency|corporate_or_business|building_or_construction|contractor|photography|media|security|professional_service/, /abogad|inmobiliaria|imprenta|constructora|consultor(a|es|ia)\b|\bnotaria\b/, aMedida, medida],
    ['institucion', 'landmark', 'Institución', /worship|religious|government|town_hall|courthouse|police|fire_station|community|non_governmental|charity|association|political|labor_union|embassy|college_university|campus|library|museum|cultural_center|post_office|military|public_utility/, /iglesia|parroquia|municipalidad|\bong\b/, aMedida, medida],
    ['otros', 'building-2', 'Otros negocios', /^$/, /(?!)/, aMedida, medida],
  ].map(([key, icon, name, kind, words, offer, demo]) => ({ key, icon, name, kind, words, offer, demo, beauty: offer === reservas }));
  globalThis.plainText = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  // Primero el tipo oficial; el nombre solo decide cuando el tipo no dice nada útil.
  const PLACE = /^(national_park|dog_park|skate_park|park|beach|lake|river|mountain|bridge|hiking_trail|nature_reserve|playground|public_plaza|historic_site|monument|geographic_entities|atm)$/; // aquí no hay a quién venderle
  const loose = new Set(['turismo', 'empresa', 'institucion', 'otros', 'tienda', 'consultorio', 'salon', 'eventos', 'distribuidora', 'hospital']);
  // "Huellas Eternas", "Arcoíris de mascotas": el tipo solo dice mascotas, pero el nombre apunta a una funeraria.
  const memorial = globalThis.memorialDeMascotas = (kind, n) => /etern|arco ?iris|angelit|ultimo adios/.test(n) && (kind === 'animal_or_pet_service' || /mascota|\bpets?\b/.test(n)) && !/veterin|groom|\bspa\b|shop/.test(n);
  globalThis.rubroOf = (kind, name) => {
    const n = plainText(name); if (/funerari|cremator|cremaci|velator/.test(n)) return 'funeraria'; // aunque venga como mascotas
    if (memorial(kind, n)) return 'funeraria';
    if (/cementerio|camposanto/.test(n)) return 'otros';
    if (/mascota|\bpets?\b|canin[oa]|\bperr/.test(n) && /\bspa\b|groom|peluquer|estetica|barber/.test(n)) return 'mascotas';
    const a = RUBROS.find(r => r.kind.test(kind)), car = /automotr|\b(auto|car|cars|autos)\b/.test(n), b = RUBROS.find(r => r.words.test(n) && (!car || r.key === 'taller'));
    return (a && !loose.has(a.key) ? a : b || a)?.key || (PLACE.test(kind) ? '' : 'otros');
  };
}
