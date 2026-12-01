"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { exigeRol } from "@/lib/sesion";
import { edicionActual, resultadosPublicados } from "@/lib/edicion";
import { correoConfigurado, correoSolicitudLogistica } from "@/lib/correo";
import { pendientesDeLogistica } from "@/lib/logistica";
import { LOGISTICA_FECHA_LIMITE, TAMANO_LOTE, nombreDePila } from "@/lib/constantes";
import { registrar } from "@/lib/bitacora";

type Resultado = { ok?: boolean; error?: string; resumen?: string };

const ACCION_ENVIO = "logistica.solicitud.envio";
const ACCION_PRUEBA = "logistica.solicitud.prueba";

/** Se pide la logística entre la publicación de resultados y el inicio del
 *  evento. Después ya no tiene caso. */
async function ventanaValida() {
  const edicion = await edicionActual();
  if (!resultadosPublicados(edicion)) return { edicion, error: "Los resultados aún no se publican." };
  if (new Date() > edicion.eventoInicia) return { edicion, error: "El evento ya empezó." };
  return { edicion, error: null };
}

export async function enviarPruebaLogistica(correo: string): Promise<Resultado> {
  let actor;
  try {
    actor = await exigeRol("admin");
  } catch {
    return { error: "Sin permiso." };
  }
  const para = z.string().trim().toLowerCase().email().safeParse(correo);
  if (!para.success) return { error: "Escribe un correo válido para la prueba." };
  if (!correoConfigurado()) return { error: "Falta EMAIL_USER / EMAIL_PASS en el servidor." };

  const edicion = await edicionActual();
  const ok = await correoSolicitudLogistica(para.data, {
    nombre: nombreDePila(actor.nombre),
    limite: LOGISTICA_FECHA_LIMITE,
    eventoInicia: edicion.eventoInicia,
    eventoTermina: edicion.eventoTermina,
    faltantes: null,
    prueba: true,
  });

  await registrar({
    accion: ACCION_PRUEBA,
    actorId: actor.id,
    entidad: "Edicion",
    entidadId: edicion.clave,
    detalle: { para: para.data, ok },
  });
  revalidatePath("/admin/logistica");
  return ok
    ? { ok: true, resumen: `Prueba enviada a ${para.data}. Revisa también la carpeta de spam.` }
    : { error: `No se pudo enviar la prueba a ${para.data}. Revisa la consola del servidor.` };
}

export async function iniciarEnvioLogistica(): Promise<Resultado & { envioId?: string; ids?: string[] }> {
  let actor;
  try {
    actor = await exigeRol("admin");
  } catch {
    return { error: "Sin permiso." };
  }
  if (!correoConfigurado()) return { error: "Falta EMAIL_USER / EMAIL_PASS en el servidor." };
  const { edicion, error } = await ventanaValida();
  if (error) return { error };

  const pendientes = await pendientesDeLogistica();
  if (pendientes.length === 0) return { error: "Todas las confirmadas ya completaron su logística." };

  const log = await db.auditLog.create({
    data: {
      accion: ACCION_ENVIO,
      actorId: actor.id,
      entidad: "Edicion",
      entidadId: edicion.clave,
      detalle: { total: pendientes.length, enviados: 0, fallidos: [], omitidos: 0 },
    },
  });
  return { ok: true, envioId: log.id, ids: pendientes.map((p) => p.userId) };
}

type Detalle = { total: number; enviados: number; fallidos: string[]; omitidos: number };

export async function enviarLoteLogistica(
  envioId: string,
  ids: string[],
): Promise<Resultado & { enviados?: number; fallidos?: string[]; omitidos?: number }> {
  try {
    await exigeRol("admin");
  } catch {
    return { error: "Sin permiso." };
  }
  if (ids.length === 0 || ids.length > TAMANO_LOTE) return { error: "Lote inválido." };

  const log = await db.auditLog.findUnique({ where: { id: envioId } });
  if (!log || log.accion !== ACCION_ENVIO) return { error: "Envío desconocido." };

  const { edicion, error } = await ventanaValida();
  if (error) return { error: `${error} Se detuvo el envío.` };

  // Quien completó todo desde que empezó el envío ya no lo recibe.
  const pendientes = await pendientesDeLogistica(ids);
  const omitidos = ids.length - pendientes.length;

  let enviados = 0;
  const fallidos: string[] = [];
  for (const p of pendientes) {
    const ok = await correoSolicitudLogistica(p.email, {
      nombre: p.nombrePila,
      limite: LOGISTICA_FECHA_LIMITE,
      eventoInicia: edicion.eventoInicia,
      eventoTermina: edicion.eventoTermina,
      faltantes: p.faltantes,
    });
    if (ok) enviados++;
    else fallidos.push(p.email);
  }

  const previo = log.detalle as Detalle;
  await db.auditLog.update({
    where: { id: envioId },
    data: {
      detalle: {
        total: previo.total,
        enviados: previo.enviados + enviados,
        fallidos: [...previo.fallidos, ...fallidos],
        omitidos: previo.omitidos + omitidos,
      },
    },
  });
  return { ok: true, enviados, fallidos, omitidos };
}
