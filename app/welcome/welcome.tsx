import { useState, useEffect } from "react";
import { Form } from "react-router";
import logoDark from "./logo-dark.svg";
import logoLight from "./logo-light.svg";

export type RawEndpointResponse = {
  endpoint: string;
  status: number | null;
  ok: boolean;
  body: unknown;
  error?: string;
};

type ScopeOption = {
  id: string;
  label: string;
  values: string[];
};

const SCOPE_OPTIONS: ScopeOption[] = [
  {
    id: "https://www.googleapis.com/auth/youtube",
    label: "https://www.googleapis.com/auth/youtube",
    values: ["https://www.googleapis.com/auth/youtube"],
  },
  {
    id: "https://www.googleapis.com/auth/youtube.readonly",
    label: "https://www.googleapis.com/auth/youtube.readonly",
    values: ["https://www.googleapis.com/auth/youtube.readonly"],
  },
  {
    id: "https://www.googleapis.com/auth/youtubepartner",
    label: "https://www.googleapis.com/auth/youtubepartner",
    values: ["https://www.googleapis.com/auth/youtubepartner"],
  },
  {
    id: "https://www.googleapis.com/auth/youtube.upload",
    label: "https://www.googleapis.com/auth/youtube.upload",
    values: ["https://www.googleapis.com/auth/youtube.upload"],
  },
  {
    id: "https://www.googleapis.com/auth/youtube.force-ssl",
    label: "https://www.googleapis.com/auth/youtube.force-ssl",
    values: ["https://www.googleapis.com/auth/youtube.force-ssl"],
  },
  {
    id: "https://www.googleapis.com/auth/yt-analytics.readonly",
    label: "https://www.googleapis.com/auth/yt-analytics.readonly",
    values: ["https://www.googleapis.com/auth/yt-analytics.readonly"],
  },
  {
    id: "https://www.googleapis.com/auth/yt-analytics-monetary.readonly",
    label: "https://www.googleapis.com/auth/yt-analytics-monetary.readonly",
    values: ["https://www.googleapis.com/auth/yt-analytics-monetary.readonly"],
  },
  {
    id: "https://www.googleapis.com/auth/youtube.creator-community",
    label: "https://www.googleapis.com/auth/youtube.creator-community",
    values: ["https://www.googleapis.com/auth/youtube.creator-community"],
  },
  {
    id: "https://www.googleapis.com/auth/youtube.channel-memberships.creator",
    label: "https://www.googleapis.com/auth/youtube.channel-memberships.creator",
    values: ["https://www.googleapis.com/auth/youtube.channel-memberships.creator"],
  },
  {
    id: "https://www.googleapis.com/auth/youtube.third-party-link.creator",
    label: "https://www.googleapis.com/auth/youtube.third-party-link.creator",
    values: ["https://www.googleapis.com/auth/youtube.third-party-link.creator"],
  },
  {
    id: "email,profile,openid",
    label: "email,profile,openid",
    values: ["email", "profile", "openid"],
  },
  {
    id: "https://www.googleapis.com/auth/drive.readonly",
    label: "https://www.googleapis.com/auth/drive.readonly",
    values: ["https://www.googleapis.com/auth/drive.readonly"],
  },
  {
    id: "https://www.googleapis.com/auth/drive.file",
    label: "https://www.googleapis.com/auth/drive.file",
    values: ["https://www.googleapis.com/auth/drive.file"],
  },
  {
    id: "https://www.googleapis.com/auth/home.platform.selected.devices",
    label: "https://www.googleapis.com/auth/home.platform.selected.devices",
    values: ["https://www.googleapis.com/auth/home.platform.selected.devices"],
  },
  {
    id: "https://www.googleapis.com/auth/dataportability.youtube.music",
    label: "https://www.googleapis.com/auth/dataportability.youtube.music",
    values: ["https://www.googleapis.com/auth/dataportability.youtube.music"],
  },
];

const GOOGLE_AUTH_SCOPE_PREFIX = "https://www.googleapis.com/auth/";
const OIDC_SHORT_SCOPES = new Set(["openid", "email", "profile"]);

