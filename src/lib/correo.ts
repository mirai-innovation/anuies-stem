import nodemailer from "nodemailer";
import { diasPara, fecha } from "./fechas";
import {
  CONTACTO_COORDINACION,
  FORMATO_CARTA_COMPROMISO,
  GUIA_PARTICIPANTES_URL,
  SEDE_ANUIES_CDMX,
  SEDE_VALLE_BRAVO,
} from "./constantes";

/** Correos de la convocatoria.
 *
 *  El envío nunca hace fallar la operación que lo dispara: si el SMTP está
 *  caído, la aplicante igual queda registrada y su envío igual se guarda. El
 *  fallo se registra en consola y la interfaz ofrece reenviar el enlace. */

const REMITENTE =
  process.env.CORREO_REMITENTE ?? "Reto ANUIES4MX <no-reply@anuies4mx.mx>";
/** Base para los enlaces de los correos.
 *
 *  Un enlace de verificación que apunta a localhost es inservible: la persona
 *  lo abre en su equipo y no llega a ninguna parte. Por eso la URL no se
 *  confía a una sola variable escrita a mano.
 *
 *  Si el despliegue corre en Vercel y FRONTEND_URL falta —o quedó apuntando a
 *  localhost porque se importó el archivo de entorno de desarrollo— se usa el
 *  dominio que Vercel expone. Una URL local en un servidor desplegado nunca es
 *  la correcta, así que se descarta en lugar de obedecerla. */
function baseDeEnlaces() {
  const configurada = process.env.FRONTEND_URL?.trim();
  const enVercel = Boolean(process.env.VERCEL);
  const esLocal = /^https?:\/\/(localhost|127\.0\.0\.1)/i.test(configurada ?? "");

  if (configurada && !(enVercel && esLocal)) return configurada.replace(/\/+$/, "");

  const dominio =
    process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL ?? null;
  if (dominio) return `https://${dominio}`;

  return "http://localhost:3000";
}

const BASE = baseDeEnlaces();

function transporte() {
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASS;
  if (!user || !pass) return null;

  return nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user, pass },
  });
}

export function correoConfigurado() {
  return Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASS);
}

/** Plantilla común: el diseño de la plataforma no se traslada tal cual al
 *  correo porque los clientes de correo no soportan flexbox ni fuentes
 *  externas de forma fiable. Se conserva la paleta y la jerarquía. */
function plantilla(titulo: string, cuerpo: string, boton?: { texto: string; url: string }) {
  return `<!doctype html>
<html lang="es-MX"><body style="margin:0;background:#FBF5F8;font-family:Helvetica,Arial,sans-serif;color:#26212E">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FBF5F8;padding:32px 16px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border:1px solid #EEE3EA">
        <tr><td style="background:#26212E;padding:24px 28px">
          <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#B9AEC2">ANUIES &times; Mirai Innovation</div>
          <div style="font-size:26px;font-weight:bold;text-transform:uppercase;color:#FFFFFF;margin-top:6px">Reto ANUIES4MX <span style="color:#FF6FA5">Mujeres STEM</span></div>
        </td></tr>
        <tr><td style="padding:28px">
          <h1 style="margin:0 0 16px;font-size:20px;text-transform:uppercase;color:#26212E">${titulo}</h1>
          <div style="font-size:15px;line-height:1.65;color:#26212E">${cuerpo}</div>
          ${
            boton
              ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px 0 6px"><tr><td style="background:#D6336C">
                   <a href="${boton.url}" style="display:inline-block;padding:14px 26px;color:#FFFFFF;text-decoration:none;font-size:13px;letter-spacing:1px;text-transform:uppercase;font-weight:bold">${boton.texto}</a>
                 </td></tr></table>
                 <p style="font-size:12px;color:#736C7B;line-height:1.6;margin:14px 0 0">Si el botón no funciona, copia esta dirección en tu navegador:<br><span style="color:#8A1F49;word-break:break-all">${boton.url}</span></p>`
              : ""
          }
        </td></tr>
        <tr><td style="padding:18px 28px;border-top:1px solid #EEE3EA;font-size:11px;color:#736C7B;line-height:1.6">
          Este mensaje se envió de forma automática. Tus datos se tratan conforme al aviso de privacidad de la convocatoria.
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

