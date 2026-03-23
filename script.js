const STORAGE_KEYS = {
  logo: "hmf_logo",
  products: "hmf_products",
  invoices: "hmf_invoices",
  theme: "hmf_theme"
};

const LOW_STOCK_THRESHOLD = 10;

const state = {
  logo: localStorage.getItem(STORAGE_KEYS.logo) || "",
  products: readStorage(STORAGE_KEYS.products, []),
  invoices: readStorage(STORAGE_KEYS.invoices, []),
  saleItems: [],
  theme: localStorage.getItem(STORAGE_KEYS.theme) || "light"
};

const elements = {
  body: document.body,
  headerLogo: document.getElementById("headerLogo"),
  logoPlaceholder: document.getElementById("logoPlaceholder"),
  logoUpload: document.getElementById("logoUpload"),
  darkModeToggle: document.getElementById("darkModeToggle"),
  menuLinks: document.querySelectorAll(".menu-link"),
  sections: document.querySelectorAll(".page-section"),
  totalSalesValue: document.getElementById("totalSalesValue"),
  totalOrdersValue: document.getElementById("totalOrdersValue"),
  stockItemsValue: document.getElementById("stockItemsValue"),
  dashboardHighlights: document.getElementById("dashboardHighlights"),
  lowStockList: document.getElementById("lowStockList"),
  productForm: document.getElementById("productForm"),
  productId: document.getElementById("productId"),
  productName: document.getElementById("productName"),
  productCategory: document.getElementById("productCategory"),
  productPrice: document.getElementById("productPrice"),
  productQuantity: document.getElementById("productQuantity"),
  productImage: document.getElementById("productImage"),
  resetProductBtn: document.getElementById("resetProductBtn"),
  productSearch: document.getElementById("productSearch"),
  productGrid: document.getElementById("productGrid"),
  productTableBody: document.getElementById("productTableBody"),
  exportProductsBtn: document.getElementById("exportProductsBtn"),
  saleForm: document.getElementById("saleForm"),
  saleProductSelect: document.getElementById("saleProductSelect"),
  saleQuantity: document.getElementById("saleQuantity"),
  addToBillBtn: document.getElementById("addToBillBtn"),
  saleItems: document.getElementById("saleItems"),
  billTotal: document.getElementById("billTotal"),
  customerName: document.getElementById("customerName"),
  customerPhone: document.getElementById("customerPhone"),
  latestInvoicePreview: document.getElementById("latestInvoicePreview"),
  invoiceList: document.getElementById("invoiceList"),
  stockSummary: document.getElementById("stockSummary"),
  criticalStockList: document.getElementById("criticalStockList"),
  invoiceTemplate: document.getElementById("invoiceTemplate")
};

init();

function init() {
  applyTheme();
  bindEvents();
  renderLogo();
  refreshAll();
}

function bindEvents() {
  elements.logoUpload.addEventListener("change", handleLogoUpload);
  elements.darkModeToggle.addEventListener("click", toggleTheme);
  elements.productForm.addEventListener("submit", saveProduct);
  elements.resetProductBtn.addEventListener("click", resetProductForm);
  elements.productSearch.addEventListener("input", renderProducts);
  elements.exportProductsBtn.addEventListener("click", exportProductsToCsv);
  elements.addToBillBtn.addEventListener("click", addSaleItem);
  elements.saleForm.addEventListener("submit", generateInvoice);
  elements.menuLinks.forEach((button) => {
    button.addEventListener("click", () => switchSection(button.dataset.section));
  });
}

function readStorage(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) || fallback;
  } catch (error) {
    return fallback;
  }
}

function persistState() {
  localStorage.setItem(STORAGE_KEYS.products, JSON.stringify(state.products));
  localStorage.setItem(STORAGE_KEYS.invoices, JSON.stringify(state.invoices));
}

function refreshAll() {
  renderDashboard();
  renderProducts();
  renderSaleBuilder();
  renderInvoiceList();
  renderStock();
  renderLatestInvoice();
}

function switchSection(sectionId) {
  elements.menuLinks.forEach((button) => button.classList.toggle("active", button.dataset.section === sectionId));
  elements.sections.forEach((section) => section.classList.toggle("active", section.id === sectionId));
}

function handleLogoUpload(event) {
  const [file] = event.target.files || [];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    state.logo = reader.result;
    localStorage.setItem(STORAGE_KEYS.logo, state.logo);
    renderLogo();
    renderInvoiceList();
    renderLatestInvoice();
  };
  reader.readAsDataURL(file);
}

