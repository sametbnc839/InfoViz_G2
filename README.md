## How To Run
The page needs a local server. Opening index.html directly does not work. You can use live server extension on your IDE or run python -m http.server and open http://localhost:8000.

## Files
- index.html: the page file
- main.js: js code
- prepare.py: generates data used in project
- data/cells.csv: rain of every 1 km cell
- data/crops.csv: rain needs of crops (from ECOCROP)
- data/states.geojson: borders of the Austrian states

## How Classes Work
Each cell is compared with the crop's rain range from ECOCROP. Optimal, tolerable, unsuitable calculated with opt_min and opt_max from ECOCORP and rain_min, rain_max. 

The total rainfall of each 1 km cell in 2024 is compared with the crop's ECOCROP values. A cell is optimal when its rainfall lies between opt_min and opt_max. 
Cells outside this optimum that still stay within rain_min and rain_max count as tolerable. Everything below rain_min or above rain_max is unsuitable. 
The percentages give the share of cells in the selected region for each class.

## Checking The Data 
You only need this if you want to change or check the data. The input files are too big for GitHub (and my internet connection :D), so put them in data/ yourself and run the prepare.py file.
