"use strict";

(() => {
  const D = window.Dlicias;
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const el = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };

  const DATA_KEY = "dlicias:dados:v1";
  const VIEWS = ["escolher", "dados", "revisar"];
  const form = $("#order-data");
  const itemDialog = $("#item-dialog");
  const cartDialog = $("#cart-dialog");

  let cart = D.loadCart();
  let category = "tudo";
  let view = "escolher";
  let editing = -1;
  let current = null;
  let toastTimer;

  /* ---------- avisos ---------- */
  function toast(message, actionLabel, action) {
    clearTimeout(toastTimer);
    $("#toast-text").textContent = message;
    $("#notice").textContent = message;
    const button = $("#toast-action");
    button.hidden = !action;
    button.textContent = actionLabel || "";
    button.onclick = action ? () => { $("#toast").hidden = true; action(); } : null;
    $("#toast").hidden = false;
    toastTimer = setTimeout(() => { $("#toast").hidden = true; }, action ? 7000 : 3500);
  }

  function setCart(next) {
    cart = next;
    if (!D.saveCart(cart)) toast("Este navegador não deixou salvar a sacola. Ela vale só enquanto a página estiver aberta.");
    render();
  }

  /* ---------- catálogo ---------- */
  function renderChips() {
    const options = [{ id: "tudo", name: "Tudo" }, ...D.CATEGORIES];
    $("#category-chips").replaceChildren(...options.map(({ id, name }) => {
      const button = el("button", { type: "button", className: "chip", textContent: name });
      button.dataset.category = id;
      button.setAttribute("aria-pressed", String(id === category));
      button.addEventListener("click", () => {
        category = id;
        $("#product-search").value = "";
        $$(".chip").forEach((chip) => chip.setAttribute("aria-pressed", String(chip === button)));
        renderProducts();
      });
      return button;
    }));
  }

  function productCard(item) {
    const simple = item.formats.length === 1 && !D.isWhole(item.formats[0]);
    const action = el("button", {
      type: "button",
      className: "pill add",
      textContent: simple ? "Adicionar" : "Escolher",
    });
    action.setAttribute("aria-label", `${simple ? "Adicionar" : "Escolher"} ${item.name}`);
    action.addEventListener("click", () => {
      if (!simple) return openItem(item);
      const before = cart;
      setCart(D.addLine(cart, { id: item.id, qty: 1 }));
      toast(`${item.name} na sacola.`, "Desfazer", () => setCart(before));
    });
    const inCart = cart.filter((line) => line.id === item.id).reduce((sum, line) => sum + line.qty, 0);
    const card = el("article", { className: `order-card ${item.tone}` },
      el("img", { src: item.photo, alt: "", width: 430, height: 360, loading: "lazy" }),
      el("div", { className: "order-card-info" },
        el("h3", { textContent: item.name }),
        el("p", { textContent: item.label }),
        el("p", { className: "price" }, el("strong", { textContent: D.money(item.price) })),
        action));
    card.dataset.product = item.id;
    if (inCart) card.append(el("span", { className: "badge", textContent: `${inCart} na sacola` }));
    return card;
  }

  function renderProducts() {
    const query = D.normalize($("#product-search").value);
    // A busca olha o cardápio inteiro, mesmo com uma categoria marcada.
    const found = D.PRODUCTS.filter((item) => (query
      ? D.normalize(`${item.name} ${item.label}`).includes(query)
      : category === "tudo" || item.category === category));
    $("#product-list").replaceChildren(...found.map(productCard));
    $("#empty-state").hidden = found.length > 0;
    $("#result-count").textContent = query ? `${found.length} resultado(s)` : "";
    if (found.length) return;
    const name = D.CATEGORIES.find((entry) => entry.id === category)?.name.toLowerCase();
    $("#empty-text").textContent = query
      ? `Não achamos “${$("#product-search").value.trim()}” nesta prévia.`
      : `Os ${name} ainda não estão no cardápio desta prévia. Você pode pedir por recado.`;
    $("#empty-action").textContent = query ? "Limpar busca" : "Ver tudo";
  }

  $("#product-search").addEventListener("input", renderProducts);
  $("#empty-action").addEventListener("click", () => {
    $("#product-search").value = "";
    category = "tudo";
    renderChips();
    renderProducts();
    $("#product-search").focus();
  });

  /* ---------- personalização ---------- */
  function openItem(item, index = -1) {
    current = item;
    editing = index;
    const line = index >= 0 ? cart[index] : { format: item.formats.length === 1 ? item.formats[0] : "", qty: 1 };
    $("#item-title").textContent = item.name;
    $("#item-label").textContent = `${item.label} · ${D.money(item.price)} (provisório)`;
    $("#item-photo").src = item.photo;
    $("#format-options").replaceChildren(...item.formats.map((format) => {
      const input = el("input", { type: "radio", name: "format", value: format, checked: line.format === format });
      input.addEventListener("change", updateItemFields);
      return el("label", { className: "choice" }, input, el("span", {}, el("strong", { textContent: D.FORMATS[format] })));
    }));
    $("#item-size").value = line.size || "";
    $("#item-message").value = line.message || "";
    $("#item-note").value = line.note || "";
    $("#item-qty").value = line.qty;
    $("#item-submit").textContent = index >= 0 ? "Salvar alterações" : "Adicionar à sacola";
    $("#format-error").textContent = "";
    updateItemFields();
    itemDialog.showModal();
    ($("input[name=format]:checked", itemDialog) || $("input[name=format]", itemDialog)).focus();
    itemDialog.scrollTop = 0;
  }

  const selectedFormat = () => $("input[name=format]:checked", itemDialog)?.value || "";

  function updateItemFields() {
    const format = selectedFormat();
    const whole = D.isWhole(format);
    $("#size-field").hidden = !whole && format !== "caixa";
    $("#size-label").replaceChildren(format === "caixa" ? "Quantas unidades na caixa? " : "Para quantas pessoas? ", el("em", { textContent: "(opcional, a confirmar)" }));
    $("#message-field").hidden = !whole;
    if (format) $("#format-error").textContent = "";
  }

  $$("[data-step]").forEach((button) => button.addEventListener("click", () => {
    $("#item-qty").value = D.clampQty(Number($("#item-qty").value) + Number(button.dataset.step));
  }));

  $("#item-form").addEventListener("submit", (event) => {
    event.preventDefault();
    if (!selectedFormat()) {
      $("#format-error").textContent = "Escolha uma das opções para continuar.";
      $("input[name=format]", itemDialog).focus();
      return;
    }
    const input = {
      id: current.id,
      format: selectedFormat(),
      qty: $("#item-qty").value,
      size: $("#item-size").value,
      message: $("#item-message").value,
      note: $("#item-note").value,
    };
    const before = cart;
    const wasEditing = editing >= 0;
    const rest = wasEditing ? cart.filter((_, i) => i !== editing) : cart;
    itemDialog.close();
    setCart(D.addLine(rest, input, wasEditing ? editing : rest.length));
    toast(wasEditing ? "Item atualizado." : `${current.name} na sacola.`, "Desfazer", () => setCart(before));
  });

  /* ---------- sacola ---------- */
  function cartLine(line, index) {
    const item = D.findProduct(line.id);
    const change = (delta) => {
      setCart(cart.map((other, i) => (i === index ? { ...other, qty: D.clampQty(other.qty + delta) } : other)));
    };
    const button = (text, label, className, onClick) => {
      const node = el("button", { type: "button", textContent: text, className });
      node.setAttribute("aria-label", label);
      node.dataset.key = `${index}:${label}`;
      node.addEventListener("click", onClick);
      return node;
    };
    const minus = button("−", `Diminuir ${item.name}`, "round", () => change(-1));
    minus.disabled = line.qty <= 1;
    return el("li", { className: line.format ? "" : "pending" },
      el("div", { className: "line-head" },
        el("strong", { textContent: item.name }),
        el("span", { textContent: D.money(item.price * line.qty) })),
      el("p", { className: "line-details", textContent: D.lineDetails(line).join(" · ") }),
      el("div", { className: "line-actions" },
        el("div", { className: "stepper small" }, minus, el("output", { textContent: line.qty }), button("+", `Aumentar ${item.name}`, "round", () => change(1))),
        button(line.format ? "Editar" : "Escolher formato", `Editar ${item.name}`, "link", () => {
          if (cartDialog.open) cartDialog.close();
          openItem(item, index);
        }),
        button("Remover", `Remover ${item.name}`, "link", () => {
          const before = cart;
          setCart(cart.filter((_, i) => i !== index));
          toast(`${item.name} saiu da sacola.`, "Desfazer", () => setCart(before));
        })));
  }

  function renderCart() {
    const focused = document.activeElement;
    const list = focused?.closest?.("[data-cart-lines]");
    const key = list && focused.dataset.key;
    const items = D.count(cart);

    $$("[data-cart-lines]").forEach((node) => node.replaceChildren(...cart.map(cartLine)));
    $$("[data-cart-empty]").forEach((node) => { node.hidden = cart.length > 0; });
    $$("[data-total]").forEach((node) => { node.textContent = D.money(D.total(cart)); });
    $("#header-count").hidden = !items;
    $("#header-count").textContent = items;
    $("#header-bag").setAttribute("aria-label", items ? `Abrir sacola, ${items} itens` : "Abrir sacola");
    $("#bar-count").textContent = items === 1 ? "1 item" : `${items} itens`;
    $("#cart-bar").hidden = !items || view !== "escolher";
    document.body.classList.toggle("has-bar", !$("#cart-bar").hidden);
    $$("[data-next]").forEach((button) => {
      button.textContent = view === "escolher" ? "Continuar" : view === "dados" ? "Revisar pedido" : "Copiar pedido";
      button.disabled = !cart.length;
    });

    if (key) {
      const again = $$("button", list).find((button) => button.dataset.key === key && !button.disabled)
        || $("button:not([disabled])", list)
        || (cartDialog.open ? $("[data-close]", cartDialog) : $(`#${view === "revisar" ? "review" : "choose"}-title`));
      again?.focus({ preventScroll: true });
    }
  }

  $("#header-bag").addEventListener("click", () => cartDialog.showModal());
  $("#bar-open").addEventListener("click", () => cartDialog.showModal());
  $("#open-privacy").addEventListener("click", () => $("#privacy-dialog").showModal());
  $$("[data-close]").forEach((button) => button.addEventListener("click", () => button.closest("dialog").close()));
  $$("dialog").forEach((dialog) => dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  }));
  $$("[data-next]").forEach((button) => button.addEventListener("click", () => {
    if (cartDialog.open) cartDialog.close();
    if (view === "escolher") go("dados");
    else if (view === "dados") form.requestSubmit();
    else $("#copy-text").click();
  }));

  /* ---------- dados ---------- */
  const readData = () => Object.fromEntries(new FormData(form));

  function loadData() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(DATA_KEY) || "{}");
      Object.entries(saved).forEach(([name, value]) => {
        const field = form.elements.namedItem(name);
        if (field) field.value = value;
      });
    } catch { /* sem dados salvos */ }
  }
  function saveData() {
    try { sessionStorage.setItem(DATA_KEY, JSON.stringify(readData())); } catch { /* segue sem salvar */ }
  }

  function updateForm() {
    const whole = D.needsOrderDate(cart);
    const today = $("input[name=when][value=hoje]", form);
    today.disabled = whole;
    if (whole) $("input[name=when][value=encomenda]", form).checked = true;
    $("#when-hint").textContent = whole ? "Sua sacola tem bolo ou torta inteira, então é encomenda." : "";
    const data = readData();
    $$('[data-show="encomenda"]', form).forEach((node) => { node.hidden = data.when !== "encomenda"; });
    $$('[data-show="entrega"]', form).forEach((node) => { node.hidden = data.receive !== "entrega"; });
    $("#field-date").min = D.localDate();
  }

  function showErrors(errors) {
    $$("[data-error]", form).forEach((node) => {
      const error = errors.find((entry) => entry.field === node.dataset.error);
      node.textContent = error?.message || "";
    });
    $$("input, textarea", form).forEach((input) => {
      const error = errors.some((entry) => entry.field === input.name);
      input.setAttribute("aria-invalid", String(error));
      const message = $(`[data-error="${input.name}"]`, form);
      if (message) {
        message.id = `error-${input.name}`;
        input.setAttribute("aria-describedby", message.id);
      }
    });
    $("#error-box").hidden = !errors.length;
    $("#error-list").replaceChildren(...errors.map(({ field, message }) => {
      const button = el("button", { type: "button", className: "link", textContent: message });
      button.addEventListener("click", () => fix(field));
      return el("li", {}, button);
    }));
  }

  function fix(field) {
    if (field === "sacola") return go("escolher");
    if (field.startsWith("item-")) {
      const index = Number(field.slice(5));
      return openItem(D.findProduct(cart[index].id), index);
    }
    const input = $$(`[name="${field}"]`, form).find((node) => !node.disabled);
    input?.focus();
  }

  let attempted = false;
  form.addEventListener("input", (event) => {
    if (event.target.name === "phone") event.target.value = D.formatPhone(event.target.value);
    updateForm();
    saveData();
    if (attempted) showErrors(D.validate(cart, readData()));
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    updateForm();
    saveData();
    attempted = true;
    const errors = D.validate(cart, readData());
    showErrors(errors);
    if (errors.length) {
      $("#error-box").focus();
      return;
    }
    go("revisar");
  });

  /* ---------- revisão e envio ---------- */
  function renderReview() {
    const data = readData();
    const rows = [
      ["Quando", D.whenText(data)],
      ["Como receber", D.receiveText(data)],
      ["Nome", data.name],
      ["Telefone", D.formatPhone(data.phone)],
    ];
    if (D.clean(data.extra, 300)) rows.push(["Recado", data.extra]);
    $("#review-data").replaceChildren(...rows.flatMap(([term, value]) => [el("dt", { textContent: term }), el("dd", { textContent: value })]));
    const text = D.orderText(cart, data);
    $("#order-preview").value = text;
    const link = $("#send-whatsapp");
    link.hidden = !D.WHATSAPP;
    if (D.WHATSAPP) {
      link.href = `https://wa.me/${D.WHATSAPP}?text=${encodeURIComponent(text)}`;
      $("#send-explain").textContent = "O pedido abre no WhatsApp para você conferir e enviar.";
    }
    $("#copy-status").textContent = "";
  }

  $("#copy-text").addEventListener("click", async () => {
    const preview = $("#order-preview");
    try {
      await navigator.clipboard.writeText(preview.value);
      $("#copy-status").textContent = "Pedido copiado. Ele ainda não foi enviado: cole na conversa com a loja.";
      toast("Pedido copiado.");
    } catch {
      preview.focus();
      preview.select();
      $("#copy-status").textContent = "Não deu para copiar sozinho. O texto está selecionado: use o copiar do seu aparelho.";
    }
  });

  $("#new-order").addEventListener("click", () => {
    const before = cart;
    setCart([]);
    go("escolher");
    toast("Sacola esvaziada.", "Desfazer", () => setCart(before));
  });

  /* ---------- etapas ---------- */
  const reachable = (name) => {
    if (name === "escolher") return "escolher";
    if (!cart.length) return "escolher";
    if (name === "revisar" && D.validate(cart, readData()).length) return "dados";
    return name;
  };

  function show(name, moveFocus) {
    view = reachable(name);
    $$("[data-view]").forEach((section) => { section.hidden = section.dataset.view !== view; });
    $$(".steps button").forEach((button) => {
      if (button.dataset.go === view) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
      button.disabled = button.dataset.go !== "escolher" && !cart.length;
    });
    if (view === "dados") {
      updateForm();
      if (attempted) showErrors(D.validate(cart, readData()));
    }
    if (view === "revisar") renderReview();
    $(".order-layout").classList.toggle("reviewing", view === "revisar");
    renderCart();
    if (moveFocus) {
      const heading = $(`[data-view="${view}"] h2`);
      heading.focus({ preventScroll: true });
      heading.scrollIntoView({ block: "start" });
    }
  }

  function go(name) {
    const target = reachable(name);
    if (location.hash.slice(1) !== target) history.pushState(null, "", `#${target}`);
    show(target, true);
  }

  $$("[data-go]").forEach((button) => button.addEventListener("click", () => go(button.dataset.go)));
  const fromHash = () => (VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : "escolher");
  addEventListener("popstate", () => show(fromHash(), true));

  function render() {
    renderProducts();
    // Se a sacola mudou na revisão, a etapa e o texto precisam acompanhar.
    show(view, false);
  }

  const reload = () => { cart = D.loadCart(); render(); };
  addEventListener("storage", (event) => { if (event.key === D.CART_KEY) reload(); });
  addEventListener("pageshow", (event) => { if (event.persisted) reload(); });

  loadData();
  renderChips();
  renderProducts();
  updateForm();
  show(fromHash(), false);
})();
