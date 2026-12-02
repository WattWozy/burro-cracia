import type { Bureau, FieldKey, Project } from "@/lib/types";
import { createDefaultBureau } from "@/lib/storage";

export function buildBureauDefaults(project: Project): Partial<Record<FieldKey, string>> {
  const defaultFields: FieldKey[] = [
    "arquitectos",
    "arquitecto1", "colegiado1",
    "arquitecto2", "colegiado2",
    "arquitecto3", "colegiado3",
    "arquitecto4", "colegiado4",
    "dni1", "dni2", "dni3", "dni4",
    "domicilio1", "cp1", "municipio_arq1", "telefono1",
    "domicilio2", "cp2", "municipio_arq2", "telefono2",
    "domicilio3", "cp3", "municipio_arq3", "telefono3",
    "domicilio4", "cp4", "municipio_arq4", "telefono4",
    "despacho_razon_social", "despacho_cif", "despacho_registro", "despacho_direccion",
    "despacho_cp", "despacho_municipio", "despacho_telefono",
    "arquitecto_tecnico", "delegacion", "provincia", "lugar",
  ];

  return Object.fromEntries(
    defaultFields.map((field) => [field, project.data[field] || ""])
  ) as Partial<Record<FieldKey, string>>;
}

export function createNamedBureau(name: string): Bureau {
  return {
    ...createDefaultBureau(),
    name: name.trim(),
  };
}