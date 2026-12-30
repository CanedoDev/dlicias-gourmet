"use strict";

const select = (selector, scope = document) => scope.querySelector(selector);
const selectAll = (selector, scope = document) => [...scope.querySelectorAll(selector)];
const mobile = matchMedia("(max-width: 900px)");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const wrap = (index, length) => (index + length) % length;
const notice = select("#notice");

const hero = select(".hero");
const heroSlides = [
  { id: "morango", title: "Morango", alt: "Fatia de torta de morango sobre um prato" },
  { id: "chocolate", title: "Chocolate", alt: "Bolo de chocolate em um prato com pedestal" },
  { id: "cafe", title: "Café", alt: "Xícara com café e desenho no leite" },
];
const heroPhoto = select("#hero-photo");
const slidePhotos = heroSlides.map(({ id }) => `assets/fotos-provisorias/hero-${id}.webp`);
slidePhotos.slice(1).forEach((src) => { new Image().src = src; });

let heroIndex = 0;
let heroRequest = 0;
async function changeHero(step) {
  heroIndex = wrap(heroIndex + step, heroSlides.length);
  const index = heroIndex;
  const request = ++heroRequest;
  const slide = heroSlides[index];
  const incoming = new Image();
  incoming.src = slidePhotos[index];

  try {
    await incoming.decode();
  } catch {
    if (request === heroRequest) {
      heroIndex = heroSlides.findIndex(({ id }) => id === hero.dataset.variant);
      notice.textContent = "A imagem desta capa não carregou. Tente novamente.";
    }
    return;
  }

  if (request !== heroRequest) return;
  hero.dataset.variant = slide.id;
  select("#hero-title").textContent = slide.title;
  heroPhoto.src = incoming.src;
  heroPhoto.alt = slide.alt;
  select("#hero-count").textContent = `${index + 1} / ${heroSlides.length}`;
  if (!reducedMotion.matches) {
    [heroPhoto, select("#hero-title")].forEach((element) => {
      element.getAnimations().forEach((animation) => animation.cancel());
      element.animate([{ opacity: 0.5 }, { opacity: 1 }], 380);
    });
  }
}
selectAll("[data-hero-step]").forEach((button) => {
  button.addEventListener("click", () => changeHero(Number(button.dataset.heroStep)));
});

const catalog = select("#cardapio");
const categoryButtons = selectAll(".category-tabs button");
const viewAll = select(".view-all");
const catalogArrows = select(".catalog-arrows");
const catalogPanels = selectAll("[data-panel]");
const mobileCakePages = [["produto-red-velvet", "produto-cenoura", "produto-limao"], ["produto-frutas", "produto-creme", "produto-fatia"]];
let category = "bolos";
let catalogPage = 0;
let catalogExpanded = false;

function renderCatalog() {
  const panel = select(`[data-panel="${category}"]`);
  const usePages = mobile.matches && category === "bolos";
  const products = selectAll(".product", panel);
  catalogPanels.forEach((item) => { item.hidden = item !== panel; });
  categoryButtons.forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.category === category));
  });
  products.forEach((product) => {
    product.hidden = usePages && !catalogExpanded && !mobileCakePages[catalogPage].includes(product.dataset.product);
  });
  catalogArrows.hidden = products.length < 2 || (usePages && catalogExpanded);
  viewAll.hidden = !products.length;
  if (usePages) viewAll.setAttribute("aria-expanded", String(catalogExpanded));
  else viewAll.removeAttribute("aria-expanded");
  viewAll.textContent = catalogExpanded ? "Ver amostra" : "Ver tudo";
}
function changeCategory(nextCategory) {
  category = nextCategory;
  catalogPage = 0;
  catalogExpanded = false;
  renderCatalog();
}
categoryButtons.forEach((button) => {
  button.addEventListener("click", () => changeCategory(button.dataset.category));
});
selectAll("a[data-category]").forEach((link) => {
  link.addEventListener("click", () => changeCategory(link.dataset.category));
});
selectAll("[data-catalog-step]").forEach((button) => {
  button.addEventListener("click", () => {
    const step = Number(button.dataset.catalogStep);
    if (mobile.matches && category === "bolos") {
      catalogPage = wrap(catalogPage + step, mobileCakePages.length);
      renderCatalog();
      notice.textContent = `Amostra ${catalogPage + 1} de ${mobileCakePages.length}`;
      catalog.scrollIntoView();
      return;
    }
    const panel = select(`[data-panel="${category}"]`);
    const cards = selectAll(".product", panel);
    if (cards.length < 2) return;
    if (step > 0) panel.append(cards[0]);
    else panel.prepend(cards.at(-1));
  });
});
viewAll.addEventListener("click", () => {
  if (!mobile.matches || category !== "bolos") {
    const firstCard = select(`[data-panel="${category}"] .product .add`);
    firstCard?.focus({ preventScroll: true });
    catalog.scrollIntoView();
    return;
  }
  catalogExpanded = !catalogExpanded;
  renderCatalog();
  if (!catalogExpanded) viewAll.scrollIntoView({ block: "nearest" });
});
mobile.addEventListener("change", renderCatalog);
renderCatalog();

