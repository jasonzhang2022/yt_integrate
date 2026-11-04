import { type LoaderFunctionArgs } from "react-router";
import { google } from "googleapis";
import { getSessionOAuth2Client } from "../services/auth";

export async function loader({ request }: LoaderFunctionArgs) {
  const { client } = await getSessionOAuth2Client(request);
  if (!client) {
    return Response.json({ error: "No access token available" }, { status: 401 });
  }

  const cookie = request.headers.get("cookie") || "";
  const useSandbox = cookie.includes("useSandboxApi=true");

  const youtube = google.youtube({ 
    version: "v3", 
    auth: client,
    ...(useSandbox && { rootUrl: " https://autopush-youtube.sandbox.googleapis.com" })
  });

  try {
    const response = await youtube.channelSections.list(
      {
        part: ["snippet", "contentDetails"],
        mine: true,
      },
      {
        headers: { "x-yt-jz-test": "1" },
      }
    );
    console.log("Response Data:", response.data);
    return Response.json(response.data);
  } catch (error) {
    console.error("YouTube API Error:", error);
    return Response.json({ error: "Failed to fetch channel sections" }, { status: 500 });
  }
}