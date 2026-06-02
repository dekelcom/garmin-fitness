import crypto from "node:crypto";

export const GARMIN_OAUTH = {
  requestToken: "https://connectapi.garmin.com/oauth-service/oauth/request_token",
  authorize: "https://connect.garmin.com/oauthConfirm",
  accessToken: "https://connectapi.garmin.com/oauth-service/oauth/access_token",
} as const;

export const GARMIN_API_BASE = "https://apis.garmin.com";

export type OAuthCredentials = {
  consumerKey: string;
  consumerSecret: string;
  token?: string;
  tokenSecret?: string;
};

type SignParams = {
  method: "GET" | "POST" | "PUT" | "DELETE";
  url: string;
  query?: Record<string, string>;
  oauth?: Record<string, string>;
  creds: OAuthCredentials;
};

const rfc3986 = (s: string) =>
  encodeURIComponent(s).replace(/[!*'()]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());

function baseString(method: string, url: string, params: Record<string, string>): string {
  const sorted = Object.keys(params)
    .sort()
    .map((k) => `${rfc3986(k)}=${rfc3986(params[k])}`)
    .join("&");
  return [method.toUpperCase(), rfc3986(url), rfc3986(sorted)].join("&");
}

function sign(base: string, consumerSecret: string, tokenSecret = ""): string {
  const key = `${rfc3986(consumerSecret)}&${rfc3986(tokenSecret)}`;
  return crypto.createHmac("sha1", key).update(base).digest("base64");
}

/**
 * Build the Authorization header for an OAuth 1.0a signed request.
 * Garmin Connect uses HMAC-SHA1 — see the program docs for current spec.
 */
export function authHeader({ method, url, query = {}, oauth = {}, creds }: SignParams): string {
  const oauthParams: Record<string, string> = {
    oauth_consumer_key: creds.consumerKey,
    oauth_nonce: crypto.randomBytes(16).toString("hex"),
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
    oauth_version: "1.0",
    ...oauth,
  };
  if (creds.token) oauthParams.oauth_token = creds.token;

  const allParams = { ...query, ...oauthParams };
  const signature = sign(baseString(method, url, allParams), creds.consumerSecret, creds.tokenSecret);
  oauthParams.oauth_signature = signature;

  const header = Object.keys(oauthParams)
    .sort()
    .map((k) => `${rfc3986(k)}="${rfc3986(oauthParams[k])}"`)
    .join(", ");
  return `OAuth ${header}`;
}

function parseFormResponse(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const pair of text.split("&")) {
    const [k, v] = pair.split("=");
    if (k) out[decodeURIComponent(k)] = decodeURIComponent(v ?? "");
  }
  return out;
}

export async function fetchRequestToken(
  creds: OAuthCredentials,
  callbackUrl: string,
): Promise<{ token: string; tokenSecret: string }> {
  const header = authHeader({
    method: "POST",
    url: GARMIN_OAUTH.requestToken,
    oauth: { oauth_callback: callbackUrl },
    creds,
  });
  const res = await fetch(GARMIN_OAUTH.requestToken, {
    method: "POST",
    headers: { Authorization: header },
  });
  if (!res.ok) throw new Error(`Garmin request_token failed: ${res.status} ${await res.text()}`);
  const parsed = parseFormResponse(await res.text());
  return { token: parsed.oauth_token, tokenSecret: parsed.oauth_token_secret };
}

export async function exchangeAccessToken(
  creds: OAuthCredentials,
  requestToken: string,
  requestTokenSecret: string,
  verifier: string,
): Promise<{ token: string; tokenSecret: string }> {
  const header = authHeader({
    method: "POST",
    url: GARMIN_OAUTH.accessToken,
    oauth: { oauth_verifier: verifier },
    creds: { ...creds, token: requestToken, tokenSecret: requestTokenSecret },
  });
  const res = await fetch(GARMIN_OAUTH.accessToken, {
    method: "POST",
    headers: { Authorization: header },
  });
  if (!res.ok) throw new Error(`Garmin access_token failed: ${res.status} ${await res.text()}`);
  const parsed = parseFormResponse(await res.text());
  return { token: parsed.oauth_token, tokenSecret: parsed.oauth_token_secret };
}

export function buildAuthorizeUrl(requestToken: string): string {
  return `${GARMIN_OAUTH.authorize}?oauth_token=${encodeURIComponent(requestToken)}`;
}
