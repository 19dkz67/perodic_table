// Global Application State
const state = {
  selectedElement: null,
  activeCategory: null,
  searchQuery: "",
  temperature: 298, // default room temp in K
  compareList: [], // max 2 elements
  quiz: {
    active: false,
    currentQuestionIndex: 0,
    questions: [],
    score: 0,
    totalQuestions: 5,
    userAnswered: false
  },
  // Study Center state
  studyCenter: {
    active: false,
    activeTab: "flashcards", // "flashcards" or "quiz"
    deckFilter: "all",
    studyDeck: [],
    currentCardIndex: 0,
    cardFlipped: false,
    knownList: JSON.parse(localStorage.getItem("periodic_known_list") || "[]"),
    reviewList: JSON.parse(localStorage.getItem("periodic_review_list") || "[]"),
    quiz: {
      active: false,
      length: 5, // 5, 10, 25, "endless"
      formats: [],
      topics: [],
      questions: [],
      currentIndex: 0,
      score: 0,
      userAnswered: false
    }
  }
};

// Initialize Application on DOM Load
document.addEventListener("DOMContentLoaded", () => {
  initGrid();
  setupEventListeners();
  updateTemperatureDisplay(state.temperature);
  updateCompareDock();
  initStudyCenter();
});

// 1. Grid Initialization
function initGrid() {
  const table = document.getElementById("periodic-table");
  if (!table) return;
  table.innerHTML = "";

  // Render Group Label Headers (1-18) at Row 1, Col 2-19
  for (let col = 1; col <= 18; col++) {
    const label = document.createElement("div");
    label.className = "grid-label group-label-row";
    label.style.gridRow = "1";
    label.style.gridColumn = `${col + 1}`;
    label.textContent = col;
    table.appendChild(label);
  }

  // Render Period Label Headers (1-7) at Row 2-8, Col 1
  for (let row = 1; row <= 7; row++) {
    const label = document.createElement("div");
    label.className = "grid-label";
    label.style.gridRow = `${row + 1}`;
    label.style.gridColumn = "1";
    label.textContent = row;
    table.appendChild(label);
  }

  // Render Lanthanoids Placeholder at Row 7, Col 4 (shifted 6,3)
  const lanPlaceholder = document.createElement("div");
  lanPlaceholder.className = "lanthanoids-placeholder";
  lanPlaceholder.style.gridRow = "7";
  lanPlaceholder.style.gridColumn = "4";
  lanPlaceholder.innerHTML = "57-71<br><span>La-Lu</span>";
  lanPlaceholder.addEventListener("click", () => highlightCategory("lanthanide"));
  table.appendChild(lanPlaceholder);

  // Render Actinoids Placeholder at Row 8, Col 4 (shifted 7,3)
  const actPlaceholder = document.createElement("div");
  actPlaceholder.className = "actinoids-placeholder";
  actPlaceholder.style.gridRow = "8";
  actPlaceholder.style.gridColumn = "4";
  actPlaceholder.innerHTML = "89-103<br><span>Ac-Lr</span>";
  actPlaceholder.addEventListener("click", () => highlightCategory("actinide"));
  table.appendChild(actPlaceholder);

  // Render Row Spacer at Row 9, Column span 1-19
  const spacer = document.createElement("div");
  spacer.className = "grid-row-spacer";
  spacer.style.gridRow = "9";
  spacer.style.gridColumn = "1 / span 19";
  table.appendChild(spacer);

  // Render Element Cards
  ELEMENTS.forEach(el => {
    const card = document.createElement("div");
    card.className = "element-card";
    card.id = `element-${el.symbol}`;
    card.setAttribute("data-number", el.number);
    card.setAttribute("data-symbol", el.symbol.toLowerCase());
    card.setAttribute("data-name", el.name.toLowerCase());
    card.setAttribute("data-category", el.category);

    // Grid Coordinates Math
    let gridRow = el.row + 1;
    if (el.row === 9) gridRow = 10;  // Lanthanides at Row 10 in CSS grid
    if (el.row === 10) gridRow = 11; // Actinides at Row 11 in CSS grid
    
    card.style.gridRow = `${gridRow}`;
    card.style.gridColumn = `${el.col + 1}`;

    // Card Content HTML
    card.innerHTML = `
      <div class="compare-checkbox-wrapper">
        <input type="checkbox" class="compare-checkbox" data-symbol="${el.symbol}" id="check-${el.symbol}">
      </div>
      <div class="atomic-num">${el.number}</div>
      <div class="symbol">${el.symbol}</div>
      <div class="name">${el.name}</div>
      <div class="mass">${parseFloat(el.mass).toFixed(2)}</div>
    `;

    // Add Event Listeners to Card
    card.addEventListener("click", (e) => {
      // Prevent card details loading if checkbox was clicked
      if (e.target.classList.contains("compare-checkbox")) return;
      selectElement(el);
    });

    const checkbox = card.querySelector(".compare-checkbox");
    checkbox.addEventListener("change", (e) => {
      toggleCompare(el.symbol, e.target.checked);
    });

    table.appendChild(card);
  });

  // Run initial state calculator for room temp (298K)
  updateStatesForTemperature(state.temperature);
}

// 2. Event Listeners Setup
function setupEventListeners() {
  // Search Input
  const searchInput = document.getElementById("element-search");
  searchInput.addEventListener("input", (e) => {
    state.searchQuery = e.target.value.toLowerCase().trim();
    filterElementsBySearch();
  });

  // Category Badges
  const badges = document.querySelectorAll(".filter-badge");
  badges.forEach(badge => {
    badge.addEventListener("click", () => {
      const category = badge.getAttribute("data-category");
      if (state.activeCategory === category) {
        clearCategoryHighlight();
      } else {
        highlightCategory(category);
      }
    });
  });

  // Temperature Slider
  const tempSlider = document.getElementById("temp-slider");
  tempSlider.addEventListener("input", (e) => {
    state.temperature = parseInt(e.target.value);
    updateTemperatureDisplay(state.temperature);
    updateStatesForTemperature(state.temperature);
  });

  // Temperature Presets
  const presets = document.querySelectorAll(".temp-preset-btn");
  presets.forEach(preset => {
    preset.addEventListener("click", () => {
      const temp = parseInt(preset.getAttribute("data-temp"));
      tempSlider.value = temp;
      state.temperature = temp;
      updateTemperatureDisplay(temp);
      updateStatesForTemperature(temp);
    });
  });

  // Close Drawer
  document.getElementById("close-drawer-btn").addEventListener("click", closeDrawer);

  // Compare Action Buttons
  document.getElementById("compare-action-btn").addEventListener("click", openCompareModal);
  document.getElementById("compare-clear-btn").addEventListener("click", clearCompare);
  document.getElementById("close-compare-modal-btn").addEventListener("click", closeCompareModal);

  // Quick Quiz Trigger Button
  document.getElementById("start-quiz-btn").addEventListener("click", startQuiz);

  // Reset Filters Button
  document.getElementById("reset-filters-btn").addEventListener("click", resetAllFilters);

  // Study Center Button Toggles
  document.getElementById("open-study-center-btn").addEventListener("click", () => toggleStudyCenter(true));
  document.getElementById("close-study-center-btn").addEventListener("click", () => toggleStudyCenter(false));
  document.getElementById("close-study-center-btn").style.cursor = "pointer";

  // Tab Switchers
  document.getElementById("nav-flashcards-btn").addEventListener("click", () => switchStudyTab("flashcards"));
  document.getElementById("nav-quiz-btn").addEventListener("click", () => switchStudyTab("quiz"));

  // Flashcards Filtering and Interaction
  document.getElementById("flashcard-deck-filter").addEventListener("change", (e) => {
    state.studyCenter.deckFilter = e.target.value;
    loadFlashcardDeck();
  });

  document.getElementById("study-flashcard").addEventListener("click", flipFlashcard);

  document.getElementById("deck-prev-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    navigateDeck(-1);
  });
  document.getElementById("deck-next-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    navigateDeck(1);
  });

  document.getElementById("flag-review-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    markCardStatus("review");
  });
  document.getElementById("flag-known-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    markCardStatus("known");
  });

  // Start Custom Quiz
  document.getElementById("start-custom-quiz-btn").addEventListener("click", startCustomQuiz);
}

