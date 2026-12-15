import type { Route } from "./+types/auth.device.code";
import {
  DEVICE_CODE_ENDPOINT,
  getOAuthClientCredentials,
  sessionStorage,
} from "../services/auth";

export async function action({ request }: Route.ActionArgs) {
  if (request.method !== "POST") {
    return Response.json({ ok: false, error: "Method not allowed" }, { status: 405 });
  }

  const session = await sessionStorage.getSession(request.headers.get("Cookie"));
  if (session.get("useTvClient") !== true) {
    return Response.json(
      { ok: false, error: "TV client mode is not enabled." },
      { status: 400 }
    );
  }

  const { clientId, clientSecret } = getOAuthClientCredentials(true);
  if (!clientId || !clientSecret) {
    return Response.json(
      {
        ok: false,
        error: "TV_CLIENT_ID and TV_CLIENT_SECRET must be configured on the server.",
      },
      { status: 500 }
    );
  }

  const formData = await request.formData();
  const rawScope = formData.get("scope");
  const scope = typeof rawScope === "string" ? rawScope.trim() : "";
  if (!scope) {
    return Response.json(
      { ok: false, error: "Select at least one scope to start the device flow." },
      { status: 400 }
    );
  }

  try {
    const response = await fetch(DEVICE_CODE_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        scope,
      }),
    });

    const text = await response.text();
    let body: unknown = text;
    try {
      body = JSON.parse(text);
    } catch {
      // Preserve raw text if response is not JSON
    }

    const parsed =
      typeof body === "object" && body !== null
        ? (body as Record<string, unknown>)
        : null;

    if (
      !response.ok ||
      typeof parsed?.device_code !== "string" ||
      typeof parsed?.user_code !== "string" ||
      typeof parsed?.verification_url !== "string"
    ) {
      session.unset("deviceFlow");
      const error =
        (typeof parsed?.error === "string" && parsed.error) ||
        `Device code request failed (HTTP ${response.status})`;
      const errorDescription =
        typeof parsed?.error_description === "string"
          ? parsed.error_description
          : undefined;
      return Response.json(
        {
          ok: false,
          endpoint: DEVICE_CODE_ENDPOINT,
          status: response.status,
          body,
          error,
          errorDescription,
        },
        {
          status: response.ok ? 502 : response.status,
          headers: { "Set-Cookie": await sessionStorage.commitSession(session) },
        }
      );
    }

    const expiresIn =
      typeof parsed.expires_in === "number" && parsed.expires_in > 0
        ? parsed.expires_in
        : 1800;
    const interval =
      typeof parsed.interval === "number" && parsed.interval > 0
        ? parsed.interval
        : 5;
    const expiresAt = Date.now() + expiresIn * 1000;

    session.set("deviceFlow", {
      device_code: parsed.device_code,
      expires_at: expiresAt,
    });

    return Response.json(
      {
        ok: true,
        endpoint: DEVICE_CODE_ENDPOINT,
        status: response.status,
        userCode: parsed.user_code,
        verificationUrl: parsed.verification_url,
        expiresIn,
        expiresAt,
        interval,
        body,
      },
      {
        headers: { "Set-Cookie": await sessionStorage.commitSession(session) },
      }
    );
  } catch (error) {
    console.error("Error requesting device code:", error);
    return Response.json(
      {
        ok: false,
        endpoint: DEVICE_CODE_ENDPOINT,
        status: null,
        body: null,
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 502 }
    );
  }
}
