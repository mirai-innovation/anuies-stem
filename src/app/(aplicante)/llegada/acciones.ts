"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fromZonedTime } from "date-fns-tz";
import type { LadoIdentificacion, Logistica } from "@prisma/client";
import { db } from "@/lib/db";
import { exigeRol } from "@/lib/sesion";
import { edicionActual, resultadosPublicados } from "@/lib/edicion";
import {
  MAX_IDENTIFICACION_BYTES,
  TIPOS_IDENTIFICACION,
  ZONA_HORARIA,
} from "@/lib/constantes";
import { almacenConfigurado, autorizacionDeSubida, borrar, llave, metadatos } from "@/lib/almacen";
import { faltantesLogistica } from "@/lib/logistica";
import { registrar } from "@/lib/bitacora";
import { pesoArchivo } from "@/lib/fechas";
import type { Autorizacion, ResultadoSubida } from "../aplicacion/subidas";

export type EstadoLogistica = { ok?: boolean; error?: string; errores?: Record<string, string> };

/** Solo la confirmada edita su logística, y hasta que termina el evento: un
 *  vuelo puede moverse el mismo día. Se comprueba aquí y no en la vista. */
async function aplicacionConLogistica() {
  const usuario = await exigeRol("applicant");
  const edicion = await edicionActual();
  if (!resultadosPublicados(edicion)) throw new Error("Los resultados aún no se publican.");
  if (new Date() > edicion.eventoTermina) throw new Error("El evento ya terminó.");

  const app = await db.application.findUnique({ where: { userId: usuario.id } });
  if (!app) throw new Error("No existe una aplicación para esta cuenta.");
  if (app.dictamen !== "selected" || app.confirmacion?.estado !== "confirmada") {
    throw new Error("Los datos de llegada son solo para quienes confirmaron su participación.");
  }
  return { usuario, app, edicion };
}

/** Fija completadaEn la primera vez que todo queda entregado y lo conserva
 *  después; si más tarde falta algo (p. ej. cambió a vuelo), se limpia. */
function conSello(l: Logistica): Logistica {
  const completa = faltantesLogistica(l).length === 0;
  return {
    ...l,
    actualizadoEn: new Date(),
    completadaEn: completa ? (l.completadaEn ?? new Date()) : null,
  };
}

const VACIA: Logistica = {
  modoLlegada: null,
  llegadaPunto: null,
  llegaEnVuelo: false,
  aerolinea: null,
  numeroVuelo: null,
  aeropuerto: null,
  llegadaVuelo: null,
  comentarios: null,
  identificacion: [],
  actualizadoEn: null,
  completadaEn: null,
};

/** "2026-12-13T08:30" del input datetime-local, leído en hora del centro de
 *  México: es la hora que la aplicante ve en su boleto o calcula, no la del
 *  servidor ni la del navegador. */
function fechaLocal(v: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return null;
  const d = fromZonedTime(v, ZONA_HORARIA);
  return Number.isNaN(d.getTime()) ? null : d;
}

const Esquema = z.object({
  modoLlegada: z.enum(["directo_valle", "transporte_cdmx", ""]),
  llegadaPunto: z.string().trim(),
  llegaEnVuelo: z.string().optional(),
  aerolinea: z.string().trim().max(60),
  numeroVuelo: z.string().trim().max(12),
  aeropuerto: z.string().trim().max(80),
  llegadaVuelo: z.string().trim(),
  comentarios: z.string().trim().max(400),
});