// 3. Search Handler
function filterElementsBySearch() {
  const table = document.getElementById("periodic-table");
  const cards = document.querySelectorAll(".element-card");

  if (state.searchQuery === "") {
    table.classList.remove("searching");
    cards.forEach(card => card.classList.remove("match"));
    return;
  }

  table.classList.add("searching");
  cards.forEach(card => {
    const number = card.getAttribute("data-number");
    const symbol = card.getAttribute("data-symbol");
    const name = card.getAttribute("data-name");

    const matches = 
      number === state.searchQuery ||
      symbol.includes(state.searchQuery) ||
      name.includes(state.searchQuery);

    if (matches) {
      card.classList.add("match");
    } else {
      card.classList.remove("match");
    }
  });
}

// 4. Category Highlighting Handler
function highlightCategory(category) {
  state.activeCategory = category;
  
  // Highlight Badge
  const badges = document.querySelectorAll(".filter-badge");
  badges.forEach(b => {
    if (b.getAttribute("data-category") === category) {
      b.classList.add("active");
    } else {
      b.classList.remove("active");
    }
  });

  // Highlight Cards
  const table = document.getElementById("periodic-table");
  const cards = document.querySelectorAll(".element-card");
  
  table.classList.add("highlighting");
  cards.forEach(card => {
    if (card.getAttribute("data-category") === category) {
      card.classList.add("highlight");
    } else {
      card.classList.remove("highlight");
    }
  });
}

function clearCategoryHighlight() {
  state.activeCategory = null;
  
  // Reset badges
  const badges = document.querySelectorAll(".filter-badge");
  badges.forEach(b => b.classList.remove("active"));

  // Reset cards
  const table = document.getElementById("periodic-table");
  const cards = document.querySelectorAll(".element-card");
  
  table.classList.remove("highlighting");
  cards.forEach(card => card.classList.remove("highlight"));
}

// 5. Temperature State Calculator
function updateTemperatureDisplay(temp) {
  const display = document.getElementById("temp-display");
  const celsius = (temp - 273.15).toFixed(0);
  const fahrenheit = ((celsius * 9/5) + 32).toFixed(0);
  
  display.textContent = `${temp} K / ${celsius} °C / ${fahrenheit} °F`;
}

function updateStatesForTemperature(temp) {
  const cards = document.querySelectorAll(".element-card");
  cards.forEach(card => {
    const symbol = card.getAttribute("data-symbol").toUpperCase();
    const el = ELEMENTS.find(e => e.symbol === symbol);
    if (!el) return;

    // Remove old state classes
    card.classList.remove("solid-state", "liquid-state", "gas-state", "synthetic-state");

    let currentState = "solid";

    if (el.state === "synthetic") {
      currentState = "synthetic";
    } else if (el.melting_point !== null && temp < el.melting_point) {
      currentState = "solid";
    } else if (el.melting_point !== null && el.boiling_point !== null && temp >= el.melting_point && temp < el.boiling_point) {
      currentState = "liquid";
    } else if (el.boiling_point !== null && temp >= el.boiling_point) {
      currentState = "gas";
    } else {
      // Fallback
      currentState = el.state;
    }

    card.classList.add(`${currentState}-state`);
  });
}

// 6. Selected Element Details (Side Drawer)
function selectElement(el) {
  state.selectedElement = el;

  // Add selection border highlights
  document.querySelectorAll(".element-card").forEach(c => c.classList.remove("selected"));
  const card = document.getElementById(`element-${el.symbol}`);
  if (card) card.classList.add("selected");

  // Populate drawer
  const content = document.getElementById("drawer-content");
  
  // Format stats nicely
  const meltText = el.melting_point ? `${el.melting_point} K (${(el.melting_point - 273.15).toFixed(1)} °C)` : "Unknown";
  const boilText = el.boiling_point ? `${el.boiling_point} K (${(el.boiling_point - 273.15).toFixed(1)} °C)` : "Unknown";
  const densityText = el.density ? `${el.density} g/cm³` : "Unknown";
  const electroText = el.electronegativity ? `${el.electronegativity}` : "None";

  // Category display styling
  const catNameFormatted = el.category.replace("-", " ");
  
  content.innerHTML = `
    <div class="element-detail-hero fade-in">
      <div class="hero-symbol-card" data-category="${el.category}" style="border-top: 5px solid var(--color-${el.category})">
        <span class="hero-number">${el.number}</span>
        <span class="hero-symbol">${el.symbol}</span>
        <span class="hero-mass">${parseFloat(el.mass).toFixed(3)}</span>
      </div>
      <div class="hero-text-info">
        <div class="hero-name">${el.name}</div>
        <div class="hero-category" style="background-color: var(--color-${el.category})">${catNameFormatted}</div>
      </div>
    </div>

    <!-- Bohr Model Section -->
    <div class="bohr-section fade-in" style="animation-delay: 0.1s">
      <div class="detail-section-title">Atomic Bohr Orbit Structure</div>
      <div class="bohr-visualizer">
        <div class="bohr-svg-container" id="bohr-container"></div>
        <div class="bohr-shell-labels">
          Shells: ${el.shells.map(s => `<span class="bohr-shell-badge">${s}</span>`).join("")}
        </div>
      </div>
    </div>

    <!-- Descriptive text -->
    <div class="descr-section fade-in" style="animation-delay: 0.2s">
      <div class="detail-section-title">Summary & Explanation</div>
      <p class="detail-description">${el.summary}</p>
    </div>

    <!-- Stats Matrix -->
    <div class="stats-section fade-in" style="animation-delay: 0.3s">
      <div class="detail-section-title">Chemical & Physical Properties</div>
      <div class="detail-stats-grid">
        <div class="stat-item">
          <div class="stat-label">Melting Point</div>
          <div class="stat-value">${meltText}</div>
        </div>
        <div class="stat-item">
          <div class="stat-label">Boiling Point</div>
          <div class="stat-value">${boilText}</div>
        </div>
        <div class="stat-item">
          <div class="stat-label">Density</div>
          <div class="stat-value">${densityText}</div>
        </div>
        <div class="stat-item">
          <div class="stat-label">Electronegativity</div>
          <div class="stat-value">${electroText}</div>
        </div>
        <div class="stat-item">
          <div class="stat-label">Electron Config.</div>
          <div class="stat-value">${el.configuration}</div>
        </div>
        <div class="stat-item">
          <div class="stat-label">Discovery / Year</div>
          <div class="stat-value">${el.discoverer} (${el.year})</div>
        </div>
      </div>
    </div>

    <!-- Did You Know / Trivia -->
    <div class="trivia-section fade-in" style="animation-delay: 0.4s">
      <div class="detail-section-title">Did You Know?</div>
      <div class="detail-trivia">
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <p>${el.trivia}</p>
      </div>
    </div>
  `;

  // Draw Bohr Model SVG
  renderBohrModel(el.shells, el.number);

  // Open Drawer
  const container = document.getElementById("app-container");
  const drawer = document.getElementById("detail-drawer");
  container.classList.add("drawer-open");
  drawer.classList.add("open");
}

