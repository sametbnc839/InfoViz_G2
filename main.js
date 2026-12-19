d3.csv("data/cells.csv", d3.autoType).then(cells => {
  d3.csv("data/crops.csv", d3.autoType).then(crops => {
    d3.json("data/states.geojson").then(states => {
      setup(cells, crops, states);
    });
  });
});

let region = "Austria";
let crop = "All crops";

const classColor = {
  optimal: "#21918c",
  tolerable: "#f2c12e",
  unsuitable: "#7b3294"
};

function classOf(rain, c) {
  if (rain >= c.opt_min && rain <= c.opt_max) {
    return "optimal";
  }
  if (rain >= c.rain_min && rain <= c.rain_max) {
    return "tolerable";
  }
  return "unsuitable";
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
  const rainMin = d3.min(cells, d => d.rain);
  const rainMean = d3.mean(cells, d => d.rain);
  const rainMax = d3.max(cells, d => d.rain);
  const rainColor = d3.scaleLinear().domain([rainMin, rainMean, rainMax]).range(["#21918c", "#f2c12e", "#7b3294"]);

  update();

  function update() {
    let shown = cells;
    let shownStates = states.features;
    if (region !== "Austria") {
      shown = cells.filter(d => d.state === region);
      shownStates = states.features.filter(d => d.properties.name === region);
    }
    drawMap(shown, shownStates);
    drawList(shown);
  }

  function drawMap(shown, shownStates) {
    const box = { type: "FeatureCollection", features: shownStates };
    const projection = d3.geoIdentity()
      .reflectY(true)
      .fitExtent([[100, 290], [920, 960]], box);
    
    const size = cellSize * projection.scale();
    const c = crops.find(d => d.crop === crop);
    if (c) {
      d3.select("#map-title").text(crop + ": suitability of every 1 km grid cell, " + region);
    } else {
      d3.select("#map-title").text("2024 rain in every 1 km grid cell, " + region);
    }

    d3.select("#cells").selectAll("rect")
      .data(shown)
      .join("rect")
      .attr("x", d => projection([d.x, d.y])[0] - size / 2)
      .attr("y", d => projection([d.x, d.y])[1] - size / 2)
      .attr("width", size)
      .attr("height", size)
      .attr("fill", d => {
        if (c) {
          return classColor[classOf(d.rain, c)];
        }
        return rainColor(d.rain);
      });

      d3.select("#states").selectAll("path")
      .data(shownStates)
      .join("path")
      .attr("d", d3.geoPath(projection))
      .attr("fill", "transparent")
      .attr("stroke", "black")
      .style("cursor", "pointer")
      .on("click", (event, d) => {
        // click a state to pick it, click it again to go back to Austria
        if (region === d.properties.name) {
          region = "Austria";
        } else {
          region = d.properties.name;
        }
        regionMenu.property("value", region);
        update();
      });

    let legendItems = [];
    if (c) {
      legendItems = [
        { color: classColor.optimal, label: "Optimal" },
        { color: classColor.tolerable, label: "Tolerable" },
        { color: classColor.unsuitable, label: "Unsuitable" }
      ];
    } else {
      legendItems = [
        { color: rainColor(rainMin), label: Math.round(rainMin) + " mm" },
        { color: rainColor(rainMean), label: Math.round(rainMean) + " mm" },
        { color: rainColor(rainMax), label: Math.round(rainMax) + " mm" }
      ];
    }


    const legend = d3.select("#map-legend");
    legend.selectAll("*").remove();
    legendItems.forEach((item, i) => {
      legend.append("rect")
        .attr("x", 60 + i * 130)
        .attr("y", 990)
        .attr("width", 18)
        .attr("height", 18)
        .attr("fill", item.color);
      legend.append("text")
        .attr("x", 86 + i * 130)
        .attr("y", 1004)
        .attr("font-size", 15)
        .text(item.label);
    });
  }

  function drawList(shown) {
    d3.select("#list-title").text("Suitability of each crop in " + region + " (2024 rain)");
    d3.select("#list-note").text("Share of the " + shown.length + " grid cells (1 km) in each class, by FAO ECOCROP rain ranges.");

    const list = [];
    for (const c of crops) {
      list.push({
        crop: c.crop,
        optimal: shown.filter(d => classOf(d.rain, c) === "optimal").length / shown.length * 100,
        tolerable: shown.filter(d => classOf(d.rain, c) === "tolerable").length / shown.length * 100,
        unsuitable: shown.filter(d => classOf(d.rain, c) === "unsuitable").length / shown.length * 100
      });
    }
    list.sort((a, b) => b.optimal - a.optimal);

    const x = d3.scaleLinear().domain([0, 100]).range([1130, 1450]);

    d3.select("#rows").selectAll("*").remove();
    const row = d3.select("#rows").selectAll("g")
      .data(list)
      .join("g")
      .attr("transform", (d, i) => "translate(0," + (330 + i * 50) + ")");

    row.append("text")
      .attr("x", 980)
      .attr("y", 26)
      .attr("font-size", 17)
      .attr("font-weight", d => {
        if (d.crop === crop) {
          return "bold";
        }
        return "normal";
      })
      .text(d => d.crop);
    row.append("rect")
      .attr("x", x(0))
      .attr("y", 8)
      .attr("width", d => x(d.optimal) - x(0))
      .attr("height", 26)
      .attr("fill", classColor.optimal);
    row.append("rect")
      .attr("x", d => x(d.optimal))
      .attr("y", 8)
      .attr("width", d => x(d.tolerable) - x(0))
      .attr("height", 26)
      .attr("fill", classColor.tolerable);
    row.append("rect")
      .attr("x", d => x(d.optimal + d.tolerable))
      .attr("y", 8)
      .attr("width", d => x(d.unsuitable) - x(0))
      .attr("height", 26)
      .attr("fill", classColor.unsuitable);

    row.append("text")
      .attr("x", 1550)
      .attr("y", 26)
      .attr("text-anchor", "end")
      .attr("font-size", 16)
      .attr("font-weight", "bold")
      .text(d => Math.round(d.optimal) + " %");
    row.append("text")
      .attr("x", 1650)
      .attr("y", 26)
      .attr("text-anchor", "end")
      .attr("font-size", 16)
      .text(d => Math.round(d.tolerable) + " %");
    row.append("text")
      .attr("x", 1750)
      .attr("y", 26)
      .attr("text-anchor", "end")
      .attr("font-size", 16)
      .text(d => Math.round(d.unsuitable) + " %");

    row.append("text")
      .attr("x", 1780)
      .attr("y", 26)
      .attr("font-size", 15)
      .attr("fill", "#1f5fbf")
      .attr("text-decoration", "underline")
      .style("cursor", "pointer")
      .text("View map")
      .on("click", (event, d) => {
        crop = d.crop;
        cropMenu.property("value", crop);
        update();
      });
  }
}

