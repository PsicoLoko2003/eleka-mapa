// Qué es y qué hace cada negocio, en español. Los datos públicos traen el tipo en inglés: tipo:Nombre|qué hace.
// Lo usan el servidor (elige el tipo más preciso) y la app (lo muestra).
{
  const T = {}, add = text => { for (const l of text.trim().split('\n')) { const [k, v] = l.trim().split(/:(.*)/s), [name, does = ''] = v.split('|'); for (const x of k.split(',')) T[x] = [name, does]; } };
  add(`
barber:Barbería|Corte de cabello y arreglo de barba.
beauty_salon:Salón de belleza|Cortes, tintes, peinados y tratamientos.
hair_salon:Peluquería|Cortes, tintes y peinados.
personal_or_beauty_service:Servicio de belleza o cuidado personal
nail_salon:Salón de uñas|Manicure, pedicure y uñas acrílicas.
spa,day_spa,health_spa:Spa|Masajes, faciales y tratamientos de relajación.
massage_therapy,massage:Masajes|Masajes de relajación o terapéuticos.
tattoo_and_piercing:Tatuajes y piercing|Hace tatuajes y perforaciones.
skin_care_and_makeup:Cuidado de la piel y maquillaje|Tratamientos faciales y maquillaje.
makeup_artist:Maquillaje|Maquillaje para eventos y novias.
laser_hair_removal,hair_removal:Depilación láser|Depilación por sesiones.
waxing:Depilación|Depilación con cera.
medical_spa:Estética médica|Tratamientos faciales y corporales con profesionales de salud.
eyelash_service,eyebrow_service:Cejas y pestañas|Diseño de cejas y extensión de pestañas.
tanning_salon:Bronceado
beauty_supply_store:Tienda de productos de belleza|Vende cosméticos e insumos; no atiende citas.
hair_supply_store:Tienda de productos para el cabello|Vende productos y equipos; no atiende citas.
cosmetology_school:Escuela de belleza|Enseña peluquería, uñas o cosmetología.
veterinarian:Veterinaria|Consultas, vacunas y cirugías para mascotas.
animal_or_pet_service:Servicio para mascotas|El dato no dice cuál: puede ser baño, guardería u otro.
pet_groomer:Peluquería de mascotas|Baño y corte para perros y gatos.
pet_store:Tienda de mascotas|Vende alimento, accesorios y a veces animales.
aquatic_pet_store:Tienda de peces y acuarios|Vende peces, peceras y alimento.
pet_boarding,pet_sitting:Guardería de mascotas|Cuida mascotas mientras el dueño no está.
pet_training,dog_trainer:Adiestramiento de mascotas|Entrena perros.
animal_shelter,animal_rescue_service:Albergue de animales|Rescata animales y los da en adopción.
funeral_service:Funeraria|Organiza velorios, entierros o cremaciones.
cemetery:Cementerio
dental_clinic,general_dentistry:Clínica dental|Limpiezas, curaciones y tratamientos dentales.
cosmetic_dentistry:Dentista estético|Blanqueamiento, carillas y diseño de sonrisa.
orthodontics:Ortodoncia|Brackets y alineadores.
pediatric_dentistry:Dentista de niños
health_care:Servicio de salud
hospital:Hospital|Atención médica, emergencias y hospitalización.
doctors_office:Consultorio médico|Consultas con médicos.
outpatient_care_facility:Centro médico|Atención sin hospitalización.
medical_service_organization:Servicio médico
physical_therapy:Fisioterapia|Rehabilitación y terapia física por sesiones.
psychology,psychotherapy:Psicología|Consultas y terapia psicológica.
psychiatry:Psiquiatría|Consultas de salud mental.
counseling:Consejería|Orientación personal o familiar.
podiatry:Podología|Cuidado de pies y uñas.
nutrition_service:Nutricionista|Planes de alimentación y consultas.
obstetrics_and_gynecology,reproductive_perinatal_and_womens_care:Ginecología y obstetricia|Salud de la mujer y control de embarazo.
pediatric_clinic:Pediatría|Atención médica para niños.
dermatology:Dermatología|Enfermedades y cuidado de la piel.
plastic_and_reconstructive_surgery:Cirugía plástica
surgery:Cirugía
optometry,vision_or_eye_care_clinic:Oftalmología u optometría|Examen de la vista.
eyewear_store:Óptica|Mide la vista y vende lentes.
chiropractic:Quiropráctico|Tratamiento de columna y espalda.
naturopathic_medicine:Medicina natural|Tratamientos naturales.
fertility_clinic:Clínica de fertilidad
cardiology:Cardiología|Atención del corazón.
urology:Urología
orthopedics:Traumatología|Huesos y articulaciones.
gastroenterology:Gastroenterología
oncology:Oncología|Tratamiento del cáncer.
ear_nose_and_throat:Otorrino|Oído, nariz y garganta.
audiology:Audiología|Pruebas de oído y audífonos.
radiology:Centro de imágenes|Radiografías, ecografías y tomografías.
laboratory_testing,laboratory:Laboratorio|Análisis y pruebas.
family_practice:Medicina familiar
nursing:Enfermería
ambulance_or_ems_service:Ambulancias
retirement_home:Casa de reposo|Cuida adultos mayores.
pharmacy:Botica o farmacia|Vende medicinas.
medical_supply_store,b2b_surgical_appliances_and_supplies:Equipos médicos|Vende equipos e insumos para salud.
vitamin_and_supplement_store:Suplementos y vitaminas
health_food_store:Productos naturales
gym:Gimnasio|Entrenamiento con membresía.
sport_or_fitness_facility:Centro deportivo
yoga_studio:Yoga|Clases de yoga.
fitness_trainer:Entrenador personal
martial_arts_club:Artes marciales|Clases de artes marciales.
boxing_class:Box|Clases de box.
gymnastics_center:Gimnasia
dance_studio:Escuela de baile|Clases de baile.
swimming_pool,swimming_instructor:Piscina|Clases de natación o piscina.
soccer_field:Canchas de fútbol|Alquila canchas por hora.
soccer_stadium,stadium_arena:Estadio o coliseo
sport_league,amateur_sport_team:Club o liga deportiva
sports_and_recreation:Deporte y recreación
hotel:Hotel|Alquila habitaciones por noche.
lodging:Hospedaje|Alquila habitaciones.
hostel:Hostal|Habitaciones y camas a menor precio.
lodge:Albergue turístico|Hospedaje en zona de naturaleza.
resort:Resort|Hotel con piscina y actividades.
bed_and_breakfast:Hospedaje con desayuno
holiday_rental_home,service_apartment,cottage:Departamentos por días|Alquila casas o departamentos por días.
campground:Campamento
restaurant:Restaurante|Sirve comida.
peruvian_restaurant:Restaurante peruano|Comida criolla o regional.
seafood_restaurant:Cevichería|Ceviches, pescados y mariscos.
chicken_restaurant:Pollería|Pollo a la brasa o broaster.
chinese_restaurant:Chifa|Comida chino peruana.
pizza_restaurant:Pizzería|Pizzas y pastas.
burger_restaurant:Hamburguesería
fast_food_restaurant:Comida rápida
barbecue_restaurant,steakhouse,bar_and_grill_restaurant:Parrillas|Carnes a la parrilla.
breakfast_and_brunch_restaurant,sandwich_shop,diner:Desayunos y sándwiches
sushi_restaurant,japanese_restaurant:Comida japonesa
asian_restaurant:Comida asiática
italian_restaurant:Comida italiana
mexican_restaurant:Comida mexicana
vegetarian_restaurant,health_food_restaurant:Comida vegetariana o saludable
buffet_restaurant:Buffet
american_restaurant,latin_american_restaurant,cajun_and_creole_restaurant,theme_restaurant,tapas_bar,soup_restaurant,gastropub,cafeteria,pancake_house:Restaurante|Sirve comida.
cafe,coffee_shop:Cafetería|Café, postres y bocaditos.
smoothie_juice_bar:Juguería|Jugos y batidos.
ice_cream_shop:Heladería
dessert_shop,cupcake_shop,chocolatier,candy_store:Postres y dulces
bakery:Panadería o pastelería|Pan, tortas y bocaditos.
food_truck_stand:Carrito de comida
food_delivery_service:Comida a domicilio
caterer:Catering|Comida para eventos.
food_and_drink,specialty_foods_store,food_and_beverage_store,delicatessen:Comidas y bebidas
bar,pub,beer_bar,cocktail_bar,lounge,beer_garden,bartender:Bar|Bebidas y a veces comida.
dance_club:Discoteca|Fiestas y música para bailar.
karaoke_venue:Karaoke
music_venue:Local de música en vivo|Conciertos y shows.
casino,betting_center:Casino o apuestas
adult_entertainment_venue:Entretenimiento para adultos
liquor_store:Licorería|Vende licores.
winery,brewery:Bodega de vinos o cervecería|Produce o vende vinos, piscos o cervezas.
grocery_store,convenience_store:Bodega o minimarket|Vende abarrotes.
farmers_market,flea_market:Mercado
produce_store,organic_grocery_store:Frutas y verduras
butcher_shop:Carnicería
fishmonger:Pescadería
bottled_water_company:Agua envasada
clothing_store,fashion_and_apparel_store,fashion_boutique:Tienda de ropa
womens_clothing_store:Ropa de mujer
mens_clothing_store:Ropa de hombre
childrens_clothing_store:Ropa de niños
sportswear_store:Ropa deportiva
lingerie_store:Lencería
uniform_store:Uniformes
costume_store:Disfraces
bridal_shop:Vestidos de novia
fashion_accessories_store:Accesorios de moda
shoe_store:Zapatería|Vende calzado.
shoe_repair:Reparación de calzado
jewelry_store,jewelry_and_watches_manufacturer:Joyería|Joyas y relojes.
luggage_store:Maletas y carteras
fabric_store,linen_store:Telas o ropa de cama
sewing_and_alterations:Costura y arreglos|Arregla o confecciona ropa.
textile_manufacturer,clothing_company,apparel_manufacturer:Confecciones|Fabrica telas o ropa.
hardware_store,home_improvement_store,hardware_home_and_garden_store:Ferretería|Herramientas y materiales.
building_supply_store,lumber_store:Materiales de construcción
furniture_store:Mueblería|Vende o fabrica muebles.
mattress_store:Colchones
home_goods_store:Artículos para el hogar
lighting_store:Iluminación|Vende lámparas y focos.
carpet_store:Alfombras
appliance_store:Electrodomésticos
appliance_repair_service:Reparación de electrodomésticos
electronics_store,electronic_equipment_supplier:Electrónica
mobile_phone_store:Celulares|Vende y a veces repara celulares.
computer_store,computer_wholesaler,computer_hardware_company:Tienda de computadoras
it_service_and_computer_repair:Soporte y reparación de computadoras
video_game_store:Videojuegos
bookstore:Librería
office_supply_store,educational_supply_store:Útiles y oficina
arts_crafts_and_hobby_store,hobby_shop:Manualidades y arte
toy_store:Juguetería
party_supply_store:Artículos para fiestas
gift_shop,souvenir_store:Regalos y recuerdos
flowers_and_gifts_store,florist:Florería y regalos|Arreglos florales y detalles.
nursery_and_gardening_store:Vivero|Vende plantas.
musical_instrument_store:Instrumentos musicales
music_and_dvd_store:Música y video
camera_and_photography_store:Cámaras y fotografía
sporting_goods_store,outdoor_store,hunting_and_fishing_store:Artículos deportivos
bike_store,bike_repair_maintenance:Bicicletas
smoke_and_vape_store:Tabaco y vapeadores
antique_store:Antigüedades
shopping:Tienda|El dato no dice qué vende.
shopping_mall:Centro comercial
department_store,discount_store,outlet_store:Tienda por departamentos
warehouse_club_store,wholesale_grocer:Mayorista|Vende por cantidad.
pop_up_store:Tienda temporal
food_beverage_distributor:Distribuidora de alimentos|Reparte productos a otros negocios.
automotive_repair,automotive_service:Taller mecánico|Repara y mantiene autos.
auto_body_shop:Planchado y pintura
tire_dealer_and_repair:Llantería
oil_change_station:Cambio de aceite
car_wash,auto_detailing:Lavado de autos
car_window_tinting,auto_customization,car_stereo_store:Accesorios para autos
auto_parts_store:Repuestos de autos
auto_dealer,auto_company:Venta de autos
motorcycle_dealer:Venta de motos
motorcycle_repair:Taller de motos
truck_dealer,truck_repair:Camiones
car_rental_service:Alquiler de autos
gas_station,fueling_station:Grifo|Vende combustible.
parking:Cochera
taxi_service:Taxi
bus_station:Terminal de buses
freight_and_cargo_service:Carga y encomiendas|Transporta mercadería.
shipping_center:Envíos y encomiendas
mover:Mudanzas
storage_facility:Almacén
travel_and_transportation,travel_company,travel_service,travel_agent:Agencia de viajes|Pasajes y paquetes.
tour_operator,sightseeing_tour_agency:Tours|Organiza excursiones.
laundromat,laundry_service,dry_cleaning:Lavandería|Lava y plancha ropa.
home_cleaning,janitorial_service:Limpieza|Limpia casas u oficinas.
pest_control_service:Fumigación
key_and_locksmith:Cerrajería
electrician:Electricista
plumbing:Gasfitería
hvac_service:Aire acondicionado y refrigeración
painting:Pintura de casas
carpenter:Carpintería|Muebles y trabajos en madera.
glass_and_mirror_sales_service,windows_installation,glass_manufacturer:Vidriería|Vidrios, ventanas y espejos.
gardener,landscaping:Jardinería
pool_cleaning:Limpieza de piscinas
home_service:Servicios para el hogar
home_security,security_service:Seguridad|Vigilancia, cámaras o alarmas.
fire_protection_service:Seguridad contra incendios
solar_installation:Paneles solares
elevator_service:Ascensores
building_or_construction_service,contractor,home_developer:Construcción|Construye o remodela.
interior_design:Diseño de interiores
architectural_designer,architect:Arquitectura
engineering_service,structural_engineer:Ingeniería
real_estate_service,real_estate_agent,commercial_real_estate,property_management,real_estate_investment:Inmobiliaria|Vende o alquila propiedades.
professional_service:Servicio profesional|El dato no dice cuál.
attorney_or_law_firm,legal_service,criminal_defense_law,divorce_and_family_law:Abogados|Asesoría y defensa legal.
notary_public:Notaría
accountant,bookkeeper,tax_service:Contabilidad|Lleva cuentas e impuestos de otros negocios.
business_consulting,b2b_business_management_service:Consultoría para empresas
employment_agency:Agencia de empleo
translating_and_interpreting_service:Traducciones
insurance_agency:Seguros
bank_or_credit_union,bank,credit_union:Banco o caja
atm:Cajero automático
financial_service,financial_advising,investing:Servicios financieros
installment_loans:Préstamos|Presta dinero en cuotas.
pawn_shop:Casa de empeño
currency_exchange,money_transfer_service:Cambio o envío de dinero
advertising_agency,marketing_agency,b2b_advertising_and_marketing_service,internet_marketing_service:Publicidad y marketing
graphic_designer:Diseño gráfico
web_designer,software_development,information_technology_company:Tecnología o software|Puede ser competencia de ELEKA.
printing_service,t_shirt_printing_service,sign_making:Imprenta|Impresiones, letreros o estampados.
telecommunications_company,telecommunications_service,internet_service_provider,television_service_provider:Telefonía o internet
internet_cafe:Cabinas de internet
event_photography_service:Fotografía|Fotos y video para eventos.
party_and_event_planning,wedding_planning:Organización de eventos|Fiestas, bodas y eventos.
event_technology_service,audio_visual_equipment_store:Sonido y luces
rental_service:Alquiler de equipos
music_production,record_label:Producción musical
broadcasting_media_production,movie_television_studio,media_service:Producción audiovisual
radio_station,media_news_company,media_news_website,print_media,publisher:Radio, prensa o medios
arts_and_entertainment:Arte y entretenimiento
art_gallery:Galería de arte
museum,history_museum:Museo
theatre_venue,auditorium:Teatro o auditorio
movie_theater:Cine
arcade,pool_billiards:Juegos y billar
amusement_park,playground:Parque de juegos
school,private_school,elementary_school,middle_school,high_school,public_school:Colegio
religious_school:Colegio religioso
preschool,day_care_preschool:Nido o guardería|Cuida y educa niños pequeños.
college_university,campus_building:Universidad o instituto
education,educational_service,specialty_school,vocational_and_technical_school:Centro de estudios|Cursos o clases.
language_school:Academia de idiomas
music_school,art_school:Escuela de música o arte
driving_school:Escuela de manejo
cooking_school:Escuela de cocina
medical_school:Escuela de medicina
tutoring_service:Clases particulares
library:Biblioteca
manufacturer,industrial_company,commercial_industrial,plastic_manufacturer,plastics_company:Fábrica o empresa industrial
industrial_equipment_manufacturer,b2b_science_and_technology_service:Equipos industriales
machine_shop,metal_fabricator,metal_supplier:Metalmecánica|Trabajos en metal.
chemical_plant:Productos químicos
pharmaceutical_company:Laboratorio farmacéutico
b2b_mining:Minería
energy_company,electric_utility_provider,b2b_energy_and_utility_service,public_utility:Energía o servicios públicos
water_utility_provider,b2b_water_treatment_service:Agua y tratamiento
agriculture,agricultural_service,farm,agricultural_cooperative:Agro|Produce o vende para el campo.
corporate_or_business_office:Oficina de empresa
social_or_community_service,community_and_government,community_center,non_governmental_association,charity_organization,private_association,youth_organization:Organización o servicio social
government_office,town_hall,courthouse:Oficina del Estado
political_organization,political_party_office:Partido político
labor_union:Sindicato
police_station:Comisaría
fire_station:Bomberos
post_office:Correo
embassy:Embajada o consulado
military_site:Local militar
christian_place_of_worship,roman_catholic_place_of_worship,protestant_place_of_worship,pentecostal_place_of_worship,baptist_place_of_worship,place_of_worship,religious_organization:Iglesia
psychic_advising:Tarot o videncia
cultural_center:Centro cultural
historic_site,monument:Lugar histórico
park,national_park,nature_reserve,public_plaza:Parque o plaza
beach,lake,river,mountain,hiking_trail:Lugar natural`);
  // Casos que el tipo público confunde y el nombre aclara. Gana el primero que coincide.
  const PET = /mascota|\bpets?\b|veterin|canin[oa]|\bperr|\bcan(es)?\b/, SAY = [
    [n => /funerari|cremator|cremaci|cementerio|velator|camposanto/.test(n) && (PET.test(n) || /huellitas|peludo/.test(n)), 'Funeraria de mascotas', 'Crema o entierra mascotas y acompaña a la familia. No es veterinaria.'],
    [(n, kind) => memorialDeMascotas(kind, n), 'Funeraria de mascotas', 'Lo deducimos por su nombre: confírmalo y corrígelo si no es así.'],
    [n => /funerari|cremator|cremaci|velator/.test(n), 'Funeraria', 'Organiza velorios, entierros o cremaciones.'],
    [n => /cementerio|camposanto/.test(n), 'Cementerio', ''],
    [n => /veterinar/.test(n), 'Veterinaria', 'Consultas, vacunas y cirugías para mascotas.'],
    [n => PET.test(n) && /\bspa\b|groom|peluquer|estetica/.test(n), 'Peluquería de mascotas', 'Baño y corte para perros y gatos.'],
    [n => /(hotel|hospedaje|guarderia|pension).*(mascota|canin|perr)|(pet|dog|canin\w) ?(hotel|resort|daycare)/.test(n), 'Guardería de mascotas', 'Cuida mascotas mientras el dueño no está.'],
    [n => /adiestra|entrenamiento canino/.test(n), 'Adiestramiento de mascotas', 'Entrena perros.'],
    [n => /albergue/.test(n) && PET.test(n), 'Albergue de animales', 'Rescata animales y los da en adopción.'],
    [n => /pet ?shop|(alimento|comida|accesorio)s?.*(mascota|perr)/.test(n) && !/veterin|groom|spa/.test(n), 'Tienda de mascotas', 'Vende alimento y accesorios.'],
  ];
  // Vende o enseña belleza, pero no atiende citas.
  const SELLS = /distribuidora|importadora|insumos|mayorista|proveedor|suministros/, TEACH = /\bacademia\b|\bescuela\b|\binstituto\b|\bcursos?\b|capacitacion/;
  const OWN = { barberia: 'barber', unas: 'nail_salon', cejas: 'eyebrow_service', laser: 'laser_hair_removal', masajes: 'massage', maquillaje: 'makeup_artist', podologia: 'podiatry', tatuajes: 'tattoo_and_piercing', estetica: 'skin_care_and_makeup', spa: 'spa' };
  const plain = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  globalThis.tipoConocido = k => !!T[k];
  // Devuelve [qué es, qué hace]; vacío si los datos no lo dicen.
  globalThis.queEs = (kind, name, rubro) => {
    const n = plain(name), hit = SAY.find(s => s[0](n, kind)); if (hit) return [hit[1], hit[2]];
    const beauty = /^(barber|beauty_salon|hair_salon|nail_salon|spa|day_spa|skin_care\w*|makeup_artist|massage\w*|tattoo\w*|personal_or_beauty_service)$/.test(kind);
    if (beauty && SELLS.test(n)) return ['Venta de productos de belleza', 'Vende insumos o equipos; quizá no atiende citas.'];
    if (beauty && TEACH.test(n)) return ['Escuela de belleza', 'Enseña el oficio; quizá también atiende.'];
    // Un salón o consultorio cuyo nombre dice algo más preciso: "Uñas Dayana", "Podología Axl".
    const own = OWN[rubro], byName = own && /^(beauty_salon|hair_salon|personal_or_beauty_service|doctors_office|outpatient_care_facility|hospital|health_care|physical_therapy|arts_and_entertainment)?$/.test(kind) && globalThis.RUBROS?.find(r => r.key === rubro).words.test(n);
    if (byName && T[own]) return [rubro === 'estetica' ? 'Estética facial' : T[own][0], T[own][1]];
    const vague = !T[kind] || /no dice/.test(T[kind][1]) || /^(health_care|personal_or_beauty_service|corporate_or_business_office|commercial_industrial|social_or_community_service|community_and_government)$/.test(kind);
    const r = vague && rubro && globalThis.RUBROS?.find(r => r.key === rubro && r.words.test(n)); if (r) return [r.name, ''];
    return T[kind] || ['', ''];
  };
}
