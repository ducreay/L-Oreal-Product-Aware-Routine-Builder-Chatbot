/* Get references to DOM elements */
const categoryFilter = document.getElementById("categoryFilter");
const productSearchForm = document.getElementById("productSearchForm");
const productSearchInput = document.getElementById("productSearchInput");
const productsContainer = document.getElementById("productsContainer");
const chatForm = document.getElementById("chatForm");
const chatWindow = document.getElementById("chatWindow");
const selectedProductsList = document.getElementById("selectedProductsList");
const clearSelectedProductsButton = document.getElementById("clearSelectedProducts");
const generateRoutineButton = document.getElementById("generateRoutine");
const sendButton = document.getElementById("sendBtn");
const userInput = document.getElementById("userInput");
const productModal = document.getElementById("productModal");
const modalProductDetails = document.getElementById("modalProductDetails");
const closeProductModalButton = document.getElementById("closeProductModal");

/* Keep the selected product records by ID when the category changes. */
const selectedProducts = new Map();
const savedProductIds = loadSavedProductIds();
let allProducts = null;
let productsPromise = null;
let savedProductsRestored = false;
let modalTrigger = null;
let conversationMessages = [];
let isResponseLoading = false;

/* Reset these controls even if the browser restores their previous form values. */
categoryFilter.selectedIndex = 0;
productSearchInput.value = "";

/* Show initial placeholder until user selects a category */
productsContainer.innerHTML = `
  <div class="placeholder-message">
    Select a category to view products
  </div>
`;

/* Load product data from JSON file */
async function loadProducts() {
  const response = await fetch("products.json");

  if (!response.ok) {
    throw new Error("Unable to load products.");
  }

  const data = await response.json();
  return data.products;
}

/* Read selected product IDs saved by the last visit. */
function loadSavedProductIds() {
  try {
    const savedIds = JSON.parse(localStorage.getItem("selectedProductIds") || "[]");

    if (!Array.isArray(savedIds)) {
      throw new Error("Saved product selections are not a list.");
    }

    return new Set(savedIds.filter((productId) => Number.isInteger(productId)));
  } catch (error) {
    console.error("Unable to load saved product selections.", error);
    return new Set();
  }
}

/* Save only product IDs so the selection can be restored from products.json. */
function saveSelectedProductIds() {
  try {
    localStorage.setItem(
      "selectedProductIds",
      JSON.stringify(Array.from(selectedProducts.keys()))
    );
  } catch (error) {
    console.error("Unable to save product selections.", error);
  }
}

/* Load the catalog once and use it to restore saved product details. */
async function getProducts() {
  if (allProducts) {
    return allProducts;
  }

  if (!productsPromise) {
    productsPromise = loadProducts();
  }

  try {
    allProducts = await productsPromise;

    if (!savedProductsRestored) {
      savedProductIds.forEach((productId) => {
        const product = allProducts.find((item) => item.id === productId);

        if (product) {
          selectedProducts.set(productId, product);
        }
      });

      savedProductsRestored = true;
      savedProductIds.clear();
      displaySelectedProducts();
      saveSelectedProductIds();
    }

    return allProducts;
  } catch (error) {
    productsPromise = null;
    throw error;
  }
}

/* Escape product text before adding it to the card HTML. */
function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/* Highlight every case-insensitive occurrence of the search phrase. */
function highlightText(text, searchTerm) {
  const safeText = String(text);

  if (!searchTerm) {
    return escapeHtml(safeText);
  }

  const escapedSearchTerm = searchTerm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const searchPattern = new RegExp(escapedSearchTerm, "gi");
  let highlightedText = "";
  let previousMatchEnd = 0;
  let match = searchPattern.exec(safeText);

  while (match) {
    highlightedText += escapeHtml(safeText.slice(previousMatchEnd, match.index));
    highlightedText += `<mark class="search-match">${escapeHtml(match[0])}</mark>`;
    previousMatchEnd = searchPattern.lastIndex;
    match = searchPattern.exec(safeText);
  }

  return highlightedText + escapeHtml(safeText.slice(previousMatchEnd));
}

