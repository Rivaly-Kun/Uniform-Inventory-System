const PAGE = document.body.dataset.page || "";
const PLACEHOLDER =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    "<svg xmlns='http://www.w3.org/2000/svg' width='640' height='480' viewBox='0 0 640 480'><rect width='640' height='480' fill='#e2e8f0'/><rect x='180' y='120' width='280' height='200' rx='22' fill='#cbd5f5'/><text x='320' y='240' text-anchor='middle' font-family='Trebuchet MS, sans-serif' font-size='18' fill='#475569'>Image Preview</text></svg>",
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

async function apiRequest(url, options = {}) {
  const opts = {
    credentials: "include",
    headers: {},
    ...options,
  };

  if (opts.body && !(opts.body instanceof FormData)) {
    opts.headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(opts.body);
  }

  const res = await fetch(url, opts);
  const data = await res.json().catch(() => ({}));

  if (res.status === 401 && PAGE !== "login") {
    window.location.href = "/admin/login.html";
    return null;
  }

  if (!res.ok) {
    throw new Error(data.message || "Request failed");
  }

  return data;
}

function setMessage(el, text, type = "info") {
  if (!el) return;
  el.textContent = text;
  el.dataset.type = type;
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

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value.replace(" ", "T"));
  return date.toLocaleString("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function markActiveNav() {
  const links = document.querySelectorAll(".nav-link");
  links.forEach((link) => {
    if (link.dataset.link === PAGE) {
      link.classList.add("active");
    }
  });
}

async function ensureSession() {
  if (PAGE === "login") return;
  await apiRequest("/api/auth/me");
}

function setupLogout() {
  const logoutBtn = document.getElementById("logoutBtn");
  if (!logoutBtn) return;
  logoutBtn.addEventListener("click", async () => {
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
      window.location.href = "/admin/login.html";
    } catch (err) {
      window.location.href = "/admin/login.html";
    }
  });
}

async function initLogin() {
  const form = document.getElementById("loginForm");
  const message = document.getElementById("loginMessage");
  if (!form) return;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    setMessage(message, "Signing in...");

    const username = form.username.value.trim();
    const password = form.password.value;

    try {
      await apiRequest("/api/auth/login", {
        method: "POST",
        body: { username, password },
      });
      window.location.href = "/admin/dashboard.html";
    } catch (err) {
      setMessage(message, err.message || "Login failed", "error");
    }
  });
}

async function initDashboard() {
  const totalStocks = document.getElementById("totalStocks");
  const lowStockItems = document.getElementById("lowStockItems");
  const totalUniformTypes = document.getElementById("totalUniformTypes");
  const recentlyAdded = document.getElementById("recentlyAdded");
  const lowStockList = document.getElementById("lowStockList");
  const recentList = document.getElementById("recentList");

  try {
    const data = await apiRequest("/api/admin/summary");
    if (!data) return;

    totalStocks.textContent = data.totalStocks;
    lowStockItems.textContent = data.lowStockItems;
    totalUniformTypes.textContent = data.totalUniformTypes;
    recentlyAdded.textContent = data.recentlyAdded;

    lowStockList.innerHTML = data.lowStockList.length
      ? data.lowStockList
          .map(
            (item) => `
        <div class="list-item">
          <div>
            <strong>${escapeHtml(item.name)}</strong>
            <div>Size ${escapeHtml(item.size)} | ${escapeHtml(
              item.department,
            )}</div>
          </div>
          <span>${item.stock} left</span>
        </div>
      `,
          )
          .join("")
      : "<div class='list-item'>No low stock items.</div>";

    recentList.innerHTML = data.recentItems.length
      ? data.recentItems
          .map(
            (item) => `
        <div class="list-item">
          <div>
            <strong>${escapeHtml(item.name)}</strong>
            <div>Size ${escapeHtml(item.size)} | Stock ${item.stock}</div>
          </div>
          <span>${formatDate(item.created_at)}</span>
        </div>
      `,
          )
          .join("")
      : "<div class='list-item'>No recent items.</div>";
  } catch (err) {
    lowStockList.innerHTML =
      "<div class='list-item'>Unable to load data.</div>";
  }
}

