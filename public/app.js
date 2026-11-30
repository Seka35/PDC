(() => {
  const sheet = document.getElementById("sheet");
  if (!sheet) return;

  const title = document.getElementById("sheet-title");
  const imgEl = document.getElementById("sheet-img");
  const pricingEl = document.getElementById("sheet-pricing");
  const qtyValEl = document.getElementById("qty-val");
  const qtyPriceEl = document.getElementById("qty-price");
  const qtyMinusBtn = document.getElementById("qty-minus");
  const qtyPlusBtn = document.getElementById("qty-plus");
  const snapSubEl = document.getElementById("snap-sub");
  const linkSnap = document.getElementById("link-snap");
  const linkWa = document.getElementById("link-wa");
  const linkTg = document.getElementById("link-tg");

  const baseSnap = document.body.dataset.snap || "#";
  const baseWa = document.body.dataset.wa || "#";
  const baseTg = document.body.dataset.tg || "#";

  const PRODUCT_RULES = {
    "COCAÏNE": { min: 1, step: 1, max: 50, calc: (q) => q * 60 },
    "KÉTAMINE": { min: 1, step: 1, max: 3, calc: (q) => ({ 1: 40, 2: 70, 3: 100 }[q] ?? q * 40) },
    "JAUNE": { min: 5, step: 5, max: 50, calc: (q) => (q / 5) * 30 },
    "FILTRER": { min: 5, step: 5, max: 50, calc: (q) => (q / 5) * 40 },
    "GANJA": { min: 1, step: 1, max: 50, calc: (q) => q * 20 },
  };

  let currentProduct = "";
  let currentQty = 1;
  let currentTotal = 0;

  function buildMessage(product, qty, total) {
    return `Yo PDC — je voudrais commander ${qty}g de ${product} (${total}€) 🔥`;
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

  function updateOrderState() {
    const rule = PRODUCT_RULES[currentProduct] || { min: 1, step: 1, max: 50, calc: () => 0 };
    currentTotal = rule.calc(currentQty);

    if (qtyValEl) qtyValEl.textContent = `${currentQty}g`;
    if (qtyPriceEl) qtyPriceEl.textContent = `${currentTotal}€`;
    if (qtyMinusBtn) qtyMinusBtn.disabled = currentQty <= rule.min;
    if (qtyPlusBtn) qtyPlusBtn.disabled = currentQty >= rule.max;

    const msg = buildMessage(currentProduct, currentQty, currentTotal);
    linkSnap.href = baseSnap;
    linkWa.href = withQueryText(baseWa, msg);
    linkTg.href = withQueryText(baseTg, msg);
  }

  function openSheet(product, imgSrc, price, note) {
    currentProduct = product;
    const rule = PRODUCT_RULES[product] || { min: 1, step: 1, max: 50, calc: () => 0 };
    currentQty = rule.min;

    title.textContent = product;
    if (imgEl && imgSrc) {
      imgEl.src = imgSrc;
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
    if (snapSubEl) snapSubEl.textContent = "Copie le message & ouvre Snap";
    updateOrderState();

    sheet.hidden = false;
    requestAnimationFrame(() => sheet.classList.add("is-open"));
    document.body.classList.add("sheet-open");

    if (navigator.vibrate) navigator.vibrate(12);
  }

  qtyMinusBtn?.addEventListener("click", () => {
    const rule = PRODUCT_RULES[currentProduct] || { min: 1, step: 1 };
    if (currentQty - rule.step >= rule.min) {
      currentQty -= rule.step;
      updateOrderState();
    }
  });

  qtyPlusBtn?.addEventListener("click", () => {
    const rule = PRODUCT_RULES[currentProduct] || { max: 50, step: 1 };
    if (currentQty + rule.step <= rule.max) {
      currentQty += rule.step;
      updateOrderState();
    }
  });

  linkSnap?.addEventListener("click", () => {
    const msg = buildMessage(currentProduct, currentQty, currentTotal);
    navigator.clipboard?.writeText(msg).catch(() => {});
    if (snapSubEl) {
      snapSubEl.textContent = "Message copié ! Colle-le sur Snap";
      setTimeout(() => {
        if (snapSubEl) snapSubEl.textContent = "Copie le message & ouvre Snap";
      }, 2500);
    }
  });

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
      openSheet(
        btn.dataset.product,
        btn.dataset.img,
        btn.dataset.price,
        btn.dataset.note
      );
    });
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