/* Create HTML for displaying product cards */
function displayProducts(products, searchTerm = "") {
  if (products.length === 0) {
    productsContainer.innerHTML = `
      <div class="placeholder-message">
        ${searchTerm ? "No matching products found." : "No products found in this category."}
      </div>
    `;
    return;
  }

  productsContainer.innerHTML = products
    .map(
      (product) => `
    <div class="product-card${selectedProducts.has(product.id) ? " selected" : ""}"
      data-product-id="${product.id}" role="button" tabindex="0"
      aria-pressed="${selectedProducts.has(product.id)}">
      <div class="product-main">
        <img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}">
        <div class="product-info">
          <h3>${highlightText(product.name, searchTerm)}</h3>
          <p>${highlightText(product.brand, searchTerm)}</p>
          <p class="product-category">${highlightText(product.category, searchTerm)}</p>
        </div>
      </div>
      <p class="product-description">${highlightText(product.description, searchTerm)}</p>
    </div>
  `
    )
    .join("");

  /* Show the description only after the pointer stays over a card for a second. */
  productsContainer.querySelectorAll(".product-card").forEach((card) => {
    let hoverTimer;

    card.addEventListener("mouseenter", () => {
      hoverTimer = setTimeout(() => {
        card.classList.add("expanded");
      }, 1000);
    });

    card.addEventListener("mouseleave", () => {
      clearTimeout(hoverTimer);
      card.classList.remove("expanded");
    });
  });
}

/* Show each selected product and its remove button. */
function displaySelectedProducts() {
  selectedProductsList.innerHTML = "";

  // Hide "Clear All" when the selected-products list is empty.
  clearSelectedProductsButton.hidden = selectedProducts.size === 0;
  updateGenerateRoutineButton();

  selectedProducts.forEach((product) => {
    const listItem = document.createElement("li");
    listItem.className = "selected-product";

    const detailsButton = document.createElement("button");
    detailsButton.className = "selected-product-details";
    detailsButton.type = "button";
    detailsButton.setAttribute("aria-label", `View details for ${product.name}`);
    detailsButton.dataset.productId = product.id;

    const image = document.createElement("img");
    image.src = product.image;
    image.alt = "";

    const name = document.createElement("span");
    name.textContent = product.name;
    detailsButton.append(image, name);

    const removeButton = document.createElement("button");
    removeButton.className = "remove-selected";
    removeButton.type = "button";
    removeButton.textContent = "−";
    removeButton.setAttribute("aria-label", `Remove ${product.name}`);
    removeButton.dataset.productId = product.id;

    listItem.append(detailsButton, removeButton);
    selectedProductsList.append(listItem);
  });
}

/* Fill and open the modal with the product's full information. */
function showProductModal(product, trigger) {
  modalProductDetails.innerHTML = "";

  const image = document.createElement("img");
  image.className = "modal-product-image";
  image.src = product.image;
  image.alt = product.name;

  const name = document.createElement("h2");
  name.id = "modalProductName";
  name.textContent = product.name;

  const brand = document.createElement("p");
  brand.textContent = product.brand;

  const category = document.createElement("p");
  category.textContent = product.category;

  const description = document.createElement("p");
  description.textContent = product.description;

  modalProductDetails.append(image, name, brand, category, description);
  modalTrigger = trigger;
  productModal.classList.add("is-open");
  productModal.setAttribute("aria-hidden", "false");
  closeProductModalButton.focus();
}

/* Close the modal and return focus to the selected product entry. */
function hideProductModal() {
  productModal.classList.remove("is-open");
  productModal.setAttribute("aria-hidden", "true");

  if (modalTrigger && modalTrigger.isConnected) {
    modalTrigger.focus();
  }

  modalTrigger = null;
}

/* Highlight cards to match the current selected product IDs. */
function updateProductCardSelection() {
  productsContainer.querySelectorAll(".product-card").forEach((card) => {
    const isSelected = selectedProducts.has(Number(card.dataset.productId));
    card.classList.toggle("selected", isSelected);
    card.setAttribute("aria-pressed", isSelected);
  });
}

/* Add a product and keep its selected-list entry in sync. */
function selectProduct(productId) {
  const product = allProducts.find((item) => item.id === productId);

  if (!product) {
    return;
  }

  selectedProducts.set(productId, product);
  saveSelectedProductIds();
  displaySelectedProducts();
  updateProductCardSelection();
}

/* Remove a product and keep its selected-list entry in sync. */
function removeProduct(productId) {
  selectedProducts.delete(productId);
  saveSelectedProductIds();
  displaySelectedProducts();
  updateProductCardSelection();
}

/* Clear the selected list, saved IDs, and current card highlights. */
function clearSelectedProducts() {
  selectedProducts.clear();
  saveSelectedProductIds();
  displaySelectedProducts();
  updateProductCardSelection();
}

