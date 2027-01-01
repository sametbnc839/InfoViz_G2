from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]
DATA_DIR = PROJECT_ROOT / "data"

# Adds temperature, frost and elevation to cells.csv, and the full crop
# requirements to crops.csv, so that the page can use the suitability model
# described in our Group Assignment 2 report (section 2.3).
#
# Run it after prepare.py. Two input files must be in data/:
#   SPARTACUS_2024_complete_renamed.nc    (daily weather)
#   ECOCROP_growing_seasons_2024.csv      (from G2_Data_Description.ipynb)
import numpy as np
import pandas as pd
import xarray as xr

# name on the page -> scientific name in ECOCROP
SPECIES = {
    "Sugar beet": "Beta vulgaris var. saccharifera",
    "Soft wheat": "Triticum aestivum",
    "Rapeseed": "Brassica napus",
    "Barley": "Hordeum vulgare",
    "Pumpkin": "Cucurbita pepo",
    "Soybean": "Glycine max",
    "Sunflower": "Helianthus annuus",
    "Potato": "Solanum tuberosum",
    "Durum wheat": "Triticum durum",
    "Maize": "Zea mays",
    "Grapevine": "Vitis vinifera",
    "Rye": "Secale cereale",
}

climate = xr.open_dataset(DATA_DIR / "SPARTACUS_2024_complete_renamed.nc")
seasons = pd.read_csv(DATA_DIR / "ECOCROP_growing_seasons_2024.csv").set_index("scientific_name")
cells = pd.read_csv(DATA_DIR / "cells.csv")[["x", "y", "state", "rain"]]

# position of every cell in the weather grid
col = climate.get_index("x").get_indexer(cells["x"])
row = climate.get_index("y").get_indexer(cells["y"])
assert (col >= 0).all() and (row >= 0).all()


def daily(name):
    """Table with one row per day and one column per cell."""
    data = climate[name]
    return np.stack([data.isel(time=i).values[row, col] for i in range(data.sizes["time"])])


mean_temp = daily("true_mean_temperature")
min_temp = daily("min_temperature")
cells["rain"] = daily("precipitation_sum").sum(axis=0).round(1)
cells["elev"] = climate["elevation"].values[row, col].round().astype(int)

day_names = list(climate.get_index("time").strftime("%m-%d"))
crops = []
for name, species in SPECIES.items():
    s = seasons.loc[species]
    key = name.lower().replace(" ", "_")

    # days of the growing season; a season may run over the end of the year
    days = (day_names.index(s["season_start"]) + np.arange(int(s["season_duration"]))) % len(day_names)
    cells["temp_" + key] = mean_temp[days].mean(axis=0).round(3)
    if pd.notna(s["killing_temp"]):
        cells["min_" + key] = min_temp[days].min(axis=0).round(1)

    crops.append({
        "crop": name, "key": key, "species": species,
        "rain_min": s["abs_rain_min"], "opt_min": s["opt_rain_min"],
        "opt_max": s["opt_rain_max"], "rain_max": s["abs_rain_max"],
        "temp_min": s["abs_temp_min"], "temp_opt_min": s["opt_temp_min"],
        "temp_opt_max": s["opt_temp_max"], "temp_max": s["abs_temp_max"],
        "max_altitude": s["max_altitude"], "killing_temp": s["killing_temp"],
        "season_start": "2024-" + s["season_start"], "season_end": "2024-" + s["season_end"],
    })

cells.to_csv(DATA_DIR / "cells.csv", index=False)
pd.DataFrame(crops).to_csv(DATA_DIR / "crops.csv", index=False)
print(len(cells), "cells and", len(crops), "crops saved")
