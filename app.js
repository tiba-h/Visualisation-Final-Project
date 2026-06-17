// =====================================================
// 1. CONFIG
// =====================================================

const YEARS = [2015, 2019, 2023, 2025];

const FILES = {
    geoJson: "https://raw.githubusercontent.com/ginseng666/GeoJSON-TopoJSON-Austria/master/2021/simplified-99.5/laender_995_geo.json",
    costsByCity: "data/vis3_data - Wohnkosten nach Hochschulstandort.csv",
    costsByState: "data/vis3_data - Wohnkosten per Bundesland.csv",
    incomeData: "data/vis3_data - Durchschnittliches einkommen.csv",
    wohnartByYear: {
        2015: "data/vis3_data - Wohnart 2015.csv",
        2019: "data/vis3_data - Wohnart 2019.csv",
        2023: "data/vis3_data - Wohnart 2023.csv",
        2025: "data/vis3_data - Wohnart 2025.csv"
    },
    financing: "data/vis3_data - Finanzierung Studium.csv",
    affordabilityByHousing: "data/vis3_data - Wohnkosten Anteil.csv"
};

// Your data uses cities/locations. This maps each location to a Bundesland.
const LOCATION_TO_STATE = {
    "Wien": "Wien",
    "Graz": "Steiermark",
    "Salzburg": "Salzburg",
    "Linz": "Oberösterreich",
    "Innsbruck": "Tirol",
    "Klagenfurt": "Kärnten",
    "Leoben": "Steiermark",
    "Kleinere HS-Standorte": "Kleinere HS-Standorte"
};

const CITY_COORDS = {
    "Wien": [16.3738, 48.2082],
    "Graz": [15.4395, 47.0707],
    "Salzburg": [13.0550, 47.8095],
    "Linz": [14.2858, 48.3069],
    "Innsbruck": [11.4041, 47.2692],
    "Klagenfurt": [14.3050, 46.6365],
    "Leoben": [15.0916, 47.3765]
};

const STATE_NAME_FIXES = {
    "Upper Austria": "Oberösterreich",
    "Lower Austria": "Niederösterreich",
    "Vienna": "Wien",
    "Styria": "Steiermark",
    "Carinthia": "Kärnten",
    "Tyrol": "Tirol",
    "Vorarlberg": "Vorarlberg",
    "Salzburg": "Salzburg",
    "Burgenland": "Burgenland",
    "Oberoesterreich": "Oberösterreich",
    "Niederoesterreich": "Niederösterreich",
    "Kaernten": "Kärnten"
};

const PAGES = [
    {title: "Austria and Student Housing", text: "Text block", render: renderIntroMap, showYear: false},
    {title: "Housing Costs by Bundesland", text: "Text block", render: renderChoroplethPage, showYear: true},
    {title: "Housing Type Detail View", text: "Text block", render: renderMapBarPage, showYear: true},
    { title: "Income Line Chart", text: "Text block", render: () => renderLineChartPage('income'), showYear: false },
    { title: "Housing Line Chart", text: "Text block", render: () => renderLineChartPage('housing'), showYear: false },
    { title: "Income and Housing Combined", text: "Text block", render: () => renderLineChartPage('combined'), showYear: false }
];

// =====================================================
// 2. GLOBAL STATE
// =====================================================

let currentPage = 0;
let selectedYear = 2025;
let selectedLocation = "Wien";
let selectedState = null;
let DATA = {};

const vis = d3.select("#vis");
const tooltip = d3.select("#tooltip");

// =====================================================
// 3. DATA LOADING
// =====================================================

Promise.all([
    d3.json(FILES.geoJson),
    d3.csv(FILES.costsByCity, parseWideYearRow),
    d3.csv(FILES.costsByState, parseWideYearRow),
    d3.csv(FILES.incomeData),
    ...YEARS.map(year => d3.csv(FILES.wohnartByYear[year], row => parseWohnartRow(row, year)))
]).then(([geoJson, costsByCity, costsByState, rawIncomeData,  ...wohnartTables]) => {
    DATA.geoJson = geoJson;
    DATA.costsByCity = costsByCity;
    DATA.costsByState = costsByState;
    DATA.wohnartByYear = Object.fromEntries(YEARS.map((year, i) => [year, wohnartTables[i]]));

    DATA.lineChartData = processLineChartData(rawIncomeData, costsByState);
    initUI();
    renderPage();
}).catch(err => {
    console.error(err);
    vis.html(`<p class="placeholder">Could not load data. Check CSV filenames and run with a local server.</p>`);
});