/* Let a card click select or remove the product. */
function toggleProductSelection(productId) {
  if (selectedProducts.has(productId)) {
    removeProduct(productId);
  } else {
    selectProduct(productId);
  }
}

/* Filter and display products when category changes */
categoryFilter.addEventListener("change", async (e) => {
  productSearchInput.value = "";

  try {
    allProducts = await getProducts();

    const selectedCategory = e.target.value;
    let filteredProducts = [];

    if (selectedCategory === "all") {
      filteredProducts = allProducts;
    } else if (selectedCategory !== "none") {
      /* Show the selected category and restore highlights for selected products. */
      filteredProducts = allProducts.filter(
        (product) => product.category === selectedCategory
      );
    }

    displayProducts(filteredProducts);
  } catch (error) {
    console.error(error);
    productsContainer.innerHTML = `
      <div class="placeholder-message">
        Products could not be loaded. Please try again.
      </div>
    `;
  }
});

/* Search all product fields when the form is submitted. */
productSearchForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const searchTerm = productSearchInput.value.trim();

  if (!searchTerm) {
    return;
  }

  const selectedCategory = categoryFilter.value;

  try {
    allProducts = await getProducts();

    const lowerCaseSearchTerm = searchTerm.toLowerCase();
    const productsToSearch = allProducts.filter(
      (product) =>
        !selectedCategory ||
        selectedCategory === "all" ||
        selectedCategory === "none" ||
        product.category === selectedCategory
    );
    const matchingProducts = productsToSearch.filter((product) =>
      [product.brand, product.name, product.category, product.description].some(
        (field) => field.toLowerCase().includes(lowerCaseSearchTerm)
      )
    );

    displayProducts(matchingProducts, searchTerm);
  } catch (error) {
    console.error(error);
    productsContainer.innerHTML = `
      <div class="placeholder-message">
        Products could not be loaded. Please try again.
      </div>
    `;
  }
});

/* Select a product when its card is clicked. */
productsContainer.addEventListener("click", (e) => {
  const card = e.target.closest(".product-card");

  if (card) {
    toggleProductSelection(Number(card.dataset.productId));
  }
});

/* Allow keyboard users to select product cards with Enter or Space. */
productsContainer.addEventListener("keydown", (e) => {
  const card = e.target.closest(".product-card");

  if (card && (e.key === "Enter" || e.key === " ")) {
    e.preventDefault();
    toggleProductSelection(Number(card.dataset.productId));
  }
});

/* Remove the product and clear its card highlight. */
selectedProductsList.addEventListener("click", (e) => {
  const removeButton = e.target.closest(".remove-selected");

  if (removeButton) {
    removeProduct(Number(removeButton.dataset.productId));
    return;
  }

  const listItem = e.target.closest(".selected-product");
  const detailsButton = listItem
    ? listItem.querySelector(".selected-product-details")
    : null;

  if (listItem && detailsButton) {
    const product = selectedProducts.get(Number(detailsButton.dataset.productId));

    if (product) {
      showProductModal(product, detailsButton);
    }
  }
});

clearSelectedProductsButton.addEventListener("click", clearSelectedProducts);

/* Close the modal with its X button or by clicking outside its content. */
closeProductModalButton.addEventListener("click", hideProductModal);
productModal.addEventListener("click", (e) => {
  if (e.target === productModal) {
    hideProductModal();
  }
});

/* Let keyboard users close the modal with Escape. */
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && productModal.classList.contains("is-open")) {
    hideProductModal();
  }
});

/* Keep send disabled until the user enters a non-whitespace message. */
function updateSendButton() {
  sendButton.disabled = isResponseLoading || userInput.value.trim() === "";
}

/* Prevent routine generation while a response is loading. */
function updateGenerateRoutineButton() {
  generateRoutineButton.disabled =
    isResponseLoading || selectedProducts.size === 0;
}

/* Disable both actions while an AI response is being received. */
function setResponseLoading(isLoading) {
  isResponseLoading = isLoading;
  updateSendButton();
  updateGenerateRoutineButton();
}

userInput.addEventListener("input", updateSendButton);
updateSendButton();
updateGenerateRoutineButton();

/* Add a rounded chat bubble and keep it aligned by message role. */
function addChatBubble(role, text) {
  const bubble = document.createElement("div");
  bubble.className = `chat-bubble ${role === "user" ? "user-bubble" : "assistant-bubble"}`;
  bubble.textContent = text;
  chatWindow.appendChild(bubble);
  chatWindow.scrollTop = chatWindow.scrollHeight;
  return bubble;
}

