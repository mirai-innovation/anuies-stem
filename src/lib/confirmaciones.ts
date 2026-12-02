import { db } from "./db";
import { nombreDePila } from "./constantes";

export type EstadoConf = "confirmada" | "pendiente" | "declinada";

export type FilaConfirmacion = {
  appId: string;
  userId: string;
  folio: string;
  nombre: string;
  email: string;
  universidad: string;
  estado: EstadoConf;
  respondidoEn: Date | null;
  ciudadOrigen: string | null;
  tallaPlayera: string | null;
  requerimientosAlimentarios: string | null;
  contactoEmergencia: string | null;
  /** El último movimiento lo hizo la administración. */
  porAdmin: boolean;
  /** Entró a la lista desde el panel (no traía dictamen de seleccionada). */
  agregada: boolean;
};

/** Todas las aplicantes con dictamen de seleccionada y su respuesta.
 *
 *  Sin registro de confirmación cuenta como pendiente: es el caso de quien
 *  todavía no entra a la pantalla de confirmación. El filtro de estado se hace
 *  aquí y no en la consulta porque en Mongo un subdocumento ausente y uno con
 *  estado "pendiente" son dos casos distintos para Prisma. */
export async function seleccionadas(soloUserIds?: string[]): Promise<FilaConfirmacion[]> {
  const apps = await db.application.findMany({
    where: {
      dictamen: "selected",
      ...(soloUserIds ? { userId: { in: soloUserIds } } : {}),
    },
    orderBy: { folio: "asc" },
    include: {
      user: { select: { id: true, nombre: true, email: true } },
      universidad: { select: { siglas: true } },
    },
  });

  return apps.map((a) => ({
    appId: a.id,
    userId: a.userId,
    folio: a.folio,
    nombre: a.datos?.nombreCompleto?.trim() || a.user.nombre,
    email: a.user.email,
    universidad: a.universidad?.siglas ?? a.academicos?.universidad ?? "—",
    estado: (a.confirmacion?.estado ?? "pendiente") as EstadoConf,
    respondidoEn: a.confirmacion?.respondidoEn ?? null,
    ciudadOrigen: a.confirmacion?.ciudadOrigen ?? null,
    tallaPlayera: a.confirmacion?.tallaPlayera ?? null,
    requerimientosAlimentarios: a.confirmacion?.requerimientosAlimentarios ?? null,
    contactoEmergencia: a.confirmacion?.contactoEmergencia ?? null,
    porAdmin: a.confirmacion?.porAdmin ?? false,
    agregada: a.confirmacion?.agregadaPorAdmin ?? false,
  }));
}

/** Quita acentos y mayúsculas para que "garcia" encuentre "García". */
export function normalizar(texto: string) {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

export type Candidata = {
  appId: string;
  folio: string;
  nombre: string;
  email: string;
  universidad: string;
  dictamen: string | null;
  puntaje: number | null;
};

/** Aplicaciones enviadas que hoy no están en la lista de seleccionadas y que
 *  la administración puede agregar. Se filtra en memoria: son unos cientos y
 *  así la búsqueda ignora acentos en nombre, folio y correo. */
export async function buscarCandidatas(q: string, limite = 10): Promise<Candidata[]> {
  const termino = normalizar(q);
  if (termino.length < 2) return [];

  const apps = await db.application.findMany({
    where: { estado: { not: "draft" }, NOT: { dictamen: "selected" } },
    orderBy: [{ puntajeComite: "desc" }, { folio: "asc" }],
    include: {
      user: { select: { nombre: true, email: true } },
      universidad: { select: { siglas: true } },
    },
  });

  return apps
    .filter((a) => {
      const nombre = a.datos?.nombreCompleto || a.user.nombre;
      return [nombre, a.user.nombre, a.folio, a.user.email].some((c) => normalizar(c).includes(termino));
    })
    .slice(0, limite)
    .map((a) => ({
      appId: a.id,
      folio: a.folio,
      nombre: a.datos?.nombreCompleto?.trim() || a.user.nombre,
      email: a.user.email,
      universidad: a.universidad?.siglas ?? a.academicos?.universidad ?? "—",
      dictamen: a.dictamen,
      puntaje: a.puntajeComite,
    }));
}

/** Quién recibe el recordatorio: seleccionadas que no han respondido.
 *  `soloUserIds` acota a un lote, que se vuelve a validar al enviarse porque
 *  alguien pudo confirmar o declinar entre el inicio del envío y ese momento. */
export async function pendientesDeConfirmar(soloUserIds?: string[]) {
  const filas = await seleccionadas(soloUserIds);
  return filas
    .filter((f) => f.estado === "pendiente")
    .map((f) => ({ ...f, nombrePila: nombreDePila(f.nombre) }));
}
