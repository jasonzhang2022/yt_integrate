import { type LoaderFunctionArgs } from "react-router";
import { createOAuth2Client, getOAuthClientCredentials, sessionStorage } from "../services/auth";

export async function loader({ request }: LoaderFunctionArgs) {
  const session = await sessionStorage.getSession(request.headers.get("Cookie"));
  const useTvClient = session.get("useTvClient") === true;
  const tokens = session.get("tokens");
  const refreshToken = tokens?.refresh_token;

  if (!refreshToken) {
    return Response.json(
      { error: "No refresh token available. Use response_type=code with access_type=offline to get a refresh token." },
      { status: 400 }
    );
  }

  const { clientId, clientSecret } = getOAuthClientCredentials(useTvClient);
  if (!clientId || !clientSecret) {
    return Response.json(
      { error: "OAuth client credentials are not configured on the server." },
      { status: 500 }
    );
  }

  try {
    const client = createOAuth2Client({ refresh_token: refreshToken }, undefined, useTvClient);

    // Refresh the access token
    const { credentials } = await client.refreshAccessToken();

    const updatedTokens = {
      ...tokens,
      ...credentials,
      refresh_token: credentials.refresh_token || refreshToken,
    };
    session.set("tokens", updatedTokens);

    return Response.json(
      { success: true, accessToken: credentials.access_token },
      {
        headers: { "Set-Cookie": await sessionStorage.commitSession(session) },
      }
    );
  } catch (error) {
    console.error("Error refreshing token:", error);
    return Response.json({ error: "Failed to refresh token" }, { status: 500 });
  }
}