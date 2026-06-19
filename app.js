// 1. Variables

const YEARS = [2015, 2019, 2023, 2025];

const FILES = {
    geoJson: "https://raw.githubusercontent.com/ginseng666/GeoJSON-TopoJSON-Austria/master/2021/simplified-99.5/laender_995_geo.json",
    costsByCity: "data/vis3_data - Wohnkosten nach Hochschulstandort.csv",
    costsByState: "data/vis3_data - Wohnkosten per Bundesland.csv",
    wohnartByYear: {
        2015: "data/vis3_data - Wohnart 2015.csv",
        2019: "data/vis3_data - Wohnart 2019.csv",
        2023: "data/vis3_data - Wohnart 2023.csv",
        2025: "data/vis3_data - Wohnart 2025.csv"
    },
    financing: "data/vis3_data - Finanzierung Studium.csv",
    affordabilityByHousing: "data/vis3_data - Wohnkosten Anteil.csv"
};

// Maps each location to a Bundesland.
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
    {title: "Austria and Student Housing", text: "Austria is known for its high quality of life and internationally recognized higher education system. Every year, thousands of students move to university locations across the country, to pursue their studies. However, finding affordable accommodation has become an important challenge for many students.\n" +
            "<br><br>This visualization explores student housing costs across Austria by analyzing different types of accommodation, including student residences, shared apartments, one-person households, and living with a partner. This website provides an overview of the main university locations included in the analysis and serves as a starting point for exploring regional differences in housing expenses. Furthermore, it aims to help future university students find affordable housing options.",
        render: renderIntroMap, showYear: false},
    {title: "Housing Costs by Bundesland", text: "Housing costs vary considerably between Austria’s university locations and have increased over time. Larger cities and popular university regions tend to show higher average housing expenses, while smaller locations generally offer more affordable alternatives." +
            "<br><br>Use the timeline slider to explore how housing costs have changed between 2015 and 2025 and observe how different university locations have developed over time." +
            "<br>Hover over the map to view detailed cost information for each major university location.",
        render: renderChoroplethPage, showYear: true},
    {title: "Housing Type Detail View", text: "Housing costs vary significantly depending on the type of accommodation. In all locations, living alone in a one-person household is generally the most expensive option, while student residences and shared apartments tend to be more affordable. This visualization allows the comparison of how housing choices influence monthly expenses and how these costs have changed over time." +
            "<br><br>Click on a Bundesland to explore a detailed comparison of housing costs by type of housing. <br><br>",
        render: renderMapBarPage, showYear: true},
    {title: "Financing of Studies", text: "Students finance their studies through a combination of personal income and external support. Work income is the dominant source, providing over half of the average monthly funding. Family support is the second largest contributor, while government and study-related support" +
            "make up smaller portions. The data suggests that many students depend on combining employment with additional financial assistance to cover their expenses. ",
        render: renderFinancingPieChartPage, showYear: false},
    {title: "Affordability by Housing Type",
        text: "This visualization shows how much money students have available each month and how much of it is spent on housing. The total length of each bar represents the monthly budget, while the striped section represents housing costs.<br><br>" +
            "Students living in owned homes have the highest monthly budgets, although their housing costs are also the highest. In contrast, students who still live with their parents have the smallest available budget of all housing situations, but their housing costs are correspondingly very low.",
        render: renderAffordabilityStackedBarPage, showYear: false},
    {title: "Affordability in Percentage",
        text: "However, housing costs in absolute numbers do not provide the best indication of financial strain. For this purpose, it is more useful to consider the share of the total budget that is spent on housing.<br><br>" +
            "Here, it can be seen that students living in student residences face the highest financial burden, as housing costs account for 54% of their monthly budget. The lowest burden can be observed among students living with their parents: housing accounts for only 12% of their available money.",render: renderAffordabilityShareBarPage, showYear: false }
];

let currentPage = 0;
let selectedYear = 2025;
let selectedLocation = "Wien";
let selectedState = null;
let DATA = {};

const vis = d3.select("#vis");
const tooltip = d3.select("#tooltip");

// 2. Data Loading

