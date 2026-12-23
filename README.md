# GreenCity

A local Python dashboard for waste collection and recycling monitoring. This project uses the Python standard library, HTML, CSS, JavaScript and original SVG illustrations. It works offline.

## Run on Windows

1. Extract the ZIP if you received the project as an archive.
2. Double-click the **GreenCity** desktop shortcut if installed, or **Start GreenCity.bat** in this folder. Keep the Python terminal open while you use the app. The shortcut starts it minimized.
3. In a fresh extracted copy, the terminal prompts you to choose and confirm an admin password of at least 12 characters. Typed passwords stay hidden. The installed copy already has an administrator.
4. Open [GreenCity](http://127.0.0.1:8000/) if a browser did not open automatically. Sign in as **admin**. Press Ctrl+C in the server terminal to stop it.

From a terminal in this folder, run `python app.py --open`. If another application occupies port 8000, use `python app.py --port 8080 --open`. Tested on Python 3.13. No pip packages are required.

## Admin account

Select the **MA** avatar to change your password or sign out. Changing the password signs out every session. A session lasts up to eight hours and ends when the Python server stops. If you forget your password, stop the server, run `python app.py --reset-password` from this folder, then reopen GreenCity.

The installed desktop shortcut points to this project's folder and Python installation. Moving them will require updating the shortcut. The ZIP excludes local records and the admin password hash. A new installation uses its own password.

## Quick tour

- **Dashboard** opens the dark green Waste overview with fictional Bengaluru records. The date selector updates the summary, trend, composition and recent pickups. The area selector affects the trend chart. Hover over a date to see weights. Select the arrow next to Waste composition for exact kilograms by material.
- **My workspace** starts empty. Click the workspace name in the sidebar or the MA avatar to switch. The browser remembers the selection. Open the menu at the top left on narrow screens.
- **Collections** lets you enter an area, one of five materials, total kilograms, recyclable kilograms, date and status. IDs are automatic. A pending pickup can use estimated weights. Edit the row to enter final weights and mark it collected. The Pending pickups sidebar button or mobile bell lists pending pickups across all dates. Search by ID, area or type and use the status and material filters to narrow the list.
- **Recycling** lets you log one or more transactions against a collected load. Click a transaction to correct its weight or date. A collection row also has a Log recycling shortcut if material is available.
- **Analytics** shows the three areas with the most collected waste, the most frequent waste category, recycling performance, and totals by area and material.
- **Reports** exports the entire collection register as CSV and the transaction history as JSON. The area CSV and printable environmental report use the selected period. Choose Print / Save PDF and select a PDF destination in your browser to save the report.
- **[Environment Performance Report](http://127.0.0.1:8000/#environment)** compares collection and recovery for each material. Select a time period and use Print / Save PDF to share the breakdown. The four impact cards also appear at the bottom of Reports.

## Environmental impact

Material diversity is the percentage of GreenCity's five categories present in completed pickups. Two types out of five give 40%, regardless of their relative weights. Landfill diversion counts recorded recycling divided by collected weight. It is unavailable when the period has no completed pickups. Other diversion methods are not tracked separately.

GreenCity compares recorded recovery with a scenario in which the same waste would go to landfill. These are planning estimates. Local conditions and specific material mixes may differ.

- Estimated CO₂e avoided uses [US EPA WARM v16, Exhibit 1-1, pages 6–7](https://www.epa.gov/system/files/documents/2024-01/warm_management_practices_v16_dec.pdf#page=6). The net landfill factor minus the recovery factor gives 0.31 for mixed organics (assuming composting), 0.95 for mixed plastics, 3.62 for general mixed paper, 4.41 for mixed metals and 0.30 for glass, in metric tonnes CO₂e per short ton. Multiply recovered kilograms by the corresponding factor and by 1,000 / 907.18474, then sum the results for kilograms CO₂e.
- Estimated landfill space saved divides recovered kilograms by 850 kg/m³, using a design density from the [Jabalpur municipal landfill project, page 8](https://www.mppcb.mp.gov.in/pdf/PH_Summ-MC_Jabalpur-Eng.pdf#page=8). The result excludes soil cover. The density and material factors are defined in `greencity.py`.

## How the figures work

All weights use kilograms with up to two decimal places. Pending pickups count toward pending totals only. Future pickups must remain pending. The default seven-day window ends today. All time includes future pending pickups. Comparisons use the immediately preceding window. Recycling rate changes use percentage points (pp). If the previous value was zero, changes are shown as absolute amounts.

Recyclable weight is the eligible portion recorded at pickup. Non-recyclable weight is total collected minus recyclable. Actual recycled weight is the sum of linked recycling transactions. Transactions cannot exceed the eligible portion or predate collection. Analytics assign recycled weight to the original collection date to compare the same loads.

The recycling rate is 100 times actual recycled weight divided by total collected weight. An area with completed collections and a displayed rate below 40% is flagged low. Change `LOW_RATE` in `greencity.py` and restart to use another cutoff. Average waste per area divides the total by the number of areas with completed collections. Most frequent material counts completed pickups and includes ties.

## Storage and testing

The server reads previous records at startup and saves successful edits immediately. The local register is in `data/local/collections.csv` and linked transactions are in `data/local/recycling.json`. The demo uses `data/demo/` and generates sample records on first run. Both folders are created automatically. Keep the two files in each workspace together when making backups. Stop the server before restoring files.

The server listens on the local computer only. The single admin account controls browser access to both workspaces and their downloads. Anyone with direct access to the project folder can read the CSV and JSON files or reset the password. Files in a synchronized folder may be synced by that folder's provider. Keep the data folder private, including the salted password hash in `data/admin.json`.

Run `python -m unittest -v` to check validation, date windows, reports, persistence and the web API. Tests use temporary records and a local test server.
