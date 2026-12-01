import type {
  AreaStem,
  Dictamen,
  EstadoAplicacion,
  Nivel,
  Rol,
  Tecnologia,
  TipoDocumento,
  TipoVideo,
} from "@prisma/client";

/** Zona horaria de la convocatoria. Mexico no aplica horario de verano desde
 *  2022, asi que America/Mexico_City es UTC-6 todo el anio. */
export const ZONA_HORARIA = "America/Mexico_City";

/** Las cinco claves de criterio, en el orden fijo del brief. Toda la app
 *  (formulario, promedio, IA, resultado) itera sobre este arreglo para que el
 *  orden no dependa de como quedo escrito cada componente. */
export const CLAVES_CRITERIO = [
  "claridad",
  "innovacion",
  "impacto",
  "viabilidad",
  "presentacion",
] as const;

export type ClaveCriterio = (typeof CLAVES_CRITERIO)[number];

export const CRITERIOS: { clave: ClaveCriterio; nombre: string; descripcion: string }[] = [
  {
    clave: "claridad",
    nombre: "Claridad de la idea de negocio",
    descripcion: "El problema, la solucion y el usuario están delimitados.",
  },
  {
    clave: "innovacion",
    nombre: "Innovación y relevancia tecnológica",
    descripcion: "La tecnología emergente es pertinente al problema.",
  },
  {
    clave: "impacto",
    nombre: "Impacto social",
    descripcion: "El beneficio esperado es concreto y verificable.",
  },
  {
    clave: "viabilidad",
    nombre: "Viabilidad técnica y económica",
    descripcion: "La propuesta es realizable con recursos alcanzables.",
  },
  {
    clave: "presentacion",
    nombre: "Presentación del video",
    descripcion: "Comunica con claridad dentro del tiempo permitido.",
  },
];

export const TECNOLOGIAS: Record<Tecnologia, string> = {
  ia: "Inteligencia Artificial",
  vr_ar: "VR/AR",
  robotica: "Robótica",
  blockchain_web3: "Blockchain y Web3",
  nube: "Cómputo en la Nube",
};

export const AREAS_STEM: Record<AreaStem, string> = {
  ingenieria: "Ingeniería",
  computacion: "Ciencias de la computación",
  ciencias_exactas: "Ciencias exactas",
  matematicas: "Matemáticas",
  ciencias_salud: "Ciencias de la salud",
};

export const NIVELES: Record<Nivel, string> = {
  licenciatura: "Licenciatura",
  especialidad: "Especialidad",
  posgrado: "Posgrado",
};

export const ROLES: Record<Rol, string> = {
  applicant: "Aplicante",
  anuies: "ANUIES",
  admin: "Administración",
};

export const ESTADOS: Record<EstadoAplicacion, string> = {
  draft: "Borrador",
  submitted: "Enviada",
  in_review: "En evaluación",
  evaluated: "Evaluada",
  selected: "Seleccionada",
  waitlist: "Lista de espera",
  rejected: "No seleccionada",
};

/** Estados que la lista pinta en teal (cerrados) frente a rosa (en curso).
 *  Corresponde a `a.isDone` / `a.isOpen` del diseno. */
export const ESTADOS_CERRADOS: EstadoAplicacion[] = ["evaluated", "selected", "waitlist", "rejected"];

export const DICTAMENES: Record<Dictamen, string> = {
  selected: "Seleccionada",
  waitlist: "Lista de espera",
  rejected: "No seleccionada",
};

/** Formato oficial de la carta compromiso (Google Docs). El documento debe
 *  estar compartido como "cualquier persona con el enlace puede ver". */
export const FORMATO_CARTA_COMPROMISO =
  "https://docs.google.com/document/d/18nmGqSg009DZuwHXuNMbFy4-lf_8h4HZXGRhRoz_xsE/edit";

/** Los cinco documentos oficiales. Son obligatorios para poder enviar la
 *  postulación y se capturan en el paso 3. `formato` es la plantilla que la
 *  aplicante debe usar, cuando la convocatoria da una. */
export const DOCUMENTOS: {
  tipo: TipoDocumento;
  nombre: string;
  ayuda: string;
  formato?: string;
}[] = [
  {
    tipo: "constancia_inscripcion",
    nombre: "Constancia de inscripción",
    ayuda: "Vigente, emitida por tu universidad ANUIES.",
  },
  {
    tipo: "relacion_estudios",
    nombre: "Relación de estudios",
    ayuda: "Debe mostrar tu promedio global acumulado.",
  },
  {
    tipo: "carta_compromiso",
    nombre: "Carta compromiso",
    ayuda: "En el formato ANUIES, firmada por ti.",
    formato: FORMATO_CARTA_COMPROMISO,
  },
  {
    tipo: "carta_respaldo",
    nombre: "Carta de respaldo institucional",
    ayuda: "Firmada por tu universidad.",
  },
  { tipo: "cv", nombre: "Currículum vitae", ayuda: "Máximo dos cuartillas." },
];

