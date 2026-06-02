import { NextResponse, type NextRequest } from "next/server";
import { exchangeAccessToken } from "@/lib/garmin/oauth";
import { loadStore, updateStore } from "@/lib/garmin/store";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const token = url.searchParams.get("oauth_token");
  const verifier = url.searchParams.get("oauth_verifier");
  const base = process.env.APP_BASE_URL || "http://localhost:3000";

  if (!token || !verifier) {
    return NextResponse.json({ error: "Missing oauth_token / oauth_verifier." }, { status: 400 });
  }

  const store = await loadStore();
  const pending = store.requestTokens[token];
  if (!pending) {
    return NextResponse.json({ error: "Unknown request token." }, { status: 400 });
  }

  const consumerKey = process.env.GARMIN_CONSUMER_KEY!;
  const consumerSecret = process.env.GARMIN_CONSUMER_SECRET!;

  const { token: accessToken, tokenSecret: accessTokenSecret } = await exchangeAccessToken(
    { consumerKey, consumerSecret },
    token,
    pending.tokenSecret,
    verifier,
  );

  await updateStore((s) => {
    delete s.requestTokens[token];
    s.user = {
      userId: "self",
      accessToken,
      accessTokenSecret,
      connectedAt: Date.now(),
    };
  });

  return NextResponse.redirect(`${base}/dashboard`);
}