async function enviar(para: string, asunto: string, html: string) {
  const t = transporte();
  if (!t) {
    console.warn(`[correo] sin configurar; no se envió "${asunto}" a ${para}`);
    return false;
  }
  try {
    await t.sendMail({ from: REMITENTE, to: para, subject: asunto, html });
    return true;
  } catch (e) {
    console.error(`[correo] falló el envío de "${asunto}" a ${para}:`, e);
    return false;
  }
}

export function correoVerificacion(para: string, nombre: string, token: string) {
  return enviar(
    para,
    "Confirma tu correo · Reto ANUIES4MX 2026",
    plantilla(
      "Confirma tu correo",
      `<p>Hola ${nombre}:</p><p>Tu cuenta quedó creada. Confirma tu correo para poder iniciar sesión y empezar tu postulación.</p><p>El enlace vence en 48 horas.</p>`,
      { texto: "Confirmar mi correo", url: `${BASE}/verificar?token=${token}` },
    ),
  );
}

export function correoRecuperacion(para: string, nombre: string, token: string) {
  return enviar(
    para,
    "Restablece tu contraseña · Reto ANUIES4MX 2026",
    plantilla(
      "Restablece tu contraseña",
      `<p>Hola ${nombre}:</p><p>Recibimos una solicitud para cambiar tu contraseña. Si no fuiste tú, ignora este mensaje: tu contraseña actual sigue vigente.</p><p>El enlace vence en una hora.</p>`,
      { texto: "Cambiar mi contraseña", url: `${BASE}/recuperar/${token}` },
    ),
  );
}

export function correoEnvioRecibido(para: string, nombre: string, folio: string, cierre: string) {
  return enviar(
    para,
    `Recibimos tu aplicación · ${folio}`,
    plantilla(
      "Recibimos tu aplicación",
      `<p>Hola ${nombre}:</p><p>Tu aplicación quedó registrada con el folio <strong>${folio}</strong>. A partir de este momento no puede editarse.</p>
       <p>El periodo de recepción cierra el ${cierre}. Después viene la evaluación del comité y la publicación de resultados.</p>`,
      { texto: "Ver mi convocatoria", url: `${BASE}/dashboard` },
    ),
  );
}

/** Asunto y cuerpo del aviso de resultados. Separado del envío para que el
 *  panel de admin pueda mostrar exactamente el mismo correo antes de publicar. */
export function contenidoCorreoResultados(nombre: string, folio: string) {
  return {
    asunto: `Ya puedes consultar tu resultado · ${folio}`,
    html: plantilla(
      "Resultados publicados",
      `<p>Hola ${nombre}:</p><p>El comité publicó los dictámenes de la convocatoria. Entra a la plataforma para consultar tu dictamen.</p>`,
      { texto: "Ver mi resultado", url: `${BASE}/resultado` },
    ),
  };
}

export function correoResultados(para: string, nombre: string, folio: string) {
  const { asunto, html } = contenidoCorreoResultados(nombre, folio);
  return enviar(para, asunto, html);
}

