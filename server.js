const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const express = require("express");
const Database = require("better-sqlite3");

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.join(__dirname, "data");
const DB_PATH = path.join(DATA_DIR, "pdc.db");
const PUBLIC_DIR = path.join(__dirname, "public");
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "pdcquimper29";
const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  crypto.createHash("sha256").update(`pdc:${ADMIN_PASSWORD}`).digest("hex");
const COOKIE_NAME = "pdc_admin";

fs.mkdirSync(DATA_DIR, { recursive: true });
const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    image TEXT NOT NULL,
    color_class TEXT NOT NULL,
    is_span INTEGER NOT NULL DEFAULT 0,
    enabled INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'online',
    min_qty INTEGER NOT NULL DEFAULT 1,
    step_qty INTEGER NOT NULL DEFAULT 1,
    max_qty INTEGER NOT NULL DEFAULT 50,
    presets TEXT NOT NULL DEFAULT '1,2,3,5',
    tiers_json TEXT NOT NULL DEFAULT '[]',
    note TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0
  );
`);

// Migration safe pour bases existantes
const cols = db.prepare("PRAGMA table_info(products)").all().map((c) => c.name);
if (!cols.includes("status")) {
  db.exec("ALTER TABLE products ADD COLUMN status TEXT NOT NULL DEFAULT 'online'");
  db.exec("UPDATE products SET status = CASE WHEN enabled = 1 THEN 'online' ELSE 'hidden' END");
}

function parsePriceList(val, fallback) {
  if (!val) return fallback;
  const nums = String(val)
    .split(",")
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0);
  return nums.length ? nums : fallback;
}

function hashPassword(pwd) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(String(pwd), salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPasswordHash(pwd, stored) {
  if (!stored || !stored.includes(":")) return false;
  const [salt, key] = stored.split(":");
  const keyBuf = Buffer.from(key, "hex");
  const derived = crypto.scryptSync(String(pwd), salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

function getAdminPasswordHash() {
  const row = db
    .prepare("SELECT value FROM settings WHERE key = 'admin_password_hash'")
    .get();
  return row?.value || null;
}

function seedDatabase() {
  const defaultSettings = {
    shop_name: process.env.SHOP_NAME || "PDC QUIMPER",
    shop_tagline: process.env.SHOP_TAGLINE || "QUIMPER · DISCRET · RAPIDE",
    snapchat_url: process.env.SNAPCHAT_URL || "https://www.snapchat.com/add/ton_snap",
    whatsapp_url: process.env.WHATSAPP_URL || "https://wa.me/33600000000",
    telegram_url: process.env.TELEGRAM_URL || "https://t.me/+cC_oGPZC_Y5mMDI0",
    legal_notice: process.env.LEGAL_NOTICE || "18+ uniquement. Contact privé.",
    delivery_city: process.env.DELIVERY_CITY || "Quimper",
    delivery_fee: String(process.env.DELIVERY_FEE || "10"),
  };

  const insertSetting = db.prepare(
    "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)"
  );
  for (const [k, v] of Object.entries(defaultSettings)) {
    insertSetting.run(k, v);
  }
  insertSetting.run("admin_password_hash", hashPassword(ADMIN_PASSWORD));

  const count = db.prepare("SELECT COUNT(*) AS c FROM products").get().c;
  if (count === 0) {
    const cokeUnit = parsePriceList(process.env.PRICE_COKE, [60])[0];
    const ketaTiers = parsePriceList(process.env.PRICE_KETA, [40, 70, 100]);
    const jauneTiers = parsePriceList(process.env.PRICE_JAUNE, [30, 60]);
    const filtrerTiers = parsePriceList(process.env.PRICE_FILTRER, [40, 80]);
    const ganjaUnit = parsePriceList(process.env.PRICE_GANJA, [20])[0];

    const seedProducts = [
      {
        slug: "coke",
        name: "COCAÏNE",
        image: "/images/coke.webp",
        color_class: "coke",
        is_span: 0,
        enabled: 1,
        min_qty: 1,
        step_qty: 1,
        max_qty: 50,
        presets: "1,2,3,5",
        tiers_json: JSON.stringify([{ qty: 1, price: cokeUnit }]),
        note: "Prix non dégressif",
        sort_order: 1,
      },
      {
        slug: "keto",
        name: "KÉTAMINE",
        image: "/images/keto.webp",
        color_class: "keto",
        is_span: 0,
        enabled: 1,
        min_qty: 1,
        step_qty: 1,
        max_qty: ketaTiers.length,
        presets: ketaTiers.map((_, i) => i + 1).join(","),
        tiers_json: JSON.stringify(
          ketaTiers.map((price, i) => ({ qty: i + 1, price }))
        ),
        note: `${ketaTiers.length}g max (pas au-dessus)`,
        sort_order: 2,
      },
      {
        slug: "jaune",
        name: "JAUNE",
        image: "/images/jaune.webp",
        color_class: "jaune",
        is_span: 0,
        enabled: 1,
        min_qty: 5,
        step_qty: 5,
        max_qty: 50,
        presets: "5,10,15,20",
        tiers_json: JSON.stringify([
          { qty: 5, price: jauneTiers[0] },
          { qty: 10, price: jauneTiers[1] ?? jauneTiers[0] * 2 },
        ]),
        note: "",
        sort_order: 3,
      },
      {
        slug: "filtrer",
        name: "FILTRER",
        image: "/images/filtrer.webp",
        color_class: "filtrer",
        is_span: 0,
        enabled: 1,
        min_qty: 5,
        step_qty: 5,
        max_qty: 50,
        presets: "5,10,15,20",
        tiers_json: JSON.stringify([
          { qty: 5, price: filtrerTiers[0] },
          { qty: 10, price: filtrerTiers[1] ?? filtrerTiers[0] * 2 },
        ]),
        note: "Prix non dégressif",
        sort_order: 4,
      },
      {
        slug: "ganja",
        name: "WEED",
        image: "/images/ganja.webp",
        color_class: "ganja",
        is_span: 1,
        enabled: 1,
        min_qty: 1,
        step_qty: 1,
        max_qty: 50,
        presets: "1,2,3,5",
        tiers_json: JSON.stringify([{ qty: 1, price: ganjaUnit }]),
        note: "",
        sort_order: 5,
      },
    ];

    const insertProduct = db.prepare(`
      INSERT INTO products (
        slug, name, image, color_class, is_span, enabled,
        min_qty, step_qty, max_qty, presets, tiers_json, note, sort_order
      ) VALUES (
        @slug, @name, @image, @color_class, @is_span, @enabled,
        @min_qty, @step_qty, @max_qty, @presets, @tiers_json, @note, @sort_order
      )
    `);
    for (const p of seedProducts) {
      insertProduct.run(p);
    }
  }
}

seedDatabase();

function getSettings() {
  const rows = db
    .prepare("SELECT key, value FROM settings WHERE key != 'admin_password_hash'")
    .all();
  const out = {};
  for (const r of rows) out[r.key] = r.value;
  return out;
}

function getProducts(onlyVisible) {
  const sql = onlyVisible
    ? "SELECT * FROM products WHERE status != 'hidden' ORDER BY sort_order ASC, id ASC"
    : "SELECT * FROM products ORDER BY sort_order ASC, id ASC";
  return db
    .prepare(sql)
    .all()
    .map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      image: row.image,
      color_class: row.color_class,
      is_span: Boolean(row.is_span),
      enabled: row.status !== "hidden",
      status: row.status || (row.enabled ? "online" : "hidden"),
      min_qty: row.min_qty,
      step_qty: row.step_qty,
      max_qty: row.max_qty,
      presets: row.presets
        .split(",")
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n) && n > 0),
      tiers: JSON.parse(row.tiers_json || "[]"),
      note: row.note,
      sort_order: row.sort_order,
    }));
}

function parseCookies(req) {
  const header = req.headers.cookie || "";
  const out = {};
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    out[k] = decodeURIComponent(v);
  }
  return out;
}

function signToken(exp) {
  const payload = String(exp);
  const sig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payload)
    .digest("hex");
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || !token.includes(".")) return false;
  const [payload, sig] = token.split(".");
  const exp = Number(payload);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;
  const expected = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payload)
    .digest("hex");
  if (sig.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

function requireAdmin(req, res, next) {
  const cookies = parseCookies(req);
  if (!verifyToken(cookies[COOKIE_NAME])) {
    return res.status(401).json({ error: "Non autorisé" });
  }
  return next();
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const indexTemplate = fs.readFileSync(
  path.join(PUBLIC_DIR, "index.html"),
  "utf8"
);

const app = express();
app.use(express.json({ limit: "256kb" }));
app.use((_req, res, next) => {
  res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
  next();
});

app.get("/health", (_req, res) => {
  res.status(200).send("ok");
});

app.get("/", (_req, res) => {
  const settings = getSettings();
  const products = getProducts(true);
  const inlineConfig = JSON.stringify({ settings, products }).replace(
    /</g,
    "\\u003c"
  );
  let html = indexTemplate;
  const replacements = {
    __SHOP_NAME__: escapeHtml(settings.shop_name || "PDC QUIMPER"),
    __SHOP_TAGLINE__: escapeHtml(settings.shop_tagline || ""),
    __SNAPCHAT_URL__: escapeHtml(settings.snapchat_url || "#"),
    __WHATSAPP_URL__: escapeHtml(settings.whatsapp_url || "#"),
    __TELEGRAM_URL__: escapeHtml(settings.telegram_url || "#"),
    __LEGAL_NOTICE__: escapeHtml(settings.legal_notice || ""),
    __DELIVERY_CITY__: escapeHtml(settings.delivery_city || "Quimper"),
    __DELIVERY_FEE__: escapeHtml(settings.delivery_fee || "10"),
    "<!-- __PDC_CONFIG__ -->": `<script>window.__PDC_CONFIG__=${inlineConfig};</script>`,
  };
  for (const [token, val] of Object.entries(replacements)) {
    html = html.split(token).join(val);
  }
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.send(html);
});

app.get("/pdc", (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.sendFile(path.join(PUBLIC_DIR, "pdc.html"));
});

app.get("/api/config", (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json({
    settings: getSettings(),
    products: getProducts(true),
  });
});

app.post("/api/admin/login", (req, res) => {
  const password = String(req.body?.password || "");
  const storedHash = getAdminPasswordHash();
  const ok = storedHash
    ? verifyPasswordHash(password, storedHash)
    : (() => {
        const a = Buffer.from(password);
        const b = Buffer.from(ADMIN_PASSWORD);
        return a.length === b.length && crypto.timingSafeEqual(a, b);
      })();
  if (!ok) {
    return res.status(401).json({ error: "Mot de passe incorrect" });
  }
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 7; // 7 jours
  const token = signToken(exp);
  res.setHeader(
    "Set-Cookie",
    `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 7}`
  );
  return res.json({ ok: true });
});

app.put("/api/admin/password", requireAdmin, (req, res) => {
  const currentPwd = String(req.body?.current_password || "");
  const newPwd = String(req.body?.new_password || "");

  if (newPwd.length < 4) {
    return res.status(400).json({ error: "Minimum 4 caractères" });
  }

  const storedHash = getAdminPasswordHash();
  const ok = storedHash
    ? verifyPasswordHash(currentPwd, storedHash)
    : (() => {
        const a = Buffer.from(currentPwd);
        const b = Buffer.from(ADMIN_PASSWORD);
        return a.length === b.length && crypto.timingSafeEqual(a, b);
      })();

  if (!ok) {
    return res.status(401).json({ error: "Mot de passe actuel incorrect" });
  }

  db.prepare(
    "INSERT INTO settings (key, value) VALUES ('admin_password_hash', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  ).run(hashPassword(newPwd));

  return res.json({ ok: true });
});

app.post("/api/admin/logout", (_req, res) => {
  res.setHeader(
    "Set-Cookie",
    `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
  );
  res.json({ ok: true });
});