function renderBohrModel(shells, protons) {
  const container = document.getElementById("bohr-container");
  if (!container) return;

  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("viewBox", "0 0 200 200");

  // 1. Draw Nucleus (center at 100, 100)
  const nucleus = document.createElementNS(svgNS, "circle");
  nucleus.setAttribute("cx", "100");
  nucleus.setAttribute("cy", "100");
  nucleus.setAttribute("r", "12");
  nucleus.setAttribute("class", "bohr-nucleus");
  svg.appendChild(nucleus);

  // Protons text inside nucleus
  const text = document.createElementNS(svgNS, "text");
  text.setAttribute("x", "100");
  text.setAttribute("y", "104");
  text.setAttribute("text-anchor", "middle");
  text.setAttribute("fill", "#fff");
  text.setAttribute("font-size", "9px");
  text.setAttribute("font-family", "Space Grotesk");
  text.setAttribute("font-weight", "bold");
  text.textContent = `${protons}+`;
  svg.appendChild(text);

  // 2. Draw Shell Orbits & Electron Dots
  const maxShells = shells.length;
  // Dynamic scale factor based on number of shells so everything fits
  const scale = maxShells > 4 ? (80 / maxShells) : 20;

  shells.forEach((electronsCount, index) => {
    const shellNum = index + 1;
    const r = 18 + shellNum * scale;

    // Create container group for this orbit to spin it
    const orbitGroup = document.createElementNS(svgNS, "g");
    orbitGroup.setAttribute("class", "bohr-orbit-animated");
    // Stagger rotation speeds based on shell index to make it feel natural
    const speed = 25 - shellNum * 3;
    orbitGroup.style.animationDuration = `${speed}s`;

    // The orbit circle line
    const orbitLine = document.createElementNS(svgNS, "circle");
    orbitLine.setAttribute("cx", "100");
    orbitLine.setAttribute("cy", "100");
    orbitLine.setAttribute("r", `${r}`);
    orbitLine.setAttribute("class", "bohr-orbit-line");
    orbitGroup.appendChild(orbitLine);

    // Place electrons on the orbit circle
    for (let i = 0; i < electronsCount; i++) {
      const angle = (i * 2 * Math.PI) / electronsCount;
      const ex = 100 + r * Math.cos(angle);
      const ey = 100 + r * Math.sin(angle);

      const electron = document.createElementNS(svgNS, "circle");
      electron.setAttribute("cx", `${ex}`);
      electron.setAttribute("cy", `${ey}`);
      electron.setAttribute("r", "3.5");
      electron.setAttribute("class", "bohr-electron");
      orbitGroup.appendChild(electron);
    }

    svg.appendChild(orbitGroup);
  });

  container.appendChild(svg);
}

function closeDrawer() {
  const container = document.getElementById("app-container");
  const drawer = document.getElementById("detail-drawer");
  container.classList.remove("drawer-open");
  drawer.classList.remove("open");

  // Remove element active highlight
  document.querySelectorAll(".element-card").forEach(c => c.classList.remove("selected"));
  state.selectedElement = null;
}

// 7. Comparison Logic
function toggleCompare(symbol, checked) {
  if (checked) {
    if (state.compareList.length >= 2) {
      // Uncheck oldest item
      const oldestSymbol = state.compareList.shift();
      const oldestCheckbox = document.getElementById(`check-${oldestSymbol}`);
      if (oldestCheckbox) oldestCheckbox.checked = false;
      const oldestCardCheckboxWrapper = document.querySelector(`#element-${oldestSymbol} .compare-checkbox-wrapper`);
      if (oldestCardCheckboxWrapper) oldestCardCheckboxWrapper.classList.remove("visible");
    }
    state.compareList.push(symbol);
    // Keep checkbox visible on card
    document.querySelector(`#element-${symbol} .compare-checkbox-wrapper`).classList.add("visible");
  } else {
    state.compareList = state.compareList.filter(s => s !== symbol);
    document.querySelector(`#element-${symbol} .compare-checkbox-wrapper`).classList.remove("visible");
  }

  updateCompareDock();
}

function updateCompareDock() {
  const dock = document.getElementById("compare-dock");
  const list = document.getElementById("compare-items-list");
  const actionBtn = document.getElementById("compare-action-btn");

  if (state.compareList.length === 0) {
    dock.classList.remove("visible");
    return;
  }

  // Populate comparison chip lists
  list.innerHTML = "";
  state.compareList.forEach(symbol => {
    const el = ELEMENTS.find(e => e.symbol === symbol);
    if (!el) return;

    const chip = document.createElement("div");
    chip.className = "compare-chip";
    chip.innerHTML = `
      <span>${el.symbol}</span>
      <button class="remove-compare-item" data-symbol="${el.symbol}">&times;</button>
    `;
    
    chip.querySelector(".remove-compare-item").addEventListener("click", () => {
      const checkbox = document.getElementById(`check-${symbol}`);
      if (checkbox) checkbox.checked = false;
      toggleCompare(symbol, false);
    });

    list.appendChild(chip);
  });

  // Enable action button if exactly 2 elements
  if (state.compareList.length === 2) {
    actionBtn.removeAttribute("disabled");
    dock.classList.add("visible");
  } else {
    actionBtn.setAttribute("disabled", "true");
    dock.classList.add("visible");
  }
}

function clearCompare() {
  state.compareList.forEach(symbol => {
    const checkbox = document.getElementById(`check-${symbol}`);
    if (checkbox) checkbox.checked = false;
    const wrapper = document.querySelector(`#element-${symbol} .compare-checkbox-wrapper`);
    if (wrapper) wrapper.classList.remove("visible");
  });
  state.compareList = [];
  updateCompareDock();
}

