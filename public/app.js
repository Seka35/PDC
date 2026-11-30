(() => {
  const sheet = document.getElementById("sheet");
  if (!sheet) return;

  const gridEl = document.getElementById("product-grid");
  const deliveryNoteEl = document.getElementById("delivery-note");
  const deliveryToggleLabelEl = document.getElementById("delivery-toggle-label");
  const sfxToggleBtn = document.getElementById("sfx-toggle");
  const shareBtn = document.getElementById("btn-share");

  const kickerEl = document.getElementById("sheet-kicker");
  const titleEl = document.getElementById("sheet-title");
  const imgEl = document.getElementById("sheet-img");
  const pricingEl = document.getElementById("sheet-pricing");
  const qtyWrapEl = document.getElementById("sheet-qty-wrap");
  const qtyPresetsEl = document.getElementById("qty-presets");
  const qtyValEl = document.getElementById("qty-val");
  const qtyPriceEl = document.getElementById("qty-price");
  const qtySaveEl = document.getElementById("qty-save");
  const qtyMinusBtn = document.getElementById("qty-minus");
  const qtyPlusBtn = document.getElementById("qty-plus");
  const btnAddCart = document.getElementById("btn-add-cart");

  const cartBarEl = document.getElementById("cart-bar");
  const cartBarLabelEl = document.getElementById("cart-bar-label");
  const cartBarTotalEl = document.getElementById("cart-bar-total");
  const bagToastEl = document.getElementById("bag-toast");
  const sheetCartEl = document.getElementById("sheet-cart");
  const sheetCheckoutEl = document.getElementById("sheet-checkout");
  const sheetSendEl = document.getElementById("sheet-send");
  const cartItemsEl = document.getElementById("cart-items");
  const cartTotalPriceEl = document.getElementById("cart-total-price");
  const cartSaveEl = document.getElementById("cart-save");
  const btnClearCart = document.getElementById("btn-clear-cart");
  const btnDeliver = document.getElementById("btn-deliver");
  const btnBackBag = document.getElementById("btn-back-bag");

  const deliveryToggle = document.getElementById("delivery-toggle");
  const deliveryPlaceWrap = document.getElementById("delivery-place-wrap");
  const deliveryPlaceInput = document.getElementById("delivery-place");
  const snapSubEl = document.getElementById("snap-sub");
  const linkSnap = document.getElementById("link-snap");
  const linkWa = document.getElementById("link-wa");
  const linkTg = document.getElementById("link-tg");

  let baseSnap = document.body.dataset.snap || "#";
  let baseWa = document.body.dataset.wa || "#";
  let baseTg = document.body.dataset.tg || "#";
  let deliveryCity = document.body.dataset.deliveryCity || "Quimper";
  let deliveryFee = Number(document.body.dataset.deliveryFee) || 10;

  // Micro-sons HUD via Web Audio API (sans fichier audio)
  let sfxEnabled = localStorage.getItem("pdc_sfx") !== "off";
  let audioCtx = null;

  function renderSfxBtn() {
    if (!sfxToggleBtn) return;
    sfxToggleBtn.textContent = sfxEnabled ? "🔊" : "🔇";
    sfxToggleBtn.classList.toggle("is-muted", !sfxEnabled);
  }
  renderSfxBtn();

  sfxToggleBtn?.addEventListener("click", () => {
    sfxEnabled = !sfxEnabled;
    localStorage.setItem("pdc_sfx", sfxEnabled ? "on" : "off");
    renderSfxBtn();
    if (sfxEnabled) playTone(660, 0.05);
  });

  function playTone(freq = 520, duration = 0.045, type = "triangle", gainVal = 0.035) {
    if (!sfxEnabled) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(gainVal, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch {}
  }

  function playAddSfx() {
    playTone(540, 0.05, "triangle", 0.035);
    setTimeout(() => playTone(810, 0.07, "sine", 0.035), 45);
  }

  // Fallback rules if /api/config isn't available
  let productsMap = {
    coke: {
      slug: "coke", name: "COCAÏNE", image: "/images/coke.webp", color_class: "coke", is_span: false, status: "online",
      min_qty: 1, step_qty: 1, max_qty: 50, presets: [1, 2, 3, 5],
      tiers: [{ qty: 1, price: 60 }], note: "Prix non dégressif",
    },
    keto: {
      slug: "keto", name: "KÉTAMINE", image: "/images/keto.webp", color_class: "keto", is_span: false, status: "online",
      min_qty: 1, step_qty: 1, max_qty: 3, presets: [1, 2, 3],
      tiers: [{ qty: 1, price: 40 }, { qty: 2, price: 70 }, { qty: 3, price: 100 }], note: "3g max (pas au-dessus)",
    },
    jaune: {
      slug: "jaune", name: "JAUNE", image: "/images/jaune.webp", color_class: "jaune", is_span: false, status: "online",
      min_qty: 5, step_qty: 5, max_qty: 50, presets: [5, 10, 15, 20],
      tiers: [{ qty: 5, price: 30 }, { qty: 10, price: 60 }], note: "",
    },
    filtrer: {
      slug: "filtrer", name: "FILTRER", image: "/images/filtrer.webp", color_class: "filtrer", is_span: false, status: "online",
      min_qty: 5, step_qty: 5, max_qty: 50, presets: [5, 10, 15, 20],
      tiers: [{ qty: 5, price: 40 }, { qty: 10, price: 80 }], note: "Prix non dégressif",
    },
    ganja: {
      slug: "ganja", name: "WEED", image: "/images/ganja.webp", color_class: "ganja", is_span: true, status: "online",
      min_qty: 1, step_qty: 1, max_qty: 50, presets: [1, 2, 3, 5],
      tiers: [{ qty: 1, price: 20 }], note: "",
    },
  };

  let mode = "product"; // "product" | "cart"
  let currentProductKey = "";
  let currentQty = 1;
  const cart = []; // { key, name, img, qty }

  function loadSavedBag() {
    try {
      const saved = JSON.parse(localStorage.getItem("pdc_cart") || "[]");
      if (Array.isArray(saved)) {
        saved.forEach((it) => {
          if (it && it.key && Number(it.qty) > 0) {
            cart.push({ key: it.key, name: it.name || it.key, img: it.img || "", qty: Number(it.qty) });
          }
        });
      }
      if (deliveryToggle && localStorage.getItem("pdc_delivery") === "1") {
        deliveryToggle.checked = true;
      }
      if (deliveryPlaceInput) {
        deliveryPlaceInput.value = localStorage.getItem("pdc_place") || "";
      }
    } catch {}
  }

  function saveBag() {
    try {
      localStorage.setItem("pdc_cart", JSON.stringify(cart));
      localStorage.setItem("pdc_delivery", isDeliveryChecked() ? "1" : "0");
      localStorage.setItem("pdc_place", deliveryPlaceInput?.value || "");
    } catch {}
  }

  function getFullPrice(product, qty) {
    if (!product || !Array.isArray(product.tiers) || product.tiers.length === 0) return 0;
    const base = [...product.tiers].sort((a, b) => a.qty - b.qty)[0];
    if (!base || base.qty <= 0) return 0;
    return Math.round((qty / base.qty) * base.price);
  }

  function calcItemTotal(key, qty) {
    const p = productsMap[key];
    if (!p || !Array.isArray(p.tiers) || p.tiers.length === 0) return 0;

    const exact = p.tiers.find((t) => t.qty === qty);
    if (exact) return exact.price;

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
    const place = (deliveryPlaceInput?.value || "").trim();
    const placeSuffix = delivery && place ? ` [RDV : ${place}]` : "";
    const deliverySuffix = delivery ? ` + livraison hors ${deliveryCity} (${deliveryFee}€)${placeSuffix}` : "";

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

  function renderGridBadges() {
    document.querySelectorAll(".item[data-product]").forEach((btn) => {
      const slug = btn.dataset.product;
      const item = cart.find((c) => c.key === slug);
      const arrow = btn.querySelector(".item-arrow-img");
      let badge = btn.querySelector(".item-bag-qty");
      if (item && item.qty > 0) {
        if (arrow) arrow.hidden = true;
        if (!badge) {
          badge = document.createElement("span");
          badge.className = "item-bag-qty";
          btn.appendChild(badge);
        }
        badge.textContent = `${item.qty}g`;
      } else {
        if (arrow) arrow.hidden = false;
        if (badge) badge.remove();
      }
    });
  }

  function renderCartBar() {
    saveBag();
    renderGridBadges();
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
        playTone(620, 0.035);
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
    let totalSaved = 0;

    cart.forEach((item, idx) => {
      const p = productsMap[item.key] || { min_qty: 1, step_qty: 1, max_qty: 50 };
      const itemTotal = calcItemTotal(item.key, item.qty);
      const itemFull = getFullPrice(p, item.qty);
      const itemSaved = Math.max(0, itemFull - itemTotal);
      subtotal += itemTotal;
      totalSaved += itemSaved;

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
      info.textContent = item.name;

      left.append(thumb, info);

      const right = document.createElement("span");
      right.className = "cart-item-right";

      const miniQty = document.createElement("span");
      miniQty.className = "cart-mini-qty";

      const minusBtn = document.createElement("button");
      minusBtn.type = "button";
      minusBtn.className = "mini-qty-btn";
      minusBtn.textContent = "−";
      minusBtn.disabled = item.qty <= p.min_qty;
      minusBtn.addEventListener("click", () => {
        if (item.qty - p.step_qty >= p.min_qty) {
          playTone(440, 0.03);
          item.qty -= p.step_qty;
          updateState();
        }
      });

      const qtySpan = document.createElement("span");
      qtySpan.className = "mini-qty-val";
      qtySpan.textContent = `${item.qty}g`;

      const plusBtn = document.createElement("button");
      plusBtn.type = "button";
      plusBtn.className = "mini-qty-btn";
      plusBtn.textContent = "+";
      plusBtn.disabled = item.qty + p.step_qty > p.max_qty;
      plusBtn.addEventListener("click", () => {
        if (item.qty + p.step_qty <= p.max_qty) {
          playTone(580, 0.03);
          item.qty += p.step_qty;
          updateState();
        }
      });

      miniQty.append(minusBtn, qtySpan, plusBtn);

      const priceWrap = document.createElement("span");
      priceWrap.className = "cart-item-prices";
      if (itemSaved > 0) {
        const strike = document.createElement("s");
        strike.textContent = `${itemFull}€`;
        priceWrap.appendChild(strike);
      }
      const price = document.createElement("strong");
      price.textContent = `${itemTotal}€`;
      priceWrap.appendChild(price);

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "cart-item-del";
      removeBtn.setAttribute("aria-label", `Retirer ${item.name}`);
      removeBtn.textContent = "✕";
      removeBtn.addEventListener("click", () => {
        playTone(320, 0.04);
        cart.splice(idx, 1);
        renderCartBar();
        if (cart.length === 0) {
          closeSheet();
        } else {
          updateState();
        }
      });

      right.append(miniQty, priceWrap, removeBtn);
      row.append(left, right);
      cartItemsEl.appendChild(row);
    });

    const total = subtotal + (isDeliveryChecked() ? deliveryFee : 0);
    if (cartSaveEl) {
      if (totalSaved > 0) {
        cartSaveEl.replaceChildren();
        const strike = document.createElement("s");
        strike.textContent = `${total + totalSaved}€`;
        const badge = document.createElement("em");
        badge.textContent = `-${totalSaved}€`;
        cartSaveEl.append(strike, badge);
        cartSaveEl.hidden = false;
      } else {
        cartSaveEl.hidden = true;
      }
    }
    if (cartTotalPriceEl) cartTotalPriceEl.textContent = `${total}€`;
  }

  function updateState() {
    if (deliveryPlaceWrap) deliveryPlaceWrap.hidden = !isDeliveryChecked();

    if (mode === "product") {
      const p = productsMap[currentProductKey] || { min_qty: 1, step_qty: 1, max_qty: 50, presets: [] };
      const total = calcItemTotal(currentProductKey, currentQty);

      if (qtyValEl) qtyValEl.textContent = `${currentQty}g`;
      if (qtySaveEl) {
        const fullPrice = getFullPrice(p, currentQty);
        const saved = fullPrice - total;
        if (saved > 0) {
          qtySaveEl.replaceChildren();
          const strike = document.createElement("s");
          strike.textContent = `${fullPrice}€`;
          const badge = document.createElement("em");
          badge.textContent = `-${saved}€`;
          qtySaveEl.append(strike, badge);
          qtySaveEl.hidden = false;
        } else {
          qtySaveEl.hidden = true;
        }
      }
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
      linkSnap.href = baseSnap;
      linkWa.href = withQueryText(baseWa, msg);
      linkTg.href = withQueryText(baseTg, msg);
    }
    renderCartBar();
  }

  function openProductSheet(key) {
    const p = productsMap[key];
    if (!p || p.status === "rupture") return;

    playTone(500, 0.045);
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
        const mainText = document.createElement("span");
        mainText.textContent = `${t.price}€ · ${t.qty}g`;
        line.appendChild(mainText);

        const fullPrice = getFullPrice(p, t.qty);
        const saved = fullPrice - t.price;
        if (saved > 0) {
          const strike = document.createElement("s");
          strike.className = "tier-strike";
          strike.textContent = `${fullPrice}€`;
          const badge = document.createElement("span");
          badge.className = "tier-save";
          badge.textContent = `-${saved}€`;
          line.append(strike, badge);
        }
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
    if (sheetSendEl) sheetSendEl.hidden = true;
    if (btnAddCart) btnAddCart.hidden = false;

    updateState();
    openModal();
  }

  function openCartSheet() {
    if (cart.length === 0) return;
    playTone(540, 0.045);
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
    if (sheetSendEl) sheetSendEl.hidden = true;
    if (btnAddCart) btnAddCart.hidden = true;
    if (snapSubEl) snapSubEl.textContent = "Copie le message & envoie au fournisseur";

    updateState();
    openModal();
  }

  function openSendSheet() {
    if (cart.length === 0) return;
    playTone(620, 0.05);
    mode = "send";

    let subtotal = 0;
    cart.forEach((item) => {
      subtotal += calcItemTotal(item.key, item.qty);
    });
    const total = subtotal + (isDeliveryChecked() ? deliveryFee : 0);

    if (kickerEl) kickerEl.textContent = `TOTAL : ${total}€`;
    titleEl.textContent = "ME FAIRE LIVRER";
    if (imgEl) {
      imgEl.onerror = () => {
        imgEl.onerror = null;
        imgEl.src = "/images/cart.webp";
      };
      imgEl.src = "/images/deliver.webp";
      imgEl.alt = "Me faire livrer";
    }
    if (pricingEl) pricingEl.hidden = true;
    if (qtyWrapEl) qtyWrapEl.hidden = true;
    if (sheetCartEl) sheetCartEl.hidden = true;
    if (sheetCheckoutEl) sheetCheckoutEl.hidden = true;
    if (sheetSendEl) sheetSendEl.hidden = false;
    if (btnAddCart) btnAddCart.hidden = true;

    updateState();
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
    }, 360);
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
      const isRupture = p.status === "rupture";
      btn.className = `item ${p.color_class}${p.is_span || isLastOdd ? " span" : ""}${isRupture ? " is-rupture" : ""}`;
      btn.dataset.product = p.slug;
      btn.disabled = isRupture;

      const img = document.createElement("img");
      img.className = "item-img";
      img.src = p.image;
      img.alt = p.name;
      img.decoding = "async";

      const info = document.createElement("div");
      info.className = "item-info";

      const strong = document.createElement("strong");
      strong.textContent = p.name;
      info.appendChild(strong);

      if (Array.isArray(p.tiers) && p.tiers.length > 0) {
        const sub = document.createElement("span");
        sub.className = "item-sub";
        const first = p.tiers[0];
        sub.textContent = `Dès ${first.price}€ · ${first.qty}g`;
        info.appendChild(sub);
      }

      btn.append(img, info);
      if (isRupture) {
        const badge = document.createElement("span");
        badge.className = "rupture-stamp";
        badge.textContent = "RUPTURE";
        btn.appendChild(badge);
      } else {
        const arrowImg = document.createElement("img");
        arrowImg.className = "item-arrow-img";
        arrowImg.src = "/images/arrow.webp";
        arrowImg.alt = "";
        arrowImg.decoding = "async";
        arrowImg.onerror = () => arrowImg.remove();
        btn.appendChild(arrowImg);
        btn.addEventListener("click", () => openProductSheet(p.slug));
      }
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
      // Retirer du sac les produits qui ne sont plus en stock
      for (let i = cart.length - 1; i >= 0; i -= 1) {
        const p = productsMap[cart[i].key];
        if (!p || p.status === "rupture") cart.splice(i, 1);
      }
      renderGrid(data.products);
      renderCartBar();
    }
  }

  loadSavedBag();
  renderCartBar();

  document.querySelectorAll(".item[data-product]").forEach((btn) => {
    const slugMap = { "COCAÏNE": "coke", "KÉTAMINE": "keto", "JAUNE": "jaune", "FILTRER": "filtrer", "WEED": "ganja", "GANJA": "ganja" };
    if (slugMap[btn.dataset.product]) btn.dataset.product = slugMap[btn.dataset.product];
  });
  bindGridButtons();

  fetch("/api/config", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (data) applyConfig(data);
    })
    .catch(() => {});

  shareBtn?.addEventListener("click", async () => {
    playTone(680, 0.04);
    const url = window.location.origin;
    if (navigator.share) {
      try {
        await navigator.share({ title: document.title, url });
        return;
      } catch {}
    }
    navigator.clipboard?.writeText(url).catch(() => {});
    shareBtn.textContent = "Lien copié ✓";
    setTimeout(() => { shareBtn.textContent = "Partager"; }, 2000);
  });

  cartBarEl?.addEventListener("click", openCartSheet);

  qtyMinusBtn?.addEventListener("click", () => {
    const p = productsMap[currentProductKey] || { min_qty: 1, step_qty: 1 };
    if (currentQty - p.step_qty >= p.min_qty) {
      playTone(440, 0.03);
      currentQty -= p.step_qty;
      updateState();
    }
  });

  qtyPlusBtn?.addEventListener("click", () => {
    const p = productsMap[currentProductKey] || { max_qty: 50, step_qty: 1 };
    if (currentQty + p.step_qty <= p.max_qty) {
      playTone(580, 0.03);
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
    playAddSfx();
    renderCartBar();
    closeSheet();
    pulseCartBar();
    showBagToast(`+${currentQty}g ${p.name} dans le sac ✓`);
  });

  btnClearCart?.addEventListener("click", () => {
    playTone(300, 0.05);
    cart.length = 0;
    renderCartBar();
    closeSheet();
  });

  btnDeliver?.addEventListener("click", openSendSheet);
  btnBackBag?.addEventListener("click", openCartSheet);

  deliveryToggle?.addEventListener("change", () => {
    playTone(deliveryToggle.checked ? 640 : 420, 0.035);
    updateState();
  });

  deliveryPlaceInput?.addEventListener("input", () => {
    saveBag();
    if (mode === "cart") {
      const msg = buildOrderMessage();
      linkWa.href = withQueryText(baseWa, msg);
      linkTg.href = withQueryText(baseTg, msg);
    }
  });

  // Parallax léger sur l'image de fond
  const bgArt = document.querySelector(".bg-art");
  if (bgArt && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const moveBg = (clientX, clientY) => {
      const x = ((clientX / window.innerWidth) - 0.5) * -14;
      const y = ((clientY / window.innerHeight) - 0.5) * -14;
      bgArt.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(1.06)`;
    };
    window.addEventListener("pointermove", (e) => moveBg(e.clientX, e.clientY), { passive: true });
  }

  linkSnap?.addEventListener("click", () => {
    playTone(720, 0.045);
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
