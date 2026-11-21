/**
 * Lazy entry for everything /hall needs only after a check runs or a rule / Explain view opens:
 * the rules engine and the rule catalogue. Loaded with `import("@/lib/hall-engine")` from
 * components/hall-lazy.ts so none of it is in the initial /hall script set (perf budget, spec 11.7).
 */
export { runCheck, isCheckOutOfDate } from "@/lib/engine";
export { getRulesForScheme } from "@/lib/data/catalogue";
