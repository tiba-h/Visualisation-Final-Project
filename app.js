const files = {
  byLocation: "vis3_data - Wohnkosten nach Hochschulstandort.csv",
  byHousingType: "vis3_data - Wohnkosten Wohnart.csv",
  austriaGeoJson: "https://raw.githubusercontent.com/ginseng666/GeoJSON-TopoJSON-Austria/master/2021/simplified-95/laender_95_geo.json"
};

const cities = [
  { city: "Wien", bundesland: "Wien", lon: 16.3738, lat: 48.2082 },
  { city: "Graz", bundesland: "Steiermark", lon: 15.4395, lat: 47.0707 },
  { city: "Salzburg", bundesland: "Salzburg", lon: 13.0550, lat: 47.8095 },
  { city: "Linz", bundesland: "Oberösterreich", lon: 14.2858, lat: 48.3069 },
  { city: "Innsbruck", bundesland: "Tirol", lon: 11.4041, lat: 47.2692 },
  { city: "Klagenfurt", bundesland: "Kärnten", lon: 14.3053, lat: 46.6247 },
  { city: "Leoben", bundesland: "Steiermark", lon: 15.0914, lat: 47.3765 }
];

const pages = [
  { title: "Austria: where are the university locations?", text: "Text block", render: renderIntroMap },
  { title: "Housing costs by university location", text: "Text block", render: renderHousingMap },
  { title: "Housing costs by type of accommodation", text: "Text block", render: renderLinkedMapAndBar },
  { title: "Income trend", text: "Text block", render: renderPlaceholder },
  { title: "Housing trend", text: "Text block", render: renderPlaceholder },
  { title: "Income and housing combined", text: "Text block", render: renderPlaceholder }
];

const state = { page: 0, year: 2025, selectedBundesland: "Wien", geo: null, locationRows: [], typeRows: [] };

const titleEl = d3.select("#page-title");
const narrativeEl = d3.select("#narrative");
const controlsEl = d3.select("#controls");
const visEl = d3.select("#vis");
const tooltip = d3.select("#tooltip");

d3.select("#step-total").text(pages.length);
d3.select("#backBtn").on("click", () => { state.page--; render(); });
d3.select("#nextBtn").on("click", () => { state.page++; render(); });

init();

async function init() {
  try {
    const [geo, locationRows, typeRows] = await Promise.all([
      d3.json(files.austriaGeoJson),
      d3.csv(files.byLocation, normalizeLocationRow),
      d3.csv(files.byHousingType, normalizeTypeRow)
    ]);
    state.geo = geo;
    state.locationRows = locationRows.filter(d => d.value != null && d.city);
    state.typeRows = typeRows.filter(d => d.value != null && d.city && d.type);
    const years = [...new Set(state.locationRows.map(d => d.year).filter(Boolean))].sort(d3.ascending);
    state.year = years.includes(2025) ? 2025 : (years.at(-1) || 2025);
  } catch (err) {
    console.error(err);
    visEl.html(`<p class="placeholder">Could not load data. Make sure the two CSV files are in the same folder as index.html.<br>${err.message}</p>`);
  }
  render();
}

function render() {
  const page = pages[state.page];
  titleEl.text(page.title);
  narrativeEl.text(page.text);
  controlsEl.html("");
  visEl.html("");
  d3.select("#step-current").text(state.page + 1);
  d3.select("#backBtn").property("disabled", state.page === 0);
  d3.select("#nextBtn").property("disabled", state.page === pages.length - 1);
  if (!state.geo) return;
  page.render();
}

function renderIntroMap() {
  visEl.html(`<div class="map-wrap"><svg id="map" viewBox="0 0 760 560"></svg></div>`);
  drawAustriaMap({ svg: d3.select("#map"), neutral: true, showTooltip: false, clickable: false });
}