function renderLogo() {
  if (state.logo) {
    elements.headerLogo.src = state.logo;
    elements.headerLogo.classList.remove("hidden");
    elements.logoPlaceholder.classList.add("hidden");
  } else {
    elements.headerLogo.classList.add("hidden");
    elements.logoPlaceholder.classList.remove("hidden");
  }
}

function toggleTheme() {
  state.theme = state.theme === "dark" ? "light" : "dark";
  localStorage.setItem(STORAGE_KEYS.theme, state.theme);
  applyTheme();
}

function applyTheme() {
  elements.body.classList.toggle("dark", state.theme === "dark");
}

function saveProduct(event) {
  event.preventDefault();
  const product = {
    id: elements.productId.value || crypto.randomUUID(),
    name: elements.productName.value.trim(),
    category: elements.productCategory.value.trim(),
    price: Number(elements.productPrice.value),
    quantity: Number(elements.productQuantity.value),
    image: ""
  };

  const finalizeSave = (imageData) => {
    product.image = imageData || getExistingProductImage(product.id);
    const existingIndex = state.products.findIndex((item) => item.id === product.id);
    if (existingIndex >= 0) state.products[existingIndex] = product;
    else state.products.unshift(product);
    persistState();
    resetProductForm();
    refreshAll();
  };

  const [imageFile] = elements.productImage.files || [];
  if (imageFile) {
    const reader = new FileReader();
    reader.onload = () => finalizeSave(reader.result);
    reader.readAsDataURL(imageFile);
    return;
  }
  finalizeSave("");
}

function getExistingProductImage(productId) {
  return state.products.find((item) => item.id === productId)?.image || "";
}

function resetProductForm() {
  elements.productForm.reset();
  elements.productId.value = "";
}

function renderProducts() {
  const query = elements.productSearch.value.trim().toLowerCase();
  const filteredProducts = state.products.filter((product) => `${product.name} ${product.category}`.toLowerCase().includes(query));

  elements.productGrid.innerHTML = filteredProducts.length
    ? filteredProducts.map(renderProductCard).join("")
    : `<div class="empty-state">No products found. Add your first stock item above.</div>`;

  elements.productTableBody.innerHTML = filteredProducts.length
    ? filteredProducts.map((product) => `
        <tr>
          <td>${escapeHtml(product.name)}</td>
          <td>${escapeHtml(product.category)}</td>
          <td>${formatCurrency(product.price)}</td>
          <td>${product.quantity}</td>
          <td><span class="badge ${product.quantity <= LOW_STOCK_THRESHOLD ? "low" : "safe"}">${product.quantity <= LOW_STOCK_THRESHOLD ? "Low Stock" : "In Stock"}</span></td>
          <td>
            <button class="text-button" type="button" onclick="editProduct('${product.id}')">Edit</button>
            <button class="danger-button" type="button" onclick="deleteProduct('${product.id}')">Delete</button>
          </td>
        </tr>`).join("")
    : `<tr><td colspan="6">No matching products.</td></tr>`;
}

function renderProductCard(product) {
  return `
    <article class="product-card">
      ${product.image ? `<img src="${product.image}" alt="${escapeHtml(product.name)}">` : `<div class="brand-logo placeholder">IMG</div>`}
      <div>
        <strong>${escapeHtml(product.name)}</strong>
        <p>${escapeHtml(product.category)}</p>
        <small>${formatCurrency(product.price)} | Qty: ${product.quantity}</small>
      </div>
      <span class="badge ${product.quantity <= LOW_STOCK_THRESHOLD ? "low" : "safe"}">${product.quantity <= LOW_STOCK_THRESHOLD ? "Low" : "Ready"}</span>
    </article>`;
}

window.editProduct = function editProduct(productId) {
  const product = state.products.find((item) => item.id === productId);
  if (!product) return;
  elements.productId.value = product.id;
  elements.productName.value = product.name;
  elements.productCategory.value = product.category;
  elements.productPrice.value = product.price;
  elements.productQuantity.value = product.quantity;
  switchSection("products");
  window.scrollTo({ top: 0, behavior: "smooth" });
};

window.deleteProduct = function deleteProduct(productId) {
  state.products = state.products.filter((item) => item.id !== productId);
  persistState();
  refreshAll();
};

function renderSaleBuilder() {
  const options = state.products
    .filter((product) => product.quantity > 0)
    .map((product) => `<option value="${product.id}">${escapeHtml(product.name)} (${product.quantity} available)</option>`)
    .join("");
  elements.saleProductSelect.innerHTML = options || `<option value="">No products available</option>`;
  renderSaleItems();
}