function openCompareModal() {
  if (state.compareList.length !== 2) return;
  
  const el1 = ELEMENTS.find(e => e.symbol === state.compareList[0]);
  const el2 = ELEMENTS.find(e => e.symbol === state.compareList[1]);
  if (!el1 || !el2) return;

  const content = document.getElementById("compare-modal-content");
  
  // Format comparative statistics
  const formatVal = (val, unit = "") => val !== null ? `${val} ${unit}` : "Unknown";
  
  // Helper to highlight differences
  const getDiffClasses = (val1, val2) => {
    if (val1 === null || val2 === null) return ["", ""];
    if (typeof val1 === "number" && typeof val2 === "number") {
      return val1 > val2 ? ["diff-better", ""] : (val2 > val1 ? ["", "diff-better"] : ["", ""]);
    }
    return ["", ""];
  };

  const electroDiff = getDiffClasses(el1.electronegativity, el2.electronegativity);
  const meltDiff = getDiffClasses(el1.melting_point, el2.melting_point);
  const boilDiff = getDiffClasses(el1.boiling_point, el2.boiling_point);
  const densityDiff = getDiffClasses(el1.density, el2.density);
  const massDiff = getDiffClasses(el1.mass, el2.mass);
  const numDiff = getDiffClasses(el1.number, el2.number);

  content.innerHTML = `
    <!-- ROW 1: Hero Cards -->
    <div class="compare-row-header">Element</div>
    <div class="compare-cell header-cell" style="border-top: 5px solid var(--color-${el1.category})">
      <div class="compare-symbol">${el1.symbol}</div>
      <div class="compare-name">${el1.name}</div>
      <div class="hero-category" style="background-color: var(--color-${el1.category})">${el1.category.replace("-", " ")}</div>
    </div>
    <div class="compare-cell header-cell" style="border-top: 5px solid var(--color-${el2.category})">
      <div class="compare-symbol">${el2.symbol}</div>
      <div class="compare-name">${el2.name}</div>
      <div class="hero-category" style="background-color: var(--color-${el2.category})">${el2.category.replace("-", " ")}</div>
    </div>

    <!-- ROW 2: Atomic Number -->
    <div class="compare-row-header">Atomic Number</div>
    <div class="compare-cell ${numDiff[0]}">${el1.number}</div>
    <div class="compare-cell ${numDiff[1]}">${el2.number}</div>

    <!-- ROW 3: Atomic Mass -->
    <div class="compare-row-header">Atomic Mass</div>
    <div class="compare-cell ${massDiff[0]}">${parseFloat(el1.mass).toFixed(4)} u</div>
    <div class="compare-cell ${massDiff[1]}">${parseFloat(el2.mass).toFixed(4)} u</div>

    <!-- ROW 4: Period & Group -->
    <div class="compare-row-header">Period / Group</div>
    <div class="compare-cell">Period ${el1.period} / Group ${el1.group || 'N/A'}</div>
    <div class="compare-cell">Period ${el2.period} / Group ${el2.group || 'N/A'}</div>

    <!-- ROW 5: State at Room Temp -->
    <div class="compare-row-header">State (at 298K)</div>
    <div class="compare-cell" style="text-transform: capitalize;">${el1.state}</div>
    <div class="compare-cell" style="text-transform: capitalize;">${el2.state}</div>

    <!-- ROW 6: Melting Point -->
    <div class="compare-row-header">Melting Point</div>
    <div class="compare-cell ${meltDiff[0]}">${formatVal(el1.melting_point, "K")}</div>
    <div class="compare-cell ${meltDiff[1]}">${formatVal(el2.melting_point, "K")}</div>

    <!-- ROW 7: Boiling Point -->
    <div class="compare-row-header">Boiling Point</div>
    <div class="compare-cell ${boilDiff[0]}">${formatVal(el1.boiling_point, "K")}</div>
    <div class="compare-cell ${boilDiff[1]}">${formatVal(el2.boiling_point, "K")}</div>

    <!-- ROW 8: Electronegativity -->
    <div class="compare-row-header">Electronegativity</div>
    <div class="compare-cell ${electroDiff[0]}">${formatVal(el1.electronegativity)}</div>
    <div class="compare-cell ${electroDiff[1]}">${formatVal(el2.electronegativity)}</div>

    <!-- ROW 9: Density -->
    <div class="compare-row-header">Density</div>
    <div class="compare-cell ${densityDiff[0]}">${formatVal(el1.density, "g/cm³")}</div>
    <div class="compare-cell ${densityDiff[1]}">${formatVal(el2.density, "g/cm³")}</div>

    <!-- ROW 10: Electron Configuration -->
    <div class="compare-row-header">Electron Config</div>
    <div class="compare-cell">${el1.configuration}</div>
    <div class="compare-cell">${el2.configuration}</div>

    <!-- ROW 11: Discoverer -->
    <div class="compare-row-header">Discoverer (Year)</div>
    <div class="compare-cell">${el1.discoverer} (${el1.year})</div>
    <div class="compare-cell">${el2.discoverer} (${el2.year})</div>
  `;

  document.getElementById("compare-modal").classList.add("open");
}

function closeCompareModal() {
  document.getElementById("compare-modal").classList.remove("open");
}

function closeCompareModalOnOverlay(e) {
  if (e.target.id === "compare-modal") {
    closeCompareModal();
  }
}
document.getElementById("compare-modal").addEventListener("click", closeCompareModalOnOverlay);

// 8. Trivia Quiz Logic
function startQuiz() {
  state.quiz.active = true;
  state.quiz.score = 0;
  state.quiz.currentQuestionIndex = 0;
  state.quiz.questions = generateQuizQuestions();
  
  document.getElementById("quiz-modal").classList.add("open");
  renderQuizQuestion();
}

function generateQuizQuestions() {
  const questions = [];
  const questionTypes = [
    "symbol-to-name",
    "name-to-symbol",
    "number-to-name",
    "category-identification",
    "discoverer-identification"
  ];

  // Pick 5 unique random elements to build questions
  const selectedIndices = new Set();
  while (selectedIndices.size < state.quiz.totalQuestions) {
    const idx = Math.floor(Math.random() * ELEMENTS.length);
    // Make sure the element has a known discoverer if we might use that type
    if (ELEMENTS[idx].discoverer !== "Unknown" && ELEMENTS[idx].discoverer !== "Ancient Egypt") {
      selectedIndices.add(idx);
    }
  }

  const arrayIndices = Array.from(selectedIndices);

  for (let i = 0; i < state.quiz.totalQuestions; i++) {
    const element = ELEMENTS[arrayIndices[i]];
    const type = questionTypes[i % questionTypes.length];
    
    let questionText = "";
    let correctAnswer = "";
    let options = [];

    // Distractors selector helper
    const getDistractors = (field, correctVal, count = 3) => {
      const dists = new Set();
      while (dists.size < count) {
        const rEl = ELEMENTS[Math.floor(Math.random() * ELEMENTS.length)];
        const val = rEl[field];
        if (val && val !== correctVal && val !== "Unknown" && val !== "ancient" && val !== "Antiquity") {
          dists.add(val);
        }
      }
      return Array.from(dists);
    };

    switch (type) {
      case "symbol-to-name":
        questionText = `What is the chemical name for the element with symbol "${element.symbol}"?`;
        correctAnswer = element.name;
        options = [correctAnswer, ...getDistractors("name", correctAnswer)];
        break;
      case "name-to-symbol":
        questionText = `What is the chemical symbol for the element "${element.name}"?`;
        correctAnswer = element.symbol;
        options = [correctAnswer, ...getDistractors("symbol", correctAnswer)];
        break;
      case "number-to-name":
        questionText = `Which element has the atomic number ${element.number}?`;
        correctAnswer = element.name;
        options = [correctAnswer, ...getDistractors("name", correctAnswer)];
        break;
      case "category-identification":
        questionText = `Which chemical category does "${element.name}" belong to?`;
        correctAnswer = element.category.replace("-", " ");
        
        // Custom distractors since there's a finite list of categories
        const categories = ["alkali metal", "alkaline earth metal", "transition metal", "lanthanide", "actinide", "post transition metal", "metalloid", "reactive nonmetal", "noble gas"];
        const filteredCats = categories.filter(c => c !== correctAnswer);
        // Shuffle and take 3
        filteredCats.sort(() => 0.5 - Math.random());
        options = [correctAnswer, ...filteredCats.slice(0, 3)];
        break;
      case "discoverer-identification":
        questionText = `Who is credited with discovering or isolating the element "${element.name}"?`;
        correctAnswer = element.discoverer;
        options = [correctAnswer, ...getDistractors("discoverer", correctAnswer)];
        break;
    }

    // Shuffle options array
    options.sort(() => 0.5 - Math.random());

    questions.push({
      question: questionText,
      options: options,
      answer: correctAnswer,
      elementSymbol: element.symbol
    });
  }

  return questions;
}