function renderHousingMap() {
  addYearSlider();
  visEl.html(`<div class="map-wrap"><p class="help">Hover over a Bundesland to see the exact housing cost. Darker color means higher cost.</p><svg id="map" viewBox="0 0 760 560"></svg></div>`);
  drawAustriaMap({ svg: d3.select("#map"), neutral: false, showTooltip: true, clickable: false });
}

function renderLinkedMapAndBar() {
  addYearSlider();
  visEl.html(`
    <div class="layout-two">
      <div class="map-wrap">
        <p class="help">Click a Bundesland with a city to update the bar chart.</p>
        <svg id="map" viewBox="0 0 760 560"></svg>
      </div>
      <div class="chart-wrap">
        <p class="panel-title" id="bar-title"></p>
        <svg id="bar" viewBox="0 0 520 430"></svg>
      </div>
    </div>`);
  drawAustriaMap({ svg: d3.select("#map"), neutral: false, showTooltip: true, clickable: true });
  drawBarChart();
}

function renderPlaceholder() {
  visEl.html(`<div class="placeholder">Visualization placeholder</div>`);
}

function addYearSlider() {
  const years = [...new Set(state.locationRows.map(d => d.year).filter(Boolean))].sort(d3.ascending);
  if (!years.length) return;
  const wrap = controlsEl.append("label").text("Year: ");
  wrap.append("strong").attr("id", "year-label").text(state.year);
  controlsEl.append("input")
    .attr("type", "range")
    .attr("min", 0)
    .attr("max", years.length - 1)
    .attr("step", 1)
    .attr("value", Math.max(0, years.indexOf(state.year)))
    .on("input", function() {
      state.year = years[this.value];
      d3.select("#year-label").text(state.year);
      pages[state.page].render();
    });
}

function drawAustriaMap({ svg, neutral, showTooltip, clickable }) {
  const width = 760, height = 560;
  const projection = d3.geoMercator().fitSize([width, height], state.geo);
  const path = d3.geoPath(projection);
  const values = valuesByBundesland();
  const max = d3.max([...values.values()]) || 1;
  const color = neutral ? () => "#d8d1c2" : d3.scaleSequential([0, max], d3.interpolateYlOrBr);
  const clickableStates = new Set(cities.map(d => d.bundesland));

  svg.selectAll("path")
    .data(state.geo.features)
    .join("path")
    .attr("class", d => `state ${clickable && clickableStates.has(featureName(d)) ? "clickable" : ""} ${featureName(d) === state.selectedBundesland ? "selected" : ""}`)
    .attr("d", path)
    .attr("fill", d => color(values.get(featureName(d)) || 0))
    .on("mousemove", (event, d) => {
      if (!showTooltip) return;
      const name = featureName(d);
      const value = values.get(name);
      tooltip.hidden = false;
      tooltip
        .style("left", `${event.clientX + 12}px`)
        .style("top", `${event.clientY + 12}px`)
        .html(`<strong>${name}</strong><br>${value ? formatEuro(value) : "no data"}`)
        .attr("hidden", null);
    })
    .on("mouseleave", () => tooltip.attr("hidden", true))
    .on("click", (event, d) => {
      const name = featureName(d);
      if (!clickable || !clickableStates.has(name)) return;
      state.selectedBundesland = name;
      drawAustriaMap({ svg, neutral, showTooltip, clickable });
      drawBarChart();
    });

  const cityG = svg.append("g");
  cityG.selectAll("circle")
    .data(cities)
    .join("circle")
    .attr("class", "city")
    .attr("r", 4.5)
    .attr("cx", d => projection([d.lon, d.lat])[0])
    .attr("cy", d => projection([d.lon, d.lat])[1]);

  cityG.selectAll("text")
    .data(cities)
    .join("text")
    .attr("class", "city-label")
    .attr("x", d => projection([d.lon, d.lat])[0] + 7)
    .attr("y", d => projection([d.lon, d.lat])[1] + 4)
    .text(d => d.city);
}

