import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sesionActual } from "@/lib/sesion";
import { metadatos, urlDeLectura } from "@/lib/almacen";
import { registrar } from "@/lib/bitacora";

/** Copia de INE de la logística. `quien` es "mio" para la propia aplicante o
 *  el id de la aplicación para administración. El comité ANUIES no la ve: es
 *  un documento de identidad y solo hace falta para el seguro. Cada consulta
 *  de administración queda en bitácora. */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ quien: string; lado: string }> },
) {
  const { quien, lado } = await params;
  const usuario = await sesionActual();
  if (!usuario) return NextResponse.json({ error: "Sin permiso" }, { status: 403 });

  let app;
  if (quien === "mio") {
    if (usuario.rol !== "applicant") return NextResponse.json({ error: "Sin permiso" }, { status: 403 });
    app = await db.application.findUnique({ where: { userId: usuario.id } });
  } else {
    if (usuario.rol !== "admin") return NextResponse.json({ error: "Sin permiso" }, { status: 403 });
    if (!/^[a-f0-9]{24}$/i.test(quien)) return NextResponse.json({ error: "Id inválido" }, { status: 400 });
    app = await db.application.findUnique({ where: { id: quien } });
  }
  if (!app) return NextResponse.json({ error: "Aplicación no encontrada" }, { status: 404 });

  const archivo = app.logistica?.identificacion.find((a) => a.lado === lado);
  if (!archivo) return NextResponse.json({ error: "Archivo no encontrado" }, { status: 404 });

  try {
    await metadatos(archivo.blobPathname);
  } catch {
    return NextResponse.json({ error: "El archivo ya no está disponible en el almacenamiento." }, { status: 404 });
  }

  if (quien !== "mio") {
    await registrar({
      accion: "logistica.ine.consultada",
      actorId: usuario.id,
      entidad: "Application",
      entidadId: app.id,
      detalle: { folio: app.folio, lado },
    });
  }

  const url = await urlDeLectura(archivo.blobPathname, archivo.nombreOriginal);
  return NextResponse.redirect(url);
}
