"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { Aviso, Barra, Boton, Campo, Chip, Entrada, AreaTexto, Etiqueta, Tarjeta } from "@/components/ui";
import { MAX_IDENTIFICACION_BYTES, MODOS_LLEGADA } from "@/lib/constantes";
import { pesoArchivo } from "@/lib/fechas";
import { useSubida } from "../aplicacion/subidor";
import { autorizarSubidaINE, confirmarINE, guardarLogistica, type EstadoLogistica } from "./acciones";

const VACIO: EstadoLogistica = {};

type Inicial = {
  modoLlegada: string;
  llegadaPunto: string;
  llegaEnVuelo: boolean;
  aerolinea: string;
  numeroVuelo: string;
  aeropuerto: string;
  llegadaVuelo: string;
  comentarios: string;
};

type FilaIne = {
  lado: "anverso" | "reverso";
  nombre: string;
  subido: { nombreOriginal: string; tamanoBytes: number; subidoEn: string } | null;
};

export function FormularioLlegada({
  inicial,
  minimo,
  maximo,
  sedeCdmx,
  sedeValle,
  ine,
}: {
  inicial: Inicial;
  minimo: string;
  maximo: string;
  sedeCdmx: { nombre: string; direccion: string; mapa: string; salida: string | null; regreso: string };
  sedeValle: string;
  ine: FilaIne[];
}) {
  const router = useRouter();
  const [estado, accion, guardando] = useActionState(async (p: EstadoLogistica, d: FormData) => {
    const r = await guardarLogistica(p, d);
    if (r.ok) router.refresh();
    return r;
  }, VACIO);
  const [modo, setModo] = useState(inicial.modoLlegada);
  const [vuelo, setVuelo] = useState(inicial.llegaEnVuelo);
  const err = estado.errores ?? {};

  const punto =
    modo === "transporte_cdmx"
      ? `${sedeCdmx.nombre} (CDMX)`
      : modo === "directo_valle"
        ? sedeValle
        : "tu punto de llegada";

  return (
    <div className="grid gap-6">
      <form action={accion} noValidate className="grid gap-6">
        {estado.error && <Aviso>{estado.error}</Aviso>}
        {estado.ok && <Aviso tono="exito">Datos de llegada guardados.</Aviso>}

        <Tarjeta>
          <Etiqueta className="mb-4 text-rosa">1 · ¿Cómo llegas?</Etiqueta>
          <fieldset className={`grid gap-3 ${err.modoLlegada ? "border border-rosa-oscuro p-3" : ""}`}>
            <legend className="sr-only">Modo de llegada</legend>
            {(Object.keys(MODOS_LLEGADA) as (keyof typeof MODOS_LLEGADA)[]).map((m) => (
              <label key={m} className="flex items-start gap-2.5 text-[13.5px] leading-relaxed">
                <input
                  type="radio"
                  name="modoLlegada"
                  value={m}
                  checked={modo === m}
                  onChange={() => setModo(m)}
                  className="mt-1 accent-[#D6336C]"
                />
                <span>
                  <strong>{MODOS_LLEGADA[m]}</strong>
                  {m === "transporte_cdmx" && (
                    <span className="mt-1 block text-[12.5px] text-gris">
                      {sedeCdmx.nombre} · {sedeCdmx.direccion}.{" "}
                      Transporte ANUIES a Valle de Bravo.{" "}
                      {sedeCdmx.salida ? `Sale el ${sedeCdmx.salida}.` : "La hora de salida se confirmará por correo."}{" "}
                      Llega 30 min antes. Regreso a CDMX: {sedeCdmx.regreso}.{" "}
                      <a href={sedeCdmx.mapa} target="_blank" rel="noopener noreferrer">
                        Ver mapa ↗
                      </a>
                    </span>
                  )}
                  {m === "directo_valle" && (
                    <span className="mt-1 block text-[12.5px] text-gris">Llegas por tu cuenta al {sedeValle}.</span>
                  )}
                </span>
              </label>
            ))}
            {/* Valor vacío si no eligió nada, para que el servidor lo detecte. */}
            {!modo && <input type="hidden" name="modoLlegada" value="" />}
          </fieldset>
          {err.modoLlegada && (
            <p role="alert" className="mt-2 font-mono text-[10px] text-rosa-oscuro">
              {err.modoLlegada}
            </p>
          )}
        </Tarjeta>

        <Tarjeta>
          <Etiqueta className="mb-4 text-rosa">2 · ¿Viajas en avión?</Etiqueta>
          <div className="mb-5 flex flex-wrap gap-5 text-[13.5px]">
            {[
              ["no", "No"],
              ["si", "Sí, llego en vuelo a México"],
            ].map(([v, t]) => (
              <label key={v} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="llegaEnVuelo"
                  value={v}
                  checked={vuelo === (v === "si")}
                  onChange={() => setVuelo(v === "si")}
                  className="accent-[#D6336C]"
                />
                {t}
              </label>
            ))}
          </div>

          {vuelo && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo id="aerolinea" etiqueta="Aerolínea" error={err.aerolinea}>
                <Entrada id="aerolinea" name="aerolinea" defaultValue={inicial.aerolinea} placeholder="Aeroméxico, Volaris, Viva…" />
              </Campo>
              <Campo id="numeroVuelo" etiqueta="Número de vuelo" error={err.numeroVuelo}>
                <Entrada id="numeroVuelo" name="numeroVuelo" defaultValue={inicial.numeroVuelo} placeholder="AM 1234" />
              </Campo>
              <Campo id="aeropuerto" etiqueta="Aeropuerto de llegada" error={err.aeropuerto}>
                <Entrada
                  id="aeropuerto"
                  name="aeropuerto"
                  defaultValue={inicial.aeropuerto}
                  placeholder="AICM (CDMX), AIFA, Toluca…"
                  list="aeropuertos"
                />
                <datalist id="aeropuertos">
                  <option value="AICM · Ciudad de México" />
                  <option value="AIFA · Felipe Ángeles" />
                  <option value="TLC · Toluca" />
                </datalist>
              </Campo>
              <Campo
                id="llegadaVuelo"
                etiqueta="Fecha y hora de aterrizaje"
                ayuda="Hora del centro de México"
                error={err.llegadaVuelo}
              >
                <Entrada
                  id="llegadaVuelo"
                  name="llegadaVuelo"
                  type="datetime-local"
                  min={minimo}
                  max={maximo}
                  defaultValue={inicial.llegadaVuelo}
                />
              </Campo>
            </div>
          )}
        </Tarjeta>

        <Tarjeta>
          <Etiqueta className="mb-4 text-rosa">3 · Hora de llegada</Etiqueta>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo
              id="llegadaPunto"
              etiqueta={`Llegada estimada a ${punto}`}
              ayuda="Hora del centro de México"
              error={err.llegadaPunto}
            >
              <Entrada
                id="llegadaPunto"
                name="llegadaPunto"
                type="datetime-local"
                min={minimo}
                max={maximo}
                defaultValue={inicial.llegadaPunto}
              />
            </Campo>
            <Campo id="comentarios" etiqueta="Comentarios" ayuda="Opcional · escalas, acompañantes, cambios previstos">
              <AreaTexto id="comentarios" name="comentarios" rows={2} defaultValue={inicial.comentarios} />
            </Campo>
          </div>
        </Tarjeta>

        <div>
          <Boton type="submit" disabled={guardando}>
            {guardando ? "Guardando…" : "Guardar datos de llegada"}
          </Boton>
        </div>
      </form>

      <Tarjeta>
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-3">
          <Etiqueta className="text-rosa">4 · Copia de INE para el seguro de viaje</Etiqueta>
          <span className="font-mono text-[11px] text-gris">
            JPG, PNG o PDF · máx. {pesoArchivo(MAX_IDENTIFICACION_BYTES)}
          </span>
        </div>
        <p className="mb-2 text-[12.5px] leading-relaxed text-gris">
          Sube ambos lados, legibles y sin recortes. Solo la coordinación del programa puede verlos y se usan únicamente
          para tramitar tu seguro.
        </p>
        {ine.map((f) => (
          <FilaINE key={f.lado} fila={f} />
        ))}
      </Tarjeta>
    </div>
  );
}

