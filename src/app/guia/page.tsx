import { requiereRol } from "@/lib/sesion";
import { edicionActual, resultadosPublicados } from "@/lib/edicion";
import { fecha, fechaCorta } from "@/lib/fechas";
import {
  CONTACTO_COORDINACION,
  LOGISTICA_FECHA_LIMITE,
  SEDE_ANUIES_CDMX,
  SEDE_VALLE_BRAVO,
} from "@/lib/constantes";
import { Aviso, BotonEnlace, Etiqueta, Tarjeta, Titulo } from "@/components/ui";
import { aplicacionDe } from "@/app/(aplicante)/aplicacion-actual";

export const metadata = { title: "Guía para participantes · Reto ANUIES4MX 2026" };

/** Guía práctica para las seleccionadas: transporte, clima, qué llevar y
 *  recomendaciones. Los horarios, sedes y contacto salen de las mismas
 *  constantes que usa el correo, para que nunca digan cosas distintas. */

const CLIMA = [
  { momento: "Mañana temprano (7–9 h)", temp: "6–10 °C", ropa: "Suéter o chamarra, pantalón largo" },
  { momento: "Mediodía y tarde", temp: "18–21 °C, sol fuerte", ropa: "Playera o blusa ligera, lentes de sol, bloqueador" },
  { momento: "Noche", temp: "8–12 °C, baja rápido", ropa: "Chamarra abrigadora, calcetines gruesos" },
];

const ROPA = [
  "Chamarra abrigadora y un suéter o sudadera para capas",
  "5–6 cambios de ropa casual y cómoda (pantalones largos; el programa es práctico y de taller)",
  "Un atuendo semiformal para la presentación final de proyectos (Demo Day)",
  "Calzado cómodo y cerrado para caminar; el Centro está en zona de pendientes",
  "Pijama abrigadora y calcetines gruesos",
  "Gorra o sombrero para el sol de mediodía",
  "Una chamarra ligera impermeable por si llueve (poco probable, pero posible)",
];

const LLEVAR: { grupo: string; items: string[] }[] = [
  {
    grupo: "Documentos",
    items: [
      "INE original (además de la copia que subiste a la plataforma)",
      "Credencial de tu universidad",
      "Tarjeta de tu seguro médico o carnet IMSS/ISSSTE, si tienes",
      "Pase de abordar o boleto, si viajas en avión o autobús",
    ],
  },
  {
    grupo: "Tecnología (para el reto)",
    items: [
      "Laptop con cargador; es la herramienta principal de los talleres",
      "Celular y cargador",
      "Batería externa (power bank)",
      "Audífonos",
      "Extensión o multicontacto pequeño, si tienes",
    ],
  },
  {
    grupo: "Artículos personales",
    items: [
      "Artículos de higiene personal y toalla de mano",
      "Bloqueador solar, bálsamo para labios y crema humectante (el aire es seco)",
      "Termo o botella reutilizable para agua",
      "Cuaderno y pluma",
      "Algo de efectivo para gastos personales",
    ],
  },
  {
    grupo: "Salud",
    items: [
      "Tus medicamentos de uso habitual, con receta si aplica, para toda la semana",
      "Lentes o lentes de contacto de repuesto",
      "Si tienes alergias o requerimientos alimentarios, confirma que los registraste en la plataforma",
    ],
  },
];

function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <Tarjeta>
      <Etiqueta className="mb-4 text-rosa">{titulo}</Etiqueta>
      <div className="grid gap-3 text-[14px] leading-relaxed text-tinta">{children}</div>
    </Tarjeta>
  );
}

function Lista({ items }: { items: string[] }) {
  return (
    <ul className="list-disc pl-5 marker:text-rosa">
      {items.map((i) => (
        <li key={i} className="mb-1">
          {i}
        </li>
      ))}
    </ul>
  );
}