function addSaleItem() {
  const productId = elements.saleProductSelect.value;
  const quantity = Number(elements.saleQuantity.value);
  const product = state.products.find((item) => item.id === productId);
  if (!product || !quantity || quantity < 1) return;
  if (quantity > product.quantity) {
    alert(`Only ${product.quantity} units of ${product.name} are available.`);
    return;
  }
  const existingLine = state.saleItems.find((item) => item.productId === productId);
  const nextQuantity = (existingLine?.quantity || 0) + quantity;
  if (nextQuantity > product.quantity) {
    alert(`Bill quantity exceeds available stock for ${product.name}.`);
    return;
  }
  if (existingLine) existingLine.quantity = nextQuantity;
  else state.saleItems.push({ productId, name: product.name, price: product.price, quantity });
  elements.saleQuantity.value = 1;
  renderSaleItems();
}

function renderSaleItems() {
  if (!state.saleItems.length) {
    elements.saleItems.innerHTML = `<div class="empty-state">Add products to start building the bill.</div>`;
    elements.billTotal.textContent = formatCurrency(0);
    return;
  }
  elements.saleItems.innerHTML = state.saleItems.map((item) => `
    <div class="sale-line">
      <div><strong>${escapeHtml(item.name)}</strong><p>${formatCurrency(item.price)} x ${item.quantity}</p></div>
      <strong>${formatCurrency(item.price * item.quantity)}</strong>
      <button class="danger-button" type="button" onclick="removeSaleItem('${item.productId}')">Remove</button>
    </div>`).join("");
  elements.billTotal.textContent = formatCurrency(getSaleTotal());
}

window.removeSaleItem = function removeSaleItem(productId) {
  state.saleItems = state.saleItems.filter((item) => item.productId !== productId);
  renderSaleItems();
};

function getSaleTotal() {
  return state.saleItems.reduce((total, item) => total + item.price * item.quantity, 0);
}

function generateInvoice(event) {
  event.preventDefault();
  if (!state.saleItems.length) {
    alert("Add at least one product to generate a bill.");
    return;
  }
  const customerName = elements.customerName.value.trim();
  const customerPhone = elements.customerPhone.value.trim();
  const total = getSaleTotal();
  const invoiceId = `INV-${Date.now()}`;
  const qrText = `Pay Rs.${total.toFixed(2)} to HMF Chemical Enterprises via UPI: hmfchemical@upi | Invoice #${invoiceId}`;
  const smsText = `Dear ${customerName}, your purchase of ${formatCurrency(total)} from HMF Chemical Enterprises is confirmed. Invoice #${invoiceId}. Thank you!`;
  const invoice = {
    id: invoiceId,
    date: new Date().toLocaleString(),
    customerName,
    customerPhone,
    items: state.saleItems.map((item) => ({ ...item, lineTotal: item.price * item.quantity })),
    total,
    qrText,
    qrUrl: `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(qrText)}`,
    smsText
  };
  state.invoices.unshift(invoice);
  updateStockAfterSale(invoice.items);
  persistState();
  state.saleItems = [];
  elements.saleForm.reset();
  elements.saleQuantity.value = 1;
  refreshAll();
  switchSection("invoices");
}

function updateStockAfterSale(items) {
  items.forEach((saleItem) => {
    const product = state.products.find((item) => item.id === saleItem.productId);
    if (product) product.quantity = Math.max(0, product.quantity - saleItem.quantity);
  });
}

function renderDashboard() {
  const totalSales = state.invoices.reduce((sum, invoice) => sum + invoice.total, 0);
  const lowStockProducts = state.products.filter((product) => product.quantity <= LOW_STOCK_THRESHOLD);
  elements.totalSalesValue.textContent = formatCurrency(totalSales);
  elements.totalOrdersValue.textContent = String(state.invoices.length);
  elements.stockItemsValue.textContent = String(state.products.reduce((sum, product) => sum + product.quantity, 0));
  const latestInvoice = state.invoices[0];
  elements.dashboardHighlights.innerHTML = [
    `<div class="list-row"><strong>${state.products.length}</strong><span>Products tracked in inventory</span></div>`,
    `<div class="list-row"><strong>${getTopCategory() || "No category yet"}</strong><span>Top stocked category</span></div>`,
    `<div class="list-row"><strong>${latestInvoice ? latestInvoice.id : "No invoices"}</strong><span>Latest invoice reference</span></div>`
  ].join("");
  elements.lowStockList.innerHTML = lowStockProducts.length
    ? lowStockProducts.map((product) => `<div class="list-row"><strong>${escapeHtml(product.name)}</strong><span>${product.quantity} units remaining</span></div>`).join("")
    : `<div class="empty-state">All products are above the low stock threshold.</div>`;
}

