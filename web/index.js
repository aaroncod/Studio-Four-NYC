// @ts-check
import { join } from "path";
import { readFileSync } from "fs";
import express from "express";
import serveStatic from "serve-static";

import shopify from "./shopify.js";
import productCreator from "./product-creator.js";
import PrivacyWebhookHandlers from "./privacy.js";
import {
  getSalespersonDetails,
  setSalespersonDetails,
} from "./salesperson.js";

const PORT = parseInt(
  process.env.BACKEND_PORT || process.env.PORT || "3000",
  10
);

const STATIC_PATH =
  process.env.NODE_ENV === "production"
    ? `${process.cwd()}/frontend/dist`
    : `${process.cwd()}/frontend/`;

const app = express();

// Set up Shopify authentication and webhook handling
app.get(shopify.config.auth.path, shopify.auth.begin());
app.get(
  shopify.config.auth.callbackPath,
  shopify.auth.callback(),
  shopify.redirectToShopifyOrAppRoot()
);
app.post(
  shopify.config.webhooks.path,
  shopify.processWebhooks({ webhookHandlers: PrivacyWebhookHandlers })
);

app.use("/api/*", shopify.validateAuthenticatedSession());

app.use(express.json());

app.get("/api/products/count", async (_req, res) => {
  const client = new shopify.api.clients.Graphql({
    session: res.locals.shopify.session,
  });

  const countData = await client.request(`
    query shopifyProductCount {
      productsCount {
        count
      }
    }
  `);

  res.status(200).send({ count: countData.data.productsCount.count });
});

app.post("/api/products", async (_req, res) => {
  let status = 200;
  let error = null;

  try {
    await productCreator(res.locals.shopify.session);
  } catch (e) {
    console.log(`Failed to process products/create: ${e.message}`);
    status = 500;
    error = e.message;
  }
  res.status(status).send({ success: status === 200, error });
});

app.get("/api/orders/salesperson", async (req, res) => {
  const orderId = req.query.orderId;

  if (!orderId || typeof orderId !== "string") {
    return res.status(400).send({ error: "orderId is required" });
  }

  const admin = new shopify.api.clients.Graphql({
    session: res.locals.shopify.session,
  });
  try {
    const details = await getSalespersonDetails(admin, orderId);

    if (!details.order) {
      return res.status(404).send({ error: "Order not found" });
    }

    return res.status(200).send(details);
  } catch (error) {
    return res.status(500).send({ error: error.message });
  }
});

app.post("/api/orders/salesperson", async (req, res) => {
  const { orderId, salesperson } = req.body ?? {};

  if (!orderId || typeof orderId !== "string") {
    return res.status(400).send({ error: "orderId is required" });
  }

  const normalizedSalesperson = {
    name: salesperson?.name?.trim?.() || "",
    email: salesperson?.email?.trim?.() || "",
    phone: salesperson?.phone?.trim?.() || "",
  };

  const admin = new shopify.api.clients.Graphql({
    session: res.locals.shopify.session,
  });
  try {
    const result = await setSalespersonDetails(
      admin,
      orderId,
      normalizedSalesperson
    );

    if (result.userErrors?.length) {
      return res.status(422).send({ error: result.userErrors[0].message });
    }

    const details = await getSalespersonDetails(admin, orderId);

    return res.status(200).send(details);
  } catch (error) {
    return res.status(500).send({ error: error.message });
  }
});

app.use(shopify.cspHeaders());
app.use(serveStatic(STATIC_PATH, { index: false }));

app.use("/*", shopify.ensureInstalledOnShop(), async (_req, res, _next) => {
  return res
    .status(200)
    .set("Content-Type", "text/html")
    .send(
      readFileSync(join(STATIC_PATH, "index.html"))
        .toString()
        .replace("%VITE_SHOPIFY_API_KEY%", process.env.SHOPIFY_API_KEY || "")
    );
});

app.listen(PORT);
