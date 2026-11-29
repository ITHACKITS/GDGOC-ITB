import pkg from "../../../package.json";
import { NO_STORE_HEADERS } from "@/frontend/lib/api-security";
import {
  GEMINI_MODEL_CASCADE,
  hasLiveGeminiKey,
  isLiveLlmEnabled,
  isLlmKillSwitchOn,
} from "@/lib/agents/gemini-client";
import { getDatasetMeta } from "@/lib/data/catalogue";

export const dynamic = "force-dynamic";

/** Liveness plus non-secret runtime facts. Never return keys, hashes, paths, or env values. */
export function GET() {
  const meta = getDatasetMeta();
  const llmMode = isLlmKillSwitchOn()
    ? "disabled"
    : isLiveLlmEnabled()
      ? "live"
      : hasLiveGeminiKey()
        ? "test"
        : "simulated";
  return Response.json(
    {
      ok: true,
      version: pkg.version,
      build: pkg.version,
      dataset: meta.dataVersion,
      dataHash: meta.shortHash,
      llm: isLiveLlmEnabled() ? "on" : "off",
      llmMode,
      primaryModel: GEMINI_MODEL_CASCADE[0],
    },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}