function renderQuizQuestion() {
  state.quiz.userAnswered = false;
  const q = state.quiz.questions[state.quiz.currentQuestionIndex];
  const card = document.getElementById("quiz-card");

  card.innerHTML = `
    <div class="quiz-header">
      <h3 style="font-weight: 600;">Question ${state.quiz.currentQuestionIndex + 1} of ${state.quiz.totalQuestions}</h3>
      <div class="quiz-score-badge">Score: ${state.quiz.score}/${state.quiz.totalQuestions}</div>
    </div>
    <div class="quiz-question">${q.question}</div>
    <div class="quiz-options-list">
      ${q.options.map((opt, i) => `
        <button class="quiz-option-btn" onclick="submitQuizAnswer('${opt.replace(/'/g, "\\'")}', this)">${opt}</button>
      `).join("")}
    </div>
    <div class="quiz-feedback" id="quiz-feedback"></div>
    <div style="display: flex; justify-content: flex-end; margin-top: 10px;">
      <button id="quiz-next-btn" class="btn btn-primary" style="display: none;">Next Question</button>
      <button id="quiz-exit-btn" class="btn" style="padding: 6px 12px; font-size: 0.85rem; margin-right: auto;">Exit Quiz</button>
    </div>
  `;

  document.getElementById("quiz-exit-btn").addEventListener("click", closeQuiz);
}

// Exposed to window for onclick triggers in template literals safely
window.submitQuizAnswer = function(selectedAnswer, buttonEl) {
  if (state.quiz.userAnswered) return;
  state.quiz.userAnswered = true;

  const q = state.quiz.questions[state.quiz.currentQuestionIndex];
  const feedback = document.getElementById("quiz-feedback");
  const nextBtn = document.getElementById("quiz-next-btn");

  // Disable hover effect class and select buttons
  const buttons = document.querySelectorAll(".quiz-option-btn");
  
  if (selectedAnswer === q.answer) {
    buttonEl.classList.add("correct");
    feedback.textContent = "Correct! Well done.";
    feedback.className = "quiz-feedback success";
    state.quiz.score++;
  } else {
    buttonEl.classList.add("incorrect");
    // highlight correct answer button
    buttons.forEach(btn => {
      if (btn.textContent === q.answer) {
        btn.classList.add("correct");
      }
    });
    feedback.textContent = `Incorrect. The correct answer was "${q.answer}".`;
    feedback.className = "quiz-feedback error";
  }

  // Update header score badge dynamically
  document.querySelector(".quiz-score-badge").textContent = `Score: ${state.quiz.score}/${state.quiz.totalQuestions}`;

  // Show Next/Results button
  nextBtn.style.display = "block";
  if (state.quiz.currentQuestionIndex === state.quiz.totalQuestions - 1) {
    nextBtn.textContent = "View Results";
  }

  nextBtn.addEventListener("click", advanceQuiz);
};

function advanceQuiz() {
  if (state.quiz.currentQuestionIndex < state.quiz.totalQuestions - 1) {
    state.quiz.currentQuestionIndex++;
    renderQuizQuestion();
  } else {
    renderQuizResults();
  }
}

function renderQuizResults() {
  const card = document.getElementById("quiz-card");
  const scorePercent = (state.quiz.score / state.quiz.totalQuestions) * 100;
  
  let congratMessage = "Keep studying! Chemistry takes time.";
  if (scorePercent === 100) congratMessage = "Perfect score! You are a master chemist!";
  else if (scorePercent >= 80) congratMessage = "Great job! Excellent elemental knowledge.";
  else if (scorePercent >= 50) congratMessage = "Good effort! Try again to boost your score.";

  card.innerHTML = `
    <div class="quiz-header" style="justify-content: center; border: none; padding: 0;">
      <h2 style="font-weight: 700; font-size: 1.5rem;">Quiz Results</h2>
    </div>
    
    <div class="quiz-results-container fade-in">
      <div class="quiz-results-score">${state.quiz.score} / ${state.quiz.totalQuestions}</div>
      <p style="font-weight: 500; font-size: 1.1rem; color: var(--text-primary);">${scorePercent}% Score</p>
      <p style="color: var(--text-secondary); max-width: 320px; line-height: 1.5;">${congratMessage}</p>
    </div>

    <div style="display: flex; gap: 12px; justify-content: center; margin-top: 20px; border-top: 1px solid var(--border-color); padding-top: 20px;">
      <button id="quiz-retry-btn" class="btn btn-primary">Try Again</button>
      <button id="quiz-finish-btn" class="btn">Close</button>
    </div>
  `;

  document.getElementById("quiz-retry-btn").addEventListener("click", startQuiz);
  document.getElementById("quiz-finish-btn").addEventListener("click", closeQuiz);
}

function closeQuiz() {
  state.quiz.active = false;
  document.getElementById("quiz-modal").classList.remove("open");
}

function closeQuizOnOverlay(e) {
  if (e.target.id === "quiz-modal") {
    closeQuiz();
  }
}
document.getElementById("quiz-modal").addEventListener("click", closeQuizOnOverlay);

// 9. Reset Filters and Helper Functions
function resetAllFilters() {
  // Clear search input
  const searchInput = document.getElementById("element-search");
  searchInput.value = "";
  state.searchQuery = "";
  
  // Reset category filters
  clearCategoryHighlight();

  // Reset search states
  filterElementsBySearch();

  // Reset slider to room temp (298 K)
  const tempSlider = document.getElementById("temp-slider");
  tempSlider.value = 298;
  state.temperature = 298;
  updateTemperatureDisplay(298);
  updateStatesForTemperature(298);

  // Clear compare checkboxes
  clearCompare();
}

// ==========================================
// 10. Study Center Module
// ==========================================

function initStudyCenter() {
  updateFlagCounters();
  loadFlashcardDeck();
}

function toggleStudyCenter(open) {
  state.studyCenter.active = open;
  const overlay = document.getElementById("study-center-overlay");
  
  if (open) {
    overlay.classList.add("open");
    // Switch to default flashcards
    switchStudyTab("flashcards");
  } else {
    overlay.classList.remove("open");
    // Stop quiz if running
    closeCustomQuiz();
  }
}

function switchStudyTab(tabId) {
  state.studyCenter.activeTab = tabId;
  
  // Update nav class highlights
  document.querySelectorAll(".study-nav-btn").forEach(btn => {
    if (btn.id === `nav-${tabId}-btn`) {
      btn.classList.add("active");
    } else {
      btn.classList.remove("active");
    }
  });

  // Toggle active views
  document.querySelectorAll(".study-tab-content").forEach(tab => {
    if (tab.id === `tab-${tabId}`) {
      tab.classList.add("active");
    } else {
      tab.classList.remove("active");
    }
  });

  if (tabId === "flashcards") {
    loadFlashcardDeck();
  }
}

