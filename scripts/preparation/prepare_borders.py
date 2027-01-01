from pathlib import Path
import geopandas as gpd


PROJECT_ROOT = Path(__file__).resolve().parents[2]
DATA_DIR = PROJECT_ROOT / "data"

english = {"Wien": "Vienna", "Niederösterreich": "Lower Austria", "Oberösterreich": "Upper Austria",
           "Steiermark": "Styria", "Kärnten": "Carinthia", "Tirol": "Tyrol"}

states = gpd.read_file(Path.home() / "Desktop/InfoVis/laender_95_geo.json").to_crs(3416)
states["name"] = states["name"].replace(english)
states[["name", "geometry"]].to_file(DATA_DIR / "states.geojson", driver="GeoJSON", COORDINATE_PRECISION=0)
print("saved")