app.get("/api/admin/data", requireAdmin, (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json({
    settings: getSettings(),
    products: getProducts(false),
  });
});

app.put("/api/admin/settings", requireAdmin, (req, res) => {
  const allowedKeys = [
    "shop_name",
    "shop_tagline",
    "snapchat_url",
    "whatsapp_url",
    "telegram_url",
    "legal_notice",
    "delivery_city",
    "delivery_fee",
  ];
  const upsert = db.prepare(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  );
  const tx = db.transaction((body) => {
    for (const key of allowedKeys) {
      if (body[key] !== undefined) {
        const val =
          key === "delivery_fee"
            ? String(Math.max(0, Number(body[key]) || 0))
            : String(body[key]).trim();
        upsert.run(key, val);
      }
    }
  });
  tx(req.body || {});
  res.json({ ok: true, settings: getSettings() });
});

app.put("/api/admin/products/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: "ID invalide" });
  }
  const existing = db.prepare("SELECT * FROM products WHERE id = ?").get(id);
  if (!existing) {
    return res.status(404).json({ error: "Produit introuvable" });
  }

  const body = req.body || {};
  const name = String(body.name ?? existing.name).trim() || existing.name;
  const allowedStatus = ["online", "rupture", "hidden"];
  const status = allowedStatus.includes(body.status)
    ? body.status
    : body.enabled !== undefined
      ? (body.enabled ? "online" : "hidden")
      : (existing.status || "online");
  const enabled = status !== "hidden" ? 1 : 0;
  const minQty = Math.max(1, Number(body.min_qty ?? existing.min_qty) || 1);
  const stepQty = Math.max(1, Number(body.step_qty ?? existing.step_qty) || 1);
  const maxQty = Math.max(minQty, Number(body.max_qty ?? existing.max_qty) || minQty);
  const note = String(body.note ?? existing.note).trim();

  let presets = existing.presets;
  if (Array.isArray(body.presets)) {
    presets = body.presets
      .map((n) => Number(n))
      .filter((n) => Number.isFinite(n) && n > 0)
      .join(",");
  } else if (typeof body.presets === "string") {
    presets = body.presets
      .split(",")
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n > 0)
      .join(",");
  }

  let tiers = JSON.parse(existing.tiers_json || "[]");
  if (Array.isArray(body.tiers)) {
    tiers = body.tiers
      .map((t) => ({
        qty: Number(t.qty),
        price: Number(t.price),
      }))
      .filter((t) => Number.isFinite(t.qty) && t.qty > 0 && Number.isFinite(t.price) && t.price >= 0)
      .sort((a, b) => a.qty - b.qty);
  }
  if (tiers.length === 0) {
    return res.status(400).json({ error: "Au moins un palier de prix est requis" });
  }

  db.prepare(`
    UPDATE products
    SET name = ?, enabled = ?, status = ?, min_qty = ?, step_qty = ?, max_qty = ?, presets = ?, tiers_json = ?, note = ?
    WHERE id = ?
  `).run(name, enabled, status, minQty, stepQty, maxQty, presets, JSON.stringify(tiers), note, id);

  const updated = getProducts(false).find((p) => p.id === id);
  return res.json({ ok: true, product: updated });
});

app.use(
  express.static(PUBLIC_DIR, {
    index: false,
    maxAge: "7d",
  })
);

app.listen(PORT, () => {
  console.log(`✅ PDC server prêt sur http://0.0.0.0:${PORT}`);
});
