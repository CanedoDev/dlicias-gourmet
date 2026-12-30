"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const D = require("../catalogo.js");

const data = { when: "encomenda", date: "2027-01-10", receive: "retirada", name: "Cliente Teste", phone: "24999990000" };

test("linhas iguais somam e linhas diferentes ficam separadas", () => {
  let cart = D.addLine([], { id: "produto-morango", format: "fatia", qty: 1 });
  cart = D.addLine(cart, { id: "produto-morango", format: "fatia", qty: 2 });
  cart = D.addLine(cart, { id: "produto-morango", format: "inteiro", qty: 1, message: "Oi" });
  assert.deepStrictEqual(cart.map((line) => line.qty), [3, 1]);
  assert.strictEqual(D.count(cart), 4);
});

test("formato único é automático; formato múltiplo precisa ser escolhido", () => {
  assert.strictEqual(D.makeLine({ id: "produto-fatia" }).format, "fatia");
  const cart = D.addLine([], { id: "produto-morango" });
  assert.strictEqual(cart[0].format, "");
  assert.deepStrictEqual(D.validate(cart, data, "2026-12-30").map((e) => e.field), ["item-0"]);
});

test("sacola salva inválida ou antiga não quebra a página", () => {
  assert.deepStrictEqual(D.parseCart("{oops"), []);
  assert.deepStrictEqual(D.parseCart('{"a":1}'), []);
  assert.deepStrictEqual(D.parseCart('[null,{"id":"nao-existe"}]'), []);
  assert.strictEqual(D.parseCart('[{"id":"produto-fatia","qty":500}]')[0].qty, 99);
});

test("bolo inteiro exige encomenda com data que não passou", () => {
  const cart = D.addLine([], { id: "produto-creme" });
  assert.deepStrictEqual(D.validate(cart, { ...data, when: "hoje" }, "2026-12-30").map((e) => e.field), ["when"]);
  assert.deepStrictEqual(D.validate(cart, { ...data, date: "2026-12-29" }, "2026-12-30").map((e) => e.field), ["date"]);
  assert.deepStrictEqual(D.validate(cart, data, "2026-12-30"), []);
});

test("entrega exige endereço; telefone exige DDD", () => {
  const cart = D.addLine([], { id: "produto-fatia" });
  const errors = D.validate(cart, { ...data, receive: "entrega", phone: "9999" }, "2026-12-30");
  assert.deepStrictEqual(errors.map((e) => e.field), ["street", "number", "district", "phone"]);
});

test("texto do pedido mantém preços provisórios e não promete envio", () => {
  const cart = D.addLine([], { id: "produto-morango", format: "inteiro", qty: 2, size: "10", message: "Parabéns" });
  const text = D.orderText(cart, { ...data, receive: "entrega", street: "Rua Teste", number: "1", district: "Centro" });
  for (const part of ["2 × Bolo de morango", "Inteiro", "Para quantas pessoas: 10", "Escrita no bolo: Parabéns",
    "R$ 00,00", "10/01/2027", "Entrega em Rua Teste, 1 · Centro", "(24) 99999-0000", "a combinar"]) assert.ok(text.includes(part), part);
  assert.strictEqual(D.WHATSAPP, "");
});

test("catálogo acompanha a Home e todas as fotos existem", () => {
  const root = path.join(__dirname, "..");
  const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const ids = new Set([...home.matchAll(/data-product="([^"]+)"/g)].map((match) => match[1]));
  assert.deepStrictEqual([...ids].sort(), D.PRODUCTS.map((item) => item.id).sort());
  D.PRODUCTS.forEach((item) => assert.ok(fs.existsSync(path.join(root, item.photo)), item.photo));
});