function getTopCategory() {
  const categoryMap = state.products.reduce((acc, product) => {
    acc[product.category] = (acc[product.category] || 0) + product.quantity;
    return acc;
  }, {});
  return Object.entries(categoryMap).sort((a, b) => b[1] - a[1])[0]?.[0] || "";
}

function renderInvoiceList() {
  elements.invoiceList.innerHTML = state.invoices.length
    ? state.invoices.map((invoice) => renderInvoiceCard(invoice)).join("")
    : `<div class="empty-state">No invoices yet. Bills you generate will appear here.</div>`;
  attachInvoiceActions();
}

function renderInvoiceCard(invoice) {
  const fragment = elements.invoiceTemplate.content.cloneNode(true);
  const wrapper = document.createElement("div");
  wrapper.appendChild(fragment);
  const card = wrapper.firstElementChild;
  const logo = card.querySelector(".invoice-logo");
  const logoPlaceholder = card.querySelector(".invoice-logo.placeholder");
  if (state.logo) {
    logo.src = state.logo;
    logo.classList.remove("hidden");
    logoPlaceholder.classList.add("hidden");
  }
  card.querySelector(".invoice-id").textContent = invoice.id;
  card.querySelector(".invoice-date").textContent = invoice.date;
  card.querySelector(".customer-name").textContent = invoice.customerName;
  card.querySelector(".customer-phone").textContent = invoice.customerPhone;
  card.querySelector(".qr-image").src = invoice.qrUrl;
  card.querySelector(".download-qr-btn").dataset.url = invoice.qrUrl;
  card.querySelector(".copy-sms-btn").dataset.sms = invoice.smsText;
  card.querySelector(".sms-text").textContent = invoice.smsText;
  card.querySelector(".invoice-total").textContent = formatCurrency(invoice.total);
  card.querySelector(".invoice-items").innerHTML = invoice.items.map((item) => `
    <tr><td>${escapeHtml(item.name)}</td><td>${item.quantity}</td><td>${formatCurrency(item.price)}</td><td>${formatCurrency(item.lineTotal)}</td></tr>`).join("");
  return card.outerHTML;
}

function attachInvoiceActions() {
  document.querySelectorAll(".download-qr-btn").forEach((button) => {
    button.addEventListener("click", () => downloadQr(button.dataset.url));
  });
  document.querySelectorAll(".copy-sms-btn").forEach((button) => {
    button.addEventListener("click", async () => {
      await navigator.clipboard.writeText(button.dataset.sms);
      button.textContent = "Copied";
      setTimeout(() => { button.textContent = "Copy SMS"; }, 1400);
    });
  });
}

function downloadQr(url) {
  const link = document.createElement("a");
  link.href = url;
  link.download = "invoice-qr.png";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function renderLatestInvoice() {
  const latestInvoice = state.invoices[0];
  elements.latestInvoicePreview.innerHTML = latestInvoice
    ? `<div class="list-row"><strong>${latestInvoice.id}</strong><span>${latestInvoice.customerName} | ${formatCurrency(latestInvoice.total)}</span><span>${latestInvoice.date}</span></div>`
    : "Generate a bill to preview the latest invoice.";
}

function renderStock() {
  const totalUnits = state.products.reduce((sum, product) => sum + product.quantity, 0);
  const inventoryValue = state.products.reduce((sum, product) => sum + product.quantity * product.price, 0);
  const outOfStock = state.products.filter((product) => product.quantity === 0).length;
  const criticalItems = state.products.filter((product) => product.quantity <= LOW_STOCK_THRESHOLD);
  elements.stockSummary.innerHTML = [
    `<div class="stock-item"><strong>${totalUnits}</strong><span>Total units in stock</span></div>`,
    `<div class="stock-item"><strong>${formatCurrency(inventoryValue)}</strong><span>Inventory value</span></div>`,
    `<div class="stock-item"><strong>${outOfStock}</strong><span>Out-of-stock products</span></div>`
  ].join("");
  elements.criticalStockList.innerHTML = criticalItems.length
    ? criticalItems.map((product) => `<div class="stock-item"><strong>${escapeHtml(product.name)}</strong><span>${product.quantity} units left</span></div>`).join("")
    : `<div class="empty-state">No critical stock items right now.</div>`;
}

function exportProductsToCsv() {
  if (!state.products.length) {
    alert("No products available to export.");
    return;
  }
  const rows = [["Name", "Category", "Price", "Quantity"], ...state.products.map((product) => [product.name, product.category, product.price, product.quantity])];
  const csv = rows.map((row) => row.map(csvEscape).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "hmf-products.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function csvEscape(value) {
  return `"${String(value).replace(/"/g, '""')}"`;
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(value || 0);
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