function FilaINE({ fila }: { fila: FilaIne }) {
  const router = useRouter();
  const { estado, input, manejar, limpiarError } = useSubida(
    "documento",
    (key, nombre) => confirmarINE(fila.lado, key, nombre),
    () => router.refresh(),
    ({ nombreArchivo, contentType, tamanoBytes }) => autorizarSubidaINE({ nombreArchivo, contentType, tamanoBytes }),
  );
  const ocupado = estado.fase === "subiendo" || estado.fase === "verificando";
  const id = `ine-${fila.lado}`;

  return (
    <div className="border-b border-linea py-4 last:border-b-0">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-[14px] font-semibold">{fila.nombre}</span>
            <Chip tono={fila.subido ? "teal" : "rosa"}>{fila.subido ? "Cargado" : "Falta"}</Chip>
          </div>
          {fila.subido && (
            <p className="mt-1.5 font-mono text-[11px] text-gris">
              {fila.subido.nombreOriginal} · {pesoArchivo(fila.subido.tamanoBytes)} · {fila.subido.subidoEn}
            </p>
          )}
        </div>
        <div className="flex flex-none items-center gap-3">
          {fila.subido && (
            <Link href={`/archivo/logistica/mio/${fila.lado}`} target="_blank" className="font-mono text-[11px] uppercase tracking-[0.06em]">
              Ver
            </Link>
          )}
          <label
            htmlFor={id}
            className={`inline-flex cursor-pointer items-center border border-linea-fuerte px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.08em] hover:border-rosa hover:text-rosa ${
              ocupado ? "pointer-events-none opacity-45" : ""
            }`}
          >
            {fila.subido ? "Reemplazar" : "Subir"}
          </label>
          <input
            id={id}
            ref={input}
            type="file"
            accept="image/jpeg,image/png,application/pdf"
            className="sr-only"
            disabled={ocupado}
            onChange={(e) => {
              const a = e.target.files?.[0];
              if (a) void manejar(a);
            }}
          />
        </div>
      </div>
      {estado.fase === "subiendo" && (
        <div className="mt-3">
          <div className="mb-1.5 font-mono text-[10.5px] text-gris">
            Subiendo · {estado.nombre} · {estado.pct}%
          </div>
          <Barra valor={estado.pct / 100} />
        </div>
      )}
      {estado.fase === "verificando" && <p className="mt-3 font-mono text-[10.5px] text-gris">Verificando el archivo…</p>}
      {estado.fase === "error" && (
        <div className="mt-3">
          <Aviso>
            {estado.mensaje}{" "}
            <button onClick={limpiarError} className="underline" type="button">
              Cerrar
            </button>
          </Aviso>
        </div>
      )}
    </div>
  );
}
