import { type LoaderFunctionArgs, redirect, createCookieSessionStorage } from "react-router";
import { google } from "googleapis";

const REDIRECT_URI = process.env.REDIRECT_URI || "http://localhost:5173/auth/google/callback";

// TODO: Load these from your client_secret.json or environment variables
const CLIENT_ID = process.env.CLIENT_ID;
const CLIENT_SECRET = process.env.CLIENT_SECRET;

export const sessionStorage = createCookieSessionStorage({
  cookie: {
    name: "__session",
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    secrets: [process.env.SESSION_SECRET || CLIENT_SECRET || "default_session_secret"],
  },
});

export function createOAuth2Client(tokens?: any) {
  const client = new google.auth.OAuth2(CLIENT_ID, CLIENT_SECRET, REDIRECT_URI);
  if (tokens) {
    client.setCredentials(tokens);
  }
  return client;
}

export async function getSessionOAuth2Client(request: Request) {
  const session = await sessionStorage.getSession(request.headers.get("Cookie"));
  const tokens = session.get("tokens");
  if (!tokens || !tokens.access_token) {
    return { client: null, session, tokens: null };
  }
  return { client: createOAuth2Client(tokens), session, tokens };
}

export async function loader({ request }: LoaderFunctionArgs) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");

  if (!code) {
    return redirect("/?error=missing_code");
  }

  if (!CLIENT_ID || !CLIENT_SECRET) {
    return redirect("/?error=server_configuration_error");
  }

  try {
    // 1. Exchange Authorization Code for Tokens
    const client = createOAuth2Client();
    const { tokens } = await client.getToken(code);

    const session = await sessionStorage.getSession(request.headers.get("Cookie"));
    const existingTokens = session.get("tokens") || {};
    session.set("tokens", {
      ...existingTokens,
      ...tokens,
      refresh_token: tokens.refresh_token || existingTokens.refresh_token,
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