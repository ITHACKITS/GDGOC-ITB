import pkg from "../../../package.json";
import { getDatasetMeta } from "@/lib/data/catalogue";

export const dynamic = "force-static";

export function GET() {
  const meta = getDatasetMeta();
  return Response.json({
    ok: true,
    build: pkg.version,
    dataset: meta.dataVersion,
    dataHash: meta.shortHash,
    llm: process.env.OVERSEAS_LLM === "on" ? "on" : "off",
  });
}