// Flashcard Deck Management
function loadFlashcardDeck() {
  const filter = state.studyCenter.deckFilter;
  let deck = [];

  if (filter === "all") {
    deck = [...ELEMENTS];
  } else if (filter === "needs-review") {
    deck = ELEMENTS.filter(e => state.studyCenter.reviewList.includes(e.symbol));
  } else {
    deck = ELEMENTS.filter(e => e.category === filter);
  }

  // Shuffle the cards to study effectively
  deck.sort(() => 0.5 - Math.random());
  
  state.studyCenter.studyDeck = deck;
  state.studyCenter.currentCardIndex = 0;
  
  renderFlashcard();
}

function renderFlashcard() {
  const deck = state.studyCenter.studyDeck;
  const index = state.studyCenter.currentCardIndex;
  
  const frontFace = document.getElementById("flashcard-front-face");
  const backFace = document.getElementById("flashcard-back-face");
  const progressText = document.getElementById("deck-progress-text");
  const card = document.getElementById("study-flashcard");

  // Reset flip status
  card.classList.remove("flipped");
  state.studyCenter.cardFlipped = false;

  if (deck.length === 0) {
    frontFace.innerHTML = `
      <div style="margin: auto; text-align: center; color: var(--text-muted);">
        <p style="font-size: 1.1rem; font-weight: 500; margin-bottom: 8px;">No cards in this deck!</p>
        <p style="font-size: 0.85rem;">Try choosing another category, or mark some elements for review.</p>
      </div>
    `;
    backFace.innerHTML = frontFace.innerHTML;
    progressText.textContent = "0 of 0";
    return;
  }

  const el = deck[index];
  const formattedCat = el.category.replace("-", " ");
  
  progressText.textContent = `${index + 1} of ${deck.length}`;

  // Check if already in lists
  const isKnown = state.studyCenter.knownList.includes(el.symbol);
  const isReview = state.studyCenter.reviewList.includes(el.symbol);

  let statusLabel = "";
  if (isKnown) statusLabel = `<span style="color: var(--color-post-transition-metal); font-size: 0.75rem;">✓ Known</span>`;
  else if (isReview) statusLabel = `<span style="color: var(--color-alkali-metal); font-size: 0.75rem;">⚠ Reviewing</span>`;

  // Render Front Face
  frontFace.innerHTML = `
    <div class="card-front-top">
      <span class="card-num-label">${el.number} ${statusLabel}</span>
      <span class="card-cat-badge" style="background-color: var(--color-${el.category})">${formattedCat}</span>
    </div>
    <div class="card-symbol-center" style="color: var(--color-${el.category})">${el.symbol}</div>
    <div class="card-hint-prompt">
      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
        <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 1121.21 8H18.25" />
      </svg>
      Click to reveal details
    </div>
  `;

  // Render Back Face
  backFace.innerHTML = `
    <div class="card-back-header">
      <span class="card-back-name">${el.name}</span>
      <span class="card-back-symbol">${el.symbol} (${el.number})</span>
    </div>
    <div class="card-back-description">
      <strong>Uses & Context:</strong> ${el.trivia}<br><br>
      <strong>Properties:</strong> ${el.summary}
    </div>
    <div class="card-back-props-row">
      <div class="card-back-prop">
        <div class="card-back-prop-label">Electron Config</div>
        <div class="card-back-prop-val">${el.configuration}</div>
      </div>
      <div class="card-back-prop">
        <div class="card-back-prop-label">Melting Pt</div>
        <div class="card-back-prop-val">${el.melting_point ? el.melting_point + ' K' : 'Unknown'}</div>
      </div>
      <div class="card-back-prop">
        <div class="card-back-prop-label">Boiling Pt</div>
        <div class="card-back-prop-val">${el.boiling_point ? el.boiling_point + ' K' : 'Unknown'}</div>
      </div>
    </div>
  `;
}

function flipFlashcard() {
  if (state.studyCenter.studyDeck.length === 0) return;
  const card = document.getElementById("study-flashcard");
  state.studyCenter.cardFlipped = !state.studyCenter.cardFlipped;
  
  if (state.studyCenter.cardFlipped) {
    card.classList.add("flipped");
  } else {
    card.classList.remove("flipped");
  }
}

function navigateDeck(direction) {
  const deck = state.studyCenter.studyDeck;
  if (deck.length === 0) return;

  let newIndex = state.studyCenter.currentCardIndex + direction;
  
  if (newIndex < 0) newIndex = deck.length - 1;
  if (newIndex >= deck.length) newIndex = 0;

  state.studyCenter.currentCardIndex = newIndex;
  renderFlashcard();
}

function markCardStatus(status) {
  const deck = state.studyCenter.studyDeck;
  const index = state.studyCenter.currentCardIndex;
  if (deck.length === 0) return;

  const symbol = deck[index].symbol;

  if (status === "known") {
    // Add to known, remove from review
    if (!state.studyCenter.knownList.includes(symbol)) {
      state.studyCenter.knownList.push(symbol);
    }
    state.studyCenter.reviewList = state.studyCenter.reviewList.filter(s => s !== symbol);
  } else if (status === "review") {
    // Add to review, remove from known
    if (!state.studyCenter.reviewList.includes(symbol)) {
      state.studyCenter.reviewList.push(symbol);
    }
    state.studyCenter.knownList = state.studyCenter.knownList.filter(s => s !== symbol);
  }

  // Update Storage
  localStorage.setItem("periodic_known_list", JSON.stringify(state.studyCenter.knownList));
  localStorage.setItem("periodic_review_list", JSON.stringify(state.studyCenter.reviewList));

  updateFlagCounters();
  
  // Re-render card to show flag update
  renderFlashcard();

  // Auto advance next card after short timeout
  setTimeout(() => {
    navigateDeck(1);
  }, 300);
}

function updateFlagCounters() {
  document.getElementById("deck-known-count").textContent = state.studyCenter.knownList.length;
  document.getElementById("deck-review-count").textContent = state.studyCenter.reviewList.length;
}


// Custom Practice Quiz Engine
function startCustomQuiz() {
  // Collect options
  const lengthInput = document.querySelector('input[name="quiz-length"]:checked');
  const length = lengthInput.value === "endless" ? "endless" : parseInt(lengthInput.value);

  const formatInputs = document.querySelectorAll('input[name="quiz-format"]:checked');
  const formats = Array.from(formatInputs).map(i => i.value);

  const topicInputs = document.querySelectorAll('input[name="quiz-topic"]:checked');
  const topics = Array.from(topicInputs).map(i => i.value);

  if (formats.length === 0 || topics.length === 0) {
    alert("Please select at least one question format and one study topic!");
    return;
  }

  // Generate Questions
  const questions = generateCustomQuestions(length === "endless" ? 25 : length, formats, topics);
  if (questions.length === 0) {
    alert("Could not generate questions based on selection. Please select broader options.");
    return;
  }

  // Set Quiz State
  state.studyCenter.quiz.active = true;
  state.studyCenter.quiz.length = length;
  state.studyCenter.quiz.formats = formats;
  state.studyCenter.quiz.topics = topics;
  state.studyCenter.quiz.questions = questions;
  state.studyCenter.quiz.currentIndex = 0;
  state.studyCenter.quiz.score = 0;

  // Toggle View Panel
  document.getElementById("quiz-setup-panel").style.display = "none";
  const runPanel = document.getElementById("quiz-run-panel");
  runPanel.style.display = "flex";

  renderCustomQuestion();
}

