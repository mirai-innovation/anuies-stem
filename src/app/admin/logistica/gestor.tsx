"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Aviso, Barra, Boton, Campo, Chip, Entrada, Etiqueta, Tarjeta } from "@/components/ui";
import { TAMANO_LOTE } from "@/lib/constantes";
import { enviarLoteLogistica, enviarPruebaLogistica, iniciarEnvioLogistica } from "./acciones";

type Filtro = "todas" | "completas" | "incompletas" | "transporte" | "vuelo";
type Mensaje = { tono: "exito" | "error" | "info"; texto: string } | null;

type Fila = {
  appId: string;
  folio: string;
  nombre: string;
  email: string;
  ciudad: string | null;
  modo: "directo_valle" | "transporte_cdmx" | null;
  modoTexto: string | null;
  llegada: string | null;
  vuelo: string | null;
  aterrizaje: string | null;
  ineAnverso: boolean;
  ineReverso: boolean;
  comentarios: string | null;
  faltantes: string[];
  completa: boolean;
};

/** Seguimiento de llegadas e INE de las confirmadas, y solicitud por correo a
 *  las que les falta algo. Mismo protocolo que los demás envíos masivos:
 *  prueba exitosa primero, confirmación aparte y lotes con avance. */
export function GestorLogistica({
  correoActor,
  configurado,
  abierta,
  limite,
  ultimoEnvio,
  previa,
  filas,
}: {
  correoActor: string;
  configurado: boolean;
  abierta: boolean;
  limite: string;
  ultimoEnvio: string | null;
  previa: { asunto: string; html: string };
  filas: Fila[];
}) {
  const router = useRouter();
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [abierto, setAbierto] = useState<string | null>(null);

  const [correoPrueba, setCorreoPrueba] = useState(correoActor);
  const [probando, iniciarPrueba] = useTransition();
  const [pruebaOk, setPruebaOk] = useState(false);
  const [mensajePrueba, setMensajePrueba] = useState<Mensaje>(null);

  const [confirmando, setConfirmando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [avance, setAvance] = useState<{ hechos: number; total: number } | null>(null);
  const [mensajeEnvio, setMensajeEnvio] = useState<Mensaje>(null);
  const [terminado, setTerminado] = useState(false);

  const pred: Record<Filtro, (f: Fila) => boolean> = {
    todas: () => true,
    completas: (f) => f.completa,
    incompletas: (f) => !f.completa,
    transporte: (f) => f.modo === "transporte_cdmx",
    vuelo: (f) => Boolean(f.vuelo),
  };
  const conteo = Object.fromEntries(
    (Object.keys(pred) as Filtro[]).map((k) => [k, filas.filter(pred[k]).length]),
  ) as Record<Filtro, number>;
  const visibles = filas.filter(pred[filtro]);
  const incompletas = conteo.incompletas;
  const ineCompletas = filas.filter((f) => f.ineAnverso && f.ineReverso).length;

  function probar() {
    setMensajePrueba(null);
    iniciarPrueba(async () => {
      const r = await enviarPruebaLogistica(correoPrueba);
      if (r.ok) setPruebaOk(true);
      setMensajePrueba(r.error ? { tono: "error", texto: r.error } : { tono: "exito", texto: r.resumen ?? "Listo." });
      router.refresh();
    });
  }

  async function enviarTodas() {
    setConfirmando(false);
    setEnviando(true);
    setMensajeEnvio(null);

    const inicio = await iniciarEnvioLogistica();
    if (!inicio.ok || !inicio.envioId || !inicio.ids) {
      setMensajeEnvio({ tono: "error", texto: inicio.error ?? "No se pudo iniciar el envío." });
      setEnviando(false);
      return;
    }
    const ids = inicio.ids;
    let enviados = 0;
    let omitidos = 0;
    const fallidos: string[] = [];
    setAvance({ hechos: 0, total: ids.length });

    for (let i = 0; i < ids.length; i += TAMANO_LOTE) {
      const lote = ids.slice(i, i + TAMANO_LOTE);
      let r: Awaited<ReturnType<typeof enviarLoteLogistica>>;
      try {
        r = await enviarLoteLogistica(inicio.envioId, lote);
      } catch {
        r = { error: "Se perdió la conexión con el servidor." };
      }
      if (r.error) {
        setMensajeEnvio({
          tono: "error",
          texto: `${r.error} Se detuvo después de ${enviados} correos enviados; el historial muestra hasta dónde llegó.`,
        });
        setEnviando(false);
        router.refresh();
        return;
      }
      enviados += r.enviados ?? 0;
      omitidos += r.omitidos ?? 0;
      fallidos.push(...(r.fallidos ?? []));
      setAvance({ hechos: Math.min(i + TAMANO_LOTE, ids.length), total: ids.length });
    }

    setMensajeEnvio({
      tono: fallidos.length ? "error" : "exito",
      texto:
        `Listo: ${enviados} de ${ids.length} solicitudes enviadas.` +
        (omitidos ? ` ${omitidos} se omitieron porque ya completaron.` : "") +
        (fallidos.length ? ` Fallaron: ${fallidos.join(", ")}.` : ""),
    });
    setTerminado(true);
    setEnviando(false);
    router.refresh();
  }

  const bloqueo = terminado
    ? "Envío terminado. Recarga la página si necesitas mandar otro."
    : !configurado
      ? "Falta configurar EMAIL_USER y EMAIL_PASS en el servidor."
      : !abierta
        ? "El evento ya empezó."
        : incompletas === 0
          ? "Todas las confirmadas ya completaron su logística."
          : !pruebaOk
            ? "Manda primero una prueba exitosa para habilitar el envío."
            : null;

  return (
    <div className="grid gap-6">
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Completas", value: `${conteo.completas} / ${filas.length}`, note: `Fecha límite ${limite}` },
          { label: "INE recibidas", value: `${ineCompletas} / ${filas.length}`, note: "Ambos lados · seguro de viaje" },
          { label: "Transporte CDMX", value: String(conteo.transporte), note: "Salen de ANUIES Tenayuca" },
          { label: "Llegan en vuelo", value: String(conteo.vuelo), note: "Con datos de vuelo" },
        ].map((k) => (
          <Tarjeta key={k.label} className="p-5">
            <Etiqueta className="text-[9.5px]">{k.label}</Etiqueta>
            <div className="mt-2 font-titulo text-[28px] font-extrabold leading-none">{k.value}</div>
            <div className="mt-1 font-mono text-[10.5px] text-rosa">{k.note}</div>
          </Tarjeta>
        ))}
      </div>

      <Tarjeta>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap" role="tablist" aria-label="Filtrar">
            {(
              [
                ["todas", "Todas"],
                ["incompletas", "Incompletas"],
                ["completas", "Completas"],
                ["transporte", "Transporte CDMX"],
                ["vuelo", "En vuelo"],
              ] as const
            ).map(([v, label]) => (
              <button
                key={v}
                type="button"
                role="tab"
                aria-selected={filtro === v}
                onClick={() => setFiltro(v)}
                className={`cursor-pointer border px-3 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.08em] ${
                  filtro === v
                    ? "border-tinta bg-tinta text-tinta-clara"
                    : "border-linea-fuerte bg-superficie text-gris hover:text-tinta"
                }`}
              >
                {label} · {conteo[v]}
              </button>
            ))}
          </div>
          <a
            href="/admin/logistica/exportar"
            className="border border-linea-fuerte bg-superficie px-3 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.08em] text-tinta no-underline hover:border-rosa hover:text-rosa hover:no-underline"
          >
            Descargar CSV
          </a>
        </div>

        {visibles.length === 0 ? (
          <p className="py-6 text-center text-[13px] text-gris">No hay confirmadas en este filtro.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-[13px]">
              <thead>
                <tr className="bg-fondo">
                  {["Folio", "Nombre", "Llegada", "Vuelo", "INE", "Estado", ""].map((h) => (
                    <th
                      key={h || "detalle"}
                      scope="col"
                      className="border-b border-linea px-4 py-3 text-left font-mono text-[9.5px] font-medium uppercase tracking-[0.1em] text-gris"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visibles.map((f) => {
                  const expandido = abierto === f.folio;
                  return (
                    <FilaTabla
                      key={f.folio}
                      fila={f}
                      expandido={expandido}
                      alternar={() => setAbierto(expandido ? null : f.folio)}
                    />
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Tarjeta>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <Tarjeta>
          <Etiqueta className="mb-3">Vista previa de la solicitud</Etiqueta>
          <p className="mb-3 text-[13px]">
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-gris">Asunto · </span>
            {previa.asunto}
          </p>
          <iframe
            title="Vista previa del correo"
            srcDoc={previa.html}
            sandbox=""
            className="h-[620px] w-full border border-linea bg-white"
          />
          <p className="mt-2 font-mono text-[10px] text-gris">
            Cada aplicante recibe su nombre y la lista de lo que le falta. El enlace lleva a su pantalla de llegada.
          </p>
        </Tarjeta>

        <div className="grid gap-6">
          <Tarjeta>
            <Etiqueta className="mb-3 text-rosa">1 · Enviar prueba</Etiqueta>
            <p className="mb-4 text-[13px] leading-relaxed text-gris">
              Manda la solicitud a una sola dirección, marcada como prueba.
            </p>
            <div className="grid gap-3">
              <Campo id="correo-prueba" etiqueta="Correo de prueba">
                <Entrada id="correo-prueba" type="email" value={correoPrueba} onChange={(e) => setCorreoPrueba(e.target.value)} />
              </Campo>
              <Boton type="button" variante="oscuro" disabled={probando || !configurado || enviando} onClick={probar}>
                {probando ? "Enviando…" : "Enviar prueba"}
              </Boton>
              {mensajePrueba && <Aviso tono={mensajePrueba.tono}>{mensajePrueba.texto}</Aviso>}
            </div>
          </Tarjeta>

          <Tarjeta tono={pruebaOk && !bloqueo ? "acento" : "clara"}>
            <Etiqueta className="mb-3 text-rosa">2 · Enviar a incompletas</Etiqueta>
            <p className="mb-4 text-[13px] leading-relaxed text-gris">
              {incompletas} {incompletas === 1 ? "confirmada tiene" : "confirmadas tienen"} datos o INE pendientes. Antes
              de cada lote se vuelve a revisar: quien ya completó no recibe el correo.
            </p>
            {ultimoEnvio && <p className="mb-4 font-mono text-[10.5px] text-rosa-oscuro">Último envío: {ultimoEnvio}.</p>}

            {confirmando ? (
              <div className="grid gap-2.5 border border-rosa p-3.5">
                <span className="text-[12.5px]">
                  Se enviará la solicitud a {incompletas} {incompletas === 1 ? "confirmada" : "confirmadas"}. No se puede
                  deshacer.
                </span>
                <div className="flex flex-wrap items-center gap-2.5">
                  <Boton type="button" onClick={enviarTodas}>
                    Sí, enviar a {incompletas}
                  </Boton>
                  <button
                    type="button"
                    onClick={() => setConfirmando(false)}
                    className="cursor-pointer border-0 bg-transparent font-mono text-[11px] uppercase tracking-[0.08em] text-gris underline"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <Boton type="button" className="w-full" disabled={Boolean(bloqueo) || enviando} onClick={() => setConfirmando(true)}>
                {enviando ? "Enviando…" : `Enviar a ${incompletas}`}
              </Boton>
            )}
            {bloqueo && !enviando && <p className="mt-2 font-mono text-[10.5px] text-gris">{bloqueo}</p>}

            {avance && (
              <div className="mt-4">
                <div className="mb-2 flex justify-between text-[12.5px]">
                  <span>Avance</span>
                  <span className="font-mono text-gris">
                    {avance.hechos} / {avance.total}
                  </span>
                </div>
                <Barra valor={avance.total ? avance.hechos / avance.total : 0} />
              </div>
            )}
            {mensajeEnvio && (
              <div className="mt-4">
                <Aviso tono={mensajeEnvio.tono}>{mensajeEnvio.texto}</Aviso>
              </div>
            )}
          </Tarjeta>
        </div>
      </div>
    </div>
  );
}

function FilaTabla({ fila: f, expandido, alternar }: { fila: Fila; expandido: boolean; alternar: () => void }) {
  const ine = f.ineAnverso && f.ineReverso ? "2/2" : f.ineAnverso || f.ineReverso ? "1/2" : "0/2";
  return (
    <>
      <tr className="border-b border-linea align-top">
        <td className="px-4 py-2.5 font-mono text-[11.5px]">{f.folio}</td>
        <td className="px-4 py-2.5">
          {f.nombre}
          <div className="font-mono text-[11px] text-gris">{f.email}</div>
        </td>
        <td className="px-4 py-2.5">
          {f.modoTexto ?? <span className="text-gris">—</span>}
          {f.llegada && <div className="font-mono text-[11px] text-gris">{f.llegada}</div>}
        </td>
        <td className="px-4 py-2.5">
          {f.vuelo ?? <span className="text-gris">—</span>}
          {f.aterrizaje && <div className="font-mono text-[11px] text-gris">{f.aterrizaje}</div>}
        </td>
        <td className="px-4 py-2.5 font-mono text-[11.5px]">{ine}</td>
        <td className="px-4 py-2.5">
          <Chip tono={f.completa ? "teal" : "rosa"}>{f.completa ? "Completa" : "Incompleta"}</Chip>
        </td>
        <td className="px-4 py-2.5 text-right">
          <button
            type="button"
            onClick={alternar}
            aria-expanded={expandido}
            className="cursor-pointer border-0 bg-transparent font-mono text-[10.5px] uppercase tracking-[0.08em] text-rosa underline"
          >
            {expandido ? "Ocultar" : "Detalle"}
          </button>
        </td>
      </tr>
      {expandido && (
        <tr className="border-b border-linea bg-fondo">
          <td colSpan={7} className="px-4 py-3 text-[12.5px]">
            <div className="grid gap-2 sm:grid-cols-2">
              <div>
                <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-gris">Ciudad de origen · </span>
                {f.ciudad ?? "—"}
              </div>
              <div>
                <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-gris">INE · </span>
                {f.ineAnverso ? (
                  <a href={`/archivo/logistica/${f.appId}/anverso`} target="_blank" rel="noopener noreferrer">
                    Frente
                  </a>
                ) : (
                  "Frente falta"
                )}
                {" · "}
                {f.ineReverso ? (
                  <a href={`/archivo/logistica/${f.appId}/reverso`} target="_blank" rel="noopener noreferrer">
                    Reverso
                  </a>
                ) : (
                  "Reverso falta"
                )}
              </div>
              <div className="sm:col-span-2">
                <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-gris">Comentarios · </span>
                {f.comentarios ?? "—"}
              </div>
              {f.faltantes.length > 0 && (
                <div className="sm:col-span-2 text-rosa-oscuro">
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.1em]">Falta · </span>
                  {f.faltantes.join(" · ")}
                </div>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
