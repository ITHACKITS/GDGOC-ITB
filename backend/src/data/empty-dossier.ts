import type { Dossier } from "./schemas";

export function createEmptyDossier(id = "local-dossier"): Dossier {
  return {
    schemaVersion: 1,
    id,
    label: "Synthetic student dossier (saved on this device)",
    synthetic: true,
    tests: [],
    actionEstimates: {},
    work: [],
    flags: {},
    documentsReady: {},
    commitments: {},
  };
}