const momentButtons = selectAll("[data-moment]");
const slices = selectAll("[data-slice]");
const momentCategories = ["cafes", "bolos", "doces", "doces", "salgados", "bolos"];
function selectMoment(index) {
  momentButtons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === index)));
  slices.forEach((slice, i) => slice.classList.toggle("selected", i === index));
  select("#moment-label").textContent = momentButtons[index].textContent;
  select("#moment-cta").dataset.category = momentCategories[index];
}
momentButtons.forEach((button, index) => button.addEventListener("click", () => selectMoment(index)));
slices.forEach((slice, index) => slice.addEventListener("click", () => selectMoment(index)));

const posts = selectAll(".insta-card");
const insta = select(".instagram");
const instaToggle = select("#insta-toggle");
let postIndex = 0;
let rotationTimer;
let inView = false;
let paused = reducedMotion.matches;
let explicitInstaPreference = false;

function rotatePosts(step, announce = false) {
  postIndex = wrap(postIndex + step, posts.length);
  posts.forEach((post, index) => {
    const slot = wrap(index - postIndex, posts.length);
    post.dataset.slot = slot;
    post.setAttribute("aria-hidden", String(slot !== 0));
  });
  if (announce) select("#insta-count").textContent = `Publicação ${postIndex + 1} de ${posts.length}`;
}
function scheduleRotation() {
  clearTimeout(rotationTimer);
  instaToggle.textContent = paused ? "Ativar rotação" : "Pausar rotação";
  instaToggle.setAttribute("aria-pressed", String(paused));
  if (paused || !inView || document.hidden || insta.matches(":hover, :focus-within")) return;
  rotationTimer = setTimeout(() => {
    rotatePosts(1);
    scheduleRotation();
  }, 3500);
}
selectAll("[data-insta-step]").forEach((button) => {
  button.addEventListener("click", () => {
    rotatePosts(Number(button.dataset.instaStep), true);
    scheduleRotation();
  });
});
instaToggle.addEventListener("click", () => {
  explicitInstaPreference = true;
  paused = !paused;
  scheduleRotation();
});
reducedMotion.addEventListener("change", (event) => {
  if (!explicitInstaPreference) paused = event.matches;
  scheduleRotation();
});
["pointerenter", "pointerleave", "focusin", "focusout"].forEach((type) => {
  insta.addEventListener(type, () => setTimeout(scheduleRotation, 0));
});
document.addEventListener("visibilitychange", scheduleRotation);
new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting;
  scheduleRotation();
}, { threshold: 0.23 }).observe(insta);
scheduleRotation();

