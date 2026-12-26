/*
========================================
 MONEY AI BUSINESS ULTIMATE
 CLOUDFLARE WORKER
 TEST SYNCHRONISATION GITHUB
========================================
*/

export default {

  async fetch(request, env, ctx) {

    const url = new URL(request.url);

    const headers = {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    };

    // ACCUEIL DU SERVEUR

    if (
      request.method === "GET" &&
      url.pathname === "/"
    ) {

      return new Response(
        JSON.stringify(
          {
            application: "MONEY AI BUSINESS ULTIMATE",
            server: "Cloudflare Workers",
            version: "1.0.1",
            status: "online",
            github: "GITHUB OK",
            deployment: "MONEY AI BUSINESS API - GITHUB OK",
            stripeMode: "test",
            stripeConfigured: Boolean(
              env.STRIPE_SECRET_KEY &&
              env.STRIPE_SECRET_KEY.startsWith("sk_test_")
            ),
            paymentsEnabled: false,
            firestoreConnected: false,
            automaticDelivery: false
          },
          null,
          2
        ),
        {
          status: 200,
          headers
        }
      );

    }

    // VERIFICATION DU SERVEUR

    if (
      request.method === "GET" &&
      url.pathname === "/health"
    ) {

      return new Response(
        JSON.stringify({
          status: "healthy",
          application: "MONEY AI BUSINESS API",
          version: "1.0.1"
        }),
        {
          status: 200,
          headers
        }
      );

    }

    // PAIEMENTS NON ACTIVES

    if (
      url.pathname === "/create-checkout-session"
    ) {

      return new Response(
        JSON.stringify({
          success: false,
          message: "Paiements non actives"
        }),
        {
          status: 503,
          headers
        }
      );

    }

    // WEBHOOK NON ACTIVE

    if (
      url.pathname === "/stripe-webhook"
    ) {

      return new Response(
        JSON.stringify({
          success: false,
          message: "Webhook non configure"
        }),
        {
          status: 503,
          headers
        }
      );

    }

    // ROUTE INCONNUE

    return new Response(
      JSON.stringify({
        error: "Route inconnue"
      }),
      {
        status: 404,
        headers
      }
    );

  }

};