function drawBarChart() {
  const selectedCities = cities.filter(d => d.bundesland === state.selectedBundesland).map(d => d.city);
  const city = selectedCities[0];
  const rows = state.typeRows.filter(d => selectedCities.includes(d.city) && (!d.year || d.year === state.year));
  d3.select("#bar-title").text(`${city || state.selectedBundesland}: housing costs by Wohnart ${state.year ? `(${state.year})` : ""}`);

  const svg = d3.select("#bar");
  svg.selectAll("*").remove();
  if (!rows.length) {
    svg.append("text").attr("x", 30).attr("y", 60).text("No Wohnart data for this selection/year.");
    return;
  }

  const width = 520, height = 430, m = { top: 25, right: 20, bottom: 90, left: 75 };
  const x = d3.scaleBand().domain(rows.map(d => d.type)).range([m.left, width - m.right]).padding(.25);
  const y = d3.scaleLinear().domain([0, d3.max(rows, d => d.value)]).nice().range([height - m.bottom, m.top]);

  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${height - m.bottom})`).call(d3.axisBottom(x))
    .selectAll("text").attr("transform", "rotate(-35)").style("text-anchor", "end");
  svg.append("g").attr("class", "axis").attr("transform", `translate(${m.left},0)`).call(d3.axisLeft(y).tickFormat(d => `${d}€`));

  svg.selectAll("rect")
    .data(rows)
    .join("rect")
    .attr("class", "bar")
    .attr("x", d => x(d.type))
    .attr("y", d => y(d.value))
    .attr("width", x.bandwidth())
    .attr("height", d => y(0) - y(d.value))
    .on("mousemove", (event, d) => tooltip.attr("hidden", null).style("left", `${event.clientX + 12}px`).style("top", `${event.clientY + 12}px`).html(`<strong>${d.type}</strong><br>${formatEuro(d.value)}`))
    .on("mouseleave", () => tooltip.attr("hidden", true));
}

function valuesByBundesland() {
  const rows = state.locationRows.filter(d => !d.year || d.year === state.year);
  const grouped = d3.rollup(rows, v => d3.mean(v, d => d.value), d => d.bundesland || cityToBundesland(d.city));
  return new Map([...grouped].filter(([k]) => k));
}

function normalizeLocationRow(row) {
  return {
    city: clean(get(row, ["Hochschulstandort", "Standort", "Stadt", "City"])),
    bundesland: clean(get(row, ["Bundesland", "Bundesländer", "Land"])),
    year: number(get(row, ["Jahr", "Year"])),
    value: number(get(row, ["Wohnkosten", "Wohnkosten nach Hochschulstandort", "Kosten", "Preis", "Wert", "Value"]))
  };
}

function normalizeTypeRow(row) {
  return {
    city: clean(get(row, ["Hochschulstandort", "Standort", "Stadt", "City"])),
    bundesland: clean(get(row, ["Bundesland", "Land"])),
    year: number(get(row, ["Jahr", "Year"])),
    type: clean(get(row, ["Wohnart", "Wohnform", "Accommodation", "Type"])),
    value: number(get(row, ["Wohnkosten", "Kosten", "Preis", "Wert", "Value"]))
  };
}

function featureName(feature) {
  const p = feature.properties || {};
  return p.name || p.NAME || p.Name || p.iso || p.LAND || p.lau_name || p.BUNDESLAND;
}
function cityToBundesland(city) { return (cities.find(d => d.city === city) || {}).bundesland; }
function get(row, names) { for (const n of names) if (row[n] !== undefined && row[n] !== "") return row[n]; return undefined; }
function clean(v) { return v == null ? undefined : String(v).trim(); }
function number(v) { if (v == null || v === "") return undefined; return +String(v).replace("€", "").replace(/\s/g, "").replace(",", "."); }
function formatEuro(v) { return `${d3.format(",.0f")(v).replace(/,/g, ".")} €`; }