export default async function Guia() {
  const usuario = await requiereRol("applicant", "admin");
  const edicion = await edicionActual();
  const esAdmin = usuario.rol === "admin";
  // Solo para la aplicante: aplicacionDe crea un borrador si no existe, y
  // administración no debe tener uno.
  const app = esAdmin ? null : await aplicacionDe(usuario.id);

  const encabezado = (
    <>
      <Etiqueta className="tracking-[0.14em]">
        {SEDE_VALLE_BRAVO} · {fechaCorta(edicion.eventoInicia)} — {fechaCorta(edicion.eventoTermina)}
      </Etiqueta>
      <Titulo className="mb-4 mt-1.5 text-[40px]">Guía para participantes</Titulo>
    </>
  );

  if (!esAdmin && (!app || !resultadosPublicados(edicion) || app.dictamen !== "selected")) {
    return (
      <div className="max-w-[1000px] px-8 pb-16 pt-10">
        {encabezado}
        <Tarjeta>
          <p className="max-w-[62ch] text-sm leading-relaxed text-gris">
            Esta guía es para las aplicantes seleccionadas para el programa presencial.
          </p>
        </Tarjeta>
      </div>
    );
  }

  const evento = `del ${fecha(edicion.eventoInicia, "EEEE d")} al ${fecha(edicion.eventoTermina, "EEEE d 'de' MMMM")}`;
  const tel = CONTACTO_COORDINACION.telefono.replace(/\s+/g, "");
  const confirmada = app?.confirmacion?.estado === "confirmada";

  return (
    <div className="max-w-[1000px] px-8 pb-16 pt-10">
      {encabezado}
      {esAdmin && (
        <div className="mb-6">
          <Aviso tono="info">
            Vista de administración: así ven la guía las seleccionadas. El botón de acción de cada una depende de si ya
            confirmó.
          </Aviso>
        </div>
      )}
      <p className="mb-6 max-w-[72ch] text-sm leading-relaxed text-gris text-pretty">
        ¡Felicidades! Te esperamos {evento} en el {SEDE_VALLE_BRAVO}. Aquí está lo que necesitas para llegar y
        aprovechar la semana.
      </p>

      <div className="grid gap-6">
        <Seccion titulo="Datos clave">
          <table className="w-full border-collapse text-[13.5px]">
            <tbody>
              {[
                ["Fechas", evento],
                ["Sede", `${SEDE_VALLE_BRAVO}, Boulevard Juan Herrera y Piña, zona El Calvario, Valle de Bravo, Edo. de México, C.P. 51200`],
                ["Qué cubre la beca", "Participación en el programa, hospedaje y alimentación en la sede"],
                ["Transporte de ida", `${SEDE_ANUIES_CDMX.salida}, desde ${SEDE_ANUIES_CDMX.nombre} (Tenayuca 200, CDMX)`],
                ["Transporte de regreso", `${SEDE_ANUIES_CDMX.regreso}, de Valle de Bravo a ${SEDE_ANUIES_CDMX.nombre}`],
                ["Datos de llegada e INE", `Antes del ${fecha(LOGISTICA_FECHA_LIMITE, "EEEE d 'de' MMMM, HH:mm 'h'")}`],
              ].map(([k, v]) => (
                <tr key={k} className="border-b border-linea align-top last:border-b-0">
                  <th scope="row" className="w-[34%] py-2.5 pr-4 text-left font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-gris">
                    {k}
                  </th>
                  <td className="py-2.5">{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {esAdmin ? null : confirmada ? (
            <BotonEnlace href="/llegada" className="mt-2 justify-self-start">
              Capturar o revisar mis datos de llegada →
            </BotonEnlace>
          ) : (
            <BotonEnlace href="/confirmacion" className="mt-2 justify-self-start">
              Confirmar mi participación →
            </BotonEnlace>
          )}
        </Seccion>

        <Seccion titulo="Cómo llegar">
          <p>
            <strong>Opción A · Transporte ANUIES desde la Ciudad de México</strong> (recomendada si vienes de fuera).
            Sale el <strong>{SEDE_ANUIES_CDMX.salida}</strong> desde {SEDE_ANUIES_CDMX.direccion} (
            <a href={SEDE_ANUIES_CDMX.mapa} target="_blank" rel="noopener noreferrer">
              ver mapa ↗
            </a>
            ).
          </p>
          <Lista
            items={[
              "Llega a Tenayuca con al menos 30 minutos de anticipación.",
              "Desde el AICM, considera de 45 a 90 minutos de traslado a Tenayuca según el tráfico de domingo; desde el AIFA, bastante más.",
              "Si vuelas, elige un vuelo que aterrice antes del mediodía del domingo.",
              "Lleva tu equipaje contigo; el trayecto a Valle de Bravo toma entre 2.5 y 3 horas.",
            ]}
          />
          <p>
            <strong>Opción B · Llegas directo a Valle de Bravo por tu cuenta.</strong> Indica en la plataforma tu hora
            estimada de llegada a la sede.
          </p>
          <p>
            <strong>Regreso · Transporte ANUIES a la Ciudad de México.</strong> Sale el{" "}
            <strong>{SEDE_ANUIES_CDMX.regreso}</strong> de Valle de Bravo a las oficinas de ANUIES en Tenayuca.
            Considera llegar a la CDMX hacia las 17:00–18:00 h; si vuelas de regreso, elige un vuelo con margen.
          </p>
          <p>
            <strong>Tu INE (ambos lados)</strong> se usa únicamente para tramitar tu seguro de viaje; súbela en la
            plataforma junto con tus datos de llegada.
          </p>
        </Seccion>

        <Seccion titulo="Clima y ropa">
          <p>
            Diciembre en Valle de Bravo es seco y soleado de día, pero frío de noche: en promedio, máxima de 21 °C,
            mínima de 9 °C y muy pocos días con lluvia. Las madrugadas pueden bajar a 5 °C o menos. Vestirse en capas es
            la clave.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-[13px]">
              <thead>
                <tr className="bg-fondo">
                  {["Momento", "Temperatura aprox.", "Qué usar"].map((h) => (
                    <th key={h} scope="col" className="border-b border-linea px-3 py-2.5 text-left font-mono text-[9.5px] font-medium uppercase tracking-[0.1em] text-gris">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {CLIMA.map((c) => (
                  <tr key={c.momento} className="border-b border-linea align-top">
                    <td className="px-3 py-2.5">{c.momento}</td>
                    <td className="px-3 py-2.5 font-mono text-[12px]">{c.temp}</td>
                    <td className="px-3 py-2.5">{c.ropa}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="font-semibold">Ropa sugerida para 6 días</p>
          <Lista items={ROPA} />
        </Seccion>

        <Seccion titulo="Qué llevar">
          <div className="grid gap-5 sm:grid-cols-2">
            {LLEVAR.map((g) => (
              <div key={g.grupo}>
                <p className="mb-2 font-semibold">{g.grupo}</p>
                <ul className="grid gap-1.5">
                  {g.items.map((i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span aria-hidden className="mt-[5px] h-3 w-3 flex-none border border-linea-fuerte" />
                      <span>{i}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Seccion>

        <Seccion titulo="Recomendaciones">
          <p className="font-semibold">Antes de viajar</p>
          <Lista
            items={[
              "Captura tus datos de llegada y sube tu INE antes de la fecha límite.",
              "Comparte con tu familia el nombre y la dirección de la sede, y tu itinerario.",
              "Instala en tu laptop un navegador actualizado y revisa que tu cuenta de correo funcione; los talleres usan herramientas en línea.",
              "Piensa en el problema que propusiste en tu aplicación: será un buen punto de partida para el trabajo en equipo.",
            ]}
          />
          <p className="font-semibold">Durante el programa</p>
          <Lista
            items={[
              "El programa es residencial y de tiempo completo: asiste a todas las sesiones y respeta los horarios.",
              "Sigue el reglamento del Centro de Capacitación ANUIES, que aceptaste al confirmar.",
              "Trabajarás en equipos con compañeras de otras universidades: ven con disposición a colaborar y compartir.",
              "Mantén tus pertenencias de valor (laptop, celular) contigo o bajo llave.",
              "Hidrátate y usa bloqueador: la altitud de Valle de Bravo (cerca de 1,800 m) y el sol seco cansan más de lo que parece.",
              "No salgas de la sede sin avisar a la coordinación.",
            ]}
          />
          <p className="font-semibold">Al cierre</p>
          <Lista
            items={[
              "El último día es la presentación final de proyectos (Demo Day); lleva tu atuendo semiformal.",
              `El transporte de regreso a ANUIES CDMX sale el ${SEDE_ANUIES_CDMX.regreso}; ten tu equipaje listo desde la mañana.`,
            ]}
          />
        </Seccion>

        <Seccion titulo="Preguntas frecuentes y contacto">
          <p>
            <strong>¿Puedo cambiar mi vuelo o mi forma de llegar después de la fecha límite?</strong> Sí. Actualiza tus
            datos en la plataforma en cuanto cambien, para que ajustemos traslados y seguro.
          </p>
          <p>
            <strong>¿Qué pasa si llego tarde al transporte del domingo?</strong> Avisa de inmediato a la coordinación;
            tendrás que llegar a Valle de Bravo por tu cuenta.
          </p>
          <p>
            <strong>¿Por qué piden mi INE?</strong> Solo para tramitar tu seguro de viaje. Únicamente la coordinación del
            programa puede verla.
          </p>
          <p>
            <strong>¿Necesito llevar dinero?</strong> Hospedaje y alimentación están cubiertos; lleva algo para gastos
            personales y tu traslado hasta el punto de salida.
          </p>
          <p className="border-t border-linea pt-3">
            <strong>Contacto de la coordinación:</strong> {CONTACTO_COORDINACION.nombre} ·{" "}
            <a href={`tel:${tel}`}>{CONTACTO_COORDINACION.telefono}</a> ·{" "}
            <a href={CONTACTO_COORDINACION.whatsapp} target="_blank" rel="noopener noreferrer">
              WhatsApp
            </a>
          </p>
        </Seccion>
      </div>
    </div>
  );
}