function parseWideYearRow(row) {
    const location = row[""].trim();
    return {
        location,
        state: LOCATION_TO_STATE[location] ?? location,
        values: Object.fromEntries(YEARS.map(year => [year, +row[year]]))
    };
}

function parseWohnartRow(row, year) {
    const location = row[""].trim();
    return {
        location,
        state: LOCATION_TO_STATE[location] ?? location,
        year,
        wohnheim: +row["Student Residence"],
        einzelhaushalt: +row["One-Person Household"],
        partner: +row["Household with a Partner"],
        wg: +row["Shared Apartment"],
        average: +row["Average Costs"]
    };
}

function processLineChartData(rawIncome, costsByState) {
    // Find the exact row containing average income
    const incomeRow = rawIncome.find(d => d[""].includes("durchschnittl. Einkommen"));

    return YEARS.map(year => {
        // Data is perfectly clean (e.g., "1119"), so we just use '+' to convert to number
        const income = +incomeRow[year];

        // Calculate average housing cost across all valid states for this year
        const validStates = costsByState.filter(d => d.state !== "Kleinere HS-Standorte");
        const avgHousing = d3.mean(validStates, d => d.values[year]);

        return {
            year: year,
            income: income,
            housing: avgHousing
        };
    });
}

// =====================================================
// 4. UI / PAGE NAVIGATION
// =====================================================

function initUI() {
    d3.select("#nextBtn").on("click", () => {
        currentPage = Math.min(currentPage + 1, PAGES.length - 1);
        renderPage();
    });

    d3.select("#backBtn").on("click", () => {
        currentPage = Math.max(currentPage - 1, 0);
        renderPage();
    });

    d3.select("#yearSlider").on("input", event => {
        selectedYear = YEARS[+event.target.value];
        d3.select("#yearLabel").text(selectedYear);
        renderPage();
    });
}

function renderPage() {
    const page = PAGES[currentPage];
    d3.select("#pageTitle").text(page.title);
    d3.select("#pageText").text(page.text);
    d3.select("#pageIndicator").text(`Page ${currentPage + 1} / ${PAGES.length}`);
    d3.select("#backBtn").property("disabled", currentPage === 0);
    d3.select("#nextBtn").property("disabled", currentPage === PAGES.length - 1);
    d3.select("#yearControls").classed("hidden", !page.showYear);
    d3.select("#yearLabel").text(selectedYear);
    d3.select("#yearSlider").property("value", YEARS.indexOf(selectedYear));

    tooltip.classed("hidden", true);
    vis.html("");
    page.render();
}

// =====================================================
// 5. SHARED MAP HELPERS
// =====================================================

function getStateName(feature) {
    const p = feature.properties || {};
    const raw = p.name || p.NAME || p.Name || p.iso || p.Bundesland || p.NAME_1 || p.lau_name || p.name_de;
    return STATE_NAME_FIXES[raw] || raw;
}

function createMapSvg(container, width = 680, height = 520) {
    const svg = container.append("svg")
        .attr("viewBox", `0 0 ${width} ${height}`)
        .attr("width", "100%")
        .attr("height", height);

    const projection = d3.geoMercator().fitSize([width, height], DATA.geoJson);
    const path = d3.geoPath(projection);
    return {svg, projection, path, width, height};
}

function getStateCostMap() {
    // For states with several locations, this averages them. Example: Steiermark = Graz + Leoben.
    const grouped = d3.rollups(
        DATA.costsByState.filter(d => d.state !== "Kleinere HS-Standorte"),
        rows => d3.mean(rows, d => d.values[selectedYear]),
        d => d.state
    );
    return new Map(grouped);
}

function showTooltip(event, html) {
    tooltip
        .html(html)
        .style("left", `${event.clientX + 14}px`)
        .style("top", `${event.clientY + 14}px`)
        .classed("hidden", false);
}

