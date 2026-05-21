import { NextResponse } from "next/server";
import { buildAuthorizeUrl, fetchRequestToken } from "@/lib/garmin/oauth";
import { updateStore } from "@/lib/garmin/store";

export async function GET() {
  const consumerKey = process.env.GARMIN_CONSUMER_KEY;
  const consumerSecret = process.env.GARMIN_CONSUMER_SECRET;
  const base = process.env.APP_BASE_URL || "http://localhost:3000";
  const mock = process.env.MOCK_MODE === "1";

  if (mock) {
    await updateStore((s) => {
      s.user = {
        userId: "mock-user",
        accessToken: "mock-token",
        accessTokenSecret: "mock-secret",
        connectedAt: Date.now(),
      };
    });
    return NextResponse.redirect(`${base}/dashboard`);
  }

  if (!consumerKey || !consumerSecret) {
    return NextResponse.json(
      { error: "Missing GARMIN_CONSUMER_KEY / GARMIN_CONSUMER_SECRET in environment." },
      { status: 500 },
    );
  }

  const callbackUrl = `${base}/api/auth/callback`;
  const { token, tokenSecret } = await fetchRequestToken(
    { consumerKey, consumerSecret },
    callbackUrl,
  );

  await updateStore((s) => {
    s.requestTokens[token] = { tokenSecret, createdAt: Date.now() };
  });

  return NextResponse.redirect(buildAuthorizeUrl(token));
}
