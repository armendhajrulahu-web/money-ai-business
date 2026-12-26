/*
===========================================
 MONEY AI BUSINESS ULTIMATE
 CLOUDFLARE WORKER API v1.4.0

 STRIPE TEST + D1 + DELIVERY MODULE

 - Verification des signatures Stripe
 - Verification des paiements
 - Verification du produit et du prix
 - Enregistrement des commandes D1
 - Protection contre les doublons
 - Module de livraison integre
 - Paiements reels desactives
 - Livraison automatique desactivee
===========================================
*/

import {
  handleDownload
} from "./delivery.js";

const CONFIG = {
  application: "MONEY AI BUSINESS ULTIMATE",
  version: "1.4.0",

  stripeMode: "test",

  productId: "prod_VsNgGEVBIX96tl",

  productName: "Inventaire Maison PRO Mobile V3.2",

  priceId: "price_1UqcvSJKG13owlgEERLQ7Fh",

  amount: 1990,

  currency: "chf",

  paymentsEnabled: false,

  automaticDelivery: false
};

const encoder = new TextEncoder();


// ==========================================
// REPONSES JSON
// ==========================================

function respond(data, status = 200) {

  return new Response(
    JSON.stringify(data, null, 2),
    {
      status,

      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff"
      }
    }
  );

}


// ==========================================
// VERIFICATION SIGNATURE STRIPE
// ==========================================

async function verifyStripeWebhook(request, secret) {

  const header = request.headers.get(
    "Stripe-Signature"
  );

  if (
    !header ||
    !secret ||
    !secret.startsWith("whsec_")
  ) {
    return null;
  }

  const parts = header
    .split(",")
    .map(part => part.trim());

  const timestamp = parts
    .find(part => part.startsWith("t="))
    ?.slice(2);

  const signatures = parts
    .filter(part => part.startsWith("v1="))
    .map(part => part.slice(3));

  if (
    !timestamp ||
    !/^\d+$/.test(timestamp) ||
    signatures.length === 0
  ) {
    return null;
  }

  const now = Math.floor(Date.now() / 1000);

  if (
    Math.abs(now - Number(timestamp)) > 300
  ) {
    return null;
  }

  const body = await request.text();

  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    {
      name: "HMAC",
      hash: "SHA-256"
    },
    false,
    ["verify"]
  );

  const payload = encoder.encode(
    `${timestamp}.${body}`
  );

  let verified = false;

  for (const signature of signatures) {

    if (!/^[a-fA-F0-9]{64}$/.test(signature)) {
      continue;
    }

    const bytes = new Uint8Array(
      signature.match(/.{2}/g)
        .map(value => parseInt(value, 16))
    );

    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      bytes,
      payload
    );

    if (valid) {
      verified = true;
    }

  }

  if (!verified) {
    return null;
  }

  const event = JSON.parse(body);

  if (
    !event ||
    typeof event.id !== "string" ||
    typeof event.type !== "string"
  ) {
    return null;
  }

  return event;

}


// ==========================================
// APPELS API STRIPE
// ==========================================

async function stripeGet(path, secret) {

  if (
    !secret ||
    !secret.startsWith("sk_test_")
  ) {
    throw new Error(
      "Stripe test key unavailable"
    );
  }

  const response = await fetch(
    `https://api.stripe.com${path}`,
    {
      method: "GET",

      headers: {
        Authorization: `Bearer ${secret}`
      }
    }
  );

  if (!response.ok) {
    throw new Error(
      `Stripe API returned ${response.status}`
    );
  }

  return await response.json();

}


// ==========================================
// VERIFICATION BASE D1
// ==========================================

async function checkDatabase(env) {

  if (!env.DB) {

    return {
      connected: false,
      tableExists: false
    };

  }

  try {

    const result = await env.DB.prepare(
      `SELECT name
       FROM sqlite_master
       WHERE type = ?
       AND name = ?`
    )
      .bind("table", "orders")
      .first();

    return {
      connected: true,
      tableExists: Boolean(result),
      table: "orders"
    };

  } catch (error) {

    console.error(
      "D1 health check failed"
    );

    return {
      connected: false,
      tableExists: false
    };

  }

}


// ==========================================
// VERIFICATION SESSION CHECKOUT
// ==========================================

