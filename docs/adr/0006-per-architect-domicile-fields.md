# ADR-0006: Per-architect domicile fields for the COAVN encargo form

**Status:** Accepted  
**Date:** 2026-12-02

## Context

The COAVN "Comunicación de encargo profesional y solicitud de visado" form asks, for each of up to four architects, their **personal** domicile (dirección, C.P., municipio, teléfono), and separately lists the same architects as socios in the "Arquitecto/a en entidad profesional" block together with the entity's data (razón social, CIF, nº registro colegial, studio address).

`Professional` only held name / DNI / colegiado / colegio / role, so the per-row address fields had no source. A first attempt reused the studio address on every row (guarded by a `key@N` map suffix); that is wrong data for the form, which wants the home address.

## Decision

- `Professional` gains optional `street`, `postalCode`, `municipality`, `phone`; `Bureau` gains optional `registroColegial`. Edited in the "Datos del despacho" tab.
- New FieldKeys `domicilioN`, `cpN`, `municipio_arqN`, `telefonoN` (N = 1..4) and `despacho_registro`, derived in `getBureauFieldDefaults` and editable per project like the other bureau-derived fields.
- The `encargo` map fills both the individual "Arquitecto/a" rows and the "socio" rows from the same `arquitectoN` / `colegiadoN` / `dniN` keys; the SOCIEDAD block uses the `despacho_*` keys.
- The `key@N` guard mechanism was removed: each row now has its own keys, so empty rows stay empty naturally.

## Consequences

- Fields are optional, so existing localStorage bureaus load unchanged; rows stay blank until the user enters the data.
- Architects appear twice on the form (individual + socio). Matches how BJ Arquitectos works (partners in an SLP); if a project is commissioned to an individual only, the user clears the SOCIEDAD/socio values in the project data tab — but socio rows share keys with individual rows, so that would need separate keys if it becomes common.
- Percentages (% encargo / % DIC), promotor/cliente details and checkboxes remain unfilled — no source data.
