import { NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";

const url     = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/**
 * Confirms who sent a request from its "Authorization: Bearer <token>" header.
 * Server routes must use this user, never an ID sent in the request body.
 *
 * `db` is the service-role client when the key is configured (server only),
 * otherwise a client limited to what this user is allowed to do.
 */
export async function getRequestUser(req: NextRequest) {
  const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!token || !url || !anonKey) return null;

  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const asUser = createClient(url, anonKey, {
    ...options,
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await asUser.auth.getUser(token);
  if (error || !data.user) return null;

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return { user: data.user, db: serviceKey ? createClient(url, serviceKey, options) : asUser };
}
