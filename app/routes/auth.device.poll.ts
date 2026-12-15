import type { Route } from "./+types/auth.device.poll";
import {
  DEVICE_CODE_GRANT_TYPE,
  TOKEN_ENDPOINT,
  getOAuthClientCredentials,
  sessionStorage,
} from "../services/auth";

type PendingDeviceFlow = {
  device_code?: string;
  expires_at?: number;
};

export async function action({ request }: Route.ActionArgs) {
  if (request.method !== "POST") {
    return Response.json(
      { state: "error", error: "Method not allowed" },
      { status: 405 }
    );
  }

  const session = await sessionStorage.getSession(request.headers.get("Cookie"));

  const contentType = request.headers.get("Content-Type") || "";
  if (
    contentType.includes("application/x-www-form-urlencoded") ||
    contentType.includes("multipart/form-data")
  ) {
    const formData = await request.formData();
    if (formData.get("intent") === "cancel") {
      session.unset("deviceFlow");
      return Response.json(
        { state: "cancelled" },
        {
          headers: { "Set-Cookie": await sessionStorage.commitSession(session) },
        }
      );
    }
  }

  if (session.get("useTvClient") !== true) {
    session.unset("deviceFlow");
    return Response.json(
      { state: "error", error: "TV client mode is not enabled." },
      {
        status: 400,
        headers: { "Set-Cookie": await sessionStorage.commitSession(session) },
      }
    );
  }

  const { clientId, clientSecret } = getOAuthClientCredentials(true);
  if (!clientId || !clientSecret) {
    return Response.json(
      {
        state: "error",
        error: "TV_CLIENT_ID and TV_CLIENT_SECRET must be configured on the server.",
      },
      { status: 500 }
    );
  }

  const deviceFlow = session.get("deviceFlow") as PendingDeviceFlow | undefined;
  if (!deviceFlow?.device_code) {
    return Response.json(
      {
        state: "error",
        error: "No active device authorization flow. Start a new one.",
      },
      { status: 400 }
    );
  }

  if (
    typeof deviceFlow.expires_at === "number" &&
    Date.now() >= deviceFlow.expires_at
  ) {
    session.unset("deviceFlow");
    return Response.json(
      {
        state: "expired",
        error: "expired_token",
        errorDescription: "The device code has expired. Start a new device flow.",
      },
      {
        headers: { "Set-Cookie": await sessionStorage.commitSession(session) },
      }
    );
  }

  try {
    const response = await fetch(TOKEN_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        device_code: deviceFlow.device_code,
        grant_type: DEVICE_CODE_GRANT_TYPE,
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

    if (response.ok && typeof parsed?.access_token === "string") {
      const expiresInSec =
        typeof parsed.expires_in === "number" ? parsed.expires_in : NaN;
      session.unset("deviceFlow");
      session.set("tokens", {
        access_token: parsed.access_token,
        token_type:
          typeof parsed.token_type === "string" && parsed.token_type
            ? parsed.token_type
            : "Bearer",
        ...(Number.isFinite(expiresInSec)
          ? { expiry_date: Date.now() + expiresInSec * 1000 }
          : {}),
        ...(typeof parsed.refresh_token === "string" && parsed.refresh_token
          ? { refresh_token: parsed.refresh_token }
          : {}),
      });

      return Response.json(
        {
          state: "authorized",
          endpoint: TOKEN_ENDPOINT,
          status: response.status,
          ok: true,
          body,
        },
        {
          headers: { "Set-Cookie": await sessionStorage.commitSession(session) },
        }
      );
    }

    const oauthError =
      typeof parsed?.error === "string" ? parsed.error : undefined;
    const errorDescription =
      typeof parsed?.error_description === "string"
        ? parsed.error_description
        : undefined;

    if (oauthError === "authorization_pending") {
      return Response.json({
        state: "pending",
        endpoint: TOKEN_ENDPOINT,
        status: response.status,
        ok: false,
        body,
      });
    }

    if (oauthError === "slow_down") {
      return Response.json({
        state: "slow_down",
        endpoint: TOKEN_ENDPOINT,
        status: response.status,
        ok: false,
        body,
      });
    }

    session.unset("deviceFlow");
    const state =
      oauthError === "access_denied"
        ? "denied"
        : oauthError === "expired_token"
          ? "expired"
          : "error";

    return Response.json(
      {
        state,
        endpoint: TOKEN_ENDPOINT,
        status: response.status,
        ok: false,
        body,
        error: oauthError || `Token request failed (HTTP ${response.status})`,
        errorDescription,
      },
      {
        headers: { "Set-Cookie": await sessionStorage.commitSession(session) },
      }
    );
  } catch (error) {
    console.error("Error polling device token:", error);
    return Response.json(
      {
        state: "error",
        endpoint: TOKEN_ENDPOINT,
        status: null,
        ok: false,
        body: null,
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 502 }
    );
  }
}