/* Show the loading gif inside an assistant bubble while waiting. */
function addLoadingBubble() {
  const bubble = document.createElement("div");
  bubble.className = "chat-bubble assistant-bubble loading-bubble";

  const loadingImage = document.createElement("img");
  loadingImage.src = "img/loading.gif";
  loadingImage.alt = "Loading";
  loadingImage.className = "loading-gif";

  bubble.appendChild(loadingImage);
  chatWindow.appendChild(bubble);
  chatWindow.scrollTop = chatWindow.scrollHeight;
  return bubble;
}

/* Send the full conversation to the secure Cloudflare Worker. */
async function sendToChatWorker() {
  const response = await fetch(
    "https://loreal-chatbot-api.ducreay.workers.dev",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: conversationMessages }),
    }
  );

  if (!response.ok) {
    throw new Error("The routine assistant could not be reached.");
  }

  const data = await response.json();

  if (!data.choices || !data.choices[0] || !data.choices[0].message) {
    throw new Error("The routine assistant returned an invalid response.");
  }

  return data.choices[0].message.content;
}

/* Create a product-only system prompt with selected and catalog context. */
async function createConversationPrompt() {
  allProducts = await getProducts();

  const selectedProductDetails = Array.from(selectedProducts.values()).map(
    (product) => ({
      brand: product.brand,
      name: product.name,
      category: product.category,
      description: product.description,
    })
  );
  const catalogDetails = allProducts.map((product) => ({
    brand: product.brand,
    name: product.name,
    category: product.category,
    description: product.description,
  }));

  return [
    {
      role: "system",
      content:
        "You are a L'Oréal beauty and product advisor. Only discuss L'Oréal products and product-related routines, ingredients, usage, compatibility, and skin or hair care. Politely redirect unrelated questions. Use the selected products first, but you may also recommend products from the catalog. " +
        `Selected products: ${JSON.stringify(selectedProductDetails)}. ` +
        `L'Oréal catalog: ${JSON.stringify(catalogDetails)}.`,
    },
  ];
}

/* Generate a routine from the selected products and reset chat history. */
generateRoutineButton.addEventListener("click", async () => {
  if (selectedProducts.size === 0 || isResponseLoading) {
    return;
  }

  setResponseLoading(true);
  chatWindow.innerHTML = "";
  const loadingBubble = addLoadingBubble();

  try {
    // Starting a routine clears old follow-up history and begins a fresh prompt.
    conversationMessages = await createConversationPrompt();

    const selectedProductNames = Array.from(selectedProducts.values())
      .map((product) => product.name)
      .join(", ");
    const userPrompt =
      `Build a personalized L'Oréal beauty routine using these selected products: ${selectedProductNames}. ` +
      "Explain the order of use and give concise, practical product instructions.";

    conversationMessages.push({ role: "user", content: userPrompt });
    const reply = await sendToChatWorker();
    loadingBubble.textContent = reply;
    conversationMessages.push({ role: "assistant", content: reply });
  } catch (error) {
    loadingBubble.textContent =
      "Unable to generate a routine right now. Please try again.";
    console.error(error);
  } finally {
    setResponseLoading(false);
  }
});

/* Send follow-up questions with the saved conversation history. */
chatForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const message = userInput.value.trim();

  if (!message || isResponseLoading) {
    updateSendButton();
    return;
  }

  setResponseLoading(true);
  userInput.value = "";

  if (chatWindow.textContent.trim() === "Your selected product routine will show here!") {
    chatWindow.innerHTML = "";
  }

  addChatBubble("user", message);

  if (conversationMessages.length === 0) {
    try {
      conversationMessages = await createConversationPrompt();
    } catch (error) {
      addChatBubble(
        "assistant",
        "Unable to load the product catalog right now. Please try again."
      );
      console.error(error);
      setResponseLoading(false);
      return;
    }
  }

  conversationMessages.push({ role: "user", content: message });
  const loadingBubble = addLoadingBubble();

  try {
    const reply = await sendToChatWorker();
    loadingBubble.textContent = reply;
    conversationMessages.push({ role: "assistant", content: reply });
  } catch (error) {
    loadingBubble.textContent =
      "Unable to answer that question right now. Please try again.";
    console.error(error);
  } finally {
    setResponseLoading(false);
  }
});

/* Restore selected products as soon as the catalog is available. */
getProducts().catch((error) => {
  console.error("Unable to restore saved product selections.", error);
});