async function initInventory() {
  const tableBody = document.getElementById("inventoryTableBody");
  const addBtn = document.getElementById("addUniformBtn");
  const printBtn = document.getElementById("printBtn");
  const searchInput = document.getElementById("adminSearch");
  const categorySelect = document.getElementById("adminCategory");
  const departmentSelect = document.getElementById("adminDepartment");
  const sizeSelect = document.getElementById("adminSize");

  const uniformModal = document.getElementById("uniformModal");
  const uniformForm = document.getElementById("uniformForm");
  const uniformTitle = document.getElementById("uniformModalTitle");
  const uniformMessage = document.getElementById("uniformMessage");
  const imagePreview = document.getElementById("imagePreview");
  const imageInput = document.getElementById("imageInput");

  const stockModal = document.getElementById("stockModal");
  const stockForm = document.getElementById("stockForm");
  const stockTitle = document.getElementById("stockModalTitle");
  const stockMessage = document.getElementById("stockMessage");
  const stockUniformId = document.getElementById("stockUniformId");
  const stockAction = document.getElementById("stockAction");

  const confirmModal = document.getElementById("confirmModal");
  const confirmText = document.getElementById("confirmText");
  const confirmOk = document.getElementById("confirmOk");
  const confirmCancel = document.getElementById("confirmCancel");

  let uniforms = [];
  let editId = null;
  let pendingDeleteId = null;

  function openModal(modal) {
    modal.classList.add("open");
  }

  function closeModal(modal) {
    modal.classList.remove("open");
  }

  function resetUniformForm() {
    uniformForm.reset();
    imagePreview.src = PLACEHOLDER;
    editId = null;
    setMessage(uniformMessage, "");
  }

  function openUniformModal(mode, item) {
    resetUniformForm();
    if (mode === "edit" && item) {
      editId = item.id;
      uniformTitle.textContent = "Edit Uniform";
      uniformForm.name.value = item.name;
      uniformForm.category.value = item.category;
      uniformForm.department.value = item.department;
      uniformForm.size.value = item.size;
      uniformForm.price.value = item.price;
      uniformForm.stock.value = item.stock;
      imagePreview.src = item.image ? item.image : PLACEHOLDER;
    } else {
      uniformTitle.textContent = "Add Uniform";
    }
    openModal(uniformModal);
  }

  function openStockModal(mode, item) {
    stockForm.reset();
    setMessage(stockMessage, "");
    stockUniformId.value = item.id;
    stockAction.value = mode;
    stockTitle.textContent = mode === "add" ? "Add Stock" : "Reduce Stock";
    openModal(stockModal);
  }

  function openConfirmModal(item) {
    pendingDeleteId = item.id;
    confirmText.textContent = `Delete ${item.name}? This cannot be undone.`;
    openModal(confirmModal);
  }

  async function loadInventory() {
    const params = new URLSearchParams();
    if (searchInput.value.trim())
      params.set("search", searchInput.value.trim());
    if (categorySelect.value) params.set("category", categorySelect.value);
    if (departmentSelect.value)
      params.set("department", departmentSelect.value);
    if (sizeSelect.value) params.set("size", sizeSelect.value);

    const data = await apiRequest(`/api/admin/uniforms?${params.toString()}`);
    if (!data) return;
    uniforms = data;
    renderTable();
  }

  function renderTable() {
    if (!uniforms.length) {
      tableBody.innerHTML = "<tr><td colspan='8'>No uniforms found.</td></tr>";
      return;
    }

    tableBody.innerHTML = uniforms
      .map((item) => {
        const rowClass =
          item.status === "Low Stock" || item.status === "Out of Stock"
            ? "row--low"
            : "";
        return `
        <tr class="${rowClass}">
          <td>
            <strong>${escapeHtml(item.name)}</strong>
            <div class="muted">${escapeHtml(item.category)}</div>
          </td>
          <td>${escapeHtml(item.department)}</td>
          <td>${escapeHtml(item.size)}</td>
          <td>${currency.format(item.price)}</td>
          <td>${item.stock}</td>
          <td>${statusBadge(item.status)}</td>
          <td>
            <button class="btn btn-outline" data-action="edit" data-id="${
              item.id
            }">Edit</button>
            <button class="btn btn-outline" data-action="delete" data-id="${
              item.id
            }">Delete</button>
          </td>
          <td>
            <button class="btn btn-ghost" data-action="add" data-id="${
              item.id
            }">Add</button>
            <button class="btn btn-ghost" data-action="reduce" data-id="${
              item.id
            }">Reduce</button>
          </td>
        </tr>
      `;
      })
      .join("");
  }

  addBtn.addEventListener("click", () => openUniformModal("add"));
  printBtn.addEventListener("click", () => window.print());

  searchInput.addEventListener("input", loadInventory);
  categorySelect.addEventListener("change", loadInventory);
  departmentSelect.addEventListener("change", loadInventory);
  sizeSelect.addEventListener("change", loadInventory);

  tableBody.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const action = button.dataset.action;
    const id = Number(button.dataset.id);
    const item = uniforms.find((u) => u.id === id);
    if (!item) return;

    if (action === "edit") openUniformModal("edit", item);
    if (action === "delete") openConfirmModal(item);
    if (action === "add") openStockModal("add", item);
    if (action === "reduce") openStockModal("reduce", item);
  });

  uniformModal.addEventListener("click", (event) => {
    if (event.target === uniformModal) closeModal(uniformModal);
  });
  stockModal.addEventListener("click", (event) => {
    if (event.target === stockModal) closeModal(stockModal);
  });
  confirmModal.addEventListener("click", (event) => {
    if (event.target === confirmModal) closeModal(confirmModal);
  });

  imageInput.addEventListener("change", () => {
    const file = imageInput.files[0];
    if (!file) {
      imagePreview.src = PLACEHOLDER;
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      imagePreview.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

  uniformForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    setMessage(uniformMessage, "Saving...");

    const formData = new FormData(uniformForm);

    try {
      if (editId) {
        await apiRequest(`/api/admin/uniforms/${editId}`, {
          method: "PUT",
          body: formData,
        });
      } else {
        await apiRequest("/api/admin/uniforms", {
          method: "POST",
          body: formData,
        });
      }
      closeModal(uniformModal);
      await loadInventory();
    } catch (err) {
      setMessage(uniformMessage, err.message || "Save failed", "error");
    }
  });

  stockForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    setMessage(stockMessage, "Updating stock...");

    const payload = {
      action: stockAction.value,
      quantity: Number(stockForm.quantity.value),
      remarks: stockForm.remarks.value.trim(),
    };

    try {
      await apiRequest(`/api/admin/uniforms/${stockUniformId.value}/stock`, {
        method: "POST",
        body: payload,
      });
      closeModal(stockModal);
      await loadInventory();
    } catch (err) {
      setMessage(stockMessage, err.message || "Update failed", "error");
    }
  });

  confirmOk.addEventListener("click", async () => {
    if (!pendingDeleteId) return;
    try {
      await apiRequest(`/api/admin/uniforms/${pendingDeleteId}`, {
        method: "DELETE",
      });
      pendingDeleteId = null;
      closeModal(confirmModal);
      await loadInventory();
    } catch (err) {
      confirmText.textContent = err.message || "Delete failed";
    }
  });

  confirmCancel.addEventListener("click", () => {
    pendingDeleteId = null;
    closeModal(confirmModal);
  });

  try {
    await loadInventory();
  } catch (err) {
    tableBody.innerHTML =
      "<tr><td colspan='8'>Unable to load inventory.</td></tr>";
  }
}

async function initLogs() {
  const tableBody = document.getElementById("logsTableBody");
  if (!tableBody) return;

  try {
    const logs = await apiRequest("/api/admin/stock-logs");
    if (!logs || !logs.length) {
      tableBody.innerHTML =
        "<tr><td colspan='6'>No stock movements yet.</td></tr>";
      return;
    }

    tableBody.innerHTML = logs
      .map(
        (log) => `
      <tr>
        <td>${escapeHtml(log.name)}</td>
        <td>${escapeHtml(log.action)}</td>
        <td>${log.quantity}</td>
        <td>${escapeHtml(log.remarks || "-")}</td>
        <td>${escapeHtml(log.department)}</td>
        <td>${formatDate(log.date)}</td>
      </tr>
    `,
      )
      .join("");
  } catch (err) {
    tableBody.innerHTML = "<tr><td colspan='6'>Unable to load logs.</td></tr>";
  }
}

markActiveNav();
ensureSession();
setupLogout();

if (PAGE === "login") initLogin();
if (PAGE === "dashboard") initDashboard();
if (PAGE === "inventory") initInventory();
if (PAGE === "logs") initLogs();
