import os
import geopandas as gpd

english = {"Wien": "Vienna", "Niederösterreich": "Lower Austria", "Oberösterreich": "Upper Austria",
           "Steiermark": "Styria", "Kärnten": "Carinthia", "Tirol": "Tyrol"}

states = gpd.read_file(os.path.expanduser("~/Desktop/InfoVis/laender_95_geo.json")).to_crs(3416)
states["name"] = states["name"].replace(english)
states[["name", "geometry"]].to_file("data/states.geojson", driver="GeoJSON", COORDINATE_PRECISION=0)
print("saved")