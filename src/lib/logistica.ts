import type { Logistica } from "@prisma/client";
import { db } from "./db";
import { nombreDePila } from "./constantes";

/** Lo que falta para dar por completa la logística de una confirmada.
 *  Una sola función para que la pantalla de la aplicante, el panel y el
 *  envío del correo apliquen exactamente la misma regla. */
export function faltantesLogistica(l: Logistica | null | undefined): string[] {
  const f: string[] = [];
  if (!l?.modoLlegada) f.push("Cómo llegas (directo a Valle de Bravo o transporte desde ANUIES CDMX)");
  if (!l?.llegadaPunto) f.push("Fecha y hora estimada de llegada");
  if (l?.llegaEnVuelo) {
    if (!l.aerolinea || !l.numeroVuelo || !l.aeropuerto || !l.llegadaVuelo) {
      f.push("Datos del vuelo (aerolínea, número, aeropuerto y hora de llegada)");
    }
  }
  const lados = new Set((l?.identificacion ?? []).map((a) => a.lado));
  if (!lados.has("anverso")) f.push("INE · frente");
  if (!lados.has("reverso")) f.push("INE · reverso");
  return f;
}

export type FilaLogistica = {
  appId: string;
  userId: string;
  folio: string;
  nombre: string;
  email: string;
  telefono: string | null;
  curp: string | null;
  fechaNacimiento: Date | null;
  universidad: string;
  ciudadOrigen: string | null;
  logistica: Logistica | null;
  faltantes: string[];
  completa: boolean;
};

/** Seleccionadas que confirmaron, con su logística. Solo las confirmadas:
 *  a una pendiente o a quien declinó no se le piden vuelo ni INE. */
export async function confirmadasConLogistica(soloUserIds?: string[]): Promise<FilaLogistica[]> {
  const apps = await db.application.findMany({
    where: {
      dictamen: "selected",
      ...(soloUserIds ? { userId: { in: soloUserIds } } : {}),
    },
    orderBy: { folio: "asc" },
    include: {
      user: { select: { nombre: true, email: true } },
      universidad: { select: { siglas: true } },
    },
  });

  return apps
    .filter((a) => a.confirmacion?.estado === "confirmada")
    .map((a) => {
      const faltantes = faltantesLogistica(a.logistica);
      return {
        appId: a.id,
        userId: a.userId,
        folio: a.folio,
        nombre: a.datos?.nombreCompleto?.trim() || a.user.nombre,
        email: a.user.email,
        telefono: a.datos?.telefono ?? null,
        curp: a.datos?.curp ?? null,
        fechaNacimiento: a.datos?.fechaNacimiento ?? null,
        universidad: a.universidad?.siglas ?? a.academicos?.universidad ?? "—",
        ciudadOrigen: a.confirmacion?.ciudadOrigen ?? null,
        logistica: a.logistica ?? null,
        faltantes,
        completa: faltantes.length === 0,
      };
    });
}

/** Destinatarias del correo: confirmadas a las que aún les falta algo.
 *  `soloUserIds` acota a un lote y se revalida en cada lote: quien completó
 *  entre el inicio del envío y ese momento ya no recibe el correo. */
export async function pendientesDeLogistica(soloUserIds?: string[]) {
  const filas = await confirmadasConLogistica(soloUserIds);
  return filas
    .filter((f) => !f.completa)
    .map((f) => ({ ...f, nombrePila: nombreDePila(f.nombre) }));
}