export async function guardarLogistica(
  _previo: EstadoLogistica,
  datos: FormData,
): Promise<EstadoLogistica> {
  let ctx;
  try {
    ctx = await aplicacionConLogistica();
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No se pudo guardar." };
  }

  const parseo = Esquema.safeParse({
    modoLlegada: datos.get("modoLlegada") ?? "",
    llegadaPunto: datos.get("llegadaPunto") ?? "",
    llegaEnVuelo: datos.get("llegaEnVuelo") ?? undefined,
    aerolinea: datos.get("aerolinea") ?? "",
    numeroVuelo: datos.get("numeroVuelo") ?? "",
    aeropuerto: datos.get("aeropuerto") ?? "",
    llegadaVuelo: datos.get("llegadaVuelo") ?? "",
    comentarios: datos.get("comentarios") ?? "",
  });
  if (!parseo.success) return { error: "Revisa los datos capturados." };
  const d = parseo.data;
  const vuelo = d.llegaEnVuelo === "si";

  const errores: Record<string, string> = {};
  if (!d.modoLlegada) errores.modoLlegada = "Elige cómo vas a llegar.";
  const llegadaPunto = fechaLocal(d.llegadaPunto);
  if (!llegadaPunto) errores.llegadaPunto = "Indica fecha y hora estimada de llegada.";

  let llegadaVuelo: Date | null = null;
  if (vuelo) {
    if (!d.aerolinea) errores.aerolinea = "Indica la aerolínea.";
    if (!d.numeroVuelo) errores.numeroVuelo = "Indica el número de vuelo.";
    if (!d.aeropuerto) errores.aeropuerto = "Indica el aeropuerto de llegada.";
    llegadaVuelo = fechaLocal(d.llegadaVuelo);
    if (!llegadaVuelo) errores.llegadaVuelo = "Indica fecha y hora de aterrizaje.";
  }

  // Rango razonable: de una semana antes del evento a su último día. Atrapa
  // el error típico de capturar el año o el mes equivocado.
  const desde = new Date(ctx.edicion.eventoInicia.getTime() - 7 * 86_400_000);
  const hasta = ctx.edicion.eventoTermina;
  for (const [campo, f] of [
    ["llegadaPunto", llegadaPunto],
    ["llegadaVuelo", llegadaVuelo],
  ] as const) {
    if (f && (f < desde || f > hasta) && !errores[campo]) {
      errores[campo] = "La fecha no coincide con las fechas del evento. Revísala.";
    }
  }
  if (llegadaVuelo && llegadaPunto && llegadaPunto < llegadaVuelo && !errores.llegadaPunto) {
    errores.llegadaPunto = "Tu llegada al punto de encuentro no puede ser antes de que aterrice tu vuelo.";
  }
  if (Object.keys(errores).length) return { errores };

  const previa = ctx.app.logistica ?? VACIA;
  const logistica = conSello({
    ...previa,
    modoLlegada: d.modoLlegada as "directo_valle" | "transporte_cdmx",
    llegadaPunto,
    llegaEnVuelo: vuelo,
    aerolinea: vuelo ? d.aerolinea : null,
    numeroVuelo: vuelo ? d.numeroVuelo.toUpperCase().replace(/\s+/g, "") : null,
    aeropuerto: vuelo ? d.aeropuerto : null,
    llegadaVuelo: vuelo ? llegadaVuelo : null,
    comentarios: d.comentarios || null,
  });

  await db.application.update({ where: { id: ctx.app.id }, data: { logistica } });
  await registrar({
    accion: "logistica.guardada",
    actorId: ctx.usuario.id,
    entidad: "Application",
    entidadId: ctx.app.id,
    detalle: { folio: ctx.app.folio, modo: logistica.modoLlegada, vuelo, completa: Boolean(logistica.completadaEn) },
  });

  revalidatePath("/llegada");
  return { ok: true };
}

// ---------------------------------------------------------------- INE

/** Misma mecánica que los documentos de la aplicación (POST firmado a S3 y
 *  verificación del objeto ya subido), con reglas propias: imagen o PDF. */
export async function autorizarSubidaINE(datos: {
  nombreArchivo: string;
  contentType: string;
  tamanoBytes: number;
}): Promise<Autorizacion> {
  try {
    if (!almacenConfigurado()) return { error: "El almacenamiento no está configurado en el servidor." };
    const { app } = await aplicacionConLogistica();

    const tipo = datos.contentType.split(";")[0].trim();
    if (!TIPOS_IDENTIFICACION.includes(tipo)) {
      return { error: "Sube una foto (JPG o PNG) o un PDF de tu INE." };
    }
    if (datos.tamanoBytes > MAX_IDENTIFICACION_BYTES) {
      return {
        error: `El archivo pesa ${pesoArchivo(datos.tamanoBytes)} y el máximo es ${pesoArchivo(MAX_IDENTIFICACION_BYTES)}.`,
      };
    }
    if (datos.tamanoBytes < 10 * 1024) {
      return { error: "El archivo es demasiado pequeño para leerse. Toma la foto con más resolución." };
    }

    const key = llave(app.folio, "logistica", `ine-${datos.nombreArchivo}`);
    const { url, fields } = await autorizacionDeSubida(key, tipo, MAX_IDENTIFICACION_BYTES, 10 * 1024);
    return { url, campos: fields, key };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No se pudo autorizar la subida." };
  }
}

export async function confirmarINE(
  lado: LadoIdentificacion,
  key: string,
  nombreOriginal: string,
): Promise<ResultadoSubida> {
  try {
    const { usuario, app } = await aplicacionConLogistica();
    if (lado !== "anverso" && lado !== "reverso") return { error: "Lado desconocido." };
    // La llave debe ser una que este servidor emitió para esta aplicación.
    if (!key.includes(`/${app.folio}/logistica/`)) return { error: "Archivo inválido." };

    const meta = await metadatos(key);
    const tipo = meta.contentType.split(";")[0].trim();
    if (!TIPOS_IDENTIFICACION.includes(tipo) || meta.tamanoBytes > MAX_IDENTIFICACION_BYTES) {
      await borrar(key);
      return { error: "El archivo que llegó no es una imagen o PDF válido." };
    }

    const previa = app.logistica ?? VACIA;
    const anterior = previa.identificacion.find((a) => a.lado === lado);
    if (anterior && anterior.blobPathname !== key) await borrar(anterior.blobPathname).catch(() => {});

    const logistica = conSello({
      ...previa,
      identificacion: [
        ...previa.identificacion.filter((a) => a.lado !== lado),
        {
          lado,
          blobPathname: key,
          nombreOriginal,
          tamanoBytes: meta.tamanoBytes,
          contentType: tipo,
          subidoEn: new Date(),
        },
      ],
    });

    await db.application.update({ where: { id: app.id }, data: { logistica } });
    await registrar({
      accion: "logistica.ine.subida",
      actorId: usuario.id,
      entidad: "Application",
      entidadId: app.id,
      detalle: { folio: app.folio, lado },
    });

    revalidatePath("/llegada");
    return { ok: true };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No se pudo registrar el archivo." };
  }
}
