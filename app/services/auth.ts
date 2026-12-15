import { createCookieSessionStorage } from "react-router";
import { google } from "googleapis";

const REDIRECT_URI = process.env.REDIRECT_URI || "http://localhost:5173/auth/google/callback";
export const DEVICE_CODE_ENDPOINT = "https://oauth2.googleapis.com/device/code";
export const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
export const DEVICE_CODE_GRANT_TYPE = "urn:ietf:params:oauth:grant-type:device_code";

export const sessionStorage = createCookieSessionStorage({
  cookie: {
    name: "__session",
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    secrets: [process.env.SESSION_SECRET || process.env.CLIENT_SECRET || "default_session_secret"],
  },
});

export function getOAuthClientCredentials(useTvClient = false) {
  if (useTvClient) {
    return {
      clientId: process.env.TV_CLIENT_ID,
      clientSecret: process.env.TV_CLIENT_SECRET,
    };
  }
  return {
    clientId: process.env.CLIENT_ID,
    clientSecret: process.env.CLIENT_SECRET,
  };
}

export function createOAuth2Client(
  tokens?: any,
  redirectUri: string = REDIRECT_URI,
  useTvClient = false
) {
  const { clientId, clientSecret } = getOAuthClientCredentials(useTvClient);
  const client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);
  if (tokens) {
    client.setCredentials(tokens);
  }
  return client;
}

export async function getSessionOAuth2Client(request: Request) {
  const session = await sessionStorage.getSession(request.headers.get("Cookie"));
  const useTvClient = session.get("useTvClient") === true;
  const tokens = session.get("tokens");
  if (!tokens || !tokens.access_token) {
    return { client: null, session, tokens: null, useTvClient };
  }
  return {
    client: createOAuth2Client(tokens, REDIRECT_URI, useTvClient),
    session,
    tokens,
    useTvClient,
  };
}