d3.csv("data/cells.csv", d3.autoType).then(cells => {
  d3.csv("data/crops.csv", d3.autoType).then(crops => {
    d3.json("data/states.geojson").then(states => {
      setup(cells, crops, states);
    });
  });
});

let region = "Austria";
let crop = "All crops";
let sortBy = "optimal";
let selected = null;   

const classColor = {
  optimal: "#21918c",
  tolerable: "#f2c12e",
  unsuitable: "#7b3294"
};

function rangeClass(value, min, optMin, optMax, max) {
  if (value >= optMin && value <= optMax) return "optimal";
  if (value >= min && value <= max) return "tolerable";
  return "unsuitable";
}

function classOf(cell, c) {
  const rain = rangeClass(cell.rain, c.rain_min, c.opt_min, c.opt_max, c.rain_max);
  const temp = rangeClass(cell["temp_" + c.key], c.temp_min, c.temp_opt_min, c.temp_opt_max, c.temp_max);

  const tooHigh = c.max_altitude !== null && cell.elev > c.max_altitude;
  const tooCold = c.killing_temp !== null && cell["min_" + c.key] < c.killing_temp;

  if (tooHigh || tooCold) return "unsuitable";

  if (rain === "unsuitable" || temp === "unsuitable") return "unsuitable";
  if (rain === "tolerable" || temp === "tolerable") return "tolerable";
  return "optimal";
}