Promise.all([
    d3.json(FILES.geoJson),
    d3.csv(FILES.costsByCity, parseWideYearRow),
    d3.csv(FILES.costsByState, parseWideYearRow),
    d3.csv(FILES.financing, parseFinancingRow),
    d3.csv(FILES.affordabilityByHousing, parseAffordabilityRow),
    ...YEARS.map(year => d3.csv(FILES.wohnartByYear[year], row => parseWohnartRow(row, year)))
]).then(([geoJson, costsByCity, costsByState, financingData, affordabilityData,  ...wohnartTables]) => {
    DATA.geoJson = geoJson;
    DATA.costsByCity = costsByCity;
    DATA.costsByState = costsByState;
    DATA.financing = financingData;
    DATA.affordabilityByHousing = affordabilityData.filter(
        d => d.category && d.category !== "HOUSING TYPE"
    );
    DATA.wohnartByYear = Object.fromEntries(YEARS.map((year, i) => [year, wohnartTables[i]]));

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

function parseFinancingRow(row) {
    return {
        category: row["Source"]?.trim(),
        votes: +row["Average in eur/month"],
        percent: +row["in Percent"]
    };
}

function parseAffordabilityRow(row) {
    return {
        category: row["per month"]?.trim(),
        available: +row["Available income"],
        housing: +row["Housing costs"],
        share: +row["Housing cost share in %"]
    };
}

// 3. UI/Page navigation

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
    d3.select("#pageText").html(page.text);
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

// 4.Map related functions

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
    return new Map(
        DATA.costsByState
            .map(d => [d.state, d.values[selectedYear]])
    );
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

// 5. Page 1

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

// 6. Page 2: choropleth map

const MAP_COLOR_DOMAIN = [350, 800];

function renderChoroplethPage() {
    const {svg, projection, path, width, height} = createMapSvg(vis);
    const stateCosts = getStateCostMap();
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

// 7. Page 3: map + linked bar chart

function renderMapBarPage() {
    const layout = vis.append("div").attr("class", "map-layout");
    const mapWrap = layout.append("div").attr("class", "map-wrap");
    const chartWrap = layout.append("div").attr("class", "chart-wrap");

    renderClickableMap(mapWrap);
    renderWohnartBarChart(chartWrap, selectedLocation);
}

function renderClickableMap(mapWrap) {
    const {svg, projection, path} = createMapSvg(mapWrap, 620, 520);
    const stateCosts = getStateCostMap();
    const color = d3.scaleSequential(d3.interpolateBlues)
        .domain(MAP_COLOR_DOMAIN);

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
            showTooltip(event, `<strong>${state}</strong><br>${cityHtml}`);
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
        .attr("fill", "#1e3a8a")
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

// 8. Page 4: pie chart, financing of studies
function renderFinancingPieChartPage() {
    const container = vis.append("div")
        .attr("class", "pie-chart-wrap");

    const data = DATA.financing.filter(
        d => d.category !== "Total"
    );

    const width = 700;
    const height = 500;
    const radius = Math.min(width, height) / 2 - 40;

    const svg = container.append("svg")
        .attr("viewBox", `0 0 ${width} ${height}`)
        .attr("width", "100%")
        .attr("height", height)
        .append("g")
        .attr("transform", `translate(${width * 0.28},${height / 2})`);

    const color = d3.scaleOrdinal()
        .domain(data.map(d => d.category))
        .range(d3.schemeTableau10);

    const pie = d3.pie()
        .value(d => d.percent)
        .sort(null);

    const arc = d3.arc()
        .innerRadius(0)
        .outerRadius(radius);

    const arcs = pie(data);

    svg.selectAll("path")
        .data(arcs)
        .join("path")
        .attr("d", arc)
        .attr("fill", d => color(d.data.category))
        .attr("stroke", "white")
        .attr("stroke-width", 2)
        .on("mousemove", (event, d) => {
            showTooltip(
                event,
                `<strong>${d.data.category}</strong><br>${d.data.percent.toFixed(1)}%`
            );
        })
        .on("mouseleave", hideTooltip);

    svg.selectAll("text")
        .data(arcs.filter(d => d.data.percent >= 5))
        .join("text")
        .attr("transform", d => `translate(${arc.centroid(d)})`)
        .attr("text-anchor", "middle")
        .attr("font-size", 12)
        .attr("fill", "white")
        .attr("font-weight", "bold")
        .text(d => `${Math.round(d.data.percent)}%`);

    // Legend
    const legend = svg.append("g")
        .attr("transform", `translate(${radius + 100},${-radius + 120})`);

    legend.selectAll("g")
        .data(data)
        .join("g")
        .attr("transform", (d, i) => `translate(0, ${i * 38})`)
        .each(function(d) {
            const item = d3.select(this);

            item.append("rect")
                .attr("width", 22)
                .attr("height", 22)
                .attr("fill", color(d.category));

            item.append("text")
                .attr("x", 32)
                .attr("y", 16)
                .attr("font-size", 16)
                .text(d.category);
        });
}

// 9. Page 5: Stacked bar chart, Housing affordability by housing situation
function renderAffordabilityStackedBarPage() {
    const container = vis.append("div")
        .attr("class", "stacked-bar-wrap");

    const data = DATA.affordabilityByHousing
        .filter(d => d.category !== "Total")
        .map(d => ({
            ...d,
            remaining: d.available - d.housing
        }));

    const width = 850;
    const height = 480;
    const margin = {top: 30, right: 130, bottom: 45, left: 170};

    const svg = container.append("svg")
        .attr("viewBox", `0 0 ${width} ${height}`)
        .attr("width", "100%")
        .attr("height", height);

    const defs = svg.append("defs");

    const pattern = defs.append("pattern")
        .attr("id", "housing-stripes")
        .attr("patternUnits", "userSpaceOnUse")
        .attr("width", 8)
        .attr("height", 8)
        .attr("patternTransform", "rotate(45)");

    pattern.append("rect")
        .attr("width", 8)
        .attr("height", 8)
        .attr("fill", "#1e3a8a");

    pattern.append("line")
        .attr("x1", 0)
        .attr("y1", 0)
        .attr("x2", 0)
        .attr("y2", 8)
        .attr("stroke", "#60a5fa")
        .attr("stroke-width", 6);

    const x = d3.scaleLinear()
        .domain([0, d3.max(data, d => d.available)])
        .nice()
        .range([margin.left, width - margin.right]);

    const y = d3.scaleBand()
        .domain(data.map(d => d.category))
        .range([margin.top, height - margin.bottom])
        .padding(0.25);

    svg.append("g")
        .attr("class", "axis")
        .attr("transform", `translate(0,${height - margin.bottom})`)
        .call(d3.axisBottom(x).ticks(5).tickFormat(d => `${d}€`));

    svg.append("g")
        .attr("class", "axis")
        .attr("transform", `translate(${margin.left},0)`)
        .call(d3.axisLeft(y));

    svg.selectAll("rect.available")
        .data(data)
        .join("rect")
        .attr("class", "available")
        .attr("x", margin.left)
        .attr("y", d => y(d.category))
        .attr("width", d => x(d.available) - x(0))
        .attr("height", y.bandwidth())
        .attr("fill", "#60a5fa");

    svg.selectAll("rect.housing")
        .data(data)
        .join("rect")
        .attr("class", "housing")
        .attr("x", margin.left)
        .attr("y", d => y(d.category))
        .attr("width", d => x(d.housing) - x(0))
        .attr("height", y.bandwidth())
        .attr("fill", "url(#housing-stripes)")
        .on("mousemove", (event, d) => {
            showTooltip(event, `
            <strong>${d.category}</strong><br>
            Housing: <strong>${d.housing}€</strong><br>
            Share: <strong>${Math.round(d.share * 100)}%</strong>
        `);
        })
        .on("mouseleave", hideTooltip);

    svg.selectAll("text.total-label")
        .data(data)
        .join("text")
        .attr("class", "total-label")
        .attr("x", d => x(d.available) + 8)
        .attr("y", d => y(d.category) + y.bandwidth() / 2)
        .attr("alignment-baseline", "middle")
        .attr("font-size", 13)
        .attr("font-weight", "600")
        .text(d => `${d.available}€`);

    // Legend
    const legend = svg.append("g")
        .attr("transform", `translate(${margin.left},${height - 15})`);

    legend.append("rect")
        .attr("width", 14)
        .attr("height", 14)
        .attr("fill", "url(#housing-stripes)");

    legend.append("text")
        .attr("x", 20)
        .attr("y", 12)
        .attr("font-size", 13)
        .text("Living costs");

    legend.append("rect")
        .attr("x", 170)
        .attr("width", 14)
        .attr("height", 14)
        .attr("fill", "#60a5fa");

    legend.append("text")
        .attr("x", 190)
        .attr("y", 12)
        .attr("font-size", 13)
        .text("Available money");
}

// 10. Page 6: Normalized stacked bar chart, Housing affordability by housing situation
function renderAffordabilityShareBarPage() {
    const container = vis.append("div")
        .attr("class", "stacked-bar-wrap");

    const data = DATA.affordabilityByHousing
        .filter(d => d.category !== "Total")
        .map(d => ({
            ...d,
            housingShare: d.share,
            remainingShare: 1 - d.share
        }));

    const width = 850;
    const height = 480;
    const margin = {top: 30, right: 60, bottom: 45, left: 170};

    const svg = container.append("svg")
        .attr("viewBox", `0 0 ${width} ${height}`)
        .attr("width", "100%")
        .attr("height", height);

    const defs = svg.append("defs");

    const pattern = defs.append("pattern")
        .attr("id", "housing-stripes-percent")
        .attr("patternUnits", "userSpaceOnUse")
        .attr("width", 8)
        .attr("height", 8)
        .attr("patternTransform", "rotate(45)");

    pattern.append("rect")
        .attr("width", 8)
        .attr("height", 8)
        .attr("fill", "#1e3a8a");

    pattern.append("line")
        .attr("x1", 0)
        .attr("y1", 0)
        .attr("x2", 0)
        .attr("y2", 8)
        .attr("stroke", "#60a5fa")
        .attr("stroke-width", 6);

    const x = d3.scaleLinear()
        .domain([0, 1])
        .range([margin.left, width - margin.right]);

    const y = d3.scaleBand()
        .domain(data.map(d => d.category))
        .range([margin.top, height - margin.bottom])
        .padding(0.25);

    svg.append("g")
        .attr("class", "axis")
        .attr("transform", `translate(0,${height - margin.bottom})`)
        .call(
            d3.axisBottom(x)
                .ticks(5)
                .tickFormat(d => `${Math.round(d * 100)}%`)
        );

    svg.append("g")
        .attr("class", "axis")
        .attr("transform", `translate(${margin.left},0)`)
        .call(d3.axisLeft(y));

    svg.selectAll("rect.available-share")
        .data(data)
        .join("rect")
        .attr("class", "available-share")
        .attr("x", margin.left)
        .attr("y", d => y(d.category))
        .attr("width", x(1) - x(0))
        .attr("height", y.bandwidth())
        .attr("fill", "#60a5fa");

    // Housing share overlay
    svg.selectAll("rect.housing-share")
        .data(data)
        .join("rect")
        .attr("class", "housing-share")
        .attr("x", margin.left)
        .attr("y", d => y(d.category))
        .attr("width", d => x(d.housingShare) - x(0))
        .attr("height", y.bandwidth())
        .attr("fill", "url(#housing-stripes-percent)")
        .on("mousemove", (event, d) => {
            showTooltip(event, `
                <strong>${d.category}</strong><br>
                Housing share: <strong>${Math.round(d.share * 100)}%</strong><br>
                Housing cost: <strong>${d.housing}€</strong>
            `);
        })
        .on("mouseleave", hideTooltip);

    // Percentage labels
    svg.selectAll("text.share-label")
        .data(data)
        .join("text")
        .attr("class", "share-label")
        .attr("x", d => x(d.housingShare) + 8)
        .attr("y", d => y(d.category) + y.bandwidth() / 2)
        .attr("alignment-baseline", "middle")
        .attr("font-size", 13)
        .attr("font-weight", "600")
        .attr("fill", "#1e3a8a")
        .text(d => `${Math.round(d.share * 100)}%`);

    // Legend
    const legend = svg.append("g")
        .attr("transform", `translate(${margin.left},${height - 15})`);

    legend.append("rect")
        .attr("width", 14)
        .attr("height", 14)
        .attr("fill", "url(#housing-stripes-percent)");

    legend.append("text")
        .attr("x", 20)
        .attr("y", 12)
        .attr("font-size", 13)
        .text("Housing cost share");

    legend.append("rect")
        .attr("x", 170)
        .attr("width", 14)
        .attr("height", 14)
        .attr("fill", "#60a5fa");

    legend.append("text")
        .attr("x", 190)
        .attr("y", 12)
        .attr("font-size", 13)
        .text("Remaining disposable income");
}