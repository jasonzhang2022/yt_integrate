import { google } from "googleapis";
import type { Route } from "./+types/home";
import { Welcome } from "../welcome/welcome";
import { getSessionOAuth2Client } from "../services/auth";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "New React Router App" },
    { name: "description", content: "Welcome to React Router!" },
  ];
}

export async function loader({ request }: Route.LoaderArgs) {
  let channels = null;
  const { client } = await getSessionOAuth2Client(request);

  if (client) {
    const cookie = request.headers.get("cookie") || "";
    const useSandbox = cookie.includes("useSandboxApi=true");

    const youtube = google.youtube({
      version: "v3",
      auth: client,
      ...(useSandbox && { rootUrl: "https://autopush-youtube.sandbox.googleapis.com" })
    });
    try {
      const response = await youtube.channels.list({
        part: ["snippet", "id"],
        mine: true,
      });
      channels = response.data.items;
      console.info(response)
    } catch (error) {
      console.error("Error fetching channels:", error);
    }
  }

  return { channels, clientId: process.env.CLIENT_ID };
}

export default function Home({ loaderData }: Route.ComponentProps) {
  return <Welcome channels={loaderData.channels} clientId={loaderData.clientId} />;
}
