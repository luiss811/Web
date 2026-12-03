export const KANEK_SCHEMA = 'kanek.catalog.v1';
export interface KanekMineral {
  id: string; name: string; chemicalFormula: string; crystalSystem: string; description: string;
}
export interface KanekTransfer {
  schema: typeof KANEK_SCHEMA;
  createdAt: string;
  minerals: KanekMineral[];
  observation?: { latitude: number; longitude: number; accuracyMeters: number; recordedAt: string };
}
const object = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Registro inválido.');
  return value as Record<string, unknown>;
};
const text = (value: unknown, max: number, required = false): string => {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) {
    throw new Error('Campo científico inválido.');
  }
  return value;
};
const date = (value: unknown): string => {
  const result = text(value, 40, true);
  if (!Number.isFinite(Date.parse(result))) throw new Error('Fecha inválida.');
  return result;
};
export function parseKanekTransfer(source: string): KanekTransfer {
  if (source.length > 2_000_000) throw new Error('El archivo excede 2 MB.');
  const value = object(JSON.parse(source));
  if (value.schema !== KANEK_SCHEMA || !Array.isArray(value.minerals) ||
      value.minerals.length < 1 || value.minerals.length > 100) {
    throw new Error('Se requiere un catálogo Kanek con entre 1 y 100 minerales.');
  }
  const ids = new Set<string>();
  const result: KanekTransfer = {
    schema: KANEK_SCHEMA, createdAt: date(value.createdAt),
    minerals: value.minerals.map((entry: unknown) => {
      const mineral = object(entry);
      const id = text(mineral.id, 200, true);
      if (ids.has(id)) throw new Error('Identificador duplicado.');
      ids.add(id);
      return { id, name: text(mineral.name, 300, true),
        chemicalFormula: text(mineral.chemicalFormula, 500),
        crystalSystem: text(mineral.crystalSystem, 100),
        description: text(mineral.description, 2000) };
    }),
  };
  if (value.observation != null) {
    const observation = object(value.observation);
    const { latitude, longitude, accuracyMeters } = observation;
    if (typeof latitude !== 'number' || !Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
        typeof longitude !== 'number' || !Number.isFinite(longitude) || Math.abs(longitude) > 180 ||
        typeof accuracyMeters !== 'number' || !Number.isFinite(accuracyMeters) || accuracyMeters < 0) {
      throw new Error('Coordenadas inválidas.');
    }
    result.observation = { latitude, longitude, accuracyMeters, recordedAt: date(observation.recordedAt) };
  }
  // La copia de campos permitidos excluye sesiones, credenciales y datos comerciales.
  return result;
}
export function readKanekFragment(fragment: string): KanekTransfer | null {
  if (!fragment.startsWith('#kanek=')) return null;
  const encoded = fragment.slice(7);
  if (encoded.length > 24000 || !/^[A-Za-z0-9_-]+$/.test(encoded)) throw new Error('Enlace Kanek inválido.');
  const bytes = Uint8Array.from(atob(encoded.replace(/-/g, '+').replace(/_/g, '/')), (character) => character.charCodeAt(0));
  return parseKanekTransfer(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
}
export function exportKanekTransfer(minerals: {
  identifier: string; name: string; chemicalFormula: string | null;
  crystalSystems: string | null; description: string | null;
}[]): KanekTransfer {
  const clipped = (value: string | null, max: number) => (value || '').slice(0, max);
  return parseKanekTransfer(JSON.stringify({
    schema: KANEK_SCHEMA, createdAt: new Date().toISOString(),
    minerals: minerals.slice(0, 100).map((mineral) => ({
      id: clipped(mineral.identifier, 200), name: clipped(mineral.name, 300),
      chemicalFormula: clipped(mineral.chemicalFormula, 500),
      crystalSystem: clipped(mineral.crystalSystems, 100),
      description: clipped(mineral.description, 2000),
    })),
  }));
}
