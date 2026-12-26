/*
=========================================
 MONEY AI BUSINESS ULTIMATE
 DELIVERY MODULE v1.0

 Livraison numerique securisee

 - Liens temporaires
 - Jetons aleatoires
 - Verification des commandes
 - Protection contre les doublons
 - Telechargements limites
 - Stockage R2 prive

 LIVRAISON DESACTIVEE
=========================================
*/

const DELIVERY_ENABLED = false;

const TOKEN_DURATION = 24 * 60 * 60;

const MAX_DOWNLOADS = 1;

const encoder = new TextEncoder();


// ==========================================
// REPONSES JSON
// ==========================================

function json(data, status = 200) {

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
// GENERATION JETON SECURISE
// ==========================================

function generateToken() {

  const bytes = new Uint8Array(32);

  crypto.getRandomValues(bytes);

  return Array.from(bytes)
    .map(value =>
      value.toString(16).padStart(2, "0")
    )
    .join("");

}


// ==========================================
// EMPREINTE SHA-256
// ==========================================

async function hashToken(token) {

  const digest = await crypto.subtle.digest(
    "SHA-256",
    encoder.encode(token)
  );

  return Array.from(
    new Uint8Array(digest)
  )
    .map(value =>
      value.toString(16).padStart(2, "0")
    )
    .join("");

}


// ==========================================
// CREATION DU LIEN DE LIVRAISON
// ==========================================

export async function createDeliveryLink(
  env,
  orderId,
  productKey,
  baseUrl
) {

  if (!DELIVERY_ENABLED) {
    throw new Error(
      "Livraison automatique desactivee"
    );
  }

  if (!env.DB || !env.PRODUCTS) {
    throw new Error(
      "Stockage non configure"
    );
  }

  const order = await env.DB.prepare(
    `SELECT
       id,
       payment_status,
       delivery_status
     FROM orders
     WHERE id = ?`
  )
    .bind(orderId)
    .first();

  if (
    !order ||
    order.payment_status !== "paid" ||
    order.delivery_status !== "pending"
  ) {
    throw new Error(
      "Commande non eligible"
    );
  }

  const token = generateToken();

  const tokenHash = await hashToken(token);

  const expiresAt =
    Math.floor(Date.now() / 1000) +
    TOKEN_DURATION;

  const result = await env.DB.prepare(
    `INSERT INTO delivery_tokens (
       order_id,
       token_hash,
       product_key,
       expires_at,
       max_downloads
     )
     VALUES (?, ?, ?, ?, ?)`
  )
    .bind(
      orderId,
      tokenHash,
      productKey,
      expiresAt,
      MAX_DOWNLOADS
    )
    .run();

  if (!result.success) {
    throw new Error(
      "Creation du lien impossible"
    );
  }

  return (
    `${baseUrl}/download?token=${encodeURIComponent(token)}`
  );

}


// ==========================================
// TELECHARGEMENT SECURISE
// ==========================================

export async function handleDownload(
  request,
  env
) {

  if (!DELIVERY_ENABLED) {

    return json({
      success: false,
      error: "Livraison non activee"
    }, 503);

  }

  if (request.method !== "GET") {

    return json({
      error: "Methode non autorisee"
    }, 405);

  }

  if (!env.DB || !env.PRODUCTS) {

    return json({
      error: "Service indisponible"
    }, 503);

  }

  const url = new URL(request.url);

  const token = url.searchParams.get(
    "token"
  );

  if (
    !token ||
    !/^[a-f0-9]{64}$/.test(token)
  ) {

    return json({
      error: "Lien invalide"
    }, 403);

  }

  const tokenHash = await hashToken(token);

  const now = Math.floor(
    Date.now() / 1000
  );

  const delivery = await env.DB.prepare(
    `SELECT
       dt.id,
       dt.order_id,
       dt.product_key,
       dt.download_count,
       dt.max_downloads,
       dt.expires_at
     FROM delivery_tokens dt
     JOIN orders o
       ON o.id = dt.order_id
     WHERE dt.token_hash = ?
       AND o.payment_status = 'paid'`
  )
    .bind(tokenHash)
    .first();

  if (
    !delivery ||
    delivery.expires_at <= now ||
    delivery.download_count >=
      delivery.max_downloads
  ) {

    return json({
      error: "Lien expire ou deja utilise"
    }, 403);

  }

  const metadata = await env.PRODUCTS.head(
    delivery.product_key
  );

  if (!metadata) {

    return json({
      error: "Fichier indisponible"
    }, 503);

  }

  const update = await env.DB.prepare(
    `UPDATE delivery_tokens
     SET download_count =
         download_count + 1
     WHERE id = ?
       AND expires_at > ?
       AND download_count < max_downloads`
  )
    .bind(
      delivery.id,
      now
    )
    .run();

  if (
    !update.success ||
    update.meta?.changes !== 1
  ) {

    return json({
      error: "Lien deja utilise"
    }, 403);

  }

  const object = await env.PRODUCTS.get(
    delivery.product_key
  );

  if (!object) {

    return json({
      error: "Fichier indisponible"
    }, 503);

  }

  return new Response(
    object.body,
    {
      status: 200,

      headers: {
        "Content-Type":
          "application/octet-stream",

        "Content-Disposition":
          'attachment; filename="produit-numerique.zip"',

        "Cache-Control":
          "private, no-store",

        "X-Content-Type-Options":
          "nosniff"
      }
    }
  );

}
