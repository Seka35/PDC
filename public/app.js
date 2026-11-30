(() => {
  const sheet = document.getElementById("sheet");
  if (!sheet) return;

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
  const sheetCartEl = document.getElementById("sheet-cart");
  const cartItemsEl = document.getElementById("cart-items");
  const cartTotalPriceEl = document.getElementById("cart-total-price");

  const deliveryToggle = document.getElementById("delivery-toggle");
  const msgPreviewEl = document.getElementById("msg-preview");
  const btnCopy = document.getElementById("btn-copy");
  const snapSubEl = document.getElementById("snap-sub");
  const linkSnap = document.getElementById("link-snap");
  const linkWa = document.getElementById("link-wa");
  const linkTg = document.getElementById("link-tg");

  const baseSnap = document.body.dataset.snap || "#";
  const baseWa = document.body.dataset.wa || "#";
  const baseTg = document.body.dataset.tg || "#";

  const DELIVERY_FEE = 10;

  const PRODUCT_RULES = {
    "COCAÏNE": { min: 1, step: 1, max: 50, presets: [1, 2, 3, 5], calc: (q) => q * 60 },
    "KÉTAMINE": { min: 1, step: 1, max: 3, presets: [1, 2, 3], calc: (q) => ({ 1: 40, 2: 70, 3: 100 }[q] ?? q * 40) },
    "JAUNE": { min: 5, step: 5, max: 50, presets: [5, 10, 15, 20], calc: (q) => (q / 5) * 30 },
    "FILTRER": { min: 5, step: 5, max: 50, presets: [5, 10, 15, 20], calc: (q) => (q / 5) * 40 },
    "GANJA": { min: 1, step: 1, max: 50, presets: [1, 2, 3, 5], calc: (q) => q * 20 },
  };

  let mode = "product"; // "product" | "cart"
  let currentProduct = "";
  let currentImg = "";
  let currentQty = 1;
  const cart = []; // { product, img, qty }

  function calcItemTotal(product, qty) {
    const rule = PRODUCT_RULES[product] || { calc: () => 0 };
    return rule.calc(qty);
  }

  function isDeliveryChecked() {
    return Boolean(deliveryToggle?.checked);
  }

  function buildOrderMessage() {
    const delivery = isDeliveryChecked();
    const deliverySuffix = delivery ? ` + livraison hors Quimper (${DELIVERY_FEE}€)` : "";

    if (mode === "cart") {
      if (cart.length === 0) return "Yo PDC — je voudrais passer une commande 🔥";
      let subtotal = 0;
      const lines = cart.map((item) => {
        const sub = calcItemTotal(item.product, item.qty);
        subtotal += sub;
        return `${item.qty}g ${item.product} (${sub}€)`;
      });
      const total = subtotal + (delivery ? DELIVERY_FEE : 0);
      return `Yo PDC — commande : ${lines.join(" + ")}${deliverySuffix} | Total : ${total}€ 🔥`;
    }

    const subtotal = calcItemTotal(currentProduct, currentQty);
    const total = subtotal + (delivery ? DELIVERY_FEE : 0);
    return `Yo PDC — je voudrais commander ${currentQty}g de ${currentProduct} (${total}€${delivery ? " livraison incluse" : ""}) 🔥`;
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
    let count = 0;
    cart.forEach((item) => {
      subtotal += calcItemTotal(item.product, item.qty);
      count += 1;
    });
    const total = subtotal + (isDeliveryChecked() ? DELIVERY_FEE : 0);
    if (cartBarLabelEl) cartBarLabelEl.textContent = `Panier (${count})`;
    if (cartBarTotalEl) cartBarTotalEl.textContent = `${total}€`;
    cartBarEl.hidden = false;
    document.body.classList.add("has-cart");
  }

  function renderPresets(rule) {
    if (!qtyPresetsEl) return;
    qtyPresetsEl.replaceChildren();
    (rule.presets || []).forEach((val) => {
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
      const itemTotal = calcItemTotal(item.product, item.qty);
      subtotal += itemTotal;

      const row = document.createElement("div");
      row.className = "cart-item-row";

      const left = document.createElement("span");
      left.className = "cart-item-left";

      const thumb = document.createElement("img");
      thumb.className = "cart-item-img";
      thumb.src = item.img || "/images/logo.webp";
      thumb.alt = item.product;

      const info = document.createElement("span");
      info.className = "cart-item-info";
      info.textContent = `${item.qty}g ${item.product}`;

      left.append(thumb, info);

      const right = document.createElement("span");
      right.className = "cart-item-right";

      const price = document.createElement("strong");
      price.textContent = `${itemTotal}€`;

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "cart-item-del";
      removeBtn.setAttribute("aria-label", `Retirer ${item.product}`);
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

    const total = subtotal + (isDeliveryChecked() ? DELIVERY_FEE : 0);
    if (cartTotalPriceEl) cartTotalPriceEl.textContent = `${total}€`;
  }

  function updateState() {
    const delivery = isDeliveryChecked();

    if (mode === "product") {
      const rule = PRODUCT_RULES[currentProduct] || { min: 1, step: 1, max: 50, presets: [], calc: () => 0 };
      const total = calcItemTotal(currentProduct, currentQty) + (delivery ? DELIVERY_FEE : 0);

      if (qtyValEl) qtyValEl.textContent = `${currentQty}g`;
      if (qtyPriceEl) qtyPriceEl.textContent = `${total}€`;
      if (qtyMinusBtn) qtyMinusBtn.disabled = currentQty <= rule.min;
      if (qtyPlusBtn) qtyPlusBtn.disabled = currentQty >= rule.max;
      renderPresets(rule);
    } else {
      renderCartItems();
    }

    const msg = buildOrderMessage();
    if (msgPreviewEl) msgPreviewEl.textContent = msg;
    linkSnap.href = baseSnap;
    linkWa.href = withQueryText(baseWa, msg);
    linkTg.href = withQueryText(baseTg, msg);
    renderCartBar();
  }

  function openProductSheet(product, imgSrc, price, note) {
    mode = "product";
    currentProduct = product;
    currentImg = imgSrc || "/images/logo.webp";
    const rule = PRODUCT_RULES[product] || { min: 1, step: 1, max: 50 };
    currentQty = rule.min;

    if (kickerEl) kickerEl.textContent = "COMMANDE";
    titleEl.textContent = product;
    if (imgEl) {
      imgEl.src = currentImg;
      imgEl.alt = product;
    }
    if (pricingEl) {
      pricingEl.replaceChildren();
      const tiers = (price || "").split("|").map((s) => s.trim()).filter(Boolean);
      tiers.forEach((tier) => {
        const line = document.createElement("div");
        line.className = "sheet-price-line";
        line.textContent = tier;
        pricingEl.appendChild(line);
      });
      if (note) {
        const noteEl = document.createElement("p");
        noteEl.className = "sheet-price-note";
        noteEl.textContent = note;
        pricingEl.appendChild(noteEl);
      }
      pricingEl.hidden = tiers.length === 0 && !note;
    }

    if (qtyWrapEl) qtyWrapEl.hidden = false;
    if (sheetCartEl) sheetCartEl.hidden = true;
    if (btnAddCart) {
      btnAddCart.hidden = false;
      btnAddCart.textContent = "+ Ajouter au panier";
    }
    if (snapSubEl) snapSubEl.textContent = "Copie le message & ouvre Snap";
    if (btnCopy) btnCopy.textContent = "Copier";

    updateState();
    openModal();
  }

  function openCartSheet() {
    if (cart.length === 0) return;
    mode = "cart";

    if (kickerEl) kickerEl.textContent = "PANIER";
    titleEl.textContent = "TA COMMANDE";
    if (imgEl) {
      imgEl.onerror = () => {
        imgEl.onerror = null;
        imgEl.src = "/images/logo.webp";
      };
      imgEl.src = "/images/cart.webp";
      imgEl.alt = "Panier";
    }
    if (pricingEl) pricingEl.hidden = true;
    if (qtyWrapEl) qtyWrapEl.hidden = true;
    if (sheetCartEl) sheetCartEl.hidden = false;
    if (btnAddCart) btnAddCart.hidden = true;
    if (snapSubEl) snapSubEl.textContent = "Copie le message & ouvre Snap";
    if (btnCopy) btnCopy.textContent = "Copier";

    updateState();
    openModal();
  }

  function openModal() {
    sheet.hidden = false;
    requestAnimationFrame(() => sheet.classList.add("is-open"));
    document.body.classList.add("sheet-open");
    if (navigator.vibrate) navigator.vibrate(12);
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

  document.querySelectorAll(".item[data-product]").forEach((btn) => {
    btn.addEventListener("click", () => {
      openProductSheet(
        btn.dataset.product,
        btn.dataset.img,
        btn.dataset.price,
        btn.dataset.note
      );
    });
  });

  cartBarEl?.addEventListener("click", openCartSheet);

  qtyMinusBtn?.addEventListener("click", () => {
    const rule = PRODUCT_RULES[currentProduct] || { min: 1, step: 1 };
    if (currentQty - rule.step >= rule.min) {
      currentQty -= rule.step;
      updateState();
    }
  });

  qtyPlusBtn?.addEventListener("click", () => {
    const rule = PRODUCT_RULES[currentProduct] || { max: 50, step: 1 };
    if (currentQty + rule.step <= rule.max) {
      currentQty += rule.step;
      updateState();
    }
  });

  btnAddCart?.addEventListener("click", () => {
    const rule = PRODUCT_RULES[currentProduct] || { max: 50 };
    const existing = cart.find((item) => item.product === currentProduct);
    if (existing) {
      existing.qty = Math.min(rule.max, existing.qty + currentQty);
    } else {
      cart.push({ product: currentProduct, img: currentImg, qty: currentQty });
    }
    renderCartBar();
    closeSheet();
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
        if (snapSubEl) snapSubEl.textContent = "Copie le message & ouvre Snap";
      }, 2500);
    }
  });

  sheet.querySelectorAll("[data-close]").forEach((el) => {
    el.addEventListener("click", closeSheet);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && sheet.classList.contains("is-open")) closeSheet();
  });

  // swipe down to close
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