function hideTooltip() {
    tooltip.classed("hidden", true);
}

function drawCities(svg, projection) {
    const cities = DATA.costsByCity.filter(d => CITY_COORDS[d.location]);

    svg.selectAll("circle.city-dot")
        .data(cities)
        .join("circle")
        .attr("class", "city-dot")
        .attr("r", 4.5)
        .attr("cx", d => projection(CITY_COORDS[d.location])[0])
        .attr("cy", d => projection(CITY_COORDS[d.location])[1]);

    svg.selectAll("text.city-label")
        .data(cities)
        .join("text")
        .attr("class", "city-label")
        .attr("x", d => projection(CITY_COORDS[d.location])[0] + 7)
        .attr("y", d => projection(CITY_COORDS[d.location])[1] + 4)
        .text(d => d.location === "Innbruck" ? "Innsbruck" : d.location);
}

// =====================================================
// 6. PAGE 1: INTRO MAP
// =====================================================

function renderIntroMap() {
    const {svg, projection, path} = createMapSvg(vis);

    svg.selectAll("path")
        .data(DATA.geoJson.features)
        .join("path")
        .attr("class", "state")
        .attr("d", path)
        .attr("fill", "#e5e7eb");

    drawCities(svg, projection);
}

// =====================================================
// 7. PAGE 2: CHOROPLETH MAP
// =====================================================

const MAP_COLOR_DOMAIN = [350, 800];

function renderChoroplethPage() {
    const {svg, projection, path, width, height} = createMapSvg(vis);
    const stateCosts = getStateCostMap();
    const values = Array.from(stateCosts.values());
    const color = d3.scaleSequential(d3.interpolateBlues).domain(MAP_COLOR_DOMAIN);

    svg.selectAll("path")
        .data(DATA.geoJson.features)
        .join("path")
        .attr("class", "state")
        .attr("d", path)
        .attr("fill", d => {
            const value = stateCosts.get(getStateName(d));
            return value ? color(value) : "#f3f4f6";
        })
        .on("mousemove", (event, d) => {
            const state = getStateName(d);
            const cityRows = DATA.costsByCity.filter(row => row.state === state);
            const cityHtml = cityRows.length
                ? cityRows.map(row => `${row.location}: <strong>${row.values[selectedYear]}€</strong>`).join("<br>")
                : "No city data";
            showTooltip(event, `<strong>${state}</strong><br>${cityHtml}`);
        })
        .on("mouseleave", hideTooltip);

    drawCities(svg, projection);
    drawLegend(svg, color, width, height);
}

function drawLegend(svg, color, width, height) {
    const legendWidth = 220;
    const legendHeight = 10;
    const x = width - legendWidth - 30;
    const y = height - 35;
    const [min, max] = color.domain();

    const defs = svg.append("defs");
    const gradient = defs.append("linearGradient").attr("id", "legend-gradient");
    gradient.selectAll("stop")
        .data(d3.range(0, 1.01, 0.1))
        .join("stop")
        .attr("offset", d => `${d * 100}%`)
        .attr("stop-color", d => color(min + d * (max - min)));

    svg.append("rect")
        .attr("x", x)
        .attr("y", y)
        .attr("width", legendWidth)
        .attr("height", legendHeight)
        .attr("fill", "url(#legend-gradient)");

    svg.append("text").attr("x", x).attr("y", y + 27).text(`${Math.round(min)}€`).attr("font-size", 12);
    svg.append("text").attr("x", x + legendWidth).attr("y", y + 27).attr("text-anchor", "end").text(`${Math.round(max)}€`).attr("font-size", 12);
}

// =====================================================
// 8. PAGE 3: MAP + LINKED BAR CHART
// =====================================================

function renderMapBarPage() {
    const layout = vis.append("div").attr("class", "map-layout");
    const mapWrap = layout.append("div").attr("class", "map-wrap");
    const chartWrap = layout.append("div").attr("class", "chart-wrap");

    renderClickableMap(mapWrap, chartWrap);
    renderWohnartBarChart(chartWrap, selectedLocation);
}

