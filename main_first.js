
d3.csv("data/parcels.csv", d3.autoType).then(rows => {
  d3.json("data/states.geojson").then(states => {
    draw(rows, states);
  });
});

function draw(rows, states) {
  const stateNames = states.features.map(d => d.properties.name).sort();

  const regionMenu = d3.select("#region-select");
  stateNames.forEach(name => {
    regionMenu.append("option").text(name);
  });

  const cropArea = d3.rollup(rows.filter(d => d.crop), v => d3.sum(v, d => d.area), d => d.crop);
  const crops = Array.from(cropArea.keys())
    .sort((a, b) => cropArea.get(b) - cropArea.get(a))
    .slice(0, 12);

  const cropMenu = d3.select("#crop-select");
  crops.forEach(name => {
    cropMenu.append("option").text(name);
  });

  const stateRain = d3.rollup(
    rows.filter(d => d.state),
    v => d3.sum(v, d => d.rain * d.area) / d3.sum(v, d => d.area),
    d => d.state
  );

  const projection = d3.geoMercator().fitExtent([[100, 290], [920, 900]], states);
  const path = d3.geoPath(projection);
  const color = d3.scaleLinear().domain(d3.extent(stateRain.values())).range(["#e3eef9", "#08519c"]);

  const map = d3.select("#map");

  map.selectAll(".state")
    .data(states.features)
    .join("path")
    .attr("class", "state")
    .attr("d", path)
    .attr("fill", d => color(stateRain.get(d.properties.name)))
    .attr("stroke", "white")
    .attr("stroke-width", 1.5)
    .append("title")
    .text(d => d.properties.name + ": " + Math.round(stateRain.get(d.properties.name)) + " mm");

  map.selectAll(".state-name")
    .data(states.features)
    .join("text")
    .attr("class", "state-name")
    .attr("x", d => path.centroid(d)[0])
    .attr("y", d => path.centroid(d)[1])
    .attr("text-anchor", "middle")
    .attr("font-size", 14)
    .text(d => d.properties.name);

  const mapLegend = d3.select("#map-legend").selectAll("g")
    .data(color.ticks(5))
    .join("g")
    .attr("transform", (d, i) => "translate(" + (60 + i * 120) + ",990)");

  mapLegend.append("rect")
    .attr("width", 18)
    .attr("height", 18)
    .attr("fill", d => color(d));

  mapLegend.append("text")
    .attr("x", 26)
    .attr("y", 14)
    .attr("font-size", 15)
    .text(d => d + " mm");

  const cropRows = rows.filter(d => crops.includes(d.crop));
  const belowArea = d3.rollup(cropRows.filter(d => d.status === "below"), v => d3.sum(v, d => d.area), d => d.crop);
  const withinArea = d3.rollup(cropRows.filter(d => d.status === "within"), v => d3.sum(v, d => d.area), d => d.crop);
  const aboveArea = d3.rollup(cropRows.filter(d => d.status === "above"), v => d3.sum(v, d => d.area), d => d.crop);

  const list = [];
  for (const c of crops) {
    list.push({
      crop: c,
      below: (belowArea.get(c) || 0) / cropArea.get(c) * 100,
      within: (withinArea.get(c) || 0) / cropArea.get(c) * 100,
      above: (aboveArea.get(c) || 0) / cropArea.get(c) * 100
    });
  }

  list.sort((a, b) => b.below - a.below);

  const x = d3.scaleLinear().domain([0, 100]).range([1150, 1560]);

  const row = d3.select("#rows").selectAll(".row")
    .data(list)
    .join("g")
    .attr("class", "row")
    .attr("transform", (d, i) => "translate(0," + (310 + i * 52) + ")");

  row.append("text")
    .attr("x", 980)
    .attr("y", 26)
    .attr("font-size", 17)
    .text(d => d.crop);

  row.append("rect")
    .attr("x", x(0))
    .attr("y", 8)
    .attr("width", d => x(d.below) - x(0))
    .attr("height", 26)
    .attr("fill", "#e07b39");

  row.append("rect")
    .attr("x", d => x(d.below))
    .attr("y", 8)
    .attr("width", d => x(d.within) - x(0))
    .attr("height", 26)
    .attr("fill", "#1b7f72");

  row.append("rect")
    .attr("x", d => x(d.below + d.within))
    .attr("y", 8)
    .attr("width", d => x(d.above) - x(0))
    .attr("height", 26)
    .attr("fill", "#4a78c2");

  row.append("text")
    .attr("x", 1630)
    .attr("y", 26)
    .attr("text-anchor", "end")
    .attr("font-size", 16)
    .text(d => Math.round(d.below) + " %");

  row.append("text")
    .attr("x", 1710)
    .attr("y", 26)
    .attr("text-anchor", "end")
    .attr("font-size", 16)
    .text(d => Math.round(d.within) + " %");

  row.append("text")
    .attr("x", 1790)
    .attr("y", 26)
    .attr("text-anchor", "end")
    .attr("font-size", 16)
    .text(d => Math.round(d.above) + " %");

  row.append("text")
    .attr("x", 1810)
    .attr("y", 26)
    .attr("font-size", 15)
    .attr("fill", "#1f5fbf")
    .attr("text-decoration", "underline")
    .text("View map");
}