export const VIDEOS: {
  tipo: TipoVideo;
  nombre: string;
  ayuda: string;
  /** Lo que debe cubrir el video, punto por punto. Una sola línea de ayuda no
   *  alcanza para explicar qué se espera, y de eso depende que el video sirva
   *  para evaluar. */
  puntos: string[];
  nota?: string;
  maxSegundos: number;
  obligatorio: boolean;
}[] = [
  // El de presentación va primero a propósito: es el más fácil de grabar y
  // rompe el hielo con la cámara antes de pedir el que sí se califica a fondo.
  {
    tipo: "presentacion",
    nombre: "Video de presentación",
    ayuda:
      "Háblanos de ti y de por qué quieres participar. Este video no es sobre tu propuesta: es sobre tu motivación, y eso es lo que el comité evalúa aquí.",
    puntos: [
      "Quién eres, qué estudias y en qué universidad.",
      "Qué te movió a postularte al Reto ANUIES4MX.",
      "Qué esperas llevarte de los cinco días en Valle de Bravo.",
    ],
    nota: "No hace falta producción ni guion: interesa lo que cuentas, no cómo se ve.",
    maxSegundos: 60,
    obligatorio: true,
  },
  {
    tipo: "propuesta",
    nombre: "Video de propuesta",
    ayuda:
      "Presenta tu propuesta. Debe cubrir los componentes que pide la convocatoria, porque es con este video con el que se califica tu idea.",
    puntos: [
      "El problema u oportunidad que detectaste, y a quién afecta.",
      "La solución que propones.",
      "La tecnología emergente que usarías: IA, VR/AR, Robótica, Blockchain o Cómputo en la Nube.",
      "El impacto social esperado.",
      "Por qué es viable, técnica y económicamente.",
    ],
    maxSegundos: 90,
    obligatorio: true,
  },
];

/** Cómo se captura cada video.
 *
 *  Los dos admiten grabar con la cámara o subir un archivo. La grabación en
 *  vivo es cómoda, pero depende de permisos del navegador y de que el equipo
 *  tenga cámara: dejar siempre abierta la vía del archivo evita que un
 *  problema técnico impida postular. */
export const CAPTURA_VIDEO: Record<TipoVideo, "camara" | "ambas"> = {
  presentacion: "ambas",
  propuesta: "ambas",
};

/** Límites de archivo. Se aplican en las condiciones del POST firmado, que
 *  S3 evalúa antes de aceptar los bytes, y otra vez al verificar el objeto. */
export const MAX_PDF_BYTES = 10 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 500 * 1024 * 1024;
export const TIPOS_PDF = ["application/pdf"];
export const TIPOS_VIDEO = ["video/mp4", "video/quicktime"];
/** La grabación de la cámara sale en el formato que ofrezca el navegador:
 *  WebM en Chrome y Firefox, MP4 en Safari. */
export const TIPOS_GRABACION = ["video/webm", "video/mp4", "video/quicktime"];
/** Un minuto de webcam pesa unos pocos MB; no hay razón para admitir 500. */
export const MAX_GRABACION_BYTES = 120 * 1024 * 1024;
/** Y por abajo: un WebM de un centenar de bytes es la cabecera del contenedor
 *  sin un solo fotograma. Aceptarlo produce un video que nadie puede abrir. */
export const MIN_GRABACION_BYTES = 8 * 1024;

export const ESTADOS_MEXICO = [
  "Aguascalientes", "Baja California", "Baja California Sur", "Campeche",
  "Chiapas", "Chihuahua", "Ciudad de México", "Coahuila", "Colima", "Durango",
  "Estado de México", "Guanajuato", "Guerrero", "Hidalgo", "Jalisco",
  "Michoacán", "Morelos", "Nayarit", "Nuevo León", "Oaxaca", "Puebla",
  "Querétaro", "Quintana Roo", "San Luis Potosí", "Sinaloa", "Sonora",
  "Tabasco", "Tamaulipas", "Tlaxcala", "Veracruz", "Yucatán", "Zacatecas",
];

export const TALLAS = ["XS", "S", "M", "L", "XL", "2XL"];

export const PASOS = [
  { num: "Paso 1", slug: "datos", label: "Datos personales y académicos" },
  { num: "Paso 2", slug: "propuesta", label: "Propuesta" },
  { num: "Paso 3", slug: "documentos", label: "Documentos" },
  { num: "Paso 4", slug: "revision", label: "Revisión y envío" },
] as const;