function renderClickableMap(mapWrap, chartWrap) {
    const {svg, projection, path} = createMapSvg(mapWrap, 620, 520);
    const stateCosts = getStateCostMap();
    const values = Array.from(stateCosts.values());
    const color = d3.scaleSequential(d3.interpolateBlues).domain(d3.extent(values));

    svg.selectAll("path")
        .data(DATA.geoJson.features)
        .join("path")
        .attr("class", d => {
            const state = getStateName(d);
            const hasData = DATA.costsByCity.some(
                row => row.state === state
            );
            return `state ${hasData ? "clickable" : ""} ${
                getStateName(d) === LOCATION_TO_STATE[selectedLocation]
                    ? "selected"
                    : ""
            }`;
        })
        .attr("d", path)
        .attr("fill", d => {
            const value = stateCosts.get(getStateName(d));
            return value ? color(value) : "#f3f4f6";
        })
        .on("mousemove", (event, d) => {
            const state = getStateName(d);
            const cityRows = DATA.costsByCity.filter(row => row.state === state);
            const cityHtml = cityRows.length
                ? cityRows.map(row => `${row.location}: <strong>${row.values[selectedYear]}€</strong>`).join("<br>")
                : "No city data";
            const clickText = cityRows.length
                ? "<br><em>Click for Wohnart chart</em>"
                : "";
            showTooltip(event, `<strong>${state}</strong><br>${cityHtml}${clickText}`);
        })
        .on("mouseleave", hideTooltip)
        .on("click", (event, d) => {
            const state = getStateName(d);
            const rows = DATA.wohnartByYear[selectedYear].filter(row => row.state === state);
            if (!rows.length) return;
            selectedLocation = rows[0].location;
            selectedState = state;
            renderPage();
        });

    drawCities(svg, projection);
    svg.selectAll(".state.selected").raise();
    svg.selectAll(".city-dot, .city-label").raise();
}

function renderWohnartBarChart(container, location) {
    container.html("");

    const row = DATA.wohnartByYear[selectedYear].find(d => d.location === location)
        || DATA.wohnartByYear[selectedYear][0];

    const data = [
        {type: "One-Person Household", value: row.einzelhaushalt},
        {type: "Household with a Partner", value: row.partner},
        {type: "Shared Apartment", value: row.wg},
        {type: "Student Residence", value: row.wohnheim}
    ];

    container.append("div")
        .attr("class", "chart-title")
        .text(`${row.location}: Housing Costs by Type of Housing (${selectedYear})`);

    const rowsInState = DATA.wohnartByYear[selectedYear].filter(
        d => d.state === row.state
    );

    if (rowsInState.length > 1) {
        const buttonContainer = container.append("div")
            .attr("class", "location-buttons");
        buttonContainer.selectAll("button")
            .data(rowsInState)
            .join("button")
            .attr("class", d => d.location === location ? "active" : "")
            .text(d => d.location)
            .on("click", (event, d) => {
                selectedLocation = d.location;
                renderPage();
            });
    }

    const width = 420;
    const height = 390;
    const margin = {top: 20, right: 20, bottom: 90, left: 55};

    const svg = container.append("svg")
        .attr("viewBox", `0 0 ${width} ${height}`)
        .attr("width", "100%")
        .attr("height", height);

    const x = d3.scaleBand()
        .domain(data.map(d => d.type))
        .range([margin.left, width - margin.right])
        .padding(0.25);

    const y = d3.scaleLinear()
        .domain([0, 700])
        .nice()
        .range([height - margin.bottom, margin.top]);

    svg.append("g")
        .attr("class", "axis")
        .attr("transform", `translate(0,${height - margin.bottom})`)
        .call(d3.axisBottom(x))
        .selectAll("text")
        .attr("transform", "rotate(-28)")
        .style("text-anchor", "end");

    svg.append("g")
        .attr("class", "axis")
        .attr("transform", `translate(${margin.left},0)`)
        .call(d3.axisLeft(y).ticks(5).tickFormat(d => `${d}€`));

    svg.selectAll("rect")
        .data(data)
        .join("rect")
        .attr("x", d => x(d.type))
        .attr("y", d => y(d.value))
        .attr("width", x.bandwidth())
        .attr("height", d => y(0) - y(d.value))
        .attr("fill", "#3b82f6")
        .on("mousemove", (event, d) => showTooltip(event, `${d.type}: <strong>${d.value}€</strong>`))
        .on("mouseleave", hideTooltip);

    svg.selectAll("text.value")
        .data(data)
        .join("text")
        .attr("class", "value")
        .attr("x", d => x(d.type) + x.bandwidth() / 2)
        .attr("y", d => y(d.value) - 6)
        .attr("text-anchor", "middle")
        .attr("font-size", 12)
        .text(d => `${d.value}€`);
}

