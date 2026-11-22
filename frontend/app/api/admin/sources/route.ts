import {
  NO_STORE_HEADERS,
  enforceRateLimit,
  requireAdminSession,
  verifySameOrigin,
} from "@/frontend/lib/api-security";
import {
  SsrfValidationError,
  deleteCustomSource,
  discoverScholarshipFromUrl,
  getAdminCatalogSnapshot,
  updateSourceVerificationOrStatus,
  upsertCustomSource,
} from "@/frontend/lib/admin-sources";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 32_000;

async function readJsonBody(
  request: Request,
): Promise<{ ok: true; body: Record<string, unknown> } | { ok: false; response: Response }> {
  let raw = "";
  try {
    raw = await request.text();
  } catch {
    return {
      ok: false,
      response: Response.json(
        { ok: false, error: "INVALID_BODY", message: "Could not read request body." },
        { status: 400, headers: NO_STORE_HEADERS },
      ),
    };
  }

  if (raw.length > MAX_BODY_BYTES) {
    return {
      ok: false,
      response: Response.json(
        { ok: false, error: "PAYLOAD_TOO_LARGE", message: "Request payload exceeds limit." },
        { status: 413, headers: NO_STORE_HEADERS },
      ),
    };
  }

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("NOT_OBJECT");
    }
    return { ok: true, body: parsed as Record<string, unknown> };
  } catch {
    return {
      ok: false,
      response: Response.json(
        { ok: false, error: "INVALID_JSON", message: "Request body must be valid JSON." },
        { status: 400, headers: NO_STORE_HEADERS },
      ),
    };
  }
}

export async function GET(request: Request): Promise<Response> {
  const auth = await requireAdminSession(request);
  if (!auth.ok) return auth.response;

  const rateErr = enforceRateLimit(request, "admin-sources-get", 60, 60_000);
  if (rateErr) return rateErr;

  const snapshot = await getAdminCatalogSnapshot();
  return Response.json(
    { ok: true, snapshot },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}

export async function POST(request: Request): Promise<Response> {
  const csrfErr = verifySameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireAdminSession(request);
  if (!auth.ok) return auth.response;

  const rateErr = enforceRateLimit(request, "admin-sources-write", 30, 60_000);
  if (rateErr) return rateErr;

  const parsed = await readJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const { body } = parsed;
  const action = body.action === "add" ? "add" : "preview";
  const url = typeof body.url === "string" ? body.url.trim() : "";

  if (!url) {
    return Response.json(
      {
        ok: false,
        error: "MISSING_URL",
        message: "Enter a public HTTPS scholarship page URL.",
      },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  try {
    if (action === "preview") {
      const preview = await discoverScholarshipFromUrl(url);
      return Response.json(
        { ok: true, preview },
        { status: 200, headers: NO_STORE_HEADERS },
      );
    }

    const name = typeof body.name === "string" ? body.name.trim() : "";
    const mediaImages = Array.isArray(body.mediaImages)
      ? body.mediaImages.filter((v): v is string => typeof v === "string")
      : [];

    let previewFallback: Awaited<ReturnType<typeof discoverScholarshipFromUrl>> | null = null;
    if (!name) {
      previewFallback = await discoverScholarshipFromUrl(url);
    }

    const source = await upsertCustomSource({
      url: previewFallback?.canonicalUrl ?? url,
      name: name || previewFallback?.name || url,
      provider:
        typeof body.provider === "string" && body.provider.trim()
          ? body.provider
          : previewFallback?.provider,
      country:
        typeof body.country === "string" && body.country.trim()
          ? body.country
          : previewFallback?.country,
      degree:
        typeof body.degree === "string" && body.degree.trim()
          ? body.degree
          : previewFallback?.degree,
      summary:
        typeof body.summary === "string" && body.summary.trim()
          ? body.summary
          : previewFallback?.summary,
      deadlineHint:
        typeof body.deadlineHint === "string" && body.deadlineHint.trim()
          ? body.deadlineHint
          : previewFallback?.deadlineHint,
      fundingHint:
        typeof body.fundingHint === "string" && body.fundingHint.trim()
          ? body.fundingHint
          : previewFallback?.fundingHint,
      mediaImages:
        mediaImages.length > 0 ? mediaImages : previewFallback?.mediaImages ?? [],
      httpStatus:
        typeof body.httpStatus === "number"
          ? body.httpStatus
          : previewFallback?.httpStatus ?? 200,
      humanVerified: body.humanVerified === true,
      note: typeof body.note === "string" ? body.note : undefined,
      actor: auth.session.email,
    });

    const snapshot = await getAdminCatalogSnapshot();
    return Response.json(
      { ok: true, source, snapshot },
      { status: 201, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    if (err instanceof SsrfValidationError) {
      const status =
        err.code === "FETCH_TIMEOUT" || err.code === "FETCH_UNREACHABLE" ? 422 : 400;
      return Response.json(
        { ok: false, error: err.code, message: err.message },
        { status, headers: NO_STORE_HEADERS },
      );
    }
    return Response.json(
      {
        ok: false,
        error: "ADMIN_SOURCE_ERROR",
        message: "Could not process scholarship source request.",
      },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}

export async function PATCH(request: Request): Promise<Response> {
  const csrfErr = verifySameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireAdminSession(request);
  if (!auth.ok) return auth.response;

  const rateErr = enforceRateLimit(request, "admin-sources-write", 30, 60_000);
  if (rateErr) return rateErr;

  const parsed = await readJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const { body } = parsed;
  const id = typeof body.id === "string" ? body.id.trim() : "";
  if (!id) {
    return Response.json(
      { ok: false, error: "MISSING_ID", message: "Provide a scheme or source id." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  await updateSourceVerificationOrStatus({
    id,
    humanVerified:
      typeof body.humanVerified === "boolean" ? body.humanVerified : undefined,
    note: typeof body.note === "string" ? body.note : undefined,
    status:
      body.status === "active" || body.status === "archived" ? body.status : undefined,
    name: typeof body.name === "string" ? body.name : undefined,
    country: typeof body.country === "string" ? body.country : undefined,
    degree: typeof body.degree === "string" ? body.degree : undefined,
    summary: typeof body.summary === "string" ? body.summary : undefined,
    deadlineHint: typeof body.deadlineHint === "string" ? body.deadlineHint : undefined,
    fundingHint: typeof body.fundingHint === "string" ? body.fundingHint : undefined,
    actor: auth.session.email,
  });

  const snapshot = await getAdminCatalogSnapshot();
  return Response.json(
    { ok: true, snapshot },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}

export async function DELETE(request: Request): Promise<Response> {
  const csrfErr = verifySameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireAdminSession(request);
  if (!auth.ok) return auth.response;

  const rateErr = enforceRateLimit(request, "admin-sources-write", 30, 60_000);
  if (rateErr) return rateErr;

  let id = "";
  try {
    const reqUrl = new URL(request.url);
    id = reqUrl.searchParams.get("id")?.trim() ?? "";
  } catch {
    // Ignore URL parse error
  }

  if (!id) {
    const parsed = await readJsonBody(request);
    if (parsed.ok && typeof parsed.body.id === "string") {
      id = parsed.body.id.trim();
    }
  }

  if (!id) {
    return Response.json(
      { ok: false, error: "MISSING_ID", message: "Provide the custom source id to delete." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const { deleted } = await deleteCustomSource(id, auth.session.email);
  const snapshot = await getAdminCatalogSnapshot();
  return Response.json(
    { ok: true, deleted, snapshot },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}
