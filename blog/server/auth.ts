// Reviewer sign-in check: verifies the Neon Auth JWT sent by the approval screen
// and allows only the emails listed in REVIEWER_EMAILS.

import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import { HttpError, type Env } from "./env";

const jwksCache = new Map<string, JWTVerifyGetKey>();

function jwksFor(authUrl: string) {
  let jwks = jwksCache.get(authUrl);
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(`${authUrl.replace(/\/$/, "")}/.well-known/jwks.json`));
    jwksCache.set(authUrl, jwks);
  }
  return jwks;
}

export async function requireReviewer(request: Request, env: Env): Promise<string> {
  if (!env.NEON_AUTH_URL) throw new HttpError(503, "Sign-in is not configured.");
  const header = request.headers.get("Authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) throw new HttpError(401, "Please sign in.");

  const origin = new URL(env.NEON_AUTH_URL).origin;
  let email: unknown;
  try {
    const { payload } = await jwtVerify(token, jwksFor(env.NEON_AUTH_URL), {
      algorithms: ["EdDSA"],
      issuer: origin,
      audience: origin,
    });
    email = payload.email;
    // Someone could register a reviewer's address without owning it, so an unverified email is refused.
    // Also turn off open sign-up in Neon Auth once the reviewer accounts exist (see blog/README.md).
    if (payload.email_verified === false || payload.emailVerified === false) email = undefined;
  } catch {
    throw new HttpError(401, "Your session has expired. Please sign in again.");
  }

  const allowed = (env.REVIEWER_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (typeof email !== "string" || !allowed.includes(email.toLowerCase())) {
    throw new HttpError(403, "This account isn't on the reviewer list.");
  }
  return email.toLowerCase();
}
