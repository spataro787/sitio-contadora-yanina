export const siteConfig = {
professional: {
  name: 'Yanina Spataro',
  shortName: 'Yanina',
  title: 'Contadora Pública',
  license: 'Matrícula 10-18801-5 · CPCE Córdoba',
  photo: '',
  email: '',
  photo: '/imagen/Yanina.jpg',
  phone: '351 763 1423',
  whatsapp: '5493517631423',
  instagram: '',
  linkedin: '',
  location: 'Córdoba, Argentina',
  hours: '',
  academicBackground: 'Contadora Pública',
  experience: 'Más de 15 años de experiencia',
  specialties: 'Especialista en Tributación',
  modality: 'Atención presencial y online',
  introduction:
    'Soy Yanina Spataro, Contadora Pública con especialidad en Tributación y más de 15 años de experiencia. Acompaño a personas, profesionales y negocios brindando asesoramiento contable e impositivo personalizado, con atención presencial y online.',
},

 
  chatbot: {
    enabled: true,
    assistantEndpoint: '',
    welcomeMessage:
      '¡Hola! Gracias por visitar este espacio. Puedo orientarte para encontrar la información que necesitás.',
  },
  analytics: {
    measurementId: '',
  },
  services: [
    { title: 'Monotributo', description: 'Inscripción, seguimiento y acompañamiento para mantener tu situación al día.', icon: 'receipt' },
    { title: 'Inscripciones y modificaciones', description: 'Altas, bajas y actualización de tus datos y actividades fiscales.', icon: 'file' },
    { title: 'Recategorizaciones', description: 'Revisión de parámetros y asistencia en cada período de recategorización.', icon: 'chart' },
    { title: 'Liquidación de IVA', description: 'Preparación y presentación de declaraciones juradas de IVA.', icon: 'calculator' },
    { title: 'Ingresos Brutos', description: 'Orientación y liquidación según tu actividad y jurisdicción.', icon: 'landmark' },
    { title: 'Impuesto a las Ganancias', description: 'Análisis y preparación de declaraciones para personas y negocios.', icon: 'percent' },
    { title: 'Liquidación de sueldos', description: 'Gestión de liquidaciones y obligaciones laborales periódicas.', icon: 'users' },
    { title: 'Emprendedores', description: 'Acompañamiento para ordenar números y dar los primeros pasos formales.', icon: 'lightbulb' },
    { title: 'Empresas y comercios', description: 'Asesoramiento contable e impositivo adaptado a la dinámica de tu negocio.', icon: 'briefcase' },
    { title: 'Planificación impositiva', description: 'Organización y análisis para anticipar obligaciones y tomar decisiones.', icon: 'calendar' },
  ],
  clients: [
    'Monotributistas',
    'Autónomos',
    'Emprendedores',
    'Profesionales independientes',
    'Comercios',
    'Pequeñas y medianas empresas',
    'Particulares',
  ],
  benefits: [
    { title: 'Atención personalizada', description: 'Un trato directo, cercano y pensado para tu situación.' },
    { title: 'Asesoramiento profesional', description: 'Información clara para que puedas decidir con confianza.' },
    { title: 'Comunicación directa', description: 'Un canal abierto para resolver tus dudas y consultas.' },
    { title: 'Compromiso con cada cliente', description: 'Seguimiento responsable en cada etapa del proceso.' },
    { title: 'Acompañamiento continuo', description: 'Estoy presente más allá de una presentación puntual.' },
    { title: 'Soluciones a tu medida', description: 'Cada actividad y cada persona necesitan un enfoque distinto.' },
  ],
  faqs: [
    { question: '¿Cómo sé si me corresponde estar en monotributo?', answer: 'La conveniencia y los requisitos dependen de tu actividad, ingresos y otros parámetros vigentes. Podemos revisar tu situación particular en una consulta.' },
    { question: '¿Qué necesito para iniciar una inscripción?', answer: 'La documentación varía según la actividad y el régimen. En una primera conversación podemos identificar qué información hace falta para tu caso.' },
    { question: '¿Puedo consultar si ya tengo un contador?', answer: 'Sí. Podés pedir una consulta puntual o conversar sobre una segunda opinión con la documentación que tengas disponible.' },
    { question: '¿Qué documentación tengo que enviar?', answer: 'Depende del servicio. Antes de empezar, te indicaré qué documentación es necesaria y cómo compartirla de forma segura.' },
    { question: '¿Cómo solicito una consulta?', answer: 'Podés completar el formulario de contacto o escribirme por WhatsApp. Coordinaremos el mejor canal y horario para conversar.' },
  ],
  posts: [
    { category: 'Monotributo', title: 'Guía para revisar tu situación fiscal', date: '[Fecha de publicación]', excerpt: 'Puntos importantes para mantener tus datos y obligaciones bajo control.' },
    { category: 'Emprendedores', title: 'Ordená las cuentas de tu proyecto', date: '[Fecha de publicación]', excerpt: 'Algunos hábitos simples para separar y entender las finanzas del negocio.' },
    { category: 'Novedades', title: 'Información tributaria para tener en cuenta', date: '[Fecha de publicación]', excerpt: 'Espacio para compartir actualizaciones y recordatorios relevantes.' },
  ],
} as const

export function getWhatsAppUrl(message?: string) {
  const phone = siteConfig.professional.whatsapp.replace(/\D/g, '')
  if (!/^\d{8,15}$/.test(phone)) return '#contacto'
  const url = `https://wa.me/${phone}`
  return message ? `${url}?text=${encodeURIComponent(message)}` : url
}
