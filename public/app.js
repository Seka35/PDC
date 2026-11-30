(() => {
  const sheet = document.getElementById("sheet");
  if (!sheet) return;

  const gridEl = document.getElementById("product-grid");
  const deliveryNoteEl = document.getElementById("delivery-note");
  const deliveryToggleLabelEl = document.getElementById("delivery-toggle-label");

  const kickerEl = document.getElementById("sheet-kicker");
  const titleEl = document.getElementById("sheet-title");
  const imgEl = document.getElementById("sheet-img");
  const pricingEl = document.getElementById("sheet-pricing");
  const qtyWrapEl = document.getElementById("sheet-qty-wrap");
  const qtyPresetsEl = document.getElementById("qty-presets");
  const qtyValEl = document.getElementById("qty-val");
  const qtyPriceEl = document.getElementById("qty-price");
  const qtyMinusBtn = document.getElementById("qty-minus");
  const qtyPlusBtn = document.getElementById("qty-plus");
  const btnAddCart = document.getElementById("btn-add-cart");

  const cartBarEl = document.getElementById("cart-bar");
  const cartBarLabelEl = document.getElementById("cart-bar-label");
  const cartBarTotalEl = document.getElementById("cart-bar-total");
  const bagToastEl = document.getElementById("bag-toast");
  const sheetCartEl = document.getElementById("sheet-cart");
  const sheetCheckoutEl = document.getElementById("sheet-checkout");
  const cartItemsEl = document.getElementById("cart-items");
  const cartTotalPriceEl = document.getElementById("cart-total-price");

  const deliveryToggle = document.getElementById("delivery-toggle");
  const msgPreviewEl = document.getElementById("msg-preview");
  const btnCopy = document.getElementById("btn-copy");
  const snapSubEl = document.getElementById("snap-sub");
  const linkSnap = document.getElementById("link-snap");
  const linkWa = document.getElementById("link-wa");
  const linkTg = document.getElementById("link-tg");

  let baseSnap = document.body.dataset.snap || "#";
  let baseWa = document.body.dataset.wa || "#";
  let baseTg = document.body.dataset.tg || "#";
  let deliveryCity = document.body.dataset.deliveryCity || "Quimper";
  let deliveryFee = Number(document.body.dataset.deliveryFee) || 10;

  // Fallback rules if /api/config isn't available
  let productsMap = {
    "COCAÏNE": {
      name: "COCAÏNE", image: "/images/coke.webp", color_class: "coke", is_span: false,
      min_qty: 1, step_qty: 1, max_qty: 50, presets: [1, 2, 3, 5],
      tiers: [{ qty: 1, price: 60 }], note: "Prix non dégressif",
    },
    "KÉTAMINE": {
      name: "KÉTAMINE", image: "/images/keto.webp", color_class: "keto", is_span: false,
      min_qty: 1, step_qty: 1, max_qty: 3, presets: [1, 2, 3],
      tiers: [{ qty: 1, price: 40 }, { qty: 2, price: 70 }, { qty: 3, price: 100 }], note: "3g max (pas au-dessus)",
    },
    "JAUNE": {
      name: "JAUNE", image: "/images/jaune.webp", color_class: "jaune", is_span: false,
      min_qty: 5, step_qty: 5, max_qty: 50, presets: [5, 10, 15, 20],
      tiers: [{ qty: 5, price: 30 }, { qty: 10, price: 60 }], note: "",
    },
    "FILTRER": {
      name: "FILTRER", image: "/images/filtrer.webp", color_class: "filtrer", is_span: false,
      min_qty: 5, step_qty: 5, max_qty: 50, presets: [5, 10, 15, 20],
      tiers: [{ qty: 5, price: 40 }, { qty: 10, price: 80 }], note: "Prix non dégressif",
    },
    "GANJA": {
      name: "GANJA", image: "/images/ganja.webp", color_class: "ganja", is_span: true,
      min_qty: 1, step_qty: 1, max_qty: 50, presets: [1, 2, 3, 5],
      tiers: [{ qty: 1, price: 20 }], note: "",
    },
  };

  let mode = "product"; // "product" | "cart"
  let currentProductKey = "";
  let currentQty = 1;
  const cart = []; // { key, name, img, qty }

  function calcItemTotal(key, qty) {
    const p = productsMap[key];
    if (!p || !Array.isArray(p.tiers) || p.tiers.length === 0) return 0;

    const exact = p.tiers.find((t) => t.qty === qty);
    if (exact) return exact.price;

    // Greedy combination from largest tier down, then unit rate from smallest tier
    const desc = [...p.tiers].sort((a, b) => b.qty - a.qty);
    const smallest = desc[desc.length - 1];
    let remaining = qty;
    let total = 0;
    for (const tier of desc) {
      if (remaining >= tier.qty) {
        const count = Math.floor(remaining / tier.qty);
        total += count * tier.price;
        remaining -= count * tier.qty;
      }
    }
    if (remaining > 0 && smallest.qty > 0) {
      total += Math.round((remaining / smallest.qty) * smallest.price);
    }
    return total;
  }

  function isDeliveryChecked() {
    return Boolean(deliveryToggle?.checked);
  }

  function buildOrderMessage() {
    const delivery = isDeliveryChecked();
    const deliverySuffix = delivery ? ` + livraison hors ${deliveryCity} (${deliveryFee}€)` : "";

    if (mode === "cart") {
      if (cart.length === 0) return "Yo PDC — je voudrais passer une commande 🔥";
      let subtotal = 0;
      const lines = cart.map((item) => {
        const sub = calcItemTotal(item.key, item.qty);
        subtotal += sub;
        return `${item.qty}g ${item.name} (${sub}€)`;
      });
      const total = subtotal + (delivery ? deliveryFee : 0);
      return `Yo PDC — commande : ${lines.join(" + ")}${deliverySuffix} | Total : ${total}€ 🔥`;
    }

    const p = productsMap[currentProductKey];
    const name = p ? p.name : currentProductKey;
    const subtotal = calcItemTotal(currentProductKey, currentQty);
    const total = subtotal + (delivery ? deliveryFee : 0);
    return `Yo PDC — je voudrais commander ${currentQty}g de ${name} (${total}€${delivery ? " livraison incluse" : ""}) 🔥`;
  }

  function withQueryText(url, msg) {
    if (!url || url === "#") return "#";
    try {
      const u = new URL(url, window.location.origin);
      u.searchParams.set("text", msg);
      return u.toString();
    } catch {
      const sep = url.includes("?") ? "&" : "?";
      return `${url}${sep}text=${encodeURIComponent(msg)}`;
    }
  }

  function renderCartBar() {
    if (!cartBarEl) return;
    if (cart.length === 0) {
      cartBarEl.hidden = true;
      document.body.classList.remove("has-cart");
      return;
    }
    let subtotal = 0;
    cart.forEach((item) => {
      subtotal += calcItemTotal(item.key, item.qty);
    });
    const total = subtotal + (isDeliveryChecked() ? deliveryFee : 0);
    if (cartBarLabelEl) cartBarLabelEl.textContent = `Check mon sac (${cart.length})`;
    if (cartBarTotalEl) cartBarTotalEl.textContent = `${total}€`;
    cartBarEl.hidden = false;
    document.body.classList.add("has-cart");
  }

  function renderPresets(product) {
    if (!qtyPresetsEl) return;
    qtyPresetsEl.replaceChildren();
    (product.presets || []).forEach((val) => {
      if (val < product.min_qty || val > product.max_qty) return;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "qty-preset" + (val === currentQty ? " is-active" : "");
      btn.textContent = `${val}g`;
      btn.addEventListener("click", () => {
        currentQty = val;
        updateState();
      });
      qtyPresetsEl.appendChild(btn);
    });
  }

  function renderCartItems() {
    if (!cartItemsEl) return;
    cartItemsEl.replaceChildren();
    let subtotal = 0;

    cart.forEach((item, idx) => {
      const itemTotal = calcItemTotal(item.key, item.qty);
      subtotal += itemTotal;

      const row = document.createElement("div");
      row.className = "cart-item-row";

      const left = document.createElement("span");
      left.className = "cart-item-left";

      const thumb = document.createElement("img");
      thumb.className = "cart-item-img";
      thumb.src = item.img || "/images/logo.webp";
      thumb.alt = item.name;

      const info = document.createElement("span");
      info.className = "cart-item-info";
      info.textContent = `${item.qty}g ${item.name}`;

      left.append(thumb, info);

      const right = document.createElement("span");
      right.className = "cart-item-right";

      const price = document.createElement("strong");
      price.textContent = `${itemTotal}€`;

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "cart-item-del";
      removeBtn.setAttribute("aria-label", `Retirer ${item.name}`);
      removeBtn.textContent = "✕";
      removeBtn.addEventListener("click", () => {
        cart.splice(idx, 1);
        renderCartBar();
        if (cart.length === 0) {
          closeSheet();
        } else {
          updateState();
        }
      });

      right.append(price, removeBtn);
      row.append(left, right);
      cartItemsEl.appendChild(row);
    });

    const total = subtotal + (isDeliveryChecked() ? deliveryFee : 0);
    if (cartTotalPriceEl) cartTotalPriceEl.textContent = `${total}€`;
  }

  function updateState() {
    const delivery = isDeliveryChecked();

    if (mode === "product") {
      const p = productsMap[currentProductKey] || { min_qty: 1, step_qty: 1, max_qty: 50, presets: [] };
      const total = calcItemTotal(currentProductKey, currentQty);

      if (qtyValEl) qtyValEl.textContent = `${currentQty}g`;
      if (qtyPriceEl) {
        const nextText = `${total}€`;
        if (qtyPriceEl.textContent !== nextText) {
          qtyPriceEl.textContent = nextText;
          qtyPriceEl.classList.remove("is-flash");
          void qtyPriceEl.offsetWidth;
          qtyPriceEl.classList.add("is-flash");
        }
      }
      if (qtyMinusBtn) qtyMinusBtn.disabled = currentQty <= p.min_qty;
      if (qtyPlusBtn) qtyPlusBtn.disabled = currentQty >= p.max_qty;
      renderPresets(p);
    } else {
      renderCartItems();
      const msg = buildOrderMessage();
      if (msgPreviewEl) msgPreviewEl.textContent = msg;
      linkSnap.href = baseSnap;
      linkWa.href = withQueryText(baseWa, msg);
      linkTg.href = withQueryText(baseTg, msg);
    }
    renderCartBar();
  }

  function openProductSheet(key) {
    const p = productsMap[key];
    if (!p) return;

    mode = "product";
    currentProductKey = key;
    currentQty = p.min_qty;

    if (kickerEl) kickerEl.textContent = "COMMANDE";
    titleEl.textContent = p.name;
    if (imgEl) {
      imgEl.onerror = null;
      imgEl.src = p.image || "/images/logo.webp";
      imgEl.alt = p.name;
    }
    if (pricingEl) {
      pricingEl.replaceChildren();
      (p.tiers || []).forEach((t) => {
        const line = document.createElement("div");
        line.className = "sheet-price-line";
        line.textContent = `${t.price}€ · ${t.qty}g`;
        pricingEl.appendChild(line);
      });
      if (p.note) {
        const noteEl = document.createElement("p");
        noteEl.className = "sheet-price-note";
        noteEl.textContent = p.note;
        pricingEl.appendChild(noteEl);
      }
      pricingEl.hidden = (p.tiers || []).length === 0 && !p.note;
    }

    if (qtyWrapEl) qtyWrapEl.hidden = false;
    if (sheetCartEl) sheetCartEl.hidden = true;
    if (sheetCheckoutEl) sheetCheckoutEl.hidden = true;
    if (btnAddCart) {
      btnAddCart.hidden = false;
      btnAddCart.textContent = "+ Mettre dans le sac";
    }
    if (snapSubEl) snapSubEl.textContent = "Copie le message & envoie au fournisseur";
    if (btnCopy) btnCopy.textContent = "Copier";

    updateState();
    openModal();
  }

  function openCartSheet() {
    if (cart.length === 0) return;
    mode = "cart";

    if (kickerEl) kickerEl.textContent = "MON SAC";
    titleEl.textContent = "DANS LE SAC";
    if (imgEl) {
      imgEl.onerror = () => {
        imgEl.onerror = null;
        imgEl.src = "/images/logo.webp";
      };
      imgEl.src = "/images/cart.webp";
      imgEl.alt = "Mon sac";
    }
    if (pricingEl) pricingEl.hidden = true;
    if (qtyWrapEl) qtyWrapEl.hidden = true;
    if (sheetCartEl) sheetCartEl.hidden = false;
    if (sheetCheckoutEl) sheetCheckoutEl.hidden = false;
    if (btnAddCart) btnAddCart.hidden = true;
    if (snapSubEl) snapSubEl.textContent = "Copie le message & envoie au fournisseur";
    if (btnCopy) btnCopy.textContent = "Copier";

    updateState();
    openModal();
  }

  function openModal() {
    sheet.hidden = false;
    void sheet.offsetWidth;
    requestAnimationFrame(() => sheet.classList.add("is-open"));
    document.body.classList.add("sheet-open");
    if (navigator.vibrate) navigator.vibrate(12);
  }

  let toastTimer = null;
  function showBagToast(text) {
    if (!bagToastEl) return;
    bagToastEl.textContent = text;
    bagToastEl.hidden = false;
    void bagToastEl.offsetWidth;
    bagToastEl.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      bagToastEl.classList.remove("is-show");
      setTimeout(() => {
        if (!bagToastEl.classList.contains("is-show")) bagToastEl.hidden = true;
      }, 260);
    }, 1800);
  }

  function pulseCartBar() {
    if (!cartBarEl) return;
    cartBarEl.classList.remove("is-pop");
    void cartBarEl.offsetWidth;
    cartBarEl.classList.add("is-pop");
  }

  function closeSheet() {
    sheet.classList.remove("is-open");
    document.body.classList.remove("sheet-open");
    const done = () => {
      sheet.hidden = true;
      sheet.removeEventListener("transitionend", done);
    };
    sheet.addEventListener("transitionend", done);
    setTimeout(() => {
      if (!sheet.classList.contains("is-open")) sheet.hidden = true;
    }, 320);
  }

  function bindGridButtons() {
    document.querySelectorAll(".item[data-product]").forEach((btn) => {
      btn.addEventListener("click", () => {
        openProductSheet(btn.dataset.product);
      });
    });
  }

  function renderGrid(products) {
    if (!gridEl) return;
    gridEl.replaceChildren();
    products.forEach((p, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const isLastOdd = products.length % 2 === 1 && idx === products.length - 1;
      btn.className = `item ${p.color_class}${p.is_span || isLastOdd ? " span" : ""}`;
      btn.dataset.product = p.slug;

      const img = document.createElement("img");
      img.className = "item-img";
      img.src = p.image;
      img.alt = p.name;
      img.decoding = "async";

      const strong = document.createElement("strong");
      strong.textContent = p.name;

      btn.append(img, strong);
      btn.addEventListener("click", () => openProductSheet(p.slug));
      gridEl.appendChild(btn);
    });
  }

  function applyConfig(data) {
    if (data.settings) {
      const s = data.settings;
      if (s.snapchat_url) baseSnap = s.snapchat_url;
      if (s.whatsapp_url) baseWa = s.whatsapp_url;
      if (s.telegram_url) baseTg = s.telegram_url;
      if (s.delivery_city) deliveryCity = s.delivery_city;
      if (s.delivery_fee !== undefined) deliveryFee = Number(s.delivery_fee) || 0;

      if (deliveryNoteEl) {
        deliveryNoteEl.innerHTML = `<span>LIVRAISON</span> +${deliveryFee}€ de frais hors ${deliveryCity}`;
      }
      if (deliveryToggleLabelEl) {
        deliveryToggleLabelEl.innerHTML = `Livraison hors ${deliveryCity} <em>+${deliveryFee}€</em>`;
      }
    }

    if (Array.isArray(data.products) && data.products.length > 0) {
      const nextMap = {};
      data.products.forEach((p) => {
        nextMap[p.slug] = p;
      });
      productsMap = nextMap;
      renderGrid(data.products);
    }
  }

  // Remap fallback keys by slug when server isn't used
  productsMap = {
    coke: productsMap["COCAÏNE"],
    keto: productsMap["KÉTAMINE"],
    jaune: productsMap["JAUNE"],
    filtrer: productsMap["FILTRER"],
    ganja: productsMap["GANJA"],
  };
  document.querySelectorAll(".item[data-product]").forEach((btn) => {
    const slugMap = { "COCAÏNE": "coke", "KÉTAMINE": "keto", "JAUNE": "jaune", "FILTRER": "filtrer", "GANJA": "ganja" };
    if (slugMap[btn.dataset.product]) btn.dataset.product = slugMap[btn.dataset.product];
  });
  bindGridButtons();

  fetch("/api/config", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (data) applyConfig(data);
    })
    .catch(() => {});

  cartBarEl?.addEventListener("click", openCartSheet);

  qtyMinusBtn?.addEventListener("click", () => {
    const p = productsMap[currentProductKey] || { min_qty: 1, step_qty: 1 };
    if (currentQty - p.step_qty >= p.min_qty) {
      currentQty -= p.step_qty;
      updateState();
    }
  });

  qtyPlusBtn?.addEventListener("click", () => {
    const p = productsMap[currentProductKey] || { max_qty: 50, step_qty: 1 };
    if (currentQty + p.step_qty <= p.max_qty) {
      currentQty += p.step_qty;
      updateState();
    }
  });

  btnAddCart?.addEventListener("click", () => {
    const p = productsMap[currentProductKey];
    if (!p) return;
    const existing = cart.find((item) => item.key === currentProductKey);
    if (existing) {
      existing.qty = Math.min(p.max_qty, existing.qty + currentQty);
    } else {
      cart.push({ key: currentProductKey, name: p.name, img: p.image, qty: currentQty });
    }
    renderCartBar();
    closeSheet();
    pulseCartBar();
    showBagToast(`+${currentQty}g ${p.name} dans le sac ✓`);
  });

  deliveryToggle?.addEventListener("change", updateState);

  btnCopy?.addEventListener("click", () => {
    const msg = buildOrderMessage();
    navigator.clipboard?.writeText(msg).catch(() => {});
    if (btnCopy) {
      btnCopy.textContent = "Copié ✓";
      setTimeout(() => {
        if (btnCopy) btnCopy.textContent = "Copier";
      }, 2000);
    }
  });

  linkSnap?.addEventListener("click", () => {
    const msg = buildOrderMessage();
    navigator.clipboard?.writeText(msg).catch(() => {});
    if (snapSubEl) {
      snapSubEl.textContent = "Message copié ! Colle-le sur Snap";
      setTimeout(() => {
        if (snapSubEl) snapSubEl.textContent = "Copie le message & envoie au fournisseur";
      }, 2500);
    }
  });

  sheet.querySelectorAll("[data-close]").forEach((el) => {
    el.addEventListener("click", closeSheet);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && sheet.classList.contains("is-open")) closeSheet();
  });

  const panel = sheet.querySelector(".sheet-panel");
  let startY = 0;
  let dy = 0;
  panel?.addEventListener(
    "touchstart",
    (e) => {
      startY = e.touches[0].clientY;
      dy = 0;
    },
    { passive: true }
  );
  panel?.addEventListener(
    "touchmove",
    (e) => {
      dy = e.touches[0].clientY - startY;
      if (dy > 0) {
        panel.style.transform = `translateY(${dy}px)`;
      }
    },
    { passive: true }
  );
  panel?.addEventListener("touchend", () => {
    if (dy > 90) closeSheet();
    panel.style.transform = "";
    dy = 0;
  });
})();
