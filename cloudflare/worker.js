/*
========================================
 MONEY AI BUSINESS ULTIMATE
 CLOUDFLARE WORKER API v1.1
 STRIPE TEST WEBHOOK
========================================
*/

const CONFIG = {
  application: "MONEY AI BUSINESS ULTIMATE",
  version: "1.1.0",
  mode: "test",
  priceId: "price_1UqcvSJKG13owlgEERLQ7Fh",
  currency: "chf",
  amount: 1990
};

const encoder = new TextEncoder();

function respond(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

async function verifyStripeWebhook(request, secret) {

  const header = request.headers.get("Stripe-Signature");

  if (!header || !secret || !secret.startsWith("whsec_")) {
    return null;
  }

  const parts = header.split(",").map(p => p.trim());

  const timestamp = parts
    .find(p => p.startsWith("t="))
    ?.slice(2);

  const signatures = parts
    .filter(p => p.startsWith("v1="))
    .map(p => p.slice(3));

  if (!timestamp || !/^\d+$/.test(timestamp)) {
    return null;
  }

  if (signatures.length === 0) {
    return null;
  }

  const now = Math.floor(Date.now() / 1000);

  if (Math.abs(now - Number(timestamp)) > 300) {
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

  const signedPayload = encoder.encode(
    `${timestamp}.${body}`
  );

  let verified = false;

  for (const signature of signatures) {

    if (!/^[a-fA-F0-9]{64}$/.test(signature)) {
      continue;
    }

    const bytes = new Uint8Array(
      signature.match(/.{2}/g)
        .map(x => parseInt(x, 16))
    );

    if (
      await crypto.subtle.verify(
        "HMAC",
        key,
        bytes,
        signedPayload
      )
    ) {
      verified = true;
    }
  }

  if (!verified) {
    return null;
  }

  return JSON.parse(body);
}

export default {

  async fetch(request, env) {

    const url = new URL(request.url);

    // ETAT DU SERVEUR

    if (
      request.method === "GET" &&
      (url.pathname === "/" ||
       url.pathname === "/health")
    ) {

      return respond({
        application: CONFIG.application,
        version: CONFIG.version,
        status: "online",
        github: "connected",
        stripeMode: CONFIG.mode,
        stripeConfigured: Boolean(
          env.STRIPE_SECRET_KEY?.startsWith("sk_test_")
        ),
        webhookConfigured: Boolean(
          env.STRIPE_WEBHOOK_SECRET?.startsWith("whsec_")
        ),
        paymentsEnabled: false,
        firestoreConnected: false,
        automaticDelivery: false
      });

    }

    // WEBHOOK STRIPE

    if (url.pathname === "/stripe-webhook") {

      if (request.method !== "POST") {
        return respond({
          error: "Methode non autorisee"
        }, 405);
      }

      if (!env.STRIPE_WEBHOOK_SECRET) {
        return respond({
          error: "Webhook non configure"
        }, 503);
      }

      try {

        const event = await verifyStripeWebhook(
          request,
          env.STRIPE_WEBHOOK_SECRET
        );

        if (!event) {
          return respond({
            error: "Signature Stripe invalide"
          }, 400);
        }

        if (event.livemode !== false) {
          return respond({
            error: "Evenement reel refuse"
          }, 400);
        }

        // Pas encore de traitement de commande.
        // Une reponse 503 permet de ne pas
        // considerer la livraison comme terminee.

        return respond({
          verified: true,
          processed: false,
          message: "Traitement Firestore non configure"
        }, 503);

      } catch (error) {

        console.error("Webhook verification failed");

        return respond({
          error: "Verification impossible"
        }, 400);

      }

    }

    // PAIEMENTS NON ACTIVES

    if (url.pathname === "/create-checkout-session") {

      return respond({
        success: false,
        message: "Paiements non actives"
      }, 503);

    }

    return respond({
      error: "Route inconnue"
    }, 404);

  }

};
