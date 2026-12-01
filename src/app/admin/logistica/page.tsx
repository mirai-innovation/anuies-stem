import { requiereRol } from "@/lib/sesion";
import { db } from "@/lib/db";
import { edicionActual, resultadosPublicados } from "@/lib/edicion";
import { correoConfigurado, solicitudLogistica } from "@/lib/correo";
import { confirmadasConLogistica } from "@/lib/logistica";
import { LOGISTICA_FECHA_LIMITE, MODOS_LLEGADA, SEDE_ANUIES_CDMX, nombreDePila } from "@/lib/constantes";
import { fecha, fechaCorta, fechaHora } from "@/lib/fechas";
import { Etiqueta, Tarjeta, Titulo, Vacio } from "@/components/ui";
import { GestorLogistica } from "./gestor";

export const metadata = { title: "Llegadas y seguro · Administración ANUIES4MX" };

type Detalle = { total?: number; enviados?: number; fallidos?: string[]; omitidos?: number; para?: string; ok?: boolean };

export default async function Logistica() {
  const actor = await requiereRol("admin");
  const edicion = await edicionActual();
  const filas = await confirmadasConLogistica();
  const pendientes = filas.filter((f) => !f.completa);

  const previa = solicitudLogistica({
    nombre: pendientes[0] ? nombreDePila(pendientes[0].nombre) : "Ana Sofía",
    limite: LOGISTICA_FECHA_LIMITE,
    eventoInicia: edicion.eventoInicia,
    eventoTermina: edicion.eventoTermina,
    faltantes: pendientes[0]?.faltantes ?? null,
  });

  const historial = await db.auditLog.findMany({
    where: { accion: { in: ["logistica.solicitud.envio", "logistica.solicitud.prueba"] } },
    orderBy: { creadoEn: "desc" },
    take: 15,
    include: { actor: { select: { nombre: true } } },
  });
  const ultimo = historial.find((h) => h.accion === "logistica.solicitud.envio");

  return (
    <div className="max-w-[1140px] px-8 pb-16 pt-10">
      <Etiqueta className="tracking-[0.14em]">
        Confirmadas · Fecha límite {fechaCorta(LOGISTICA_FECHA_LIMITE)} · Evento {fechaCorta(edicion.eventoInicia)}
      </Etiqueta>
      <Titulo className="mb-6 mt-1.5 text-[40px]">Llegadas y seguro</Titulo>

      {!SEDE_ANUIES_CDMX.salida && (
        <p className="mb-6 border border-dashed border-rosa bg-superficie p-3 font-mono text-[11px] text-rosa-oscuro">
          Falta la hora de salida del transporte desde ANUIES CDMX (variable TRANSPORTE_CDMX_SALIDA). Mientras falte, el
          correo dice que se confirmará después.
        </p>
      )}

      {!resultadosPublicados(edicion) || filas.length === 0 ? (
        <Vacio
          titulo="Todavía no hay confirmadas"
          detalle="Esta sección se llena cuando las seleccionadas confirman su participación."
        />
      ) : (
        <GestorLogistica
          correoActor={actor.email}
          configurado={correoConfigurado()}
          abierta={new Date() <= edicion.eventoInicia}
          limite={fecha(LOGISTICA_FECHA_LIMITE, "d MMM · HH:mm")}
          ultimoEnvio={ultimo ? fechaHora(ultimo.creadoEn) : null}
          previa={previa}
          filas={filas.map((f) => {
            const l = f.logistica;
            const ine = (x: "anverso" | "reverso") => Boolean(l?.identificacion.some((a) => a.lado === x));
            return {
              appId: f.appId,
              folio: f.folio,
              nombre: f.nombre,
              email: f.email,
              ciudad: f.ciudadOrigen,
              modo: l?.modoLlegada ?? null,
              modoTexto: l?.modoLlegada ? MODOS_LLEGADA[l.modoLlegada] : null,
              llegada: l?.llegadaPunto ? fechaHora(l.llegadaPunto) : null,
              vuelo: l?.llegaEnVuelo
                ? `${l.aerolinea ?? ""} ${l.numeroVuelo ?? ""} · ${l.aeropuerto ?? ""}`.trim()
                : null,
              aterrizaje: l?.llegadaVuelo ? fechaHora(l.llegadaVuelo) : null,
              ineAnverso: ine("anverso"),
              ineReverso: ine("reverso"),
              comentarios: l?.comentarios ?? null,
              faltantes: f.faltantes,
              completa: f.completa,
            };
          })}
        />
      )}

      <Tarjeta className="mt-6">
        <Etiqueta className="mb-4">Historial de solicitudes</Etiqueta>
        {historial.length === 0 ? (
          <p className="text-[13px] text-gris">Todavía no se ha enviado ninguna solicitud de datos de llegada.</p>
        ) : (
          <table className="w-full border-collapse text-[13px]">
            <tbody>
              {historial.map((h) => {
                const d = (h.detalle ?? {}) as Detalle;
                const prueba = h.accion === "logistica.solicitud.prueba";
                return (
                  <tr key={h.id} className="border-b border-linea align-top">
                    <td className="px-4 py-3 font-mono text-[11px] text-gris">{fechaHora(h.creadoEn)}</td>
                    <td className="px-4 py-3">{prueba ? "Prueba" : "Envío a incompletas"}</td>
                    <td className="px-4 py-3 text-gris">{h.actor?.nombre ?? "—"}</td>
                    <td className="px-4 py-3 font-mono text-[11.5px]">
                      {prueba
                        ? `${d.ok ? "Enviada" : "Falló"} · ${d.para}`
                        : `${d.enviados ?? 0} de ${d.total ?? 0} enviados${d.omitidos ? ` · ${d.omitidos} ya habían completado` : ""}${d.fallidos?.length ? ` · Fallaron: ${d.fallidos.join(", ")}` : ""}`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Tarjeta>
    </div>
  );
}