// =====================================================
// 9. LINE CHART: INCOME VS HOUSING
// =====================================================

function renderLineChartPage(mode) {
    const container = vis.append("div").attr("class", "line-chart-wrap");

    const width = 780;
    const height = 450;
    const margin = { top: 40, right: 140, bottom: 50, left: 70 };

    const data = DATA.lineChartData;

    const svg = container.append("svg")
        .attr("viewBox", `0 0 ${width} ${height}`)
        .attr("width", "100%")
        .attr("height", height);

    const x = d3.scaleLinear()
        .domain(d3.extent(data, d => d.year))
        .range([margin.left, width - margin.right]);

    const maxY = d3.max(data, d => Math.max(d.income, d.housing)) * 1.15;
    const y = d3.scaleLinear()
        .domain([0, maxY])
        .nice()
        .range([height - margin.bottom, margin.top]);

    let autoTicks = x.ticks();

    if (!autoTicks.includes(2025)) {
        autoTicks.push(2025);
    }

    svg.append("g")
        .attr("class", "axis")
        .attr("transform", `translate(0,${height - margin.bottom})`)
        .call(d3.axisBottom(x).tickValues(autoTicks).tickFormat(d3.format("d")));

    svg.append("g")
        .attr("class", "axis")
        .attr("transform", `translate(${margin.left},0)`)
        .call(d3.axisLeft(y).tickFormat(d => `${d}€`));

    const lineIncome = d3.line()
        .x(d => x(d.year))
        .y(d => y(d.income));

    const lineHousing = d3.line()
        .x(d => x(d.year))
        .y(d => y(d.housing));

    const areaGap = d3.area()
        .x(d => x(d.year))
        .y0(d => y(d.income))
        .y1(d => y(d.housing));

    // Draw Shaded Gap Background (Combined view only)
    if (mode === 'combined') {
        svg.append("path")
            .datum(data)
            .attr("fill", "#fecaca") // Light red gap
            .attr("opacity", 0.7)
            .attr("d", areaGap);
    }

    // Draw Income Line
    if (mode === 'income' || mode === 'combined') {
        svg.append("path")
            .datum(data)
            .attr("fill", "none")
            .attr("stroke", "#3b82f6")
            .attr("stroke-width", 4)
            .attr("d", lineIncome);

        svg.append("text")
            .attr("x", x(data[data.length - 1].year) + 10)
            .attr("y", y(data[data.length - 1].income))
            .text("Average Income")
            .attr("fill", "#3b82f6")
            .attr("font-weight", "bold")
            .attr("font-size", 13)
            .attr("alignment-baseline", "middle");
    }

    // Draw Housing Line
    if (mode === 'housing' || mode === 'combined') {
        svg.append("path")
            .datum(data)
            .attr("fill", "none")
            .attr("stroke", "#ef4444")
            .attr("stroke-width", 4)
            .attr("d", lineHousing);

        svg.append("text")
            .attr("x", x(data[data.length - 1].year) + 10)
            .attr("y", y(data[data.length - 1].housing))
            .text("Average Housing")
            .attr("fill", "#ef4444")
            .attr("font-weight", "bold")
            .attr("font-size", 13)
            .attr("alignment-baseline", "middle");
    }

    // Draw Dots on points
    if (mode === 'combined') {
        svg.selectAll(".dot-income")
            .data(data)
            .join("circle")
            .attr("r", 5)
            .attr("cx", d => x(d.year))
            .attr("cy", d => y(d.income))
            .attr("fill", "#3b82f6");

        svg.selectAll(".dot-housing")
            .data(data)
            .join("circle")
            .attr("r", 5)
            .attr("cx", d => x(d.year))
            .attr("cy", d => y(d.housing))
            .attr("fill", "#ef4444");
    }
}