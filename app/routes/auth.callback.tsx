import { useEffect, useRef, useState } from "react";
import { redirect } from "react-router";
import type { Route } from "./+types/auth.callback";
import { createOAuth2Client, getOAuthClientCredentials, sessionStorage } from "../services/auth";

export async function loader({ request }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const oauthError = url.searchParams.get("error");
  if (oauthError) {
    return redirect(`/?error=${encodeURIComponent(oauthError)}`);
  }

  const code = url.searchParams.get("code");
  // For response_type=token (implicit flow), the access token arrives in the URL
  // hash fragment (#access_token=...) which is only visible in the browser.
  // Render the component so it can extract the hash fragment and POST it to action().
  if (!code) {
    return { waitingForHashToken: true };
  }

  const session = await sessionStorage.getSession(request.headers.get("Cookie"));
  const useTvClient = session.get("useTvClient") === true;
  const { clientId, clientSecret } = getOAuthClientCredentials(useTvClient);

  if (!clientId || !clientSecret) {
    return redirect("/?error=server_configuration_error");
  }

  try {
    const redirectUri = `${url.origin}/auth/google/callback`;
    const client = createOAuth2Client(undefined, redirectUri, useTvClient);
    const { tokens } = await client.getToken({ code, redirect_uri: redirectUri });

    session.set("tokens", {
      access_token: tokens.access_token,
      token_type: tokens.token_type || "Bearer",
      ...(tokens.expiry_date ? { expiry_date: tokens.expiry_date } : {}),
      ...(tokens.refresh_token ? { refresh_token: tokens.refresh_token } : {}),
    });

    return redirect("/", {
      headers: {
        "Set-Cookie": await sessionStorage.commitSession(session),
      },
    });
  } catch (error) {
    console.error("Auth callback error:", error);
    return redirect("/?error=internal_server_error");
  }
}

export async function action({ request }: Route.ActionArgs) {
  const formData = await request.formData();
  const accessToken = formData.get("access_token");
  const tokenType = formData.get("token_type");
  const expiresIn = formData.get("expires_in");

  if (typeof accessToken !== "string" || !accessToken) {
    return Response.json({ error: "missing_access_token" }, { status: 400 });
  }

  const expiresInSec =
    typeof expiresIn === "string" && expiresIn ? Number(expiresIn) : NaN;

  const session = await sessionStorage.getSession(request.headers.get("Cookie"));
  session.set("tokens", {
    access_token: accessToken,
    token_type: typeof tokenType === "string" && tokenType ? tokenType : "Bearer",
    ...(Number.isFinite(expiresInSec)
      ? { expiry_date: Date.now() + expiresInSec * 1000 }
      : {}),
  });

  return Response.json(
    { ok: true },
    {
      headers: {
        "Set-Cookie": await sessionStorage.commitSession(session),
      },
    }
  );
}

export default function AuthCallback() {
  const [statusMessage, setStatusMessage] = useState("Completing sign-in...");
  const hasProcessedRef = useRef(false);

  useEffect(() => {
    if (hasProcessedRef.current) return;
    hasProcessedRef.current = true;

    const rawHash = window.location.hash.replace(/^#/, "");
    const hashParams = new URLSearchParams(rawHash);
    const hashError = hashParams.get("error");
    const accessToken = hashParams.get("access_token");
    const tokenType = hashParams.get("token_type");
    const expiresIn = hashParams.get("expires_in");

    // Clear fragment from browser URL bar/history
    if (window.location.hash) {
      window.history.replaceState(null, "", window.location.pathname);
    }

    if (hashError) {
      window.location.replace(`/?error=${encodeURIComponent(hashError)}`);
      return;
    }

    if (!accessToken) {
      window.location.replace("/?error=missing_code");
      return;
    }

    const formData = new FormData();
    formData.set("access_token", accessToken);
    if (tokenType) formData.set("token_type", tokenType);
    if (expiresIn) formData.set("expires_in", expiresIn);

    fetch("/auth/google/callback", {
      method: "POST",
      body: formData,
      credentials: "same-origin",
    })
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Failed to save token (HTTP ${res.status})`);
        }
        window.location.replace("/");
      })
      .catch((err) => {
        console.error("Implicit auth callback error:", err);
        setStatusMessage("Failed to complete sign-in. Redirecting...");
        window.location.replace("/?error=token_storage_failed");
      });
  }, []);

  return (
    <main className="flex items-center justify-center min-h-screen p-6">
      <p className="text-sm text-gray-600 dark:text-gray-300">{statusMessage}</p>
    </main>
  );
}
