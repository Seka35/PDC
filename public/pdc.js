(() => {
  const loginView = document.getElementById("login-view");
  const dashView = document.getElementById("dash-view");
  const loginForm = document.getElementById("login-form");
  const loginPwd = document.getElementById("login-pwd");
  const loginErr = document.getElementById("login-err");
  const btnLogout = document.getElementById("btn-logout");

  const settingsForm = document.getElementById("settings-form");
  const settingsStatus = document.getElementById("settings-status");
  const productsList = document.getElementById("products-list");

  function tiersToText(tiers) {
    return (tiers || []).map((t) => `${t.qty}:${t.price}`).join(", ");
  }

  function parseTiersText(text) {
    return String(text || "")
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const [q, p] = part.split(":").map((n) => Number(n.trim()));
        return { qty: q, price: p };
      })
      .filter((t) => Number.isFinite(t.qty) && t.qty > 0 && Number.isFinite(t.price) && t.price >= 0);
  }

  function renderProducts(products) {
    productsList.replaceChildren();
    products.forEach((p) => {
      const card = document.createElement("form");
      card.className = "adm-card";

      const head = document.createElement("div");
      head.className = "prod-head";

      const headLeft = document.createElement("div");
      headLeft.className = "prod-head-left";
      const img = document.createElement("img");
      img.src = p.image;
      img.alt = p.name;
      const title = document.createElement("strong");
      title.textContent = p.name;
      headLeft.append(img, title);

      const enableLabel = document.createElement("label");
      enableLabel.className = "prod-enable";
      const enableInput = document.createElement("input");
      enableInput.type = "checkbox";
      enableInput.name = "enabled";
      enableInput.checked = Boolean(p.enabled);
      const enableText = document.createElement("span");
      enableText.textContent = "Actif";
      enableLabel.append(enableInput, enableText);

      head.append(headLeft, enableLabel);

      const grid = document.createElement("div");
      grid.className = "adm-grid";

      const fields = [
        { label: "Nom affiché", name: "name", type: "text", val: p.name },
        { label: "Condition (note)", name: "note", type: "text", val: p.note || "" },
        { label: "Min (g)", name: "min_qty", type: "number", val: p.min_qty },
        { label: "Pas (g)", name: "step_qty", type: "number", val: p.step_qty },
        { label: "Max (g)", name: "max_qty", type: "number", val: p.max_qty },
        { label: "Raccourcis (ex: 1,2,3,5)", name: "presets", type: "text", val: (p.presets || []).join(",") },
        { label: "Paliers qté:prix (ex: 1:40, 2:70, 3:100)", name: "tiers", type: "text", val: tiersToText(p.tiers), full: true },
      ];

      fields.forEach((f) => {
        const lbl = document.createElement("label");
        if (f.full) lbl.className = "full";
        const sp = document.createElement("span");
        sp.textContent = f.label;
        const inp = document.createElement("input");
        inp.type = f.type;
        inp.name = f.name;
        inp.value = f.val;
        if (f.type === "number") inp.min = "1";
        lbl.append(sp, inp);
        grid.appendChild(lbl);
      });

      const footer = document.createElement("div");
      footer.className = "adm-row-end";
      const status = document.createElement("span");
      status.className = "adm-status";
      const saveBtn = document.createElement("button");
      saveBtn.type = "submit";
      saveBtn.className = "btn-primary";
      saveBtn.textContent = "Enregistrer";
      footer.append(status, saveBtn);

      card.append(head, grid, footer);

      card.addEventListener("submit", async (e) => {
        e.preventDefault();
        status.textContent = "Enregistrement...";
        const fd = new FormData(card);
        const tiers = parseTiersText(fd.get("tiers"));
        if (tiers.length === 0) {
          status.textContent = "Format paliers invalide (ex: 1:60)";
          return;
        }
        const payload = {
          name: fd.get("name"),
          enabled: enableInput.checked,
          min_qty: Number(fd.get("min_qty")),
          step_qty: Number(fd.get("step_qty")),
          max_qty: Number(fd.get("max_qty")),
          presets: String(fd.get("presets") || ""),
          tiers,
          note: fd.get("note"),
        };

        const res = await fetch(`/api/admin/products/${p.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const data = await res.json();
          title.textContent = data.product.name;
          status.textContent = "Sauvegardé ✓";
          setTimeout(() => { status.textContent = ""; }, 2000);
        } else {
          const err = await res.json().catch(() => ({}));
          status.textContent = err.error || "Erreur";
        }
      });

      productsList.appendChild(card);
    });
  }

  async function loadDashboard() {
    const res = await fetch("/api/admin/data", { cache: "no-store" });
    if (!res.ok) {
      loginView.hidden = false;
      dashView.hidden = true;
      return;
    }
    const data = await res.json();
    loginView.hidden = true;
    dashView.hidden = false;

    for (const [k, v] of Object.entries(data.settings || {})) {
      const inp = settingsForm.elements.namedItem(k);
      if (inp) inp.value = v;
    }
    renderProducts(data.products || []);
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

  settingsForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    settingsStatus.textContent = "Enregistrement...";
    const fd = new FormData(settingsForm);
    const payload = Object.fromEntries(fd.entries());
    const res = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      settingsStatus.textContent = "Sauvegardé ✓";
      setTimeout(() => { settingsStatus.textContent = ""; }, 2000);
    } else {
      settingsStatus.textContent = "Erreur";
    }
  });

  loadDashboard();
})();