function generateCustomQuestions(count, formats, topics) {
  const list = [];
  
  // Distractor Helper
  const getCustomDists = (field, correctVal, count = 3) => {
    const dists = new Set();
    while (dists.size < count) {
      const rEl = ELEMENTS[Math.floor(Math.random() * ELEMENTS.length)];
      const val = rEl[field];
      if (val && val !== correctVal && val !== "Unknown" && val !== "ancient" && val !== "Antiquity") {
        dists.add(val);
      }
    }
    return Array.from(dists);
  };

  for (let i = 0; i < count; i++) {
    const el = ELEMENTS[Math.floor(Math.random() * ELEMENTS.length)];
    const topic = topics[Math.floor(Math.random() * topics.length)];
    const format = formats[Math.floor(Math.random() * formats.length)];

    let questionText = "";
    let options = [];
    let answer = "";
    let questionType = "mc"; // mc, tf

    if (topic === "symbols") {
      if (format === "true-false") {
        questionType = "tf";
        const isTrue = Math.random() > 0.5;
        if (isTrue) {
          questionText = `True or False: The chemical symbol for "${el.name}" is "${el.symbol}".`;
          answer = "True";
        } else {
          let wrongSymbol = el.symbol;
          while (wrongSymbol === el.symbol) {
            wrongSymbol = ELEMENTS[Math.floor(Math.random() * ELEMENTS.length)].symbol;
          }
          questionText = `True or False: The chemical symbol for "${el.name}" is "${wrongSymbol}".`;
          answer = "False";
        }
        options = ["True", "False"];
      } else {
        // Multiple choice
        const nameToSymbol = Math.random() > 0.5;
        if (nameToSymbol) {
          questionText = `What is the chemical symbol for the element "${el.name}"?`;
          answer = el.symbol;
          options = [answer, ...getCustomDists("symbol", answer)].sort(() => 0.5 - Math.random());
        } else {
          questionText = `Which element is represented by the chemical symbol "${el.symbol}"?`;
          answer = el.name;
          options = [answer, ...getCustomDists("name", answer)].sort(() => 0.5 - Math.random());
        }
      }
    } 
    else if (topic === "configs") {
      if (format === "true-false") {
        questionType = "tf";
        const isTrue = Math.random() > 0.5;
        if (isTrue) {
          questionText = `True or False: The outer electron configuration of "${el.name}" is "${el.configuration}".`;
          answer = "True";
        } else {
          let wrongConfig = el.configuration;
          while (wrongConfig === el.configuration) {
            wrongConfig = ELEMENTS[Math.floor(Math.random() * ELEMENTS.length)].configuration;
          }
          questionText = `True or False: The outer electron configuration of "${el.name}" is "${wrongConfig}".`;
          answer = "False";
        }
        options = ["True", "False"];
      } else {
        questionText = `Which element has the electron configuration "${el.configuration}"?`;
        answer = el.name;
        options = [answer, ...getCustomDists("name", answer)].sort(() => 0.5 - Math.random());
      }
    }
    else if (topic === "properties") {
      // Choose a physical property
      const props = ["electronegativity", "density", "mass"];
      const p = props[Math.floor(Math.random() * props.length)];

      if (format === "property-comparison") {
        // Compare two elements
        let el2 = el;
        while (el2.number === el.number || el.state === "synthetic" || el2.state === "synthetic" || el[p] === null || el2[p] === null) {
          el2 = ELEMENTS[Math.floor(Math.random() * ELEMENTS.length)];
        }
        
        let label = p === "mass" ? "heavier (greater atomic mass)" : (p === "density" ? "denser" : "more electronegative");
        questionText = `Between "${el.name}" and "${el2.name}", which element is ${label}?`;
        
        const val1 = el[p];
        const val2 = el2[p];
        answer = val1 > val2 ? el.name : el2.name;
        options = [el.name, el2.name].sort(() => 0.5 - Math.random());
      } else if (format === "true-false") {
        questionType = "tf";
        if (el[p] === null) {
          // fall back to mass
          questionText = `True or False: The atomic mass of "${el.name}" is roughly ${parseFloat(el.mass).toFixed(1)} u.`;
          answer = "True";
        } else {
          const isTrue = Math.random() > 0.5;
          if (isTrue) {
            let labelVal = p === "electronegativity" ? el[p] : (p === "mass" ? parseFloat(el.mass).toFixed(2) + ' u' : el[p] + ' g/cm³');
            questionText = `True or False: The estimated ${p} of "${el.name}" is ${labelVal}.`;
            answer = "True";
          } else {
            let fakeVal = el[p] * 1.5;
            let labelVal = p === "electronegativity" ? fakeVal.toFixed(1) : (p === "mass" ? (el.mass * 1.5).toFixed(2) + ' u' : (el.density * 1.5).toFixed(2) + ' g/cm³');
            questionText = `True or False: The estimated ${p} of "${el.name}" is ${labelVal}.`;
            answer = "False";
          }
        }
        options = ["True", "False"];
      } else {
        // Multiple choice electronegativity
        if (el[p] === null) {
          questionText = `What is the atomic mass of "${el.name}"?`;
          answer = parseFloat(el.mass).toFixed(2) + " u";
          options = [answer, ...getCustomDists("mass", el.mass).map(m => parseFloat(m).toFixed(2) + " u")].sort(() => 0.5 - Math.random());
        } else {
          let labelStr = p === "electronegativity" ? "" : (p === "density" ? " g/cm³" : " u");
          questionText = `What is the physical ${p} of the element "${el.name}"?`;
          answer = el[p] + labelStr;
          
          options = [answer];
          while (options.length < 4) {
            const rEl = ELEMENTS[Math.floor(Math.random() * ELEMENTS.length)];
            if (rEl[p] !== null) {
              options.push(rEl[p] + labelStr);
            }
          }
          options = Array.from(new Set(options)).sort(() => 0.5 - Math.random());
          if (options.length < 2) {
            // fallback
            options = [answer, "Unknown", "None", "0"].sort(() => 0.5 - Math.random());
          }
        }
      }
    }
    else if (topic === "history") {
      if (format === "true-false") {
        questionType = "tf";
        const isTrue = Math.random() > 0.5;
        if (isTrue && el.discoverer !== "Unknown") {
          questionText = `True or False: The discovery or isolation of "${el.name}" is credited to "${el.discoverer}".`;
          answer = "True";
        } else {
          let wrongDiscoverer = el.discoverer;
          while (wrongDiscoverer === el.discoverer) {
            wrongDiscoverer = ELEMENTS[Math.floor(Math.random() * ELEMENTS.length)].discoverer;
          }
          questionText = `True or False: The discovery or isolation of "${el.name}" is credited to "${wrongDiscoverer}".`;
          answer = "False";
        }
        options = ["True", "False"];
      } else {
        questionText = `Who is credited with discovering or isolating the element "${el.name}"?`;
        answer = el.discoverer;
        options = [answer, ...getCustomDists("discoverer", answer)].sort(() => 0.5 - Math.random());
      }
    }
    else if (topic === "groups") {
      if (format === "true-false") {
        questionType = "tf";
        const isTrue = Math.random() > 0.5;
        if (isTrue) {
          questionText = `True or False: "${el.name}" is in Period ${el.period} of the periodic table.`;
          answer = "True";
        } else {
          let wrongPeriod = el.period;
          while (wrongPeriod === el.period) {
            wrongPeriod = Math.floor(Math.random() * 7) + 1;
          }
          questionText = `True or False: "${el.name}" is in Period ${wrongPeriod} of the periodic table.`;
          answer = "False";
        }
        options = ["True", "False"];
      } else {
        // Group question
        const isCategory = Math.random() > 0.5;
        if (isCategory) {
          questionText = `Which chemical category/group does "${el.name}" belong to?`;
          answer = el.category.replace("-", " ");
          const categories = ["alkali metal", "alkaline earth metal", "transition metal", "lanthanide", "actinide", "post transition metal", "metalloid", "reactive nonmetal", "noble gas"];
          const filtered = categories.filter(c => c !== answer).sort(() => 0.5 - Math.random());
          options = [answer, ...filtered.slice(0, 3)].sort(() => 0.5 - Math.random());
        } else {
          questionText = `Which element is located in Period ${el.period}, Group ${el.group || 'N/A'}?`;
          answer = el.name;
          options = [answer, ...getCustomDists("name", answer)].sort(() => 0.5 - Math.random());
        }
      }
    }

    list.push({
      question: questionText,
      options: options,
      answer: answer,
      type: questionType,
      elementSymbol: el.symbol
    });
  }

  return list;
}