async function verifyCheckoutSession(
  sessionId,
  secret
) {

  if (
    typeof sessionId !== "string" ||
    !/^cs_test_[A-Za-z0-9]+$/.test(sessionId)
  ) {
    return null;
  }

  const session = await stripeGet(
    `/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
    secret
  );

  if (
    session.id !== sessionId ||
    session.livemode !== false ||
    session.mode !== "payment" ||
    session.status !== "complete" ||
    session.payment_status !== "paid" ||
    session.amount_total !== CONFIG.amount ||
    session.currency?.toLowerCase() !== CONFIG.currency
  ) {
    return null;
  }

  const lineItems = await stripeGet(
    `/v1/checkout/sessions/${encodeURIComponent(sessionId)}/line_items?limit=2`,
    secret
  );

  if (
    !Array.isArray(lineItems.data) ||
    lineItems.data.length !== 1 ||
    lineItems.has_more !== false
  ) {
    return null;
  }

  const item = lineItems.data[0];

  const productId =
    typeof item.price?.product === "string"
      ? item.price.product
      : item.price?.product?.id;

  if (
    item.price?.id !== CONFIG.priceId ||
    productId !== CONFIG.productId ||
    item.price?.livemode !== false ||
    item.quantity !== 1 ||
    item.amount_total !== CONFIG.amount ||
    item.currency?.toLowerCase() !== CONFIG.currency
  ) {
    return null;
  }

  return session;

}


// ==========================================
// ENREGISTREMENT COMMANDE D1
// ==========================================

async function saveOrder(
  env,
  session,
  event
) {

  if (!env.DB) {
    throw new Error(
      "D1 binding unavailable"
    );
  }

  const paymentIntent =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id || null;

  const customerEmail =
    session.customer_details?.email ||
    session.customer_email ||
    null;

  const result = await env.DB.prepare(
    `INSERT INTO orders (
      stripe_session_id,
      stripe_payment_intent,
      stripe_event_id,
      product_id,
      product_name,
      customer_email,
      amount,
      currency,
      payment_status,
      delivery_status,
      paid_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(stripe_session_id) DO NOTHING`
  )
    .bind(
      session.id,
      paymentIntent,
      event.id,
      CONFIG.productId,
      CONFIG.productName,
      customerEmail,
      CONFIG.amount,
      CONFIG.currency,
      "paid",
      "pending",
      new Date().toISOString()
    )
    .run();

  if (!result.success) {
    throw new Error(
      "D1 insert failed"
    );
  }

  return {
    saved:
      (result.meta?.changes || 0) > 0
  };

}


// ==========================================
// TRAITEMENT WEBHOOK STRIPE
// ==========================================

async function handleStripeWebhook(
  request,
  env
) {

  if (
    !env.STRIPE_WEBHOOK_SECRET ||
    !env.STRIPE_SECRET_KEY
  ) {

    return respond({
      error: "Configuration Stripe incomplete"
    }, 503);

  }

  let event;

  try {

    event = await verifyStripeWebhook(
      request,
      env.STRIPE_WEBHOOK_SECRET
    );

  } catch (error) {

    return respond({
      error: "Signature invalide"
    }, 400);

  }

  if (!event) {

    return respond({
      error: "Signature Stripe invalide"
    }, 400);

  }

  if (event.livemode !== false) {

    return respond({
      error: "Mode reel interdit"
    }, 400);

  }

  const acceptedEvents = [
    "checkout.session.completed",
    "checkout.session.async_payment_succeeded"
  ];

  if (!acceptedEvents.includes(event.type)) {

    return respond({
      received: true,
      processed: false,
      reason: "Event ignored"
    });

  }

  const sessionId =
    event.data?.object?.id;

  if (
    typeof sessionId !== "string" ||
    !sessionId.startsWith("cs_test_")
  ) {

    return respond({
      error: "Session Stripe invalide"
    }, 400);

  }

  if (!env.DB) {

    return respond({
      error: "Base D1 indisponible"
    }, 503);

  }

  try {

    const session =
      await verifyCheckoutSession(
        sessionId,
        env.STRIPE_SECRET_KEY
      );

    if (!session) {

      return respond({
        received: true,
        processed: false,
        reason:
          "Payment or product not eligible"
      });

    }

    const result = await saveOrder(
      env,
      session,
      event
    );

    return respond({
      received: true,
      verified: true,
      processed: true,
      orderSaved: result.saved,
      duplicate: !result.saved,
      deliveryEnabled: false
    });

  } catch (error) {

    console.error(
      "Stripe order processing failed"
    );

    return respond({
      error:
        "Traitement temporairement impossible"
    }, 503);

  }

}


// ==========================================
// ROUTES DU WORKER
// ==========================================

export default {

  async fetch(request, env) {

    const url = new URL(request.url);

    const path = url.pathname;

    // ACCUEIL ET ETAT DU SERVEUR

    if (
      request.method === "GET" &&
      (
        path === "/" ||
        path === "/health"
      )
    ) {

      return respond({
        application: CONFIG.application,
        version: CONFIG.version,
        status: "online",

        stripeMode: CONFIG.stripeMode,

        stripeConfigured: Boolean(
          env.STRIPE_SECRET_KEY?.startsWith(
            "sk_test_"
          )
        ),

        webhookConfigured: Boolean(
          env.STRIPE_WEBHOOK_SECRET?.startsWith(
            "whsec_"
          )
        ),

        databaseBindingConfigured:
          Boolean(env.DB),

        paymentsEnabled:
          CONFIG.paymentsEnabled,

        automaticDelivery:
          CONFIG.automaticDelivery,

        deliveryModule: "connected",

        r2Configured:
          Boolean(env.PRODUCTS),

        firestoreConnected: false
      });

    }

    // DIAGNOSTIC D1

    if (
      request.method === "GET" &&
      path === "/health/db"
    ) {

      const database =
        await checkDatabase(env);

      return respond(
        {
          application: CONFIG.application,
          version: CONFIG.version,
          database
        },

        database.connected &&
        database.tableExists
          ? 200
          : 503
      );

    }

    // WEBHOOK STRIPE

    if (path === "/stripe-webhook") {

      if (request.method !== "POST") {

        return respond({
          error: "Methode non autorisee"
        }, 405);

      }

      return handleStripeWebhook(
        request,
        env
      );

    }

    // TELECHARGEMENT SECURISE

    if (path === "/download") {

      return handleDownload(
        request,
        env
      );

    }

    // CREATION DE PAIEMENT DESACTIVEE

    if (
      path === "/create-checkout-session"
    ) {

      return respond({
        success: false,
        paymentsEnabled: false,
        message: "Paiements non actives"
      }, 503);

    }

    // ROUTE INCONNUE

    return respond({
      error: "Route inconnue"
    }, 404);

  }

};
