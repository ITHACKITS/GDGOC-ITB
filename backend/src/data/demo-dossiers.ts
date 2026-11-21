import demoCheveningJson from "@/data/fixtures/profiles/demo-chevening.json";
import demoFulbrightJson from "@/data/fixtures/profiles/demo-fulbright.json";
import demoAasJson from "@/data/fixtures/profiles/demo-aas.json";
import demoMextJson from "@/data/fixtures/profiles/demo-mext.json";
import demoDaadJson from "@/data/fixtures/profiles/demo-daad.json";
import { DossierSchema, type Dossier } from "./schemas";
import { DEMO_DOSSIER_D1, DEMO_DOSSIER_D2 } from "./demo-core";

export { DEMO_DOSSIER_D1, DEMO_DOSSIER_D2 };

/** Additional Tier A synthetic demo dossiers (spec §0.14 target). */
export const DEMO_DOSSIER_CHEVENING: Dossier = DossierSchema.parse(demoCheveningJson);
export const DEMO_DOSSIER_FULBRIGHT: Dossier = DossierSchema.parse(demoFulbrightJson);
export const DEMO_DOSSIER_AAS: Dossier = DossierSchema.parse(demoAasJson);
export const DEMO_DOSSIER_MEXT: Dossier = DossierSchema.parse(demoMextJson);
export const DEMO_DOSSIER_DAAD: Dossier = DossierSchema.parse(demoDaadJson);

export const DEMO_DOSSIERS: readonly Dossier[] = [
  DEMO_DOSSIER_D1,
  DEMO_DOSSIER_D2,
  DEMO_DOSSIER_CHEVENING,
  DEMO_DOSSIER_FULBRIGHT,
  DEMO_DOSSIER_AAS,
  DEMO_DOSSIER_MEXT,
  DEMO_DOSSIER_DAAD,
];

export { createEmptyDossier } from "./empty-dossier";
