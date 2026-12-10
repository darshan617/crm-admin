import Echo from "laravel-echo";
import Pusher from "pusher-js";

if (typeof window !== "undefined") {
  window.Pusher = Pusher;
}

const trimSlash = (value = "") => String(value).replace(/\/+$/, "");

const resolveAuthEndpoint = (realtime = {}) => {
  const explicit =
    realtime.auth_endpoint_api ||
    realtime.auth_endpoint ||
    realtime.authEndpoint ||
    "";

  if (/^https?:\/\//i.test(explicit)) {
    return explicit;
  }

  const baseUrl = trimSlash(process.env.NEXT_PUBLIC_BACKEND_BASE_URL || "");
  const authPath =
    explicit || realtime.auth_path || "/api/crm/chat/broadcasting/auth";

  if (!baseUrl) return authPath;
  if (authPath.startsWith("/")) return `${baseUrl}${authPath}`;
  return `${baseUrl}/${authPath}`;
};

export function createEcho(token, realtime = {}) {
  const authEndpoint = resolveAuthEndpoint(realtime);

  if (!realtime?.key) {
    throw new Error("Realtime key is missing.");
  }

  if (!authEndpoint) {
    throw new Error("Realtime auth endpoint is missing.");
  }

  if (!token) {
    throw new Error("Auth token is missing for realtime chat.");
  }

  const options = {
    broadcaster: "pusher",
    key: realtime.key,
    forceTLS: realtime.forceTLS ?? true,
    enabledTransports: ["ws", "wss"],
    authEndpoint,
    auth: {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
    },
  };

  if (realtime.cluster) options.cluster = realtime.cluster;
  if (realtime.wsHost || realtime.host) {
    options.wsHost = realtime.wsHost || realtime.host;
  }
  if (realtime.wsPort) options.wsPort = Number(realtime.wsPort);
  if (realtime.wssPort) options.wssPort = Number(realtime.wssPort);

  console.log("[echo create]", {
    key: realtime.key,
    cluster: realtime.cluster || null,
    authEndpoint,
    wsHost: options.wsHost || null,
    forceTLS: options.forceTLS,
  });

  return new Echo(options);
}
