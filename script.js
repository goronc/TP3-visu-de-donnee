// ---------------------------------------------------------------
// 1. Chargement du fond de carte
// ---------------------------------------------------------------
const width = 620;
const height = 580;

const svg = d3.select("#map-container")
  .append("svg")
  .attr("viewBox", `0 0 ${width} ${height}`)
  .attr("role", "img")
  .attr("aria-label", "Carte des départements français colorée selon le tonnage de DEEE collecté en déchèterie");

const g = svg.append("g");

const projection = d3.geoConicConformal()
  .center([2.454071, 46.279229])
  .scale(2800);

const path = d3.geoPath(projection);

const tooltip = d3.select("#tooltip");

// ---------------------------------------------------------------
// 4. Ajustement dynamique de l'échelle chromatique
// ---------------------------------------------------------------
const rampSteps = [
  "#cce3fd", "#b6d5f8", "#9dc8f7", "#84b9f3", "#6aabf1", "#519ced",
  "#338ced", "#257de0", "#2370cd", "#1b64be", "#1757ac", "#0f4a96", "#0e3d7e"
];
const interpolator = d3.interpolateRgbBasis(rampSteps);
const color = d3.scaleSequential(interpolator).domain([0, 10000]);

const noDataColor = "#e7e7e7";

// ---------------------------------------------------------------
// 2. Chargement et jointure des données
// ---------------------------------------------------------------
const annees = ["2009", "2011", "2013", "2015", "2017", "2019", "2021"];

Promise.all([
  d3.json("data/departements.geojson"),
  d3.csv("data/dechets_deee.csv")
]).then(([geojson, data]) => {

  // 6. Traitement multi-années
  for (const feature of geojson.features) {
    const code = feature.properties.code;
    const valeursParAnnee = {};
    for (const annee of annees) {
      const match = data.find(d => d.C_DEPT === code && d.ANNEE === annee);
      // 3. Métadonnées et types
      if (match) valeursParAnnee[annee] = parseFloat(match.TONNAGE_T);
    }
    feature.properties.valeursParAnnee = valeursParAnnee;
  }

  projection.translate([0, 0]);
  const bounds = path.bounds(geojson);
  const tx = width / 2 - (bounds[0][0] + bounds[1][0]) / 2;
  const ty = height / 2 - (bounds[0][1] + bounds[1][1]) / 2;
  projection.translate([tx, ty]);

  g.selectAll("path.departement")
    .data(geojson.features)
    .join("path")
    .attr("class", "departement")
    .attr("d", path)
    .on("mouseover", function (event, d) {
      tooltip.style("opacity", 1);
      d3.select(this).raise();
    })
    .on("mousemove", function (event, d) {
      const annee = annees[+d3.select("#slider").property("value")];
      const valeur = d.properties.valeursParAnnee[annee];
      const texte = valeur !== undefined
        ? `${d3.format(",.0f")(valeur).replace(/,/g, " ")} t`
        : "Pas de donnée";
      tooltip.html(`<strong>${d.properties.nom}</strong><br>${texte}`)
        .style("left", (event.clientX + 14) + "px")
        .style("top", (event.clientY - 10) + "px");
    })
    .on("mouseout", function () {
      tooltip.style("opacity", 0);
    });


  const legendSvg = d3.select("#legend-gradient");
  const defs = legendSvg.append("defs");
  const gradient = defs.append("linearGradient")
    .attr("id", "legend-gradient-fill")
    .attr("x1", "0%").attr("x2", "100%")
    .attr("y1", "0%").attr("y2", "0%");

  rampSteps.forEach((hex, i) => {
    gradient.append("stop")
      .attr("offset", `${(i / (rampSteps.length - 1)) * 100}%`)
      .attr("stop-color", hex);
  });

  legendSvg.append("rect")
    .attr("width", "100%")
    .attr("height", "100%")
    .attr("fill", "url(#legend-gradient-fill)");

  // ---------------------------------------------------------------
  // 7. Fonction de mise à jour
  // ---------------------------------------------------------------
  function drawMap(annee) {
    const valeurs = geojson.features
      .map(d => d.properties.valeursParAnnee[annee])
      .filter(v => v !== undefined);

    const [min, max] = d3.extent(valeurs);
    color.domain([min, max]);

    g.selectAll("path.departement")
      .transition()
      .duration(400)
      .style("fill", d => {
        const valeur = d.properties.valeursParAnnee[annee];
        return valeur !== undefined ? color(valeur) : noDataColor;
      });

    d3.select("#legend-min").text(d3.format(",.0f")(min).replace(/,/g, " "));
    d3.select("#legend-max").text(d3.format(",.0f")(max).replace(/,/g, " "));
    d3.select("#annee-caption").text(annee);
  }

  // ---------------------------------------------------------------
  // 8. Curseur temporel (Slider)
  // ---------------------------------------------------------------
  d3.select("#slider").on("input", function () {
    const annee = annees[+this.value];
    d3.select("#annee-label").text(annee);
    drawMap(annee);
  });

  drawMap(annees[0]);
});