function renderCustomQuestion() {
  state.studyCenter.quiz.userAnswered = false;
  const runPanel = document.getElementById("quiz-run-panel");
  const quizState = state.studyCenter.quiz;
  const q = quizState.questions[quizState.currentIndex];

  const headerProgress = quizState.length === "endless" 
    ? `Question ${quizState.currentIndex + 1} (Endless Mode)` 
    : `Question ${quizState.currentIndex + 1} of ${quizState.length}`;

  runPanel.innerHTML = `
    <div class="quiz-header">
      <h3 style="font-weight: 600;">${headerProgress}</h3>
      <div class="quiz-score-badge">Score: ${quizState.score}/${quizState.currentIndex}</div>
    </div>
    <div class="quiz-question">${q.question}</div>
    <div class="quiz-options-list">
      ${q.options.map(opt => `
        <button class="quiz-option-btn" onclick="submitCustomAnswer('${opt.replace(/'/g, "\\'")}', this)">${opt}</button>
      `).join("")}
    </div>
    <div class="quiz-feedback-box" id="custom-quiz-feedback"></div>
    <div style="display: flex; justify-content: flex-end; margin-top: 10px;">
      <button id="custom-quiz-next-btn" class="btn btn-primary" style="display: none;">Next Question</button>
      <button id="custom-quiz-exit-btn" class="btn" style="padding: 6px 12px; font-size: 0.85rem; margin-right: auto;">Exit Quiz</button>
    </div>
  `;

  document.getElementById("custom-quiz-exit-btn").addEventListener("click", closeCustomQuiz);
}

window.submitCustomAnswer = function(selectedOption, buttonEl) {
  const quizState = state.studyCenter.quiz;
  if (quizState.userAnswered) return;
  quizState.userAnswered = true;

  const q = quizState.questions[quizState.currentIndex];
  const feedback = document.getElementById("custom-quiz-feedback");
  const nextBtn = document.getElementById("custom-quiz-next-btn");
  const buttons = document.querySelectorAll(".quiz-option-btn");

  if (selectedOption === q.answer) {
    buttonEl.classList.add("correct");
    feedback.textContent = "Correct! Great job.";
    feedback.className = "quiz-feedback-box correct";
    quizState.score++;
  } else {
    buttonEl.classList.add("incorrect");
    buttons.forEach(btn => {
      if (btn.textContent === q.answer) {
        btn.classList.add("correct");
      }
    });
    feedback.textContent = `Incorrect. The answer is "${q.answer}".`;
    feedback.className = "quiz-feedback-box incorrect";
  }

  // Update Score Badge
  document.querySelector(".quiz-score-badge").textContent = `Score: ${quizState.score}/${quizState.currentIndex + 1}`;

  nextBtn.style.display = "block";
  if (quizState.length !== "endless" && quizState.currentIndex === quizState.length - 1) {
    nextBtn.textContent = "Finish & View Results";
  }

  nextBtn.addEventListener("click", advanceCustomQuiz);
};

function advanceCustomQuiz() {
  const quizState = state.studyCenter.quiz;

  if (quizState.length === "endless") {
    // Endless mode
    quizState.currentIndex++;
    // Add one more question dynamically if we are getting close to the end of array
    if (quizState.currentIndex >= quizState.questions.length - 1) {
      const more = generateCustomQuestions(5, quizState.formats, quizState.topics);
      quizState.questions.push(...more);
    }
    renderCustomQuestion();
  } else if (quizState.currentIndex < quizState.length - 1) {
    quizState.currentIndex++;
    renderCustomQuestion();
  } else {
    renderCustomQuizResults();
  }
}

function renderCustomQuizResults() {
  const runPanel = document.getElementById("quiz-run-panel");
  const quizState = state.studyCenter.quiz;
  const scorePercent = ((quizState.score / quizState.length) * 100).toFixed(0);

  let msg = "Keep studying! Reviewing flashcards will help.";
  if (scorePercent === "100") msg = "Flawless score! You are officially an elemental expert.";
  else if (scorePercent >= 80) msg = "Excellent result! Dynamic chemical mastery.";
  else if (scorePercent >= 50) msg = "Not bad! Retake the quiz or filter cards to review more.";

  runPanel.innerHTML = `
    <div class="quiz-header" style="justify-content: center; border: none; padding: 0;">
      <h2 style="font-weight: 700; font-size: 1.5rem;">Practice Results</h2>
    </div>
    
    <div class="quiz-results-container fade-in">
      <div class="quiz-results-score">${quizState.score} / ${quizState.length}</div>
      <p style="font-weight: 500; font-size: 1.1rem; color: var(--text-primary);">${scorePercent}% Score</p>
      <p style="color: var(--text-secondary); max-width: 320px; line-height: 1.5; margin: 10px 0;">${msg}</p>
    </div>

    <div style="display: flex; gap: 12px; justify-content: center; margin-top: 20px; border-top: 1px solid var(--border-color); padding-top: 20px;">
      <button id="quiz-custom-retry-btn" class="btn btn-primary">Try Again</button>
      <button id="quiz-custom-finish-btn" class="btn">Close</button>
    </div>
  `;

  document.getElementById("quiz-custom-retry-btn").addEventListener("click", () => {
    document.getElementById("quiz-setup-panel").style.display = "flex";
    runPanel.style.display = "none";
  });
  document.getElementById("quiz-custom-finish-btn").addEventListener("click", closeCustomQuiz);
}

function closeCustomQuiz() {
  state.studyCenter.quiz.active = false;
  document.getElementById("quiz-setup-panel").style.display = "flex";
  document.getElementById("quiz-run-panel").style.display = "none";
  // Keep study center open, just reset practice panel
}

