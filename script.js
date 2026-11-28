// DOM Elements
// ------------------------------------------------------------------------------------------------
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
// ------------------------------------------------------------------------------------------------

// Global Variable(s)
// ------------------------------------------------------------------------------------------------
// Selection tracking
const selectedProducts = new Map();
const savedProductIds = loadSavedProductIds();

// Product loading
let allProducts = null;
let productsPromise = null;
let savedProductsRestored = false;

// Modal usage
let modalTrigger = null;

// Chatbot history and loading
let conversationMessages = [];
let isResponseLoading = false;
// ------------------------------------------------------------------------------------------------

// Initial Setup
// ------------------------------------------------------------------------------------------------
// Reset these varibles even though they might be saved between reloads
categoryFilter.selectedIndex = 0;
productSearchInput.value = "";

// Show placeholder text until user selects a category
productsContainer.innerHTML = `
  <div class="placeholder-message">
    Select a category to view products
  </div>
`;

// Update send and generate routine buttons based on if user input is present
updateSendButton();
updateGenerateRoutineButton();
// ------------------------------------------------------------------------------------------------

// Event Listeners
// ------------------------------------------------------------------------------------------------
// Click
productsContainer.addEventListener("click", clickProductCard);
selectedProductsList.addEventListener("click", clickSelectedProductsListEntry);
clearSelectedProductsButton.addEventListener("click", clickClearAll);
closeProductModalButton.addEventListener("click", hideProductModal);
productModal.addEventListener("click", clickCloseProductModal);
generateRoutineButton.addEventListener("click", clickGenerateRoutine);

// Submit
productSearchForm.addEventListener("submit", submitProductSearch);
chatForm.addEventListener("submit", submitChatMessage);

// Keydown
productsContainer.addEventListener("keydown", keydownProductCard);
document.addEventListener("keydown", keydownCloseProductModal);

// Change
categoryFilter.addEventListener("change", changeCategoryFilter);

// Input
userInput.addEventListener("input", updateSendButton);
// ------------------------------------------------------------------------------------------------

// Category Filter
// ------------------------------------------------------------------------------------------------
// Filter and display products when category changes
async function changeCategoryFilter(e) {
  try {
    // Get the whole catalog
    allProducts = await getProducts();

    // Get filter
    const selectedCategory = e.target.value;
    let filteredProducts = [];

    // Filter
    if (selectedCategory === "all") {
      // All products
      filteredProducts = allProducts;
    } else if (selectedCategory !== "none") {
      // Category matches only
      filteredProducts = allProducts.filter(
        (product) => product.category === selectedCategory
      );
    }
    // (None) No products

    // Display what remains
    displayProducts(filteredProducts);
  } catch (error) {
    // Could not get the product catalog from the json file
    console.error(error);
    productsContainer.innerHTML = `
      <div class="placeholder-message">
        Products could not be loaded. Please try again.
      </div>
    `;
  }
}
// ------------------------------------------------------------------------------------------------

// Search Filter
// ------------------------------------------------------------------------------------------------
// Search products for keywords (using category filters)
async function submitProductSearch(e) {
  // Prevent page reloads
  e.preventDefault();

  // Trim ignore and ignore empty/whitespace only input
  const searchTerm = productSearchInput.value.trim();
  if (!searchTerm) return;

  // Filter by category
  const selectedCategory = categoryFilter.value;

  try {
    // Get the whole catalog
    allProducts = await getProducts();

    // Find search term (case insensitive) from filtered products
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

    // Display matching products
    displayProducts(matchingProducts, searchTerm);
  } catch (error) {
    // Could not get the product catalog from the json file
    console.error(error);
    productsContainer.innerHTML = `
      <div class="placeholder-message">
        Products could not be loaded. Please try again.
      </div>
    `;
  }
}
// ------------------------------------------------------------------------------------------------

// Product Management
// ------------------------------------------------------------------------------------------------
// Load product data from JSON file
async function loadProducts() {
  const response = await fetch("products.json");
  if (!response.ok) throw new Error("Unable to load products.");
  const data = await response.json();
  return data.products;
}

