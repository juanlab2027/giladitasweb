(() => {
  const cfg = window.SITE_CONFIG;
  if (!cfg) return;

  // Helpers
  const $ = (sel) => document.querySelector(sel);
  const escapeHtml = (value) =>
    String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const formatMoney = (amount) => {
    const rounded = Math.round(amount);
    return `${cfg.currencySymbol}${rounded.toLocaleString("es-AR")}`;
  };

  const buildWhatsAppUrl = (message) => {
    const phone = String(cfg.whatsappNumber || "").replace(/\D/g, "");
    return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  };

  const getColorHex = (colorName) => {
    const found = (cfg.colorPalette || []).find(
      (c) => c.name.toLowerCase() === String(colorName).toLowerCase()
    );
    return found ? found.hex : "#6B7280";
  };

  const showToast = (text) => {
    const el = $("#toast");
    if (!el) return;
    el.textContent = text;
    el.classList.add("show");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => el.classList.remove("show"), 2600);
  };

  // State
  let activeCategory = "todos";
  let searchQuery = "";
  let modalProduct = null;
  let modalSelectedPackIdx = 0;
  let modalSelectedColor = "";

  // 1. Hydrate Brand & Contact Info
  function hydrateBrand() {
    const fullBrand = [cfg.brandName, cfg.brandSuffix].filter(Boolean).join(" ");
    document.title = `${fullBrand} — ${cfg.tagline}`;
    $("#navBrandName").textContent = cfg.brandName;
    $("#navBrandSuffix").textContent = cfg.brandSuffix;
    $("#footerBrandName").textContent = cfg.brandName;
    $("#footerBrandSuffix").textContent = cfg.brandSuffix;
    if (cfg.brandLogo) {
      const navLogo = $("#navBrandLogo");
      const footerLogo = $("#footerBrandLogo");
      if (navLogo) {
        navLogo.src = cfg.brandLogo;
        navLogo.alt = `Logo ${fullBrand}`;
      }
      if (footerLogo) {
        footerLogo.src = cfg.brandLogo;
        footerLogo.alt = `Logo ${fullBrand}`;
      }
    }
    $("#heroBadge").textContent = cfg.heroBadge;
    $("#heroSubtitle").textContent = cfg.heroSubtitle;
    $("#heroLocation").textContent = cfg.location;
    $("#heroShipping").textContent = cfg.shippingNote;
    $("#catalogDisclaimer").textContent = cfg.disclaimerNote;
    $("#footerTagline").textContent = `${cfg.tagline}. ${cfg.shippingNote}.`;
    $("#footerHours").textContent = cfg.hours;
    $("#footerLocation").textContent = cfg.location;
    $("#footerCopyright").textContent = `© ${new Date().getFullYear()} ${fullBrand}. Todos los derechos reservados.`;

    const domainLabel = String(cfg.siteUrl || "giladitas3d.com.ar").replace(/^https?:\/\//, "").replace(/\/$/, "");
    const introWaUrl = buildWhatsAppUrl(
      `Hola ${cfg.brandName}! Vengo desde ${domainLabel} y quiero consultar por una impresión 3D.`
    );
    $("#headerWhatsappBtn").href = introWaUrl;
    $("#floatingWaBtn").href = introWaUrl;
    $("#footerWaLink").href = introWaUrl;
    $("#footerWaLink").textContent = `WhatsApp · ${cfg.whatsappDisplay}`;

    $("#footerIgLink").href = cfg.instagramUrl;
    $("#footerIgLink").textContent = `Instagram · ${cfg.instagramHandle}`;

    const footerTiktokLink = $("#footerTiktokLink");
    if (footerTiktokLink && cfg.tiktokUrl) {
      footerTiktokLink.href = cfg.tiktokUrl;
      footerTiktokLink.textContent = `TikTok · ${cfg.tiktokHandle || "@giladitas_3d"}`;
    }

    const catalogIgBtn = $("#catalogInstagramBtn");
    const catalogIgLabel = $("#catalogInstagramLabel");
    if (catalogIgBtn) catalogIgBtn.href = cfg.instagramUrl;
    if (catalogIgLabel) catalogIgLabel.textContent = `Ver más trabajos en ${cfg.instagramHandle}`;

    $("#footerMailLink").href = `mailto:${cfg.email}`;
    $("#footerMailLink").textContent = cfg.email;
  }

  // 2. Stats
  function renderStats() {
    $("#statsGrid").innerHTML = cfg.stats
      .map(
        (s) => `
        <article class="stat-card">
          <div class="stat-value">${escapeHtml(s.value)}</div>
          <div class="stat-label">${escapeHtml(s.label)}</div>
          <div class="stat-detail">${escapeHtml(s.detail)}</div>
        </article>
      `
      )
      .join("");
  }

  // 3. Category filters
  function renderCategoryFilters() {
    const container = $("#categoryFilters");
    container.innerHTML = cfg.categories
      .map(
        (cat) => `
        <button
          type="button"
          role="tab"
          aria-selected="${cat.id === activeCategory}"
          class="filter-pill ${cat.id === activeCategory ? "active" : ""}"
          data-cat="${escapeHtml(cat.id)}"
        >
          ${escapeHtml(cat.label)}
        </button>
      `
      )
      .join("");

    container.querySelectorAll(".filter-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeCategory = btn.dataset.cat;
        renderCategoryFilters();
        renderProducts();
      });
    });
  }

  // 4. Products Grid
  function getFilteredProducts() {
    const q = searchQuery.trim().toLowerCase();
    return cfg.products.filter((p) => {
      const catMatch = activeCategory === "todos" || p.category === activeCategory;
      if (!catMatch) return false;
      if (!q) return true;
      const haystack = `${p.title} ${p.categoryLabel} ${p.material} ${p.shortDesc} ${p.fullDesc}`.toLowerCase();
      return haystack.includes(q);
    });
  }

  function renderProducts() {
    const grid = $("#productsGrid");
    const items = getFilteredProducts();

    if (!items.length) {
      grid.innerHTML = `
        <div class="empty-state">
          <strong style="display:block; color: var(--text); margin-bottom: 0.35rem;">No encontramos piezas para esa búsqueda</strong>
          Probá con otra palabra o <a href="#presupuesto" style="color: var(--accent); text-decoration: underline;">pedinos una cotización a medida</a>.
        </div>
      `;
      return;
    }

    grid.innerHTML = items
      .map((p) => {
        const pack3 = (p.packs || []).find((pk) => pk.qty >= 3);
        const packLine = pack3
          ? `${escapeHtml(pack3.label)}: -${pack3.discountPct}% por unidad`
          : "Consultá packs por cantidad";
        const directWa = buildWhatsAppUrl(
          `Hola ${cfg.brandName}! Me interesa "${p.title}" (${p.material}, precio ref. ${formatMoney(
            p.priceUnit
          )}). ¿Me confirmás disponibilidad y colores?`
        );
        return `
          <article class="product-card">
            <div class="product-media" data-open-id="${escapeHtml(p.id)}" role="button" tabindex="0" aria-label="Ver detalle de ${escapeHtml(p.title)}">
              <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.title)}" loading="lazy" />
              <div class="product-badges">
                <span class="badge-tag accent">${escapeHtml(p.badge)}</span>
                <span class="badge-tag">${escapeHtml(p.material)}</span>
              </div>
            </div>
            <div class="product-body">
              <div class="product-cat">${escapeHtml(p.categoryLabel)}</div>
              <h3 class="product-title">${escapeHtml(p.title)}</h3>
              <p class="product-desc">${escapeHtml(p.shortDesc)}</p>
              <div class="product-price-row">
                <div>
                  <span class="price-main">${formatMoney(p.priceUnit)}</span>
                  <span class="price-sub">${packLine}</span>
                </div>
                <span class="lead-time">Entrega<br /><strong>${escapeHtml(p.leadTime)}</strong></span>
              </div>
              <div class="product-actions">
                <button type="button" class="btn btn-outline btn-sm" data-open-id="${escapeHtml(p.id)}">
                  Ver packs y color
                </button>
                <a href="${directWa}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp btn-sm">
                  Pedir ahora
                </a>
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    grid.querySelectorAll("[data-open-id]").forEach((el) => {
      el.addEventListener("click", () => openProductModal(el.dataset.openId));
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openProductModal(el.dataset.openId);
        }
      });
    });
  }

  // 5. Materials & Swatches
  function renderMaterials() {
    $("#materialsGrid").innerHTML = cfg.materials
      .map(
        (m) => `
        <article class="material-card" style="--mat-accent: ${escapeHtml(m.accent)};">
          <div class="material-head">
            <h3>${escapeHtml(m.name)}</h3>
            <span class="mat-pill">${escapeHtml(m.badge)}</span>
          </div>
          <p class="material-summary">${escapeHtml(m.summary)}</p>
          <div class="material-specs">
            <div class="spec-row"><span>Resistencia térmica</span><strong>${escapeHtml(m.heatResistance)}</strong></div>
            <div class="spec-row"><span>Acabado</span><strong>${escapeHtml(m.finish)}</strong></div>
            <div class="spec-row"><span>Comportamiento</span><strong>${escapeHtml(m.flexibility)}</strong></div>
          </div>
          <ul class="material-list">
            ${m.bestFor.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
          </ul>
          <p class="material-note">${escapeHtml(m.note)}</p>
        </article>
      `
      )
      .join("");

    $("#swatchesList").innerHTML = cfg.colorPalette
      .map(
        (c) => `
        <span class="swatch-item">
          <span class="swatch-dot" style="background: ${escapeHtml(c.hex)};"></span>
          ${escapeHtml(c.name)}
        </span>
      `
      )
      .join("");
  }

  // 6. Printers
  function renderPrinters() {
    $("#printersGrid").innerHTML = cfg.printers
      .map(
        (pr) => `
        <article class="printer-card">
          <div class="printer-top">
            <h3>${escapeHtml(pr.name)}</h3>
            <span class="hero-chip">${escapeHtml(pr.badge)}</span>
          </div>
          <div class="printer-volume">Volumen útil: ${escapeHtml(pr.volume)}</div>
          <p>${escapeHtml(pr.strength)}</p>
        </article>
      `
      )
      .join("");
  }

  // 7. Testimonials & FAQ
  function renderTestimonials() {
    const section = $("#testimonialsSection");
    if (!cfg.showTestimonials || !Array.isArray(cfg.testimonials) || !cfg.testimonials.length) {
      if (section) section.hidden = true;
      return;
    }
    if (section) section.hidden = false;
    $("#testimonialsGrid").innerHTML = cfg.testimonials
      .map(
        (t) => `
        <article class="testimonial-card">
          <p>“${escapeHtml(t.quote)}”</p>
          <div class="testimonial-author">
            <strong>${escapeHtml(t.author)}</strong>
            <span>${escapeHtml(t.role)}</span>
          </div>
        </article>
      `
      )
      .join("");
  }

  function renderFaq() {
    $("#faqList").innerHTML = cfg.faq
      .map(
        (item, idx) => `
        <details class="faq-item" ${idx === 0 ? "open" : ""}>
          <summary>
            <span>${escapeHtml(item.q)}</span>
            <span class="faq-plus" aria-hidden="true">+</span>
          </summary>
          <p class="faq-answer">${escapeHtml(item.a)}</p>
        </details>
      `
      )
      .join("");
  }

  // 8. Product Detail Modal
  function openProductModal(productId) {
    const product = cfg.products.find((p) => p.id === productId);
    if (!product) return;
    modalProduct = product;
    modalSelectedPackIdx = 0;
    modalSelectedColor = product.colors[0] || "A confirmar";

    $("#modalImage").src = product.image;
    $("#modalImage").alt = product.title;
    $("#modalCategory").textContent = product.categoryLabel;
    $("#modalTitle").textContent = product.title;
    $("#modalMaterial").textContent = `Material: ${product.material}`;
    $("#modalDimensions").textContent = product.dimensions;
    $("#modalLeadTime").textContent = `Entrega: ${product.leadTime}`;
    $("#modalDesc").textContent = product.fullDesc;

    updateModalOptions();
    $("#productModal").hidden = false;
    document.body.style.overflow = "hidden";
    $("#modalCloseBtn").focus();
  }

  function closeProductModal() {
    $("#productModal").hidden = true;
    document.body.style.overflow = "";
    modalProduct = null;
  }

  function updateModalOptions() {
    if (!modalProduct) return;
    const packs = modalProduct.packs || [{ qty: 1, label: "x1", discountPct: 0 }];
    const activePack = packs[modalSelectedPackIdx] || packs[0];

    const packsEl = $("#modalPacks");
    packsEl.innerHTML = packs
      .map(
        (pk, idx) => `
        <button type="button" class="pack-btn ${idx === modalSelectedPackIdx ? "active" : ""}" data-pack-idx="${idx}">
          ${escapeHtml(pk.label)}${pk.discountPct > 0 ? ` (-${pk.discountPct}%)` : ""}
        </button>
      `
      )
      .join("");
    packsEl.querySelectorAll("[data-pack-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        modalSelectedPackIdx = Number(btn.dataset.packIdx);
        updateModalOptions();
      });
    });

    const colorsEl = $("#modalColors");
    colorsEl.innerHTML = modalProduct.colors
      .map(
        (colorName) => `
        <button type="button" class="color-btn ${colorName === modalSelectedColor ? "active" : ""}" data-color="${escapeHtml(colorName)}">
          <span class="swatch-dot" style="background: ${escapeHtml(getColorHex(colorName))};"></span>
          ${escapeHtml(colorName)}
        </button>
      `
      )
      .join("");
    colorsEl.querySelectorAll("[data-color]").forEach((btn) => {
      btn.addEventListener("click", () => {
        modalSelectedColor = btn.dataset.color;
        updateModalOptions();
      });
    });

    const gross = modalProduct.priceUnit * activePack.qty;
    const total = gross * (1 - activePack.discountPct / 100);
    const unitFinal = total / activePack.qty;
    const savings = gross - total;

    $("#modalTotal").textContent = formatMoney(total);
    $("#modalUnitNote").textContent =
      activePack.qty > 1
        ? `${activePack.qty} u. · ${formatMoney(unitFinal)} c/u`
        : "Precio unitario de referencia";

    const savingsEl = $("#modalSavings");
    if (savings > 0) {
      savingsEl.hidden = false;
      savingsEl.textContent = `Ahorrás ${formatMoney(savings)}`;
    } else {
      savingsEl.hidden = true;
    }

    const msg =
      `Hola ${cfg.brandName}! Quiero pedir:\n` +
      `• Producto: ${modalProduct.title}\n` +
      `• Material: ${modalProduct.material}\n` +
      `• Cantidad: ${activePack.label} (${activePack.qty} u.)\n` +
      `• Color: ${modalSelectedColor}\n` +
      `• Total ref.: ${formatMoney(total)}\n` +
      `¿Me confirmás disponibilidad y plazo de entrega?`;
    $("#modalWhatsappBtn").href = buildWhatsAppUrl(msg);
  }

  // 9. Quote Form
  function buildQuoteMessage() {
    const name = $("#qName").value.trim() || "Cliente";
    const type = $("#qType").value;
    const material = $("#qMaterial").value;
    const qty = $("#qQty").value;
    const color = $("#qColor").value.trim() || "A confirmar";
    const size = $("#qSize").value.trim() || "A definir";
    const notes = $("#qNotes").value.trim() || "Quiero asesoramiento para fabricar mi pieza.";

    return (
      `Hola ${cfg.brandName}! Soy ${name} y quiero pedir un presupuesto:\n` +
      `• Tipo: ${type}\n` +
      `• Material: ${material}\n` +
      `• Cantidad: ${qty}\n` +
      `• Color: ${color}\n` +
      `• Medidas aprox.: ${size}\n` +
      `• Detalle: ${notes}`
    );
  }

  function updateQuotePreview() {
    $("#quotePreview").textContent = buildQuoteMessage();
  }

  // Events
  function bindEvents() {
    $("#searchInput").addEventListener("input", (e) => {
      searchQuery = e.target.value;
      renderProducts();
    });

    $("#modalCloseBtn").addEventListener("click", closeProductModal);
    $("#productModal").addEventListener("click", (e) => {
      if (e.target.id === "productModal") closeProductModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !$("#productModal").hidden) closeProductModal();
    });

    // Mobile nav
    const menuToggle = $("#menuToggle");
    const navLinks = $("#navLinks");
    menuToggle.addEventListener("click", () => {
      const open = navLinks.classList.toggle("open");
      menuToggle.setAttribute("aria-expanded", String(open));
    });
    navLinks.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => {
        navLinks.classList.remove("open");
        menuToggle.setAttribute("aria-expanded", "false");
      });
    });

    // Quote form
    const quoteForm = $("#quoteForm");
    quoteForm.querySelectorAll("input, select, textarea").forEach((el) => {
      el.addEventListener("input", updateQuotePreview);
      el.addEventListener("change", updateQuotePreview);
    });

    quoteForm.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!$("#qNotes").value.trim()) {
        $("#qNotes").focus();
        showToast("Contanos brevemente qué pieza necesitás antes de enviar.");
        return;
      }
      const url = buildWhatsAppUrl(buildQuoteMessage());
      window.open(url, "_blank", "noopener,noreferrer");
      showToast("Abriendo WhatsApp con tu consulta lista.");
    });

    $("#copyQuoteBtn").addEventListener("click", async () => {
      const text = buildQuoteMessage();
      try {
        await navigator.clipboard.writeText(text);
        showToast("Mensaje copiado al portapapeles.");
      } catch {
        showToast("No se pudo copiar automáticamente. Seleccionalo desde la vista previa.");
      }
    });
  }

  // 10. Public Visit Counter (Abacus + CountAPI fallback, funciona en hosting estático)
  async function initVisitCounter() {
    const vc = cfg.visitCounter;
    const pill = $("#visitCounter");
    const valEl = $("#visitCounterValue");
    const lblEl = $("#visitCounterLabel");
    if (!vc || !vc.enabled || !pill || !valEl || !lblEl) return;

    const host = window.location.hostname;
    const isLocal =
      window.location.protocol === "file:" ||
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "";

    const ns = encodeURIComponent(vc.namespace || "giladitas-3d-netlify");
    const key = encodeURIComponent(vc.key || "visitas-web");
    const storageKey = `vc_counted_${ns}_${key}`;

    let shouldHit = !isLocal;
    if (shouldHit && vc.countOncePerSession) {
      try {
        if (sessionStorage.getItem(storageKey) === "1") shouldHit = false;
      } catch {
        // Ignore storage restrictions
      }
    }

    const op = shouldHit ? "hit" : "get";
    const endpoints = [
      `https://abacus.jasoncameron.dev/${op}/${ns}/${key}`,
      `https://countapi.mileshilliard.com/api/v1/${op}/${ns}_${key}`,
    ];

    const renderCount = (count) => {
      valEl.textContent = Number(count).toLocaleString("es-AR");
      lblEl.textContent = Number(count) === 1 ? "visita" : "visitas";
      pill.hidden = false;
    };

    for (const url of endpoints) {
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (res.status === 404 && !shouldHit) {
          renderCount(0);
          return;
        }
        if (!res.ok) continue;
        const data = await res.json();
        const value = data && (data.value ?? data.count);
        if (typeof value === "number" && Number.isFinite(value)) {
          renderCount(value);
          if (shouldHit && vc.countOncePerSession) {
            try {
              sessionStorage.setItem(storageKey, "1");
            } catch {
              // Ignore
            }
          }
          return;
        }
      } catch {
        // Try next endpoint
      }
    }

    if (isLocal) {
      renderCount(0);
    }
  }

  // 11. Newsletter Brevo
  function initNewsletter() {
    const nl = cfg.newsletter;
    const section = $("#newsletter");
    const form = $("#newsletterForm");
    const statusEl = $("#newsletterStatus");
    const submitBtn = $("#nlSubmitBtn");
    if (!section || !form || !statusEl || !submitBtn) return;
    if (!nl || !nl.enabled || !nl.actionUrl) {
      section.hidden = true;
      return;
    }

    form.action = nl.actionUrl;

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const emailInput = $("#nlEmail");
      const nameInput = $("#nlName");
      const interestInput = $("#nlInterest");
      const email = (emailInput?.value || "").trim();
      const name = (nameInput?.value || "").trim();
      const interest = interestInput?.value || "Ambos";

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        statusEl.hidden = false;
        statusEl.className = "newsletter-status is-error";
        statusEl.textContent = "Ingresá un email válido para sumarte a la lista.";
        emailInput?.focus();
        return;
      }

      const originalLabel = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = "Sumándote...";
      statusEl.hidden = true;

      try {
        const formData = new FormData();
        formData.append("EMAIL", email);
        if (name) formData.append("NOMBRE", name);
        formData.append("INTERES", interest);
        formData.append("email_address_check", "");
        formData.append("locale", "es");

        await fetch(nl.actionUrl, {
          method: "POST",
          body: formData,
          mode: "no-cors",
        });

        const code = nl.promoCode || "BIENVENIDA3D";
        const waMsg = `Hola ${cfg.brandName}! Me sumé a la newsletter (${email}) y quiero usar mi código ${code} para el 10% OFF.`;
        const waHref = buildWhatsAppUrl(waMsg);

        statusEl.hidden = false;
        statusEl.className = "newsletter-status is-success";
        statusEl.innerHTML = `
          ¡Listo${name ? ", " + escapeHtml(name) : ""}! Ya estás en la lista de ${escapeHtml(cfg.brandName)}.<br />
          Usá el código <strong>${escapeHtml(code)}</strong> para tu 10% OFF en tu primer pedido.<br />
          <a href="${waHref}" target="_blank" rel="noopener noreferrer">Canjear ahora por WhatsApp →</a>
        `;
        form.reset();
        showToast("¡Gracias por sumarte a Giladitas3D!");
      } catch {
        statusEl.hidden = false;
        statusEl.className = "newsletter-status is-error";
        statusEl.textContent = "Hubo un problema de conexión. Probá de nuevo en unos segundos o escribinos por WhatsApp.";
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalLabel;
      }
    });
  }

  // Init
  hydrateBrand();
  renderStats();
  renderCategoryFilters();
  renderProducts();
  renderMaterials();
  renderPrinters();
  renderTestimonials();
  renderFaq();
  updateQuotePreview();
  bindEvents();
  initVisitCounter();
  initNewsletter();
})();
