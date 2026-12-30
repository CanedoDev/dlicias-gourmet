"use strict";

/* Catálogo, sacola e texto do pedido. Usado pela Home e pela página de pedido.
   Todos os preços são provisórios (R$ 00,00) até a loja confirmar. */
(function (root) {
  // Preencher com DDI+DDD+número (só dígitos) quando a loja confirmar o contato.
  const WHATSAPP = "";

  const CATEGORIES = [
    { id: "bolos", name: "Bolos e tortas" },
    { id: "doces", name: "Doces" },
    { id: "salgados", name: "Salgados" },
    { id: "cafes", name: "Cafés" },
  ];

  const FORMATS = {
    fatia: "Fatia",
    inteiro: "Inteiro",
    inteira: "Inteira",
    unidade: "Unidade",
    caixa: "Caixa",
  };

  const product = (id, category, name, photo, formats, label, tone) =>
    ({ id, category, name, photo: `assets/fotos-provisorias/${photo}.webp`, formats, label, tone, price: 0 });

  const PRODUCTS = [
    product("produto-morango", "bolos", "Bolo de morango", "produto-bolo-de-morango", ["fatia", "inteiro"], "Fatia ou inteiro", "blush"),
    product("produto-chocolate", "bolos", "Bolo de chocolate", "produto-bolo-de-chocolate", ["fatia", "inteiro"], "Fatia ou inteiro", "cream"),
    product("produto-red-velvet", "bolos", "Red velvet", "produto-red-velvet", ["fatia", "inteiro"], "Fatia ou inteiro", "yellow"),
    product("produto-cenoura", "bolos", "Bolo de cenoura", "produto-bolo-de-cenoura", ["fatia", "inteiro"], "Fatia ou inteiro", "blush"),
    product("produto-frutas", "bolos", "Chocolate com frutas", "produto-chocolate-com-frutas", ["inteiro"], "Inteiro, por encomenda", "rose"),
    product("produto-creme", "bolos", "Morango com creme", "produto-morango-com-creme", ["inteiro"], "Inteiro, por encomenda", "blush"),
    product("produto-fatia", "bolos", "Fatia de frutas vermelhas", "produto-fatia-de-frutas-vermelhas", ["fatia"], "Fatia", "yellow"),
    product("produto-limao", "bolos", "Torta de limão", "produto-torta-de-limao", ["fatia", "inteira"], "Fatia ou inteira", "berry"),
    product("produto-brigadeiro", "doces", "Brigadeiro", "produto-brigadeiro", ["unidade", "caixa"], "Caixa ou unidade", "berry"),
  ];

  const CART_KEY = "dlicias:sacola:v1";
  const MAX_QTY = 99;

  const findProduct = (id) => PRODUCTS.find((item) => item.id === id);
  const clampQty = (value) => Math.min(MAX_QTY, Math.max(1, Math.trunc(Number(value)) || 1));
  const clean = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
  const isWhole = (format) => format === "inteiro" || format === "inteira";
  const money = (value) => `R$ ${value ? value.toFixed(2).replace(".", ",") : "00,00"}`;
  const normalize = (value) => String(value).toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").trim();

  /* Uma linha da sacola. format vazio = a pessoa ainda não escolheu. */
  function makeLine(input) {
    const item = findProduct(input?.id);
    if (!item) return null;
    let format = item.formats.includes(input.format) ? input.format : "";
    if (!format && item.formats.length === 1) format = item.formats[0];
    return {
      id: item.id,
      format,
      qty: clampQty(input.qty),
      size: isWhole(format) || format === "caixa" ? clean(input.size, 30) : "",
      message: isWhole(format) ? clean(input.message, 60) : "",
      note: clean(input.note, 140),
    };
  }

  const signature = (line) => JSON.stringify([line.id, line.format, line.size, line.message, line.note]);

  /* Junta linhas iguais para a sacola não repetir itens. */
  function addLine(lines, input, index = lines.length) {
    const line = makeLine(input);
    if (!line) return lines;
    const same = lines.findIndex((other) => signature(other) === signature(line));
    if (same === -1) return [...lines.slice(0, index), line, ...lines.slice(index)];
    return lines.map((other, i) => (i === same ? { ...other, qty: clampQty(other.qty + line.qty) } : other));
  }

  function parseCart(raw) {
    try {
      const data = JSON.parse(raw);
      return Array.isArray(data) ? data.reduce((lines, entry) => addLine(lines, entry), []) : [];
    } catch {
      return [];
    }
  }

  let memory = "[]";
  function loadCart() {
    try {
      return parseCart(root.localStorage.getItem(CART_KEY) ?? "[]");
    } catch {
      return parseCart(memory);
    }
  }
  function saveCart(lines) {
    memory = JSON.stringify(lines);
    try {
      root.localStorage.setItem(CART_KEY, memory);
      return true;
    } catch {
      return false;
    }
  }

  const count = (lines) => lines.reduce((sum, line) => sum + line.qty, 0);
  const total = (lines) => lines.reduce((sum, line) => sum + line.qty * (findProduct(line.id)?.price || 0), 0);
  const needsOrderDate = (lines) => lines.some((line) => isWhole(line.format));

  function lineDetails(line) {
    const details = [line.format ? FORMATS[line.format] : "Formato a escolher"];
    if (line.size) details.push(line.format === "caixa" ? `Unidades na caixa: ${line.size}` : `Para quantas pessoas: ${line.size}`);
    if (line.message) details.push(`Escrita no bolo: ${line.message}`);
    if (line.note) details.push(`Observação: ${line.note}`);
    return details;
  }

  function localDate(date = new Date()) {
    const pad = (value) => String(value).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }
  const brDate = (iso) => iso.split("-").reverse().join("/");

  const phoneDigits = (value) => String(value ?? "").replace(/\D/g, "");
  function formatPhone(value) {
    const d = phoneDigits(value).slice(0, 11);
    if (d.length < 3) return d;
    if (d.length < 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    const split = d.length === 11 ? 7 : 6;
    return `(${d.slice(0, 2)}) ${d.slice(2, split)}-${d.slice(split)}`;
  }

  /* Devolve [{ field, message }] na ordem em que os campos aparecem. */
  function validate(lines, data, today = localDate()) {
    const errors = [];
    const add = (field, message) => errors.push({ field, message });
    if (!lines.length) add("sacola", "Sua sacola está vazia. Escolha pelo menos um item.");
    lines.forEach((line, index) => {
      if (!line.format) add(`item-${index}`, `Escolha o formato de ${findProduct(line.id).name}.`);
    });
    if (!["hoje", "encomenda"].includes(data.when)) add("when", "Diga se é para hoje ou encomenda.");
    else if (data.when === "hoje" && needsOrderDate(lines)) add("when", "Bolo ou torta inteira precisa ser encomenda, com data.");
    if (data.when === "encomenda") {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date || "")) add("date", "Escolha a data da encomenda.");
      else if (data.date < today) add("date", "Essa data já passou. Escolha hoje ou uma data futura.");
    }
    if (!["retirada", "entrega"].includes(data.receive)) add("receive", "Escolha retirada ou entrega.");
    if (data.receive === "entrega") {
      if (!clean(data.street, 120)) add("street", "Informe a rua da entrega.");
      if (!clean(data.number, 12)) add("number", "Informe o número (ou escreva s/n).");
      if (!clean(data.district, 60)) add("district", "Informe o bairro.");
    }
    if (clean(data.name, 80).length < 2) add("name", "Informe seu nome.");
    if (![10, 11].includes(phoneDigits(data.phone).length)) add("phone", "Informe o telefone com DDD (10 ou 11 números).");
    return errors;
  }

  function whenText(data) {
    const time = data.time ? `, por volta de ${data.time}` : "";
    return data.when === "encomenda" ? `Encomenda para ${brDate(data.date)}${time}` : `Para hoje${time}`;
  }

  function receiveText(data) {
    if (data.receive !== "entrega") return "Retirada na casa";
    const parts = [`${clean(data.street, 120)}, ${clean(data.number, 12)}`, clean(data.district, 60)];
    if (clean(data.complement, 80)) parts.push(clean(data.complement, 80));
    return `Entrega em ${parts.join(" · ")}`;
  }

  function orderText(lines, data) {
    const out = ["*PEDIDO · D’licias Gourmet*", "", "*Itens*"];
    lines.forEach((line, index) => {
      const item = findProduct(line.id);
      out.push(`${index + 1}. ${line.qty} × ${item.name}`);
      lineDetails(line).forEach((detail) => out.push(`   • ${detail}`));
      out.push(`   • ${money(item.price * line.qty)}`);
    });
    out.push("", `*Total dos itens: ${money(total(lines))}* (preços a confirmar)`, "",
      `Quando: ${whenText(data)}`, `Como receber: ${receiveText(data)}`,
      `Nome: ${clean(data.name, 80)}`, `Telefone: ${formatPhone(data.phone)}`);
    if (clean(data.extra, 300)) out.push(`Recado: ${clean(data.extra, 300)}`);
    out.push("", data.receive === "entrega"
      ? "Disponibilidade, preços, taxa de entrega e pagamento a combinar."
      : "Disponibilidade, preços e pagamento a combinar.");
    return out.join("\n");
  }

  const api = {
    WHATSAPP, CATEGORIES, FORMATS, PRODUCTS, CART_KEY, MAX_QTY,
    findProduct, clampQty, clean, isWhole, money, normalize, makeLine, addLine, parseCart,
    loadCart, saveCart, count, total, needsOrderDate, lineDetails, localDate, brDate,
    phoneDigits, formatPhone, validate, whenText, receiveText, orderText,
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Dlicias = api;
})(typeof window === "object" ? window : globalThis);