/** Lo que escribe la aplicante (su nombre) viaja dentro del HTML del correo. */
function escapar(texto: string) {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function quedan(dias: number) {
  if (dias <= 0) return "cierra hoy";
  if (dias === 1) return "queda 1 día";
  return `quedan ${dias} días`;
}

/** Recordatorio de cierre de recepción.
 *
 *  Se separa el contenido del envío para que el panel pueda mostrar la vista
 *  previa exacta y mandar la prueba con el mismo HTML que recibirán las
 *  aplicantes. `faltantes` en null significa que aún no inicia su aplicación. */
export function recordatorioCierre(opts: {
  nombre: string;
  cierre: Date;
  faltantes: string[] | null;
  prueba?: boolean;
  ahora?: Date;
}) {
  const dia = fecha(opts.cierre, "EEEE d 'de' MMMM");
  const hora = fecha(opts.cierre, "HH:mm");
  const restante = quedan(diasPara(opts.cierre, opts.ahora));
  const sinIniciar = opts.faltantes === null;

  const intro = sinIniciar
    ? "<p>Creaste tu cuenta en el Reto ANUIES4MX 2026, pero todavía no empiezas tu aplicación.</p>"
    : "<p>Tu aplicación al Reto ANUIES4MX 2026 todavía no está enviada.</p>";

  const lista =
    opts.faltantes && opts.faltantes.length > 0
      ? `<p style="margin-bottom:6px"><strong>Lo que te falta:</strong></p>
         <ul style="margin:0 0 16px;padding-left:20px">${opts.faltantes
           .map((f) => `<li style="margin-bottom:4px">${escapar(f)}</li>`)
           .join("")}</ul>`
      : "";

  const formato = `<p style="background:#FBF5F8;border-left:3px solid #D6336C;padding:10px 14px;margin:0 0 16px">La <strong>carta compromiso</strong> debe llenarse en el formato oficial: <a href="${FORMATO_CARTA_COMPROMISO}" style="color:#8A1F49">abrir formato de carta compromiso</a>. Descárgalo, llénalo, fírmalo y súbelo en PDF en el paso de Documentos.</p>`;

  const cierre = sinIniciar
    ? "<p>El registro toma unos minutos por paso y tu avance se guarda solo, así que puedes hacerlo en varias sesiones.</p>"
    : "<p>Tu avance está guardado: entra y continúa donde te quedaste. Recuerda que la aplicación solo cuenta cuando presionas <strong>Enviar</strong> en el último paso.</p>";

  const aviso = opts.prueba
    ? `<p style="background:#FBF5F8;border:1px dashed #D6336C;padding:10px 12px;font-size:12px;color:#8A1F49;margin:0 0 18px">Correo de prueba enviado desde el panel de administración. Las aplicantes no reciben este aviso.</p>`
    : "";

  return {
    asunto: `${opts.prueba ? "[PRUEBA] " : ""}La recepción cierra el ${fecha(opts.cierre, "d 'de' MMMM")} · Reto ANUIES4MX 2026`,
    html: plantilla(
      `Tu aplicación cierra pronto`,
      `${aviso}<p>Hola ${escapar(opts.nombre)}:</p>${intro}
       <p>La recepción cierra el <strong>${dia} a las ${hora} h</strong> (hora del centro de México): ${restante}. Después de esa hora la plataforma ya no acepta envíos.</p>
       ${lista}${formato}${cierre}`,
      {
        texto: sinIniciar ? "Empezar mi aplicación" : "Terminar mi aplicación",
        url: `${BASE}/dashboard`,
      },
    ),
  };
}

export function correoRecordatorioCierre(
  para: string,
  opts: Parameters<typeof recordatorioCierre>[0],
) {
  const { asunto, html } = recordatorioCierre(opts);
  return enviar(para, asunto, html);
}

/** Recordatorio a las seleccionadas que no han confirmado ni declinado.
 *  Contenido separado del envío para la vista previa y la prueba del panel. */
export function recordatorioConfirmacion(opts: {
  nombre: string;
  cierra: Date;
  eventoInicia: Date;
  eventoTermina: Date;
  prueba?: boolean;
  ahora?: Date;
}) {
  const dia = fecha(opts.cierra, "EEEE d 'de' MMMM");
  const hora = fecha(opts.cierra, "HH:mm");
  const restante = quedan(diasPara(opts.cierra, opts.ahora));
  const evento = `del ${fecha(opts.eventoInicia, "d")} al ${fecha(opts.eventoTermina, "d 'de' MMMM")}`;

  const aviso = opts.prueba
    ? `<p style="background:#FBF5F8;border:1px dashed #D6336C;padding:10px 12px;font-size:12px;color:#8A1F49;margin:0 0 18px">Correo de prueba enviado desde el panel de administración. Las aplicantes no reciben este aviso.</p>`
    : "";

  return {
    asunto: `${opts.prueba ? "[PRUEBA] " : ""}Confirma tu lugar antes del ${fecha(opts.cierra, "d 'de' MMMM")} · Reto ANUIES4MX 2026`,
    html: plantilla(
      "Confirma tu lugar",
      `${aviso}<p>Hola ${escapar(opts.nombre)}:</p>
       <p>Fuiste seleccionada para el Reto ANUIES4MX 2026 en Valle de Bravo, ${evento}, y todavía no recibimos tu confirmación.</p>
       <p>Para conservar tu lugar entra a la plataforma, confirma tu participación y completa tus datos logísticos (ciudad de origen, contacto de emergencia y talla). La confirmación cierra el <strong>${dia} a las ${hora} h</strong> (hora del centro de México): ${restante}.</p>
       <p>Si no puedes asistir, declina tu lugar en la misma pantalla: así ese lugar puede asignarse a otra aplicante.</p>`,
      { texto: "Confirmar mi participación", url: `${BASE}/confirmacion` },
    ),
  };
}

export function correoRecordatorioConfirmacion(
  para: string,
  opts: Parameters<typeof recordatorioConfirmacion>[0],
) {
  const { asunto, html } = recordatorioConfirmacion(opts);
  return enviar(para, asunto, html);
}

/** Solicitud de datos de llegada a las confirmadas: cómo llegan, a qué hora,
 *  vuelo si aplica, y copia de INE para el seguro de viaje. `faltantes` lista
 *  lo que a esa aplicante todavía le falta; vacío o null en la vista previa
 *  genérica. Contenido separado del envío para la vista previa y la prueba. */
export function solicitudLogistica(opts: {
  nombre: string;
  limite: Date;
  eventoInicia: Date;
  eventoTermina: Date;
  faltantes?: string[] | null;
  prueba?: boolean;
  ahora?: Date;
}) {
  const dia = fecha(opts.limite, "EEEE d 'de' MMMM");
  const hora = fecha(opts.limite, "HH:mm");
  const restante = quedan(diasPara(opts.limite, opts.ahora));
  const evento = `del ${fecha(opts.eventoInicia, "d")} al ${fecha(opts.eventoTermina, "d 'de' MMMM")}`;

  const aviso = opts.prueba
    ? `<p style="background:#FBF5F8;border:1px dashed #D6336C;padding:10px 12px;font-size:12px;color:#8A1F49;margin:0 0 18px">Correo de prueba enviado desde el panel de administración. Las aplicantes no reciben este aviso.</p>`
    : "";

  const lista =
    opts.faltantes && opts.faltantes.length > 0
      ? `<p style="margin-bottom:6px"><strong>Lo que todavía te falta:</strong></p>
         <ul style="margin:0 0 16px;padding-left:20px">${opts.faltantes
           .map((f) => `<li style="margin-bottom:4px">${escapar(f)}</li>`)
           .join("")}</ul>`
      : "";

  const salida = SEDE_ANUIES_CDMX.salida
    ? `Sale el <strong>${escapar(SEDE_ANUIES_CDMX.salida)}</strong>.`
    : "Te confirmaremos la hora exacta de salida.";

  return {
    asunto: `${opts.prueba ? "[PRUEBA] " : ""}Confirma tu llegada y sube tu INE · Reto ANUIES4MX 2026`,
    html: plantilla(
      "Confirma tu llegada",
      `${aviso}<p>Hola ${escapar(opts.nombre)}:</p>
       <p>Gracias por confirmar tu lugar en el Reto ANUIES4MX 2026, ${evento} en el ${SEDE_VALLE_BRAVO}. Para organizar tu traslado y tramitar tu seguro de viaje necesitamos tres cosas:</p>
       <ol style="margin:0 0 16px;padding-left:20px">
         <li style="margin-bottom:8px"><strong>Cómo llegas.</strong> Directo a Valle de Bravo por tu cuenta, o en el transporte a Valle de Bravo que ANUIES pone a tu disposición desde sus oficinas en la Ciudad de México (detalles abajo).</li>
         <li style="margin-bottom:8px"><strong>Tu hora de llegada.</strong> Si viajas en avión, el número de vuelo y la hora en que aterrizas en México.</li>
         <li style="margin-bottom:8px"><strong>Copia de tu INE</strong> por ambos lados (foto o PDF), para tramitar tu seguro de viaje.</li>
       </ol>
       <p style="background:#FBF5F8;border-left:3px solid #D6336C;padding:10px 14px;margin:0 0 16px"><strong>Transporte a Valle de Bravo.</strong> Si no puedes llegar por tu cuenta, ANUIES ofrece transporte de la Ciudad de México a la sede. ${salida} Punto de salida: ${SEDE_ANUIES_CDMX.nombre}, ${SEDE_ANUIES_CDMX.direccion} (<a href="${SEDE_ANUIES_CDMX.mapa}" style="color:#8A1F49">ver en el mapa</a>). Llega con al menos 30 minutos de anticipación; si vienes en avión, elige un vuelo que aterrice antes del mediodía del domingo.<br><br><strong>Regreso:</strong> al cierre habrá transporte de Valle de Bravo a las oficinas de ANUIES en la Ciudad de México; sale el <strong>${escapar(SEDE_ANUIES_CDMX.regreso)}</strong>. Si vuelas de regreso, considera llegar a Tenayuca hacia las 17:00–18:00 h y elige un vuelo con margen.</p>
       ${lista}
       <p>Captura tus datos a más tardar el <strong>${dia} a las ${hora} h</strong> (hora del centro de México): ${restante}. Si después cambia tu vuelo u horario, puedes actualizarlo en la misma pantalla.</p>
       <p style="background:#FBF5F8;border-left:3px solid #D6336C;padding:10px 14px;margin:0 0 16px"><strong>Guía para participantes:</strong> qué llevar, clima y ropa recomendada, horarios de transporte y recomendaciones para la semana. <a href="${GUIA_PARTICIPANTES_URL}" style="color:#8A1F49">Abrir la guía</a>.</p>
       <p>¿Dudas sobre tu traslado, o un imprevisto el día del viaje? Escribe o llama a ${CONTACTO_COORDINACION.nombre}: <a href="tel:${CONTACTO_COORDINACION.telefono.replace(/\s+/g, "")}" style="color:#8A1F49">${CONTACTO_COORDINACION.telefono}</a> (<a href="${CONTACTO_COORDINACION.whatsapp}" style="color:#8A1F49">WhatsApp</a>).</p>`,
      { texto: "Capturar mis datos de llegada", url: `${BASE}/llegada` },
    ),
  };
}

export function correoSolicitudLogistica(
  para: string,
  opts: Parameters<typeof solicitudLogistica>[0],
) {
  const { asunto, html } = solicitudLogistica(opts);
  return enviar(para, asunto, html);
}

/** Aviso a la administración de que alguien pidió ayuda desde el login. Todo
 *  lo que viene del formulario es texto de un desconocido: se escapa. */
export function correoSolicitudAyuda(
  para: string,
  s: { nombre: string; email: string; mensaje: string | null; cuenta: string },
) {
  const mensaje = s.mensaje
    ? `<p style="margin-bottom:6px"><strong>Mensaje:</strong></p>
       <p style="background:#FBF5F8;border-left:3px solid #D6336C;padding:10px 14px;margin:0 0 16px;white-space:pre-wrap">${escapar(s.mensaje)}</p>`
    : "";
  return enviar(
    para,
    `Solicitud de ayuda · ${s.email}`,
    plantilla(
      "Alguien pidió ayuda",
      `<p>Llegó una solicitud de ayuda desde la pantalla de inicio de sesión.</p>
       <p><strong>Nombre:</strong> ${escapar(s.nombre)}<br><strong>Correo:</strong> ${escapar(s.email)}<br><strong>Cuenta:</strong> ${escapar(s.cuenta)}</p>
       ${mensaje}
       <p>Desde el panel puedes reenviar el enlace de confirmación o activar la cuenta a mano.</p>`,
      { texto: "Ver solicitudes", url: `${BASE}/admin/ayuda` },
    ),
  );
}
