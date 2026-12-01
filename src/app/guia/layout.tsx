import { requiereRol } from "@/lib/sesion";
import { Shell } from "@/components/shell";

/** Fuera del grupo (aplicante) porque la ven dos roles: la seleccionada, que
 *  la usa para preparar su viaje, y administración, que revisa lo mismo que
 *  ellas reciben. Cada uno la ve con su propia navegación. */
export default async function LayoutGuia({ children }: { children: React.ReactNode }) {
  const usuario = await requiereRol("applicant", "admin");
  return <Shell usuario={usuario}>{children}</Shell>;
}
