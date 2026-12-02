"use client";

import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import type { Bureau, Project, FieldKey } from "@/lib/types";
import { KEYS } from "@/lib/constants";
import { normalizeDate } from "@/lib/dates";
import { getBureauFieldDefaults } from "@/lib/bureau-defaults";

const DATE_FIELDS = new Set<FieldKey>([
  "fecha_visado",
  "fecha_inicio_obra",
  "fecha_aprobacion_plan",
  "fecha_fin",
]);

const WIDE_FIELDS = new Set<FieldKey>([
  "obra_emplazamiento",
  "arquitectos",
]);

type FieldGroup = { title: string; fields: FieldKey[] };

const GROUPS: FieldGroup[] = [
  {
    title: "La obra",
    fields: [
      "obra", "emplazamiento", "municipio", "obra_emplazamiento",
      "promotor", "constructor", "representante",
    ],
  },
  {
    title: "Equipo facultativo",
    fields: [
      "arquitectos",
      "arquitecto1", "colegiado1", "dni1",
      "arquitecto2", "colegiado2", "dni2",
      "arquitecto3", "colegiado3", "dni3",
      "arquitecto4", "colegiado4", "dni4",
      "arquitecto_tecnico",
    ],
  },
  {
    title: "Domicilio de los arquitectos",
    fields: [
      "domicilio1", "cp1", "municipio_arq1", "telefono1",
      "domicilio2", "cp2", "municipio_arq2", "telefono2",
      "domicilio3", "cp3", "municipio_arq3", "telefono3",
      "domicilio4", "cp4", "municipio_arq4", "telefono4",
    ],
  },
  {
    title: "Despacho",
    fields: [
      "despacho_razon_social", "despacho_cif", "despacho_registro",
      "despacho_direccion", "despacho_cp",
      "despacho_municipio", "despacho_telefono",
    ],
  },
  {
    title: "Expediente y visado",
    fields: [
      "expediente", "licencia",
      "numero_visado", "fecha_visado",
      "provincia", "delegacion", "lugar",
    ],
  },
  {
    title: "Fechas de la obra",
    fields: ["fecha_inicio_obra", "fecha_aprobacion_plan", "fecha_fin"],
  },
];

type Props = {
  project: Project;
  bureau?: Bureau | null;
  onUpdate: (key: FieldKey, value: string) => void;
};

const MAX_ARCHITECTS = 4;
const ARCHITECT_SLOT = /^(?:arquitecto|colegiado|dni|domicilio|cp|municipio_arq|telefono)([1-4])$/;

/** 1-based architect slot a field belongs to, or null for non per-architect fields. */
function architectSlot(key: FieldKey): number | null {
  const m = ARCHITECT_SLOT.exec(key);
  return m ? Number(m[1]) : null;
}

/**
 * Splits a group's fields into consecutive runs: each architect slot gets its own run
 * (rendered as its own grid, so an architect never starts mid-row), and non-architect
 * fields are grouped together.
 */
function chunkByArchitect(fields: FieldKey[]): { slot: number | null; fields: FieldKey[] }[] {
  const chunks: { slot: number | null; fields: FieldKey[] }[] = [];
  for (const k of fields) {
    const slot = architectSlot(k);
    const last = chunks[chunks.length - 1];
    if (last && last.slot === slot) last.fields.push(k);
    else chunks.push({ slot, fields: [k] });
  }
  return chunks;
}

/** Highest architect slot holding any data — slots above it are considered unused. */
function highestUsedSlot(data: Project["data"]): number {
  let highest = 0;
  for (const [key, value] of Object.entries(data ?? {})) {
    const slot = architectSlot(key as FieldKey);
    if (slot && slot > highest && typeof value === "string" && value.trim()) highest = slot;
  }
  return highest;
}

/**
 * Form for all project fields that appear across multiple documents.
 *
 * Fields are grouped by domain (obra, equipo, expediente, fechas) with subtle dividers.
 * Data persists on every field change via useProjects.updateProjectData — no Save button needed.
 * Bureau defaults are applied once on mount (when fields are empty) and can be re-applied manually.
 */
