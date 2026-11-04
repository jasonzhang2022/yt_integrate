import { type LoaderFunctionArgs, redirect } from "react-router";
import {
  createOAuth2Client,
  sessionStorage,
} from "../services/auth";

export async function loader({ request }: LoaderFunctionArgs) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const CLIENT_ID = process.env.CLIENT_ID;
  const CLIENT_SECRET = process.env.CLIENT_SECRET;

  if (!code) {
    return redirect("/?error=missing_code");
  }

  if (!CLIENT_ID || !CLIENT_SECRET) {
    return redirect("/?error=server_configuration_error");
  }

  try {
    // 1. Exchange Authorization Code for Tokens
    const redirectUri = `${url.origin}/auth/google/callback`;
    const client = createOAuth2Client(undefined, redirectUri);
    const { tokens } = await client.getToken({ code, redirect_uri: redirectUri });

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