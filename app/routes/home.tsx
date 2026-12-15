import { google } from "googleapis";
import { data, redirect } from "react-router";
import type { Route } from "./+types/home";
import { Welcome, type RawEndpointResponse } from "../welcome/welcome";
import { getOAuthClientCredentials, getSessionOAuth2Client, sessionStorage } from "../services/auth";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "New React Router App" },
    { name: "description", content: "Welcome to React Router!" },
  ];
}

async function fetchRawEndpoint(
  url: string,
  displayEndpoint: string,
  init?: RequestInit
): Promise<RawEndpointResponse> {
  try {
    const response = await fetch(url, init);
    const text = await response.text();
    let body: unknown = text;
    try {
      body = JSON.parse(text);
    } catch {
      // Preserve raw text if response is not JSON
    }
    return {
      endpoint: displayEndpoint,
      status: response.status,
      ok: response.ok,
      body,
    };
  } catch (error) {
    console.error(`Error fetching ${displayEndpoint}:`, error);
    return {
      endpoint: displayEndpoint,
      status: null,
      ok: false,
      body: null,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export async function action({ request }: Route.ActionArgs) {
  const formData = await request.formData();
  const intent = formData.get("intent");

  if (intent === "forget_tokens") {
    const session = await sessionStorage.getSession(request.headers.get("Cookie"));
    session.unset("tokens");
    session.unset("deviceFlow");
    return redirect("/", {
      headers: {
        "Set-Cookie": await sessionStorage.commitSession(session),
      },
    });
  }

  if (intent === "set_tv_client") {
    const session = await sessionStorage.getSession(request.headers.get("Cookie"));
    const useTvClient = formData.get("useTvClient") === "true";
    session.unset("tokens");
    session.unset("deviceFlow");
    if (useTvClient) {
      session.set("useTvClient", true);
    } else {
      session.unset("useTvClient");
    }
    return data(
      { ok: true, useTvClient },
      {
        headers: {
          "Set-Cookie": await sessionStorage.commitSession(session),
        },
      }
    );
  }

  return null;
}

export async function loader({ request }: Route.LoaderArgs) {
  let channels = null;
  let tokenInfo: RawEndpointResponse | null = null;
  let userInfo: RawEndpointResponse | null = null;
  const { client, tokens, useTvClient } = await getSessionOAuth2Client(request);

  if (client) {
    const cookie = request.headers.get("cookie") || "";
    const useSandbox = cookie.includes("useSandboxApi=true");

    const youtube = google.youtube({
      version: "v3",
      auth: client,
      ...(useSandbox && { rootUrl: "https://autopush-youtube.sandbox.googleapis.com" })
    });

    const accessToken = tokens?.access_token as string | undefined;

    await Promise.all([
      (async () => {
        try {
          const response = await youtube.channels.list({
            part: ["snippet", "id"],
            mine: true,
          });
          channels = response.data.items;
          console.info(response);
        } catch (error) {
          console.error("Error fetching channels:", error);
        }
      })(),
      (async () => {
        if (!accessToken) return;
        tokenInfo = await fetchRawEndpoint(
          `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`,
          "https://oauth2.googleapis.com/tokeninfo"
        );
      })(),
      (async () => {
        if (!accessToken) return;
        userInfo = await fetchRawEndpoint(
          "https://www.googleapis.com/oauth2/v2/userinfo",
          "https://www.googleapis.com/oauth2/v2/userinfo",
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          }
        );
      })(),
    ]);
  }

  const { clientId } = getOAuthClientCredentials(useTvClient);

  return {
    channels,
    tokenInfo,
    userInfo,
    accessToken: (tokens?.access_token as string | undefined) ?? null,
    refreshToken: (tokens?.refresh_token as string | undefined) ?? null,
    clientId,
    useTvClient,
  };
}

export default function Home({ loaderData }: Route.ComponentProps) {
  return (
    <Welcome
      channels={loaderData.channels}
      clientId={loaderData.clientId}
      useTvClient={loaderData.useTvClient}
      tokenInfo={loaderData.tokenInfo}
      userInfo={loaderData.userInfo}
      accessToken={loaderData.accessToken}
      refreshToken={loaderData.refreshToken}
    />
  );
}