const store = window.Dlicias;
let bag = store.loadCart();
const bagCount = select("#bag-count");
const bagItems = select("#bag-items");
const bagOrder = select("#bag-order");
const orderInput = select("#order-message");
function updateOrderPlaceholder() {
  orderInput.placeholder = mobile.matches ? "O que você quer?" : "O que você quer encomendar?";
}
mobile.addEventListener("change", updateOrderPlaceholder);
updateOrderPlaceholder();
const products = selectAll(".product");
function renderBag() {
  const count = store.count(bag);
  bagCount.hidden = count === 0;
  bagCount.textContent = count;
  select(".open-bag").setAttribute("aria-label", count ? `Abrir sacola, ${count} itens` : "Abrir sacola");
  select("#bag-empty").hidden = count !== 0;
  bagOrder.hidden = count === 0;
  bagItems.replaceChildren();
  bag.forEach((line, index) => {
    const { name } = store.findProduct(line.id);
    const row = document.createElement("li");
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Remover";
    remove.setAttribute("aria-label", `Remover ${name}`);
    remove.addEventListener("click", () => {
      bag = bag.filter((_, i) => i !== index);
      store.saveCart(bag);
      renderBag();
      (bag.length ? select("button", bagItems) : select("#sacola [data-close]")).focus();
    });
    const format = line.format ? ` (${store.FORMATS[line.format].toLowerCase()})` : "";
    row.append(`${line.qty} × ${name}${format} `, remove);
    bagItems.append(row);
  });
}
function reloadBag() {
  bag = store.loadCart();
  renderBag();
}
addEventListener("storage", (event) => { if (event.key === store.CART_KEY) reloadBag(); });
addEventListener("pageshow", (event) => { if (event.persisted) reloadBag(); });
renderBag();
products.forEach((product) => {
  const output = select("output", product);
  selectAll("[data-quantity]", product).forEach((button) => {
    button.addEventListener("click", () => {
      output.value = Math.min(99, Math.max(1, Number(output.value) + Number(button.dataset.quantity)));
    });
  });
  select(".add", product).addEventListener("click", () => {
    const name = select("h3", product).textContent;
    bag = store.addLine(store.loadCart(), { id: product.dataset.product, qty: Number(output.value) });
    store.saveCart(bag);
    renderBag();
    notice.textContent = `${output.value} × ${name} na sacola.`;
    const button = select(".add", product);
    const publicLabel = "Encomendar";
    button.textContent = "Na sacola";
    clearTimeout(button.feedbackTimer);
    button.feedbackTimer = setTimeout(() => { button.textContent = publicLabel; }, 1300);
  });
});

selectAll("[data-dialog]").forEach((button) => {
  button.addEventListener("click", () => select(`#${button.dataset.dialog}`).showModal());
});
selectAll("[data-close]").forEach((button) => {
  button.addEventListener("click", () => button.closest("dialog").close());
});
selectAll("#menu a").forEach((link) => {
  link.addEventListener("click", () => select("#menu").close());
});
mobile.addEventListener("change", () => {
  if (!mobile.matches && select("#menu").open) select("#menu").close();
});

const searchInput = select("#search-input");
const searchResults = select("#search-results");
const normalized = (value) => value.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
searchInput.addEventListener("input", () => {
  const query = normalized(searchInput.value.trim());
  searchResults.replaceChildren();
  if (!query) return;
  const found = new Set();
  products.forEach((product) => {
    const name = select("h3", product).textContent;
    if (found.has(name) || !normalized(name).includes(query)) return;
    found.add(name);
    const row = document.createElement("li");
    const result = document.createElement("button");
    result.type = "button";
    result.textContent = name;
    result.addEventListener("click", () => {
      const panel = product.closest("[data-panel]");
      if (panel) {
        changeCategory(panel.dataset.panel);
        catalogExpanded = true;
        renderCatalog();
      }
      select("#busca").close();
      product.scrollIntoView({ block: "center", behavior: "instant" });
      select(".add", product).focus({ preventScroll: true });
    });
    row.append(result);
    searchResults.append(row);
  });
  if (!found.size) {
    const row = document.createElement("li");
    row.textContent = "Nenhum produto encontrado na prévia.";
    searchResults.append(row);
  }
});
select("#order-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (!orderInput.value.trim()) {
    orderInput.setCustomValidity("Escreva o que você quer encomendar.");
    orderInput.reportValidity();
    return;
  }
  const status = select("#order-status");
  status.hidden = false;
  status.focus();
});
orderInput.addEventListener("input", () => {
  orderInput.setCustomValidity("");
  select("#order-status").hidden = true;
});

select("#copy-order").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(orderInput.value.trim());
    notice.textContent = "Pedido copiado.";
  } catch {
    orderInput.select();
    notice.textContent = "O pedido está selecionado. Use o comando de copiar do seu aparelho.";
  }
});