function normalizeCustomScope(rawScope: string): string {
  const trimmed = rawScope.trim();
  if (!trimmed) return "";
  if (
    trimmed.startsWith(GOOGLE_AUTH_SCOPE_PREFIX) ||
    /^https?:\/\//i.test(trimmed) ||
    OIDC_SHORT_SCOPES.has(trimmed)
  ) {
    return trimmed;
  }
  return `${GOOGLE_AUTH_SCOPE_PREFIX}${trimmed.replace(/^\/+/, "")}`;
}

const OAUTH_PLAYGROUND_CLIENT_ID = "407408718192.apps.googleusercontent.com";

const DEFAULT_SELECTED_SCOPES = [
  "https://www.googleapis.com/auth/youtube",
  "https://www.googleapis.com/auth/youtube.readonly",
  "https://www.googleapis.com/auth/youtube.force-ssl",
  "email,profile,openid",
];

export function Welcome({
  channels,
  clientId,
  tokenInfo,
  userInfo,
  accessToken,
  refreshToken,
}: {
  channels?: any[] | null;
  clientId?: string;
  tokenInfo?: RawEndpointResponse | null;
  userInfo?: RawEndpointResponse | null;
  accessToken?: string | null;
  refreshToken?: string | null;
}) {
  const [channel, setChannel] = useState<string | null>(null);
  const [playlists, setPlaylists] = useState<any>(null);
  const [useProdEndpoint, setUseProdEndpoint] = useState(true);
  const [enableYtPermissions, setEnableYtPermissions] = useState(true);
  const [triggerOnePick, setTriggerOnePick] = useState(false);
  const [includeGrantedScopes, setIncludeGrantedScopes] = useState(false);
  const [useCodeResponseType, setUseCodeResponseType] = useState(true);
  const [useOfflineAccessType, setUseOfflineAccessType] = useState(true);
  const [usePlaygroundClientId, setUsePlaygroundClientId] = useState(false);
  const [selectedScopes, setSelectedScopes] = useState<string[]>(DEFAULT_SELECTED_SCOPES);
  const [customScopes, setCustomScopes] = useState("");
  const [useSandboxApi, setUseSandboxApi] = useState(false);
  const [origin, setOrigin] = useState("");
  const [authUrlInput, setAuthUrlInput] = useState("");
  const [currentAccessToken, setCurrentAccessToken] = useState<string | null>(accessToken ?? null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  useEffect(() => {
    setCurrentAccessToken(accessToken ?? null);
  }, [accessToken]);

  const copyToClipboard = (field: string, value: string) => {
    navigator.clipboard?.writeText(value).then(() => {
      setCopiedField(field);
      setTimeout(() => setCopiedField((prev) => (prev === field ? null : prev)), 1500);
    });
  };

  const parsedCustomScopes = Array.from(
    new Set(
      customScopes
        .split(/[\s,]+/)
        .map(normalizeCustomScope)
        .filter(Boolean)
    )
  );

  const buildAuthUrl = (currentOrigin: string) => {
    const redirectUri = `${currentOrigin}/auth/google/callback`;
    const checkedScopes = SCOPE_OPTIONS
      .filter((opt) => selectedScopes.includes(opt.id))
      .flatMap((opt) => opt.values);
    const scopes = Array.from(new Set([...checkedScopes, ...parsedCustomScopes]));
    const scope = scopes.join(" ");
    const baseUrl = useProdEndpoint
      ? "https://accounts.google.com/o/oauth2/v2/auth"
      : "https://accounts.sandbox.google.com/o/oauth2/v2/auth";
    const responseType = useCodeResponseType ? "code" : "token";
    const accessType = useOfflineAccessType ? "offline" : "online";
    const activeClientId = usePlaygroundClientId ? OAUTH_PLAYGROUND_CLIENT_ID : clientId;
    let authUrl = `${baseUrl}?client_id=${activeClientId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=${responseType}`;
    if (scope) authUrl += `&scope=${encodeURIComponent(scope)}`;
    if (includeGrantedScopes) authUrl += "&include_granted_scopes=true";
    authUrl += `&state=state_parameter_passthrough_value`;
    if (useCodeResponseType) authUrl += `&access_type=${accessType}`;
    authUrl += `&prompt=consent`;
    if (enableYtPermissions) authUrl += "&enable_yt_permissions=true";
    if (triggerOnePick) authUrl += "&trigger_onepick=true";
    return authUrl;
  };

  const generatedAuthUrl = origin ? buildAuthUrl(origin) : "";

  useEffect(() => {
    if (generatedAuthUrl) {
      setAuthUrlInput(generatedAuthUrl);
    }
  }, [generatedAuthUrl]);

  const isAuthUrlCustomized = Boolean(generatedAuthUrl && authUrlInput !== generatedAuthUrl);

  const toggleScope = (scopeId: string) => {
    setSelectedScopes((prev) =>
      prev.includes(scopeId) ? prev.filter((id) => id !== scopeId) : [...prev, scopeId]
    );
  };



  useEffect(() => {
    // Check for error in URL query params
    const searchParams = new URLSearchParams(window.location.search);
    const error = searchParams.get("error");

    // Initialize state from cookie/window on mount
    setOrigin(window.location.origin);
    setUseSandboxApi(document.cookie.includes("useSandboxApi=true"));

    if (error) {
      console.error("Auth error:", error);
      window.history.replaceState(null, "", window.location.pathname);
    }

    const handleAuthMessage = (event: MessageEvent) => {
      if (event.data === "auth_complete") {
        window.location.reload();
      }
    };
    window.addEventListener("message", handleAuthMessage);

    const bc = new BroadcastChannel("auth_channel");
    bc.onmessage = handleAuthMessage;

    return () => {
      window.removeEventListener("message", handleAuthMessage);
      bc.close();
    };
  }, []);

  return (
    <main className="flex justify-center pt-10 pb-8 px-4">
        <div className="w-full max-w-7xl flex flex-col gap-6 min-h-0">
          <div className="rounded-3xl border border-amber-200 bg-amber-50/80 dark:border-amber-800/60 dark:bg-amber-950/30 px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                Reminder: Revoke all existing OAuth authorizations before each test case.
              </p>
              <p className="text-sm text-amber-800 dark:text-amber-300">
                Make sure to switch to{" "}
                <span className="rounded bg-amber-200/80 dark:bg-amber-800/70 px-1.5 py-0.5 font-semibold text-amber-950 dark:text-amber-100">
                  the right Google account or brand account
                </span>{" "}
                first, then remove this app&apos;s OAuth authorization on{" "}
                <a
                  href="https://myaccount.google.com/permissions"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium underline hover:text-amber-950 dark:hover:text-amber-100 break-words"
                >
                  https://myaccount.google.com/permissions
                </a>
                .
              </p>
            </div>
            <div className="shrink-0 flex flex-wrap items-center gap-2">
              <a
                href="https://myaccount.google.com/permissions"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 dark:focus:ring-offset-gray-900"
              >
                Manage Linked Apps
              </a>
              <a
                href="https://myaccount.google.com/brandaccounts?pageId=none"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-gray-900"
              >
                See Brand Accounts
              </a>
              <Form method="post">
                <input type="hidden" name="intent" value="forget_tokens" />
                <button
                  type="submit"
                  onClick={() => {
                    setChannel(null);
                    setPlaylists(null);
                    setCurrentAccessToken(null);
                  }}
                  className="inline-flex items-center justify-center rounded-lg bg-red-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 dark:focus:ring-offset-gray-900 cursor-pointer"
                >
                  Forget Tokens
                </button>
              </Form>
            </div>
          </div>
          <div className="w-full grid grid-cols-1 lg:grid-cols-2 gap-6 items-start min-h-0">
            <div className="w-full space-y-6 actions">
              <div className="rounded-3xl border border-gray-200 p-6 dark:border-gray-700 space-y-4">
                <p className="leading-6 text-gray-700 dark:text-gray-200 text-center font-semibold">
                  YouTube Channel Selection
                </p>
                <div className="flex flex-col items-center gap-4">
                  {channels && channels.length > 0 ? (
                    <div className="w-full overflow-x-auto">
                      <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
                        <thead className="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700 dark:text-gray-400">
                          <tr>
                            <th scope="col" className="px-6 py-3">Channel Name</th>
                            <th scope="col" className="px-6 py-3">Channel ID</th>
                            <th scope="col" className="px-6 py-3">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {channels.map((c: any) => (
                            <tr key={c.id} className="bg-white border-b dark:bg-gray-800 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600">
                              <td className="px-6 py-4 font-medium text-gray-900 whitespace-nowrap dark:text-white">
                                {c.snippet.title}
                              </td>
                              <td className="px-6 py-4">
                                {c.id}
                              </td>
                              <td className="px-6 py-4">
                                <button
                                  onClick={() => {
                                    setChannel(c.snippet.title);
                                    fetch(`/playlists?channelId=${c.id}`)
                                      .then((res) => res.json())
                                      .then((data) => setPlaylists(data))
                                      .catch((err) => console.error(err));
                                  }}
                                  className="font-medium text-blue-600 dark:text-blue-500 hover:underline"
                                >
                                  Show Playlists
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-sm text-gray-500 dark:text-gray-400">No channel selected</p>
                  )}
                  <div className="flex flex-col gap-2 w-full max-w-2xl my-2">
                    <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={enableYtPermissions}
                        onChange={(e) => setEnableYtPermissions(e.target.checked)}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                      channel picker (&enable_yt_permissions=true)
                    </label>
                    <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={triggerOnePick}
                        onChange={(e) => setTriggerOnePick(e.target.checked)}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                      OnePick(&trigger_onepick=true)
                    </label>
                    <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeGrantedScopes}
                        onChange={(e) => setIncludeGrantedScopes(e.target.checked)}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                      include_granted_scopes=true
                    </label>
                  </div>
                  <details open className="w-full max-w-2xl rounded-2xl border border-gray-200 dark:border-gray-700 p-4 bg-gray-50/50 dark:bg-gray-900/30">
                    <summary className="text-sm font-semibold text-gray-700 dark:text-gray-200 cursor-pointer select-none">
                      Advanced
                    </summary>
                    <div className="flex flex-col gap-2 pt-3">
                      <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={useCodeResponseType}
                          onChange={(e) => setUseCodeResponseType(e.target.checked)}
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                        response_type=code (token if unchecked)
                      </label>
                      <label
                        className={`flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200 ${
                          useCodeResponseType ? "cursor-pointer" : "opacity-50 cursor-not-allowed"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={useOfflineAccessType}
                          disabled={!useCodeResponseType}
                          onChange={(e) => setUseOfflineAccessType(e.target.checked)}
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 disabled:cursor-not-allowed"
                        />
                        access_type=offline (online if unchecked{!useCodeResponseType ? "; omitted for response_type=token" : ""})
                      </label>
                      <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={useProdEndpoint}
                          onChange={(e) => setUseProdEndpoint(e.target.checked)}
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                        Use Prod Authorization Endpoint (uncheck for Autopush)
                      </label>
                      <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={useSandboxApi}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setUseSandboxApi(checked);
                            document.cookie = `useSandboxApi=${checked}; path=/`;
                          }}
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                        Use Sandbox YouTube API
                      </label>
                      <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={usePlaygroundClientId}
                          onChange={(e) => setUsePlaygroundClientId(e.target.checked)}
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                        Use OAuth playground client id
                      </label>
                    </div>
                  </details>
                  <div className="w-full max-w-2xl rounded-2xl border border-gray-200 dark:border-gray-700 p-4 space-y-3 bg-gray-50/50 dark:bg-gray-900/30">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                        Scopes{" "}
                        <span className="font-normal text-gray-500 dark:text-gray-400">
                          ({selectedScopes.length} selected
                          {parsedCustomScopes.length > 0 ? ` + ${parsedCustomScopes.length} custom` : ""})
                        </span>
                      </p>
                      <div className="flex items-center gap-3 text-xs">
                        <button
                          type="button"
                          onClick={() => setSelectedScopes(SCOPE_OPTIONS.map((opt) => opt.id))}
                          className="text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          Select all
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedScopes([]);
                            setCustomScopes("");
                          }}
                          className="text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          Clear
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedScopes(DEFAULT_SELECTED_SCOPES);
                            setCustomScopes("");
                          }}
                          className="text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          Reset default
                        </button>
                      </div>
                    </div>
                    <div className="flex flex-col gap-1">
                      {SCOPE_OPTIONS.map((scopeOption) => (
                        <label
                          key={scopeOption.id}
                          className="flex items-center gap-2.5 text-gray-700 dark:text-gray-200 cursor-pointer rounded-lg px-2 py-1 hover:bg-gray-100 dark:hover:bg-gray-800/60"
                        >
                          <input
                            type="checkbox"
                            checked={selectedScopes.includes(scopeOption.id)}
                            onChange={() => toggleScope(scopeOption.id)}
                            className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 shrink-0"
                          />
                          <span className="font-mono text-xs break-all">{scopeOption.label}</span>
                        </label>
                      ))}
                    </div>
                    <div className="pt-2 border-t border-gray-200 dark:border-gray-700 space-y-1.5">
                      <label
                        htmlFor="custom-scopes"
                        className="block text-xs font-medium text-gray-600 dark:text-gray-300"
                      >
                        Additional / custom scopes (space, comma, or newline separated;{" "}
                        <span className="font-mono">https://www.googleapis.com/auth/</span> is added automatically if omitted)
                      </label>
                      <textarea
                        id="custom-scopes"
                        rows={2}
                        value={customScopes}
                        onChange={(e) => setCustomScopes(e.target.value)}
                        placeholder="e.g. calendar.readonly or https://www.googleapis.com/auth/calendar.readonly"
                        className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 font-mono text-xs text-gray-800 dark:text-gray-100 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                      {parsedCustomScopes.length > 0 && (
                        <p className="font-mono text-[11px] text-gray-500 dark:text-gray-400 break-all">
                          Normalized: {parsedCustomScopes.join(" ")}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              {playlists && (
                <div className="playlists rounded-3xl border border-gray-200 p-6 dark:border-gray-700 space-y-4 overflow-auto max-h-[400px] w-full">
                  {playlists.items && playlists.items.length > 0 ? (
                    <div className="w-full overflow-x-auto">
                      <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
                        <thead className="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700 dark:text-gray-400">
                          <tr>
                            <th scope="col" className="px-6 py-3">Playlist ID</th>
                            <th scope="col" className="px-6 py-3">Title</th>
                          </tr>
                        </thead>
                        <tbody>
                          {playlists.items.map((playlist: any) => (
                            <tr key={playlist.id} className="bg-white border-b dark:bg-gray-800 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600">
                              <td className="px-6 py-4 font-medium text-gray-900 whitespace-nowrap dark:text-white">
                                {playlist.id}
                              </td>
                              <td className="px-6 py-4">
                                {playlist.snippet?.title}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-sm text-gray-500 dark:text-gray-400">No playlists found</p>
                  )}
                </div>
              )}
            </div>
            <div className="w-full space-y-6">
              <div className="rounded-3xl border border-gray-200 p-6 dark:border-gray-700 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="customize-auth-url"
                    className="text-sm font-semibold text-gray-800 dark:text-gray-100"
                  >
                    Customize auth url
                  </label>
                  <div className="flex items-center gap-3 text-xs">
                    {isAuthUrlCustomized && (
                      <button
                        type="button"
                        onClick={() => setAuthUrlInput(generatedAuthUrl)}
                        className="font-medium text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                    {authUrlInput && (
                      <button
                        type="button"
                        onClick={() => copyToClipboard("authUrl", authUrlInput)}
                        className="font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        {copiedField === "authUrl" ? "Copied!" : "Copy"}
                      </button>
                    )}
                  </div>
                </div>
                <textarea
                  id="customize-auth-url"
                  rows={10}
                  value={authUrlInput}
                  onChange={(e) => setAuthUrlInput(e.target.value)}
                  placeholder="Loading..."
                  className="w-full rounded-xl border border-gray-300 dark:border-gray-600 bg-gray-100 dark:bg-gray-900 p-4 text-xs font-mono text-gray-800 dark:text-gray-200 break-all focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      const targetUrl = authUrlInput.trim() || buildAuthUrl(window.location.origin);
                      console.log("Final Auth URL:", targetUrl);
                      window.location.href = targetUrl;
                    }}
                    className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-gray-800 cursor-pointer"
                  >
                    {channels && channels.length > 0 ? "Change Channel" : "Select Channel"}
                  </button>
                </div>
              </div>
              {[
                {
                  title: "OAuth Token Info",
                  note: null as string | null,
                  defaultEndpoint: "https://oauth2.googleapis.com/tokeninfo",
                  data: tokenInfo,
                },
                {
                  title: "OAuth user info",
                  note: "Available when email,profile,openid is checked",
                  defaultEndpoint: "https://www.googleapis.com/oauth2/v2/userinfo",
                  data: userInfo,
                },
              ].map(({ title, note, defaultEndpoint, data }) => (
                <div
                  key={title}
                  className="rounded-3xl border border-gray-200 p-6 dark:border-gray-700 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-1">
                      <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-100 flex flex-wrap items-center gap-2">
                        <span>{title}</span>
                        {note && (
                          <span className="rounded bg-amber-200/80 dark:bg-amber-800/70 px-1.5 py-0.5 text-xs font-semibold text-amber-950 dark:text-amber-100">
                            {note}
                          </span>
                        )}
                      </h2>
                      <p className="text-xs font-mono text-gray-500 dark:text-gray-400 break-all">
                        {data?.endpoint || defaultEndpoint}
                      </p>
                    </div>
                    {data && (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${data.ok
                            ? "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300"
                            : "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300"
                          }`}
                      >
                        {data.status !== null ? `HTTP ${data.status}` : "Network Error"}
                      </span>
                    )}
                  </div>
                  {data ? (
                    <pre className="overflow-x-auto rounded-xl bg-gray-100 dark:bg-gray-900 p-4 text-xs font-mono text-gray-800 dark:text-gray-200 whitespace-pre-wrap break-all">
                      {data.error
                        ? data.error
                        : typeof data.body === "string"
                          ? data.body || "(empty response)"
                          : JSON.stringify(data.body, null, 2)}
                    </pre>
                  ) : (
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      No token yet. Authorize to inspect raw response.
                    </p>
                  )}
                </div>
              ))}
              <div className="rounded-3xl border border-gray-200 p-6 dark:border-gray-700 space-y-4">
                <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                  OAuth Tokens
                </h2>
                {[
                  { id: "accessToken", label: "Access Token", value: currentAccessToken },
                  { id: "refreshToken", label: "Refresh Token", value: refreshToken ?? null },
                ].map(({ id, label, value }) => (
                  <div key={id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-medium text-gray-600 dark:text-gray-300">
                        {label}
                      </p>
                      {value && (
                        <button
                          type="button"
                          onClick={() => copyToClipboard(id, value)}
                          className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          {copiedField === id ? "Copied!" : "Copy"}
                        </button>
                      )}
                    </div>
                    {value ? (
                      <pre className="overflow-x-auto rounded-xl bg-gray-100 dark:bg-gray-900 p-3 text-xs font-mono text-gray-800 dark:text-gray-200 whitespace-pre-wrap break-all">
                        {value}
                      </pre>
                    ) : (
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        None
                      </p>
                    )}
                  </div>
                ))}
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      fetch("/auth/google/refresh")
                        .then((res) => res.json())
                        .then((data) => {
                          if (data.error) alert(data.error);
                          else {
                            if (data.accessToken) setCurrentAccessToken(data.accessToken);
                            alert("Access token refreshed successfully!");
                          }
                        })
                        .catch((err) => console.error(err));
                    }}
                    className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 dark:focus:ring-offset-gray-800 cursor-pointer"
                  >
                    New Access Token
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
    </main>
  );
}
