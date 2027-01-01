from pathlib import Path
import pandas as pd
import xarray as xr
import geopandas as gpd


PROJECT_ROOT = Path(__file__).resolve().parents[2]
DATA_DIR = PROJECT_ROOT / "data"

climate = xr.open_dataset(DATA_DIR / "SPARTACUS_2024_complete_renamed.nc")
states = gpd.read_file(DATA_DIR / "austria_states.geojson")
ecocrop = pd.read_csv(DATA_DIR / "ecocrop.csv")
parcels = pd.read_parquet(DATA_DIR / "austria_agriculture_climate_2024_clean.parquet", columns=["area_ha", "eco_name"])

rain = climate["precipitation_sum"].sum("time")
cells = rain.to_dataframe(name="rain").reset_index()
mask = climate["spatial_mask"].to_dataframe(name="mask").reset_index()
cells["mask"] = mask["mask"]
cells = cells[cells["mask"] == 1]
cells["rain"] = cells["rain"].round().astype(int)

english = {"Wien": "Vienna", "Niederösterreich": "Lower Austria", "Oberösterreich": "Upper Austria",
           "Steiermark": "Styria", "Kärnten": "Carinthia", "Tirol": "Tyrol"}
states["name"] = states["name"].replace(english)
states = states[["name", "geometry"]].to_crs("EPSG:3416")

points = gpd.GeoDataFrame(cells, geometry=gpd.points_from_xy(cells["x"], cells["y"]), crs="EPSG:3416")
inside = gpd.sjoin(points, states, how="left", predicate="within")
cells["state"] = inside["name"].values
outside = cells["state"].isna()
nearest = gpd.sjoin_nearest(points[outside.values], states, how="left")
nearest = nearest[~nearest.index.duplicated()]
cells.loc[outside, "state"] = nearest["name"].values

cells = cells[["x", "y", "state", "rain"]]
cells["x"] = cells["x"].astype(int)
cells["y"] = cells["y"].astype(int)

area = parcels.groupby("eco_name")["area_ha"].sum().sort_values(ascending=False)
top = list(area.index[:12])
crops = ecocrop[ecocrop["NAME"].isin(top)]
crops = crops[["NAME", "RMIN", "ROPMN", "ROPMX", "RMAX"]]
crops.columns = ["crop", "rain_min", "opt_min", "opt_max", "rain_max"]

names = {"Wheat, common": "Soft wheat", "Soyabean": "Soybean", "Swede rap": "Rapeseed",
         "Vegetable marrow": "Pumpkin", "European wine grape": "Grapevine", "Wheat, durum *": "Durum wheat"}
crops["crop"] = crops["crop"].replace(names)

cells.to_csv(DATA_DIR / "cells.csv", index=False)
crops.to_csv(DATA_DIR / "crops.csv", index=False)
states.to_file(DATA_DIR / "states.geojson", driver="GeoJSON")

print(len(cells), "grid cells,", outside.sum(), "of them given to the nearest state")
print(len(crops), "crops")




