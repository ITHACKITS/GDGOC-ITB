import pkg from "../../../package.json";
import { NO_STORE_HEADERS } from "@/frontend/lib/api-security";
import { GEMINI_MODEL_CASCADE, isLiveLlmEnabled } from "@/lib/agents/gemini-client";
import { getDatasetMeta } from "@/lib/data/catalogue";

export const dynamic = "force-dynamic";

export function GET() {
  const meta = getDatasetMeta();
  const liveLlm = isLiveLlmEnabled();
  return Response.json(
    {
      ok: true,
      build: pkg.version,
      dataset: meta.dataVersion,
      dataHash: meta.shortHash,
      llm: liveLlm ? "on" : "off",
      primaryModel: GEMINI_MODEL_CASCADE[0],
    },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}
