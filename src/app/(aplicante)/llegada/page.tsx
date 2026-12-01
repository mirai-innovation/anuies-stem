import { formatInTimeZone } from "date-fns-tz";
import { requiereRol } from "@/lib/sesion";
import { edicionActual, resultadosPublicados } from "@/lib/edicion";
import { fecha, fechaCorta, fechaHora } from "@/lib/fechas";
import {
  CONTACTO_COORDINACION,
  GUIA_PARTICIPANTES_URL,
  LADOS_INE,
  LOGISTICA_FECHA_LIMITE,
  SEDE_ANUIES_CDMX,
  SEDE_VALLE_BRAVO,
  ZONA_HORARIA,
} from "@/lib/constantes";
import { faltantesLogistica } from "@/lib/logistica";
import { Aviso, BotonEnlace, Etiqueta, Tarjeta, Titulo } from "@/components/ui";
import { aplicacionDe } from "../aplicacion-actual";
import { FormularioLlegada } from "./formulario";

export const metadata = { title: "Datos de llegada · Reto ANUIES4MX 2026" };

const local = (d: Date | null | undefined) =>
  d ? formatInTimeZone(d, ZONA_HORARIA, "yyyy-MM-dd'T'HH:mm") : "";

export default async function Llegada() {
  const usuario = await requiereRol("applicant");
  const edicion = await edicionActual();
  const app = await aplicacionDe(usuario.id);

  const envoltura = (contenido: React.ReactNode) => (
    <div className="max-w-[1000px] px-8 pb-16 pt-10">
      <Etiqueta className="tracking-[0.14em]">
        Logística · {SEDE_VALLE_BRAVO} · {fechaCorta(edicion.eventoInicia)} —{" "}
        {fechaCorta(edicion.eventoTermina)}
      </Etiqueta>
      <Titulo className="mb-4 mt-1.5 text-[40px]">Datos de llegada</Titulo>
      {contenido}
    </div>
  );

  const confirmada =
    app && resultadosPublicados(edicion) && app.dictamen === "selected" && app.confirmacion?.estado === "confirmada";

  if (!confirmada) {
    return envoltura(
      <Tarjeta>
        <p className="max-w-[62ch] text-sm leading-relaxed text-gris">
          Esta sección se habilita después de confirmar tu participación como seleccionada.
        </p>
        <BotonEnlace href="/confirmacion" variante="secundario" className="mt-5">
          Ir a confirmación
        </BotonEnlace>
      </Tarjeta>,
    );
  }

  const l = app.logistica;
  const faltantes = faltantesLogistica(l);
  const terminado = new Date() > edicion.eventoTermina;
  const ine = (lado: "anverso" | "reverso") => {
    const a = l?.identificacion.find((x) => x.lado === lado);
    return a ? { nombreOriginal: a.nombreOriginal, tamanoBytes: a.tamanoBytes, subidoEn: fechaHora(a.subidoEn) } : null;
  };

  return envoltura(
    <>
      <p className="mb-6 max-w-[72ch] text-sm leading-relaxed text-gris text-pretty">
        Con estos datos organizamos tu traslado y tramitamos tu seguro de viaje. Captúralos antes del{" "}
        <strong className="text-tinta">{fecha(LOGISTICA_FECHA_LIMITE, "d 'de' MMMM, HH:mm 'h'")}</strong>. Si
        después cambia tu vuelo u horario, actualízalo aquí mismo.
      </p>
      <p className="-mt-3 mb-6 max-w-[72ch] text-[13px] leading-relaxed text-gris">
        Dudas o imprevistos con tu traslado: {CONTACTO_COORDINACION.nombre} ·{" "}
        <a href={`tel:${CONTACTO_COORDINACION.telefono.replace(/\s+/g, "")}`}>{CONTACTO_COORDINACION.telefono}</a> ·{" "}
        <a href={CONTACTO_COORDINACION.whatsapp} target="_blank" rel="noopener noreferrer">
          WhatsApp
        </a>{" "}
        ·{" "}
        <a href={GUIA_PARTICIPANTES_URL} target="_blank" rel="noopener noreferrer">
          Guía para participantes: qué llevar y clima ↗
        </a>
      </p>

      {faltantes.length === 0 ? (
        <div className="mb-6">
          <Aviso tono="exito">
            Tu logística está completa
            {l?.completadaEn ? ` desde el ${fecha(l.completadaEn, "d 'de' MMMM, HH:mm")}` : ""}. Gracias.
          </Aviso>
        </div>
      ) : (
        <Tarjeta className="mb-6" tono="acento">
          <Etiqueta className="mb-2 text-rosa">Te falta</Etiqueta>
          <ul className="list-disc pl-5 text-[13px] leading-relaxed">
            {faltantes.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </Tarjeta>
      )}

      {terminado ? (
        <Aviso tono="info">El evento ya terminó; estos datos ya no se pueden editar.</Aviso>
      ) : (
        <FormularioLlegada
          inicial={{
            modoLlegada: l?.modoLlegada ?? "",
            llegadaPunto: local(l?.llegadaPunto),
            llegaEnVuelo: l?.llegaEnVuelo ?? false,
            aerolinea: l?.aerolinea ?? "",
            numeroVuelo: l?.numeroVuelo ?? "",
            aeropuerto: l?.aeropuerto ?? "",
            llegadaVuelo: local(l?.llegadaVuelo),
            comentarios: l?.comentarios ?? "",
          }}
          minimo={local(new Date(edicion.eventoInicia.getTime() - 7 * 86_400_000))}
          maximo={local(edicion.eventoTermina)}
          sedeCdmx={SEDE_ANUIES_CDMX}
          sedeValle={SEDE_VALLE_BRAVO}
          ine={[
            { lado: "anverso", nombre: `INE · ${LADOS_INE.anverso}`, subido: ine("anverso") },
            { lado: "reverso", nombre: `INE · ${LADOS_INE.reverso}`, subido: ine("reverso") },
          ]}
        />
      )}
    </>,
  );
}
