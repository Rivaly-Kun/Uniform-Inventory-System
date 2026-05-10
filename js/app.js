const PAGE = document.body.dataset.page || "";
const PLACEHOLDER =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    "<svg xmlns='http://www.w3.org/2000/svg' width='640' height='480' viewBox='0 0 640 480'><rect width='640' height='480' fill='#e2e8f0'/><rect x='180' y='120' width='280' height='200' rx='22' fill='#cbd5f5'/><text x='320' y='240' text-anchor='middle' font-family='Trebuchet MS, sans-serif' font-size='18' fill='#475569'>Uniform Preview</text></svg>",
  );
const currency = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 2,
});

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function statusBadge(status) {
  const map = {
    Available: "available",
    "Low Stock": "low",
    "Out of Stock": "out",
  };
  const key = map[status] || "available";
  return `<span class="badge badge--${key}">${escapeHtml(status)}</span>`;
}

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Request failed");
  return res.json();
}

function buildUniformCard(item, index) {
  const name = escapeHtml(item.name);
  const category = escapeHtml(item.category);
  const department = escapeHtml(item.department);
  const size = escapeHtml(item.size);
  const img = item.image ? item.image : PLACEHOLDER;

  return `
    <article class="card reveal" style="--i: ${index}">
      <img class="card-img" src="${img}" alt="${name}">
      <div>
        <h3>${name}</h3>
        <div class="card-meta">
          <span>${category}</span>
          <span>${department}</span>
          <span>Size ${size}</span>
        </div>
      </div>
      <div class="card-meta">
        ${statusBadge(item.status)}
        <span class="price">${currency.format(item.price)}</span>
      </div>
      <a class="btn btn-outline" href="/details?id=${item.id}">View Details</a>
    </article>
  `;
}

function renderCards(items, container) {
  if (!items.length) {
    container.innerHTML = "<div class='empty-state'>No uniforms found.</div>";
    return;
  }
  container.innerHTML = items
    .map((item, index) => buildUniformCard(item, index))
    .join("");
}

function debounce(fn, wait) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
}

async function initHome() {
  const grid = document.getElementById("featuredGrid");
  if (!grid) return;

  try {
    const items = await fetchJson("/api/uniforms");
    renderCards(items.slice(0, 6), grid);
  } catch (err) {
    grid.innerHTML = "<div class='empty-state'>Unable to load inventory.</div>";
  }
}

async function initInventory() {
  const grid = document.getElementById("inventoryGrid");
  const searchInput = document.getElementById("searchInput");
  const categorySelect = document.getElementById("filterCategory");
  const departmentSelect = document.getElementById("filterDepartment");
  const sizeSelect = document.getElementById("filterSize");
  const resultsCount = document.getElementById("resultsCount");
  const suggestions = document.getElementById("suggestions");
  const searchWrap = document.querySelector(".search-wrap");

  if (!grid) return;

  async function loadUniforms() {
    const params = new URLSearchParams();
    if (searchInput.value.trim())
      params.set("search", searchInput.value.trim());
    if (categorySelect.value) params.set("category", categorySelect.value);
    if (departmentSelect.value)
      params.set("department", departmentSelect.value);
    if (sizeSelect.value) params.set("size", sizeSelect.value);

    const data = await fetchJson(`/api/uniforms?${params.toString()}`);
    renderCards(data, grid);
    if (resultsCount) {
      resultsCount.textContent = `${data.length} item(s)`;
    }
  }

  const loadSuggestions = debounce(async () => {
    const query = searchInput.value.trim();
    if (query.length < 2) {
      suggestions.hidden = true;
      suggestions.innerHTML = "";
      return;
    }

    const list = await fetchJson(
      `/api/suggestions?query=${encodeURIComponent(query)}`,
    );
    if (!list.length) {
      suggestions.hidden = true;
      suggestions.innerHTML = "";
      return;
    }

    suggestions.innerHTML = list
      .map(
        (item) =>
          `<button class="suggestion-item" type="button">${escapeHtml(
            item,
          )}</button>`,
      )
      .join("");
    suggestions.hidden = false;
  }, 220);

  searchInput.addEventListener("input", () => {
    loadUniforms();
    loadSuggestions();
  });
  categorySelect.addEventListener("change", loadUniforms);
  departmentSelect.addEventListener("change", loadUniforms);
  sizeSelect.addEventListener("change", loadUniforms);

  suggestions.addEventListener("click", (event) => {
    const button = event.target.closest(".suggestion-item");
    if (!button) return;
    searchInput.value = button.textContent || "";
    suggestions.hidden = true;
    loadUniforms();
  });

  document.addEventListener("click", (event) => {
    if (!searchWrap.contains(event.target)) {
      suggestions.hidden = true;
    }
  });

  try {
    await loadUniforms();
  } catch (err) {
    grid.innerHTML = "<div class='empty-state'>Unable to load inventory.</div>";
  }
}

async function initDetails() {
  const wrap = document.getElementById("detailsWrap");
  if (!wrap) return;

  const id = new URLSearchParams(window.location.search).get("id");
  if (!id) {
    wrap.innerHTML = "<div class='empty-state'>Item not found.</div>";
    return;
  }

  try {
    const item = await fetchJson(`/api/uniforms/${id}`);
    wrap.innerHTML = `
      <img src="${item.image ? item.image : PLACEHOLDER}" alt="${escapeHtml(
        item.name,
      )}">
      <div>
        <h1>${escapeHtml(item.name)}</h1>
        <div class="card-meta">
          <span>${escapeHtml(item.category)}</span>
          <span>${escapeHtml(item.department)}</span>
          <span>Size ${escapeHtml(item.size)}</span>
        </div>
        <p>${statusBadge(item.status)}</p>
        <p class="price">${currency.format(item.price)}</p>
        <p>Current stock: <strong>${item.stock}</strong></p>
        <a class="btn btn-outline" href="/inventory">Back to Inventory</a>
      </div>
    `;
  } catch (err) {
    wrap.innerHTML = "<div class='empty-state'>Item not found.</div>";
  }
}

if (PAGE === "home") initHome();
if (PAGE === "inventory") initInventory();
if (PAGE === "details") initDetails();