function setup(cells, crops, states) {
  const regionMenu = d3.select("#region-select");
  states.features.map(d => d.properties.name).sort().forEach(name => {
    regionMenu.append("option").text(name);
  });

  const cropMenu = d3.select("#crop-select");
  crops.forEach(c => {
    cropMenu.append("option").text(c.crop);
  });

  regionMenu.on("change", function () {
    region = this.value;
    update();
  });
  cropMenu.on("change", function () {
    crop = this.value;
    update();
  });
  const cellSize = cells[1].x - cells[0].x;

  cells.forEach(d => {
    d.optimalCount = crops.filter(c => classOf(d, c) === "optimal").length;
  });
  const countColor = d3.scaleLinear().domain([0, crops.length]).range(["#eef3f2", "#0b5f5a"]);
  d3.selectAll(".sort").on("click", function () {
    sortBy = this.dataset.sort;
    update();
  });
  update();

  function update() {
    let shown = cells;
    let shownStates = states.features;
    if (region !== "Austria") {
      shown = cells.filter(d => d.state === region);
      shownStates = states.features.filter(d => d.properties.name === region);
    }
    if (selected && region !== "Austria" && selected.state !== region) {
      selected = null;
    }
    drawMap(shownStates);
    drawList(shown);
    drawCell();
  }

  function drawMap(shownStates) {
    const zoomed = region !== "Austria";
    const box = { type: "FeatureCollection", features: shownStates };
    const projection = d3.geoIdentity()
      .reflectY(true)
      .fitExtent(zoomed ? [[200, 320], [780, 650]] : [[60, 270], [920, 700]], box);    
    const size = cellSize * projection.scale();
    const visible = cells.filter(d => {
    const [px, py] = projection([d.x, d.y]);
    return px > 50 && px < 930 && py > 260 && py < 710;
  });
    const c = crops.find(d => d.crop === crop);
    if (c) {
      d3.select("#map-title").text(crop + ": climate suitability, " + region);
    } else {
      d3.select("#map-title").text("Number of crops with optimal conditions, " + region);
    }

    d3.select("#cells").selectAll("rect")
      .data(visible)
      .join("rect")
      .attr("opacity", d => zoomed && d.state !== region ? 0.25 : 1)
      .attr("x", d => projection([d.x, d.y])[0] - size / 2)
      .attr("y", d => projection([d.x, d.y])[1] - size / 2)
      .attr("width", size)
      .attr("height", size)
      .attr("fill", d => {
        if (c) {
          return classColor[classOf(d, c)];
        }
        return countColor(d.optimalCount);
      });

      d3.select("#states").selectAll("path")
      .data(states.features)
      .join("path")
      .attr("d", d3.geoPath(projection))
      .attr("fill", "transparent")
      .attr("stroke", "black")
      .attr("stroke-width", d => zoomed && d.properties.name === region ? 2.5 : 0.8)
      .style("cursor", "pointer")
      .on("click", (event, d) => {
        // click a state to pick it, click it again to go back to Austria
        if (region === d.properties.name) {
          const [x, y] = projection.invert(d3.pointer(event));
          selected = d3.least(cells.filter(k => k.state === region), k => Math.hypot(k.x - x, k.y - y));
        } else {
          region = d.properties.name;
        }
        regionMenu.property("value", region);
        update();
      });

    const mark = d3.select("#selected-cell").style("display", selected ? null : "none");
    if (selected) {
      const [px, py] = projection([selected.x, selected.y]);
      const s = Math.max(size, 14);
      mark.attr("x", px - s / 2).attr("y", py - s / 2).attr("width", s).attr("height", s);
    }
    let legendItems = [];
    if (c) {
      legendItems = [
        { color: classColor.optimal, label: "Optimal" },
        { color: classColor.tolerable, label: "Tolerable" },
        { color: classColor.unsuitable, label: "Unsuitable" }
      ];
    } else {
      legendItems = [
        { color: countColor(0), label: "0 crops" },
        { color: countColor(6), label: "6 crops" },
        { color: countColor(12), label: "12 crops" }
      ];
    }


    const legend = d3.select("#map-legend");
    legend.selectAll("*").remove();
    legendItems.forEach((item, i) => {
      legend.append("rect")
        .attr("x", 60 + i * 130)
        .attr("y", 715)
        .attr("width", 18)
        .attr("height", 18)
        .attr("fill", item.color);
      legend.append("text")
        .attr("x", 86 + i * 130)
        .attr("y", 729)
        .attr("font-size", 15)
        .text(item.label);
    });
  }


function drawCell() {
  const c = crops.find(d => d.crop === crop);
  d3.select("#bands").selectAll("*").remove();

  if (!selected || !c) {
    d3.select("#cell-title").text("Why is a cell suitable or not?");
    d3.select("#cell-note").text(selected
      ? "Select a crop to explain this cell."
      : "Select a crop and a state, then click a cell on the map.");
    return;
  }

  const temp = selected["temp_" + c.key];
  const cold = selected["min_" + c.key];
  const five = ["unsuitable", "tolerable", "optimal", "tolerable", "unsuitable"];
  const bands = [
    { name: "temperature", label: "Mean temperature in the growing season", value: temp, unit: "°C",
      domain: [-5, 50], limits: [c.temp_min, c.temp_opt_min, c.temp_opt_max, c.temp_max], classes: five,
      status: rangeClass(temp, c.temp_min, c.temp_opt_min, c.temp_opt_max, c.temp_max) },
    { name: "rain", label: "Annual rain", value: selected.rain, unit: "mm",
      domain: [0, 3000], limits: [c.rain_min, c.opt_min, c.opt_max, c.rain_max], classes: five,
      status: rangeClass(selected.rain, c.rain_min, c.opt_min, c.opt_max, c.rain_max) },
    { name: "altitude", label: "Altitude", value: selected.elev, unit: "m",
      domain: [0, 5000], limits: [c.max_altitude], classes: ["optimal", "unsuitable"],
      status: selected.elev > c.max_altitude ? "unsuitable" : "within limit" },
    { name: "frost", label: "Lowest temperature in the growing season", value: cold, unit: "°C",
      domain: [-20, 20], limits: [c.killing_temp], classes: ["unsuitable", "optimal"],
      status: cold < c.killing_temp ? "unsuitable" : "within limit" }
  ];

  const result = classOf(selected, c);
  const reasons = bands.filter(b => b.limits[0] !== null && b.status === result).map(b => b.name);
  const day = d3.utcFormat("%-d %b");
  d3.select("#cell-title").text(crop + " in this cell: " + result);
  d3.select("#cell-note").text(
    (result === "optimal" ? "All conditions are met" : "Because of " + reasons.join(" and "))
    + " · " + selected.state + " · growing season " + day(c.season_start) + " – " + day(c.season_end));

  bands.forEach((b, i) => drawBand(b, 862 + i * 66));
}

function drawBand(b, top) {
  const g = d3.select("#bands").append("g").attr("transform", "translate(0," + top + ")");
  const label = g.append("text").attr("x", 60).attr("y", -10).attr("font-size", 14);

  if (b.limits[0] === null) {
    label.text(b.label + ": limit not available for this crop").attr("fill", "#888");
    return;
  }
  const number = d3.format(b.unit === "°C" ? ".1f" : ",.0f");
  label.text(b.label + ": " + number(b.value) + " " + b.unit + " (" + b.status + ")");

  const x = d3.scaleLinear().domain(b.domain).range([60, 920]).clamp(true);
  const edges = [b.domain[0], ...b.limits, b.domain[1]];
  b.classes.forEach((name, k) => {
    g.append("rect")
      .attr("x", x(edges[k]))
      .attr("width", x(edges[k + 1]) - x(edges[k]))
      .attr("height", 9)
      .attr("fill", classColor[name])
      .attr("fill-opacity", 0.55);
  });

  b.limits.forEach(limit => {
    g.append("text")
      .attr("x", x(limit)).attr("y", 24)
      .attr("font-size", 12).attr("fill", "#555").attr("text-anchor", "middle")
      .text(d3.format(",")(limit));
  });

  g.append("rect")
    .attr("x", x(b.value) - 3).attr("y", -5)
    .attr("width", 6).attr("height", 19)
    .attr("fill", "black").attr("stroke", "white");
}

  function drawList(shown) {
  d3.select("#list-title").text("Crops in " + region);

  const list = crops.map(c => {
    const counts = d3.rollup(shown, v => v.length, d => classOf(d, c));
    const share = name => (counts.get(name) || 0) / shown.length * 100;
    const missing = [];
    if (c.max_altitude === null) missing.push("altitude");
    if (c.killing_temp === null) missing.push("frost");
    return {
      crop: c.crop,
      optimal: share("optimal"),
      tolerable: share("tolerable"),
      unsuitable: share("unsuitable"),
      missing: missing.length === 0 ? "none" : missing.join(", ")
    };
  });
  list.sort((a, b) => b[sortBy] - a[sortBy]);

  d3.selectAll(".sort")
    .attr("font-weight", function () { return this.dataset.sort === sortBy ? "bold" : "normal"; });

  const x = d3.scaleLinear().domain([0, 100]).range([1120, 1390]);

  d3.select("#rows").selectAll("*").remove();
  const row = d3.select("#rows").selectAll("g")
    .data(list)
    .join("g")
    .attr("transform", (d, i) => "translate(0," + (300 + i * 32) + ")");

  row.append("rect")
    .attr("x", 970).attr("width", 900).attr("height", 32)
    .attr("fill", d => d.crop === crop ? "#e9e9e9" : "none");

  row.append("text").attr("x", 980).attr("y", 22).attr("font-size", 14).attr("fill", "#888")
    .text((d, i) => i + 1);
  row.append("text").attr("x", 1005).attr("y", 22).attr("font-size", 16)
    .attr("font-weight", d => d.crop === crop ? "bold" : "normal")
    .text(d => d.crop);

  const parts = [
    { name: "optimal", start: d => 0 },
    { name: "tolerable", start: d => d.optimal },
    { name: "unsuitable", start: d => d.optimal + d.tolerable }
  ];
  parts.forEach(p => {
    row.append("rect")
      .attr("x", d => x(p.start(d)))
      .attr("y", 6)
      .attr("width", d => x(d[p.name]) - x(0))
      .attr("height", 20)
      .attr("fill", classColor[p.name]);
  });

  const columns = [["optimal", 1470], ["tolerable", 1560], ["unsuitable", 1660]];
  columns.forEach(([name, right]) => {
    row.append("text").attr("x", right).attr("y", 22).attr("font-size", 15).attr("text-anchor", "end")
      .attr("font-weight", name === sortBy ? "bold" : "normal")
      .text(d => Math.round(d[name]) + " %");
  });

  row.append("text").attr("x", 1682).attr("y", 22).attr("font-size", 14)
    .attr("fill", d => d.missing === "none" ? "#888" : "#b04a00")
    .text(d => d.missing);

  row.append("text").attr("x", 1862).attr("y", 22).attr("font-size", 14).attr("text-anchor", "end")
    .attr("fill", "#1f5fbf").attr("text-decoration", "underline")
    .style("cursor", "pointer")
    .text("View map")
    .on("click", (event, d) => {
      crop = d.crop;
      cropMenu.property("value", crop);
      update();
    });
}
}

