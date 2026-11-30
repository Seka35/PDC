(() => {
  const loginView = document.getElementById("login-view");
  const dashView = document.getElementById("dash-view");
  const loginForm = document.getElementById("login-form");
  const loginPwd = document.getElementById("login-pwd");
  const loginErr = document.getElementById("login-err");
  const btnLogout = document.getElementById("btn-logout");

  const sumShopName = document.getElementById("sum-shop-name");
  const sumDelivery = document.getElementById("sum-delivery");
  const sumTagline = document.getElementById("sum-tagline");
  const productsList = document.getElementById("products-list");

  const modalShop = document.getElementById("modal-shop");
  const modalSocial = document.getElementById("modal-social");
  const modalProduct = document.getElementById("modal-product");
  const modalPwd = document.getElementById("modal-pwd");
  const formShop = document.getElementById("form-shop");
  const formSocial = document.getElementById("form-social");
  const formProduct = document.getElementById("form-product");
  const formPwd = document.getElementById("form-pwd");
  const statusShop = document.getElementById("status-shop");
  const statusSocial = document.getElementById("status-social");
  const statusProduct = document.getElementById("status-product");
  const statusPwd = document.getElementById("status-pwd");

  const mpImg = document.getElementById("mp-img");
  const mpTitle = document.getElementById("mp-title");
  const mpOnline = document.getElementById("mp-online");
  const mpName = document.getElementById("mp-name");
  const mpStep = document.getElementById("mp-step");
  const mpMax = document.getElementById("mp-max");
  const mpNote = document.getElementById("mp-note");
  const mpTiers = document.getElementById("mp-tiers");
  const mpAddTier = document.getElementById("mp-add-tier");

  let state = { settings: {}, products: [] };
  let editingProduct = null;

  function openModal(el) {
    if (el) el.hidden = false;
  }

  function closeModal(el) {
    if (el) el.hidden = true;
  }

  document.querySelectorAll(".modal [data-close]").forEach((btn) => {
    btn.addEventListener("click", () => closeModal(btn.closest(".modal")));
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      document.querySelectorAll(".modal").forEach((m) => { m.hidden = true; });
    }
  });

  function renderSummary() {
    const s = state.settings || {};
    if (sumShopName) sumShopName.textContent = s.shop_name || "PDC QUIMPER";
    if (sumDelivery) {
      sumDelivery.textContent = `${s.delivery_city || "Quimper"} · +${s.delivery_fee || 0}€ hors ville`;
    }
    if (sumTagline) sumTagline.textContent = s.shop_tagline || "";
  }

  function renderProducts() {
    productsList.replaceChildren();
    (state.products || []).forEach((p) => {
      const card = document.createElement("button");
      card.type = "button";
      const st = p.status === "online" ? "online" : "rupture";
      card.className = `prod-card${st !== "online" ? " is-off" : ""}`;

      const top = document.createElement("div");
      top.className = "prod-card-top";
      const img = document.createElement("img");
      img.src = p.image;
      img.alt = p.name;
      const badge = document.createElement("span");
      badge.className = `badge ${st === "online" ? "on" : "rupture"}`;
      badge.textContent = st === "online" ? "En stock" : "Rupture";
      top.append(img, badge);

      const title = document.createElement("strong");
      title.textContent = p.name;

      const prices = document.createElement("div");
      prices.className = "prod-prices";
      prices.textContent = (p.tiers || []).map((t) => `${t.price}€ (${t.qty}g)`).join(" · ");

      const meta = document.createElement("div");
      meta.className = "prod-meta";
      meta.textContent = `Max ${p.max_qty}g · +${p.step_qty}g${p.note ? ` · ${p.note}` : ""}`;

      card.append(top, title, prices, meta);
      card.addEventListener("click", () => openProductModal(p));
      productsList.appendChild(card);
    });
  }

  function addTierRow(qty = "", price = "") {
    const row = document.createElement("div");
    row.className = "tier-row";

    const qInput = document.createElement("input");
    qInput.type = "number";
    qInput.min = "1";
    qInput.placeholder = "Qté";
    qInput.value = qty;

    const gLabel = document.createElement("span");
    gLabel.textContent = "g =";

    const pInput = document.createElement("input");
    pInput.type = "number";
    pInput.min = "0";
    pInput.placeholder = "Prix";
    pInput.value = price;

    const eLabel = document.createElement("span");
    eLabel.textContent = "€";

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "tier-del";
    delBtn.textContent = "✕";
    delBtn.addEventListener("click", () => {
      if (mpTiers.children.length > 1) row.remove();
    });

    row.append(qInput, gLabel, pInput, eLabel, delBtn);
    mpTiers.appendChild(row);
  }

  function openProductModal(p) {
    editingProduct = p;
    mpImg.src = p.image;
    mpTitle.textContent = p.name;
    mpOnline.checked = p.status === "online";
    mpName.value = p.name;
    mpStep.value = String(p.step_qty === 5 ? 5 : 1);
    mpMax.value = String(p.max_qty);
    mpNote.value = p.note || "";
    statusProduct.textContent = "";

    mpTiers.replaceChildren();
    (p.tiers || []).forEach((t) => addTierRow(t.qty, t.price));
    openModal(modalProduct);
  }

  mpAddTier?.addEventListener("click", () => addTierRow("", ""));

  document.getElementById("open-shop-modal")?.addEventListener("click", () => {
    const s = state.settings || {};
    formShop.elements.shop_name.value = s.shop_name || "";
    formShop.elements.delivery_city.value = s.delivery_city || "";
    formShop.elements.delivery_fee.value = s.delivery_fee || "0";
    statusShop.textContent = "";
    openModal(modalShop);
  });

  function extractTg(url) {
    const u = String(url || "").trim();
    if (/^https?:\/\/(www\.)?t\.me\/\+/i.test(u)) return u;
    return u.replace(/^https?:\/\/(www\.)?t\.me\//i, "").replace(/^@/, "").trim();
  }

  function buildTgUrl(val) {
    const clean = String(val || "").trim();
    if (!clean) return "#";
    if (/^https?:\/\//i.test(clean)) return clean;
    return `https://t.me/${encodeURIComponent(clean.replace(/^@/, ""))}`;
  }

  document.getElementById("open-social-modal")?.addEventListener("click", () => {
    const s = state.settings || {};
    formSocial.elements.shop_tagline.value = s.shop_tagline || "";
    formSocial.elements.telegram_handle.value = extractTg(s.telegram_url);
    formSocial.elements.legal_notice.value = s.legal_notice || "";
    statusSocial.textContent = "";
    openModal(modalSocial);
  });

  document.getElementById("open-pwd-modal")?.addEventListener("click", () => {
    formPwd?.reset();
    if (statusPwd) statusPwd.textContent = "";
    openModal(modalPwd);
  });

  formPwd?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(formPwd);
    const current_password = String(fd.get("current_password") || "");
    const new_password = String(fd.get("new_password") || "");
    const confirm_password = String(fd.get("confirm_password") || "");

    if (new_password !== confirm_password) {
      statusPwd.textContent = "Les mots de passe ne correspondent pas";
      return;
    }

    statusPwd.textContent = "Enregistrement...";
    const res = await fetch("/api/admin/password", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ current_password, new_password }),
    });
    if (res.ok) {
      formPwd.reset();
      statusPwd.textContent = "Mot de passe modifié ✓";
      setTimeout(() => closeModal(modalPwd), 900);
    } else {
      const err = await res.json().catch(() => ({}));
      statusPwd.textContent = err.error || "Erreur";
    }
  });

  async function saveSettings(payload, statusEl, modalEl) {
    statusEl.textContent = "Enregistrement...";
    const res = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const data = await res.json();
      state.settings = data.settings;
      renderSummary();
      closeModal(modalEl);
    } else {
      statusEl.textContent = "Erreur";
    }
  }

  formShop?.addEventListener("submit", (e) => {
    e.preventDefault();
    const payload = Object.fromEntries(new FormData(formShop).entries());
    saveSettings(payload, statusShop, modalShop);
  });

  formSocial?.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(formSocial);
    const payload = {
      shop_tagline: fd.get("shop_tagline"),
      telegram_url: buildTgUrl(fd.get("telegram_handle")),
      legal_notice: fd.get("legal_notice"),
    };
    saveSettings(payload, statusSocial, modalSocial);
  });

  formProduct?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!editingProduct) return;

    const tiers = [];
    mpTiers.querySelectorAll(".tier-row").forEach((row) => {
      const inputs = row.querySelectorAll("input");
      const qty = Number(inputs[0].value);
      const price = Number(inputs[1].value);
      if (Number.isFinite(qty) && qty > 0 && Number.isFinite(price) && price >= 0) {
        tiers.push({ qty, price });
      }
    });
    if (tiers.length === 0) {
      statusProduct.textContent = "Ajoute au moins 1 tarif";
      return;
    }
    tiers.sort((a, b) => a.qty - b.qty);

    const step = Number(mpStep.value) || 1;
    const minQty = Math.min(...tiers.map((t) => t.qty));
    const maxQty = Math.max(minQty, Number(mpMax.value) || minQty);

    // Build clean 1-tap presets automatically
    const presetSet = new Set(tiers.map((t) => t.qty));
    let q = minQty;
    while (presetSet.size < 4 && q <= maxQty) {
      presetSet.add(q);
      q += step;
    }
    const presets = [...presetSet].filter((v) => v >= minQty && v <= maxQty).sort((a, b) => a - b).slice(0, 4);

    statusProduct.textContent = "Enregistrement...";
    const res = await fetch(`/api/admin/products/${editingProduct.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: mpName.value.trim(),
        status: mpOnline.checked ? "online" : "rupture",
        min_qty: minQty,
        step_qty: step,
        max_qty: maxQty,
        presets,
        tiers,
        note: mpNote.value.trim(),
      }),
    });

    if (res.ok) {
      const data = await res.json();
      const idx = state.products.findIndex((x) => x.id === data.product.id);
      if (idx !== -1) state.products[idx] = data.product;
      renderProducts();
      closeModal(modalProduct);
    } else {
      const err = await res.json().catch(() => ({}));
      statusProduct.textContent = err.error || "Erreur";
    }
  });

  async function loadDashboard() {
    const res = await fetch("/api/admin/data", { cache: "no-store" });
    if (!res.ok) {
      loginView.hidden = false;
      dashView.hidden = true;
      return;
    }
    state = await res.json();
    loginView.hidden = true;
    dashView.hidden = false;
    renderSummary();
    renderProducts();
  }

  loginForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    loginErr.hidden = true;
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: loginPwd.value }),
    });
    if (res.ok) {
      loginPwd.value = "";
      await loadDashboard();
    } else {
      const data = await res.json().catch(() => ({}));
      loginErr.textContent = data.error || "Mot de passe incorrect";
      loginErr.hidden = false;
    }
  });

  btnLogout?.addEventListener("click", async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    loginView.hidden = false;
    dashView.hidden = true;
  });

  loadDashboard();
})();
