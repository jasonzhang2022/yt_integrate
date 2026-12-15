import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("auth/google/callback", "routes/auth.callback.tsx"),
  route("auth/google/device/code", "routes/auth.device.code.ts"),
  route("auth/google/device/poll", "routes/auth.device.poll.ts"),
  route("channel-sections", "routes/channel-sections.ts"),
  route("auth/google/refresh", "routes/refresh-token.ts"),
  route("playlists", "routes/playlists.ts"),
] satisfies RouteConfig;