/** En qué paso se captura cada video. La presentación acompaña a los datos
 *  personales —habla de la aplicante, no del proyecto— y la de propuesta va
 *  con la propuesta escrita. */
export const PASO_DE_VIDEO: Record<TipoVideo, "datos" | "propuesta"> = {
  presentacion: "datos",
  propuesta: "propuesta",
};

/** Saludo del tablero. Los nombres mexicanos suelen traer dos nombres de pila
 *  y dos apellidos, asi que con cuatro o mas partes se saluda con las dos
 *  primeras ("Ana Sofia") y no solo con la primera ("Ana"). */
export function nombreDePila(nombreCompleto: string) {
  const partes = nombreCompleto.trim().split(/\s+/).filter(Boolean);
  return partes.length >= 4 ? partes.slice(0, 2).join(" ") : (partes[0] ?? "");
}

/** Etiqueta "Aplicación · paso N de M".
 *
 *  Se deriva de PASOS en lugar de escribirse a mano en cada pantalla: escrita
 *  a mano se desincroniza en cuanto cambia la estructura del asistente. */
export function etiquetaPaso(slug: (typeof PASOS)[number]["slug"]) {
  const i = PASOS.findIndex((p) => p.slug === slug);
  return `Aplicación · paso ${i + 1} de ${PASOS.length}`;
}

/** Correos por llamada del envío masivo de recordatorios. Lote pequeño: cada
 *  llamada termina mucho antes del límite de tiempo de una función en Vercel,
 *  y el panel puede mostrar el avance. */
export const TAMANO_LOTE = 10;

// ---------------------------------------------------------------- logística de llegada

/** Sedes del traslado. La dirección de oficinas centrales se verificó en
 *  publicaciones oficiales de ANUIES (2026). La hora de salida del transporte
 *  se configura con TRANSPORTE_CDMX_SALIDA (texto libre, p. ej.
 *  "domingo 13 de diciembre, 8:00 h"). Por defecto, la salida anunciada:
 *  domingo 13 a partir de las 14:00 h. */
export const SEDE_ANUIES_CDMX = {
  nombre: "Oficinas centrales ANUIES",
  direccion: "Tenayuca 200, Col. Santa Cruz Atoyac, Alcaldía Benito Juárez, C.P. 03310, Ciudad de México",
  mapa: "https://www.google.com/maps/search/?api=1&query=ANUIES+Tenayuca+200+Santa+Cruz+Atoyac+Ciudad+de+Mexico",
  salida: process.env.TRANSPORTE_CDMX_SALIDA?.trim() || "domingo 13 de diciembre, a partir de las 14:00 h",
  // Regreso de Valle de Bravo a oficinas ANUIES CDMX al cierre del evento.
  regreso: process.env.TRANSPORTE_CDMX_REGRESO?.trim() || "viernes 18 de diciembre a las 14:00 h",
};

export const SEDE_VALLE_BRAVO = "Centro de Capacitación ANUIES Valle de Bravo";

/** Fecha límite que se comunica para entregar datos de llegada e INE. Es un
 *  plazo de coordinación, no un candado: la pantalla sigue aceptando cambios
 *  hasta que empieza el evento, porque un vuelo puede cambiar a última hora. */
export const LOGISTICA_FECHA_LIMITE = new Date(
  process.env.LOGISTICA_FECHA_LIMITE ?? "2026-12-05T23:59:00-06:00",
);

export const MODOS_LLEGADA = {
  directo_valle: "Llego directo a Valle de Bravo",
  transporte_cdmx: "Tomo el transporte en ANUIES CDMX",
} as const;

/** INE: se acepta foto o escaneo. Un PDF con ambos lados también vale. */
export const TIPOS_IDENTIFICACION = ["application/pdf", "image/jpeg", "image/png"];
export const MAX_IDENTIFICACION_BYTES = 8 * 1024 * 1024;
export const LADOS_INE = { anverso: "Frente", reverso: "Reverso" } as const;

/** Contacto de coordinación para dudas de traslado y llegada. */
export const CONTACTO_COORDINACION = {
  nombre: "Eduardo Hernández",
  telefono: "+52 1 55 4084 6691",
  // wa.me usa 52 + 10 dígitos; el "1" de móvil ya no aplica en México.
  whatsapp: "https://wa.me/525540846691",
};

/** Guía para participantes (qué llevar, clima, transporte). Documento aparte,
 *  compartido con enlace; se puede cambiar con GUIA_PARTICIPANTES_URL. */
export const GUIA_PARTICIPANTES_URL =
  process.env.GUIA_PARTICIPANTES_URL?.trim() || "https://claude.ai/artifact/TEmZFcWsaRpTqiRDcCiMiV";
