import { sesionActual } from "@/lib/sesion";
import { confirmadasConLogistica } from "@/lib/logistica";
import { registrar } from "@/lib/bitacora";
import { fecha, fechaHora } from "@/lib/fechas";
import { MODOS_LLEGADA } from "@/lib/constantes";

function celda(v: unknown) {
  const s = v == null ? "" : String(v);
  const seguro = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${seguro.replace(/"/g, '""')}"`;
}

const COLUMNAS = [
  "Folio",
  "Nombre",
  "Correo",
  "Teléfono",
  "CURP",
  "Fecha de nacimiento",
  "Universidad",
  "Ciudad de origen",
  "Modo de llegada",
  "Llegada estimada al punto",
  "Vuelo",
  "Aerolínea",
  "Número de vuelo",
  "Aeropuerto",
  "Aterrizaje",
  "INE frente",
  "INE reverso",
  "Completa",
  "Faltantes",
  "Comentarios",
];

/** Lista de traslados y seguro de viaje. Solo admin: lleva CURP, fecha de
 *  nacimiento y teléfono, que es lo que pide la aseguradora. La INE no va en
 *  el CSV; se abre desde el panel, con registro en bitácora. */
export async function GET() {
  const usuario = await sesionActual();
  if (!usuario || usuario.rol !== "admin") return new Response("Sin permiso", { status: 403 });

  const filas = await confirmadasConLogistica();
  const lineas = [
    COLUMNAS.map(celda).join(","),
    ...filas.map((f) => {
      const l = f.logistica;
      const lado = (x: "anverso" | "reverso") => (l?.identificacion.some((a) => a.lado === x) ? "Sí" : "No");
      return [
        f.folio,
        f.nombre,
        f.email,
        f.telefono,
        f.curp,
        f.fechaNacimiento ? fecha(f.fechaNacimiento, "dd/MM/yyyy") : "",
        f.universidad,
        f.ciudadOrigen,
        l?.modoLlegada ? MODOS_LLEGADA[l.modoLlegada] : "",
        l?.llegadaPunto ? fechaHora(l.llegadaPunto) : "",
        l?.llegaEnVuelo ? "Sí" : l?.modoLlegada ? "No" : "",
        l?.aerolinea,
        l?.numeroVuelo,
        l?.aeropuerto,
        l?.llegadaVuelo ? fechaHora(l.llegadaVuelo) : "",
        lado("anverso"),
        lado("reverso"),
        f.completa ? "Sí" : "No",
        f.faltantes.join(" | "),
        l?.comentarios,
      ]
        .map(celda)
        .join(",");
    }),
  ];

  await registrar({
    accion: "logistica.exportada",
    actorId: usuario.id,
    entidad: "Edicion",
    detalle: { filas: filas.length },
  });

  return new Response("﻿" + lineas.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="llegadas-seguro-anuies4mx.csv"',
      "Cache-Control": "no-store",
    },
  });
}
