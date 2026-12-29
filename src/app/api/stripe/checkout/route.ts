import { NextRequest, NextResponse } from "next/server";
import { stripe, PRICE_ID, APP_URL } from "@/lib/stripe";
import { createClient } from "@supabase/supabase-js";
import { getRequestUser } from "@/lib/server-auth";

export async function POST(req: NextRequest) {
  if (!stripe || !PRICE_ID) {
    return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
  }

  // The account is taken from the sign-in, so nobody can act for another user
  const auth = await getRequestUser(req);
  if (!auth?.user.email) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const userId      = auth.user.id;
  const email       = auth.user.email;
  const displayName = auth.user.user_metadata?.display_name as string | undefined;

  // Find or create Stripe customer
  const supabaseUrl  = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey   = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabaseAdmin = supabaseUrl && serviceKey
    ? createClient(supabaseUrl, serviceKey)
    : null;

  let customerId: string | undefined;

  if (supabaseAdmin) {
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("stripe_customer_id")
      .eq("id", userId)
      .single();

    customerId = profile?.stripe_customer_id ?? undefined;
  }

  // If we have a stored customer ID, verify it's valid in the current mode (test vs live)
  if (customerId) {
    try {
      await stripe.customers.retrieve(customerId);
    } catch {
      // Customer doesn't exist in this mode — create a fresh one
      customerId = undefined;
    }
  }

  if (!customerId) {
    const customer = await stripe.customers.create({
      email,
      name: displayName ?? email,
      metadata: { supabase_user_id: userId },
    });
    customerId = customer.id;

    if (supabaseAdmin) {
      await supabaseAdmin
        .from("profiles")
        .upsert({ id: userId, stripe_customer_id: customerId }, { onConflict: "id" });
    }
  }

  // One free trial per account: anyone who has had a subscription before is charged right away
  const past = await stripe.subscriptions.list({ customer: customerId, status: "all", limit: 100 });

  // Never start a second subscription while one is still open, including one with a failed payment
  if (past.data.some((s) => ["active", "trialing", "past_due", "unpaid", "paused"].includes(s.status))) {
    return NextResponse.json({ error: "You already have a subscription. Refresh this page to manage it." }, { status: 409 });
  }

  const session = await stripe.checkout.sessions.create({
    customer: customerId,
    mode: "subscription",
    line_items: [{ price: PRICE_ID, quantity: 1 }],
    success_url: `${APP_URL}/subscription?success=true`,
    cancel_url:  `${APP_URL}/subscription?canceled=true`,
    allow_promotion_codes: true,
    subscription_data: past.data.length ? undefined : { trial_period_days: 7 },
  });

  return NextResponse.json({ url: session.url });
}
