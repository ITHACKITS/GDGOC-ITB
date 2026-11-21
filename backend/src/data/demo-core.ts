import demoD1Json from "@/data/fixtures/profiles/demo-d1.json";
import demoD2Json from "@/data/fixtures/profiles/demo-lpdp-umum.json";
import { DossierSchema, type Dossier } from "./schemas";

/**
 * The two demo dossiers behind the Load Demo D1 / D2 buttons, kept apart from demo-dossiers.ts
 * (which parses all seven) so the Hall loads them synchronously without the other five.
 */

/** Synthetic demo dossier D1 (desain.md S3/S4/§16 & spec §0.2 item 2). */
export const DEMO_DOSSIER_D1: Dossier = DossierSchema.parse(demoD1Json);

/** Synthetic demo dossier D2 — blocked-age persona (spec §0.2 item 2, §0.14 G-AGE-2). */
export const DEMO_DOSSIER_D2: Dossier = DossierSchema.parse(demoD2Json);
