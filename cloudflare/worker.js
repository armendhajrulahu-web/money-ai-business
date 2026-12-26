/*
========================================
 MONEY AI BUSINESS ULTIMATE
 CLOUDFLARE WORKER API v1.2.0

 - Stripe en mode test
 - Verification des signatures webhook
 - Connexion Cloudflare D1
 - Diagnostic en lecture seule
 - Paiements desactives
 - Aucune livraison automatique
========================================
*/

const CONFIG = {
  application: "MONEY AI BUSINESS ULTIMATE",
  version: "1.2.0",
  stripeMode: "test"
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

// Verification de la signature Stripe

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

// Diagnostic D1 en lecture seule

async function checkDatabase(env) {
  if (!env.DB) {
    return {
      connected: false,
      tableExists: false,
      error: "Liaison D1 DB absente"
    };
  }

  try {
    const result = await env.DB.prepare(
      "SELECT name FROM sqlite_master WHERE type = ? AND name = ?"
    )
      .bind("table", "orders")
      .first();

    return {
      connected: true,
      tableExists: Boolean(result),
      table: "orders"
    };

  } catch (error) {
    console.error("D1 diagnostic failed");

    return {
      connected: false,
      tableExists: false,
      error: "Diagnostic D1 impossible"
    };
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Accueil et etat du serveur

    if (
      request.method === "GET" &&
      (url.pathname === "/" || url.pathname === "/health")
    ) {
      return respond({
        application: CONFIG.application,
        version: CONFIG.version,
        status: "online",
        stripeMode: CONFIG.stripeMode,
        stripeConfigured: Boolean(
          env.STRIPE_SECRET_KEY?.startsWith("sk_test_")
        ),
        webhookConfigured: Boolean(
          env.STRIPE_WEBHOOK_SECRET?.startsWith("whsec_")
        ),
        databaseBindingConfigured: Boolean(env.DB),
        paymentsEnabled: false,
        firestoreConnected: false,
        automaticDelivery: false
      });
    }

    // Verification D1

    if (
      request.method === "GET" &&
      url.pathname === "/health/db"
    ) {
      const database = await checkDatabase(env);

      return respond(
        {
          application: CONFIG.application,
          version: CONFIG.version,
          database
        },
        database.connected && database.tableExists ? 200 : 503
      );
    }

    // Webhook Stripe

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

        // Aucun traitement de commande pour le moment.
        // Stripe doit pouvoir reessayer plus tard.

        return respond({
          verified: true,
          processed: false,
          message: "Traitement des commandes non active"
        }, 503);

      } catch (error) {
        console.error("Webhook verification failed");

        return respond({
          error: "Verification impossible"
        }, 400);
      }
    }

    // Paiements desactives

    if (url.pathname === "/create-checkout-session") {
      return respond({
        success: false,
        message: "Paiements non actives"
      }, 503);
    }

    // Route inconnue

    return respond({
      error: "Route inconnue"
    }, 404);
  }
};