// Load the catalog once and use it to restore saved product details
async function getProducts() {
  // If the catalog is already loaded, exit early
  if (allProducts) return allProducts;

  // Get the products from the json file
  if (!productsPromise) productsPromise = loadProducts();

  // Try to restore product selections
  try {
    // Wait for products from json file to load
    allProducts = await productsPromise;

    // Only attempt to restore product selections once
    if (!savedProductsRestored) {
      savedProductIds.forEach((productId) => {
        const product = allProducts.find((item) => item.id === productId);
        if (product) selectedProducts.set(productId, product);
      });
      savedProductsRestored = true;
      savedProductIds.clear();
      displaySelectedProducts();
      saveSelectedProductIds();
    }

    // Return product catalog
    return allProducts;
  } catch (error) {
    // Json file could not be loaded properly
    productsPromise = null;
    throw error;
  }
}
// ------------------------------------------------------------------------------------------------

// Card Generation + Selection + Tracking + Highlighting
// ------------------------------------------------------------------------------------------------
// Create HTML for displaying product cards
function displayProducts(products, searchTerm = "") {
  // Show a placeholder instead of an empty product grid
  if (products.length === 0) {
    productsContainer.innerHTML = `
      <div class="placeholder-message">
        ${searchTerm ? "No matching products found." : "No products found in this category."}
      </div>
    `;
    return;
  }

  // Convert each product object into a clickable product card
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

  // Wait 1 second before expanding to show the description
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

// Toggles whether clicking a card adds or removes it from the selected products list
function toggleProductSelection(productId) {
  if (selectedProducts.has(productId)) removeProduct(productId);
  else selectProduct(productId);
}

// Select a product when its card is clicked
function clickProductCard(e) {
  const card = e.target.closest(".product-card");
  if (card) toggleProductSelection(Number(card.dataset.productId));
}

// Allow keyboard users to select product cards with Enter or Space
function keydownProductCard(e) {
  const card = e.target.closest(".product-card");
  if (card && (e.key === "Enter" || e.key === " ")) {
    e.preventDefault();
    toggleProductSelection(Number(card.dataset.productId));
  }
}

// Highlight cards to match the current selected product IDs
function updateProductCardSelection() {
  productsContainer.querySelectorAll(".product-card").forEach((card) => {
    const isSelected = selectedProducts.has(Number(card.dataset.productId));
    card.classList.toggle("selected", isSelected);
    card.setAttribute("aria-pressed", isSelected);
  });
}

// Highlight every case-insensitive occurrence of the search phrase
function highlightText(text, searchTerm) {
  // Convert text to string
  const safeText = String(text);

  // If searchTerm is empty, exit early
  if (!searchTerm) return escapeHtml(safeText);

  // Find matches and highlight them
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

  // Return highlighted matches
  return highlightedText + escapeHtml(safeText.slice(previousMatchEnd));
}
// ------------------------------------------------------------------------------------------------

// Selected Products List Management + Tracking
// ------------------------------------------------------------------------------------------------
// Save only product IDs so the selection can be restored from products.json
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

// Read selected product IDs saved by the last visit
function loadSavedProductIds() {
  try {
    const savedIds = JSON.parse(localStorage.getItem("selectedProductIds") || "[]");
    if (!Array.isArray(savedIds)) throw new Error("Saved product selections are not a list.");
    return new Set(savedIds.filter((productId) => Number.isInteger(productId)));
  } catch (error) {
    console.error("Unable to load saved product selections.", error);
    return new Set();
  }
}

// Show each selected product and its remove button
function displaySelectedProducts() {
  // Clear old list items before rebuilding the selected-products list
  selectedProductsList.innerHTML = "";

  // Hide "Clear All" when the selected-products list is empty
  clearSelectedProductsButton.hidden = selectedProducts.size === 0;
  updateGenerateRoutineButton();

  // Create one list item, details button, and remove button for each product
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

// Selected product list entry click functionality
function clickSelectedProductsListEntry(e) {
  // Remove button
  const removeButton = e.target.closest(".remove-selected");
  if (removeButton) {
    removeProduct(Number(removeButton.dataset.productId));
    return;
  }

  // Show modal (if possible)
  const listItem = e.target.closest(".selected-product");
  const detailsButton = listItem
    ? listItem.querySelector(".selected-product-details")
    : null;
  if (listItem && detailsButton) {
    const product = selectedProducts.get(Number(detailsButton.dataset.productId));
    if (product) showProductModal(product, detailsButton);
  }
}

// Add a product and update selection tracking
function selectProduct(productId) {
  const product = allProducts.find((item) => item.id === productId);
  if (!product) return;
  selectedProducts.set(productId, product);
  saveSelectedProductIds();
  displaySelectedProducts();
  updateProductCardSelection();
}

// Remove a product and update selection tracking
function removeProduct(productId) {
  selectedProducts.delete(productId);
  saveSelectedProductIds();
  displaySelectedProducts();
  updateProductCardSelection();
}

// Clear the selected list and update selection tracking
function clickClearAll() {
  selectedProducts.clear();
  saveSelectedProductIds();
  displaySelectedProducts();
  updateProductCardSelection();
}
// ------------------------------------------------------------------------------------------------

// Chat Area Managemnet (involves Generate Routine functions)
// ------------------------------------------------------------------------------------------------
// Disable send button while a response is loading or while the input fields is empty/whitespace
function updateSendButton() {
  sendButton.disabled = isResponseLoading || userInput.value.trim() === "";
}

// Prevent routine generation while a response is loading
function updateGenerateRoutineButton() {
  generateRoutineButton.disabled = isResponseLoading || selectedProducts.size === 0;
}

// Disable send and generate routine buttons while an AI response is being received
function setResponseLoading(isLoading) {
  isResponseLoading = isLoading;
  updateSendButton();
  updateGenerateRoutineButton();
}

// Generate a routine from the selected products and reset chat history
async function clickGenerateRoutine() {
  // Do not generate routines if there are no products or a response is loading
  if (selectedProducts.size === 0 || isResponseLoading) return;

  setResponseLoading(true);
  chatWindow.innerHTML = "";
  const loadingBubble = signifyResponseLoading();

  try {
    // Starting a routine clears old follow-up history and begins a fresh prompt
    conversationMessages = await createConversationPrompt();

    // Turn the selected product names into one string for the user prompt
    const selectedProductNames = Array.from(selectedProducts.values())
      .map((product) => product.name)
      .join(", ");
    const userPrompt =
      `Build a personalized L'Oréal beauty routine using these selected products: ${selectedProductNames}. ` +
      "Explain the order of use and give concise, practical product instructions.";

    conversationMessages.push({ role: "user", content: userPrompt });
    const reply = await sendToCloudflareWorker(conversationMessages);
    setChatBubbleText(loadingBubble, "assistant", reply);
    conversationMessages.push({ role: "assistant", content: reply });
  } catch (error) {
    setChatBubbleText(loadingBubble, "assistant", "Unable to generate a routine right now. Please try again.");
    console.error(error);
  } finally {
    setResponseLoading(false);
  }
}

// Send follow-up questions with the saved conversation history
async function submitChatMessage(e) {
  // Prevent page from reloading
  e.preventDefault();

  // Trim user input and do not send empty/whitespace only input
  const message = userInput.value.trim();
  if (!message || isResponseLoading) {
    updateSendButton();
    return;
  }
  setResponseLoading(true);

  // Clear user input field
  userInput.value = "";

  // Remove default message
  if (chatWindow.textContent.trim() === "Your selected product routine will show here!") chatWindow.innerHTML = "";

  // Add user's input to chat area
  addChatBubble("user", message);

  // Update conversation history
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

  // Add chatbot response to chat area
  const loadingBubble = signifyResponseLoading();
  try {
    const reply = await sendToCloudflareWorker(conversationMessages);
    setChatBubbleText(loadingBubble, "assistant", reply);
    conversationMessages.push({ role: "assistant", content: reply });
  } catch (error) {
    setChatBubbleText(loadingBubble, "assistant", "Unable to answer that question right now. Please try again.");
    console.error(error);
  } finally {
    setResponseLoading(false);
  }
}

// Show the loading gif inside an assistant bubble while waiting
function signifyResponseLoading() {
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

// Create a product-only system prompt with selected and catalog context
async function createConversationPrompt() {
  // Reload the catalog if needed so the prompt can include product details
  allProducts = await getProducts();

  // Send only the product fields the user can see to the chatbot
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

// Send the full conversation array to the secure Cloudflare Worker
async function sendToCloudflareWorker(conversationMessages) {
  // Call the worker with the messages array, not a separate prompt field
  const response = await fetch(
    "https://loreal-chatbot-api.ducreay.workers.dev",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: conversationMessages,
      }),
    },
  );

  // Check for response
  if (!response.ok) throw new Error("The routine assistant could not be reached.");

  // Check if response was valid
  const data = await response.json();
  if (!data.choices || !data.choices[0] || !data.choices[0].message) throw new Error("The routine assistant returned an invalid response.");
  
  // Return chatbot message
  return data.choices[0].message.content;;
}

// Set plain text for user bubbles and parsed bold text for AI bubbles
function setChatBubbleText(bubble, role, text) {
  if (role === "assistant") {
    // Loading bubbles use flex layout; normal messages need regular block text flow
    bubble.classList.remove("loading-bubble");
    bubble.replaceChildren(...formatBoldMarkdown(text));
  } else {
    bubble.textContent = text;
  }
}

// Add a rounded chat bubble and keep it aligned by message role
function addChatBubble(role, text) {
  const bubble = document.createElement("div");
  bubble.className = `chat-bubble ${role === "user" ? "user-bubble" : "assistant-bubble"}`;
  setChatBubbleText(bubble, role, text);
  chatWindow.appendChild(bubble);
  chatWindow.scrollTop = chatWindow.scrollHeight;
  return bubble;
}
// ------------------------------------------------------------------------------------------------

// Modal Management
// ------------------------------------------------------------------------------------------------
// Fill and open the modal with the product's full information
function showProductModal(product, trigger) {
  // Clear modal's inner html
  modalProductDetails.innerHTML = "";

  // Set image
  const image = document.createElement("img");
  image.className = "modal-product-image";
  image.src = product.image;
  image.alt = product.name;

  // Set name
  const name = document.createElement("h2");
  name.id = "modalProductName";
  name.textContent = product.name;

  // Set brand
  const brand = document.createElement("p");
  brand.textContent = product.brand;

  // Set category
  const category = document.createElement("p");
  category.textContent = product.category;

  // Set description
  const description = document.createElement("p");
  description.textContent = product.description;

  // Display modal
  modalProductDetails.append(image, name, brand, category, description);
  modalTrigger = trigger;
  productModal.classList.add("is-open");
  productModal.setAttribute("aria-hidden", "false");
  closeProductModalButton.focus();
}

// Close the modal and return focus to the selected product entry
function hideProductModal() {
  productModal.classList.remove("is-open");
  productModal.setAttribute("aria-hidden", "true");
  if (modalTrigger && modalTrigger.isConnected) modalTrigger.focus();
  modalTrigger = null;
}

// Close the modal with its X button or by clicking outside its content
function clickCloseProductModal(e) {
  if (e.target === productModal) hideProductModal();
}

// Let keyboard users close the modal with Escape
function keydownCloseProductModal(e) {
  if (e.key === "Escape" && productModal.classList.contains("is-open")) hideProductModal();
}
// -----------------------------------------------------------------------------------------------

// Miscellaneous / Helper Functions
// ------------------------------------------------------------------------------------------------
// Convert chatbot bold markdown into safe text and strong elements
function formatBoldMarkdown(text) {
  // Create needed variable(s)
  const elements = [];
  const responseText = String(text);
  let startIndex = 0;

  // Parse for bold markdown
  while (startIndex < responseText.length) {
    const openingIndex = responseText.indexOf("**", startIndex);
    if (openingIndex === -1) {
      elements.push(document.createTextNode(responseText.slice(startIndex)));
      break;
    }

    if (openingIndex > startIndex) elements.push(document.createTextNode(responseText.slice(startIndex, openingIndex)));

    const closingIndex = responseText.indexOf("**", openingIndex + 2);
    if (closingIndex === -1) {
      elements.push(document.createTextNode(responseText.slice(openingIndex)));
      break;
    }

    const strong = document.createElement("strong");
    strong.textContent = responseText.slice(openingIndex + 2, closingIndex);
    elements.push(strong);
    startIndex = closingIndex + 2;
  }

  // Return HTML displayable text
  return elements;
}

// Escapes HTML characters
function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
// ------------------------------------------------------------------------------------------------

// Error Handling
// ------------------------------------------------------------------------------------------------
// Restore selected products as soon as the catalog is available
getProducts().catch((error) => {
  console.error("Unable to restore saved product selections.", error);
});
// ------------------------------------------------------------------------------------------------