import { createCookieSessionStorage } from "react-router";
import { google } from "googleapis";

const REDIRECT_URI = process.env.REDIRECT_URI || "http://localhost:5173/auth/google/callback";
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

export function createOAuth2Client(tokens?: any, redirectUri: string = REDIRECT_URI) {
  const client = new google.auth.OAuth2(CLIENT_ID, CLIENT_SECRET, redirectUri);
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