export default function ProjectDataTab({ project, bureau, onUpdate }: Props) {
  const bureauDefaults = useMemo(() => getBureauFieldDefaults(bureau), [bureau]);
  const preloadedKeyRef = useRef<string | null>(null);

  const [lastSaved, setLastSaved] = useState<number | null>(null);
  const fadeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Unused architect slots stay collapsed to keep the form short. Slots with data
  // are always shown; "+ Añadir arquitecto" reveals one more. Keyed by project so
  // switching projects resets the manual expansion.
  const [expanded, setExpanded] = useState<{ projectId: string; count: number }>({
    projectId: project.id,
    count: 0,
  });
  const manualCount = expanded.projectId === project.id ? expanded.count : 0;
  const visibleArchitects = Math.min(
    MAX_ARCHITECTS,
    Math.max(1, highestUsedSlot(project.data), manualCount)
  );
  const showMoreArchitects = () =>
    setExpanded({ projectId: project.id, count: visibleArchitects + 1 });

  useEffect(() => {
    if (!bureau) return;
    const signature = `${project.id}:${bureau.id}`;
    if (preloadedKeyRef.current === signature) return;
    preloadedKeyRef.current = signature;

    (Object.keys(bureauDefaults) as FieldKey[]).forEach((key) => {
      const existing = project.data?.[key];
      const fallback = bureauDefaults[key];
      if ((!existing || existing.trim() === "") && fallback) onUpdate(key, fallback);
    });
  }, [project.id, project.data, bureau, bureauDefaults, onUpdate]);

  const handleUpdate = useCallback(
    (key: FieldKey, value: string) => {
      onUpdate(key, value);
      setLastSaved(Date.now());
      if (fadeTimer.current) clearTimeout(fadeTimer.current);
      fadeTimer.current = setTimeout(() => setLastSaved(null), 2_500);
    },
    [onUpdate]
  );

  const handleReapply = (overwrite: boolean) => {
    (Object.keys(bureauDefaults) as FieldKey[]).forEach((key) => {
      const fallback = typeof bureauDefaults[key] === "string" ? bureauDefaults[key] : undefined;
      if (!fallback) return;
      const existing = project.data?.[key];
      if (overwrite || !existing || existing.trim() === "") handleUpdate(key, fallback);
    });
  };

  function getSafeValue(key: FieldKey): string {
    const raw = project.data?.[key];
    if (typeof raw !== "string") return "";
    if (!DATE_FIELDS.has(key)) return raw;
    const normalized = normalizeDate(raw);
    return typeof normalized === "string" ? normalized : "";
  }

  function renderField(k: FieldKey) {
    const isDate = DATE_FIELDS.has(k);
    const value = getSafeValue(k);
    const rawValue = project.data?.[k] ?? "";
    const studioValue = typeof bureauDefaults[k] === "string" ? bureauDefaults[k] : undefined;
    const isModified = Boolean(studioValue) && rawValue !== "" && rawValue !== studioValue;

    return (
      <div key={k} className={`field ${WIDE_FIELDS.has(k) ? "wide" : ""}`}>
        <label>{KEYS[k]}</label>
        <input
          type={isDate ? "date" : "text"}
          value={value}
          onChange={(e) => handleUpdate(k, e.target.value)}
          placeholder={KEYS[k]}
        />
        {isModified && (
          <small className="field-hint">
            Despacho: {studioValue}{" "}
            <button type="button" className="btn-link" onClick={() => handleUpdate(k, studioValue!)}>
              Restaurar
            </button>
          </small>
        )}
      </div>
    );
  }

  const hasBureauDefaults = bureau && Object.keys(bureauDefaults).length > 0;

  return (
    <section className="section active">
      <div className="tab-header">
        <div>
          <h1>Datos — {project.name}</h1>
          <p className="hint" style={{ marginBottom: 0 }}>
            Campos comunes a varios impresos. Se guardan al escribir.
          </p>
        </div>
        <div className={`save-badge ${lastSaved ? "save-badge--visible" : ""}`}>
          ✓ Guardado
        </div>
      </div>

      {hasBureauDefaults && (
        <div className="bureau-fill-strip">
          <span className="bureau-fill-label">Despacho «{bureau!.name}»:</span>
          <button type="button" className="btn secondary btn--sm" onClick={() => handleReapply(false)}>
            Completar vacíos
          </button>
          <button type="button" className="btn secondary btn--sm" onClick={() => handleReapply(true)}>
            Sobrescribir todo
          </button>
        </div>
      )}

      {GROUPS.map((group, gi) => (
        <div key={group.title}>
          {gi > 0 && <div className="field-group-divider" />}
          <p className="field-group-title">{group.title}</p>
          <div className="field-stack">
            {chunkByArchitect(
              group.fields.filter((k) => (architectSlot(k) ?? 0) <= visibleArchitects)
            ).map((chunk) => (
              <div
                key={chunk.fields[0]}
                className={`grid${chunk.slot && chunk.fields.length === 3 ? " architect-row" : ""}`}
              >
                {chunk.fields.map(renderField)}
              </div>
            ))}
          </div>
          {group.fields.includes("arquitecto1") && visibleArchitects < MAX_ARCHITECTS && (
            <button type="button" className="btn secondary btn--sm" style={{ marginTop: 12 }} onClick={showMoreArchitects}>
              + Añadir arquitecto
            </button>
          )}
        </div>
      ))}
    </section>
  );
}
