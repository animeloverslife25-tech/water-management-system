"""GreenCity's local data store. Weights are measured in kilograms."""
import csv
import io
import json
import os
import random
from collections import Counter, defaultdict
from datetime import date, timedelta
from decimal import Decimal, InvalidOperation
from pathlib import Path

TYPES = ("Organic", "Plastic", "Paper", "Metal", "Glass")
FIELDS = ("id", "area", "type", "quantity", "date", "status", "recyclable")
LOW_RATE = 40
# EPA WARM v16, Exhibit 1-1. Net landfill minus recycling (compost for
# mixed organics), in metric tonnes CO2e per US short ton of material.
AVOIDED_PER_SHORT_TON = {
    "Organic": Decimal("0.31"), "Plastic": Decimal("0.95"),
    "Paper": Decimal("3.62"), "Metal": Decimal("4.41"), "Glass": Decimal("0.30"),
}
SHORT_TON_KG = Decimal("907.18474")
LANDFILL_KG_PER_M3 = 850  # Jabalpur municipal landfill design assumption.


def weight(value):
    try:
        number = Decimal(str(value))
        if number.is_finite() and 0 <= number <= 999999999 and number == round(number, 2):
            return number
    except InvalidOperation:
        pass
    raise ValueError("Enter a weight from 0 to 999,999,999 kg with up to two decimal places.")


def check_date(value):
    try:
        return date.fromisoformat(str(value)).isoformat()
    except ValueError:
        raise ValueError("Enter a valid date.") from None


def percent(part, total):
    return round(100 * part / total, 1) if total else 0


def csv_text(fields, rows):
    out = io.StringIO(newline="")
    writer = csv.DictWriter(out, fieldnames=fields, extrasaction="ignore")
    writer.writeheader()
    writer.writerows(rows)
    return out.getvalue()


def as_json(obj):
    return json.dumps(obj, default=float, ensure_ascii=False, indent=2)


def write_file(path, content):
    temp = path.with_suffix(".tmp")
    with temp.open("w", encoding="utf-8", newline="") as stream:
        stream.write(content)
    os.replace(temp, path)


class Store:
    def __init__(self, folder, demo=False):
        folder = Path(folder)
        folder.mkdir(parents=True, exist_ok=True)
        self.csv = folder / "collections.csv"
        self.json = folder / "recycling.json"
        if not self.csv.exists() and not self.json.exists():
            records, transactions = sample_data() if demo else ([], [])
            write_file(self.csv, csv_text(FIELDS, records))
            write_file(self.json, as_json(transactions))
        self.load()

    def load(self):
        with self.csv.open(encoding="utf-8-sig", newline="") as stream:
            self.records = {}
            for row in csv.DictReader(stream):
                row["quantity"] = weight(row["quantity"])
                row["recyclable"] = weight(row["recyclable"])
                self.records[row["id"]] = row
        items = json.loads(self.json.read_text(encoding="utf-8-sig"))
        self.transactions = {}
        for item in items:
            item["quantity"] = weight(item["quantity"])
            self.transactions[item["id"]] = item

    def rows(self):
        amounts = Counter()
        for item in self.transactions.values():
            amounts[item["collection"]] += item["quantity"]
        rows = [dict(row, recycled=amounts[row["id"]]) for row in self.records.values()]
        return sorted(reversed(rows), key=lambda r: r["date"], reverse=True)

    def save_collection(self, data):
        key = data.get("id")
        if key and key not in self.records:
            raise ValueError("Collection not found.")
        key = key or f"GC-{1001 + len(self.records)}"
        if not isinstance(data.get("area"), str):
            raise ValueError("Enter an area name.")
        area = " ".join(data["area"].split())
        if not 1 <= len(area) <= 60 or area[0] in "=+-@":
            raise ValueError("Enter an area name of up to 60 characters starting with a name or number.")
        area = next((r["area"] for r in self.records.values()
                     if r["area"].casefold() == area.casefold()), area)
        day = check_date(data.get("date"))
        kind, status = data.get("type"), data.get("status")
        if kind not in TYPES or status not in ("Collected", "Pending"):
            raise ValueError("Choose a waste type and collection status.")
        if status == "Collected" and day > date.today().isoformat():
            raise ValueError("Future pickups must be pending.")
        quantity = weight(data.get("quantity"))
        recyclable = weight(data.get("recyclable"))
        if not quantity or recyclable > quantity:
            raise ValueError("Quantity must be positive and at least as large as the recyclable weight.")
        linked = [t for t in self.transactions.values() if t["collection"] == key]
        if linked and (status == "Pending" or day > min(t["date"] for t in linked)
                       or recyclable < sum(t["quantity"] for t in linked)):
            raise ValueError("Check the existing recycling dates and weights before changing this pickup.")
        row = dict(id=key, area=area, type=kind, quantity=quantity, date=day,
                   status=status, recyclable=recyclable)
        updated = {**self.records, key: row}
        write_file(self.csv, csv_text(FIELDS, updated.values()))
        self.records = updated
        return key

    def save_transaction(self, data):
        key = data.get("id")
        if key and key not in self.transactions:
            raise ValueError("Transaction not found.")
        key = key or f"RC-{1001 + len(self.transactions)}"
        pickup = self.records.get(data.get("collection"))
        if not pickup or pickup["status"] != "Collected":
            raise ValueError("Select a completed collection.")
        day = check_date(data.get("date"))
        if not pickup["date"] <= day <= date.today().isoformat():
            raise ValueError("Recycling must be on or after collection and no later than today.")
        quantity = weight(data.get("quantity"))
        used = sum(t["quantity"] for t in self.transactions.values()
                   if t["collection"] == pickup["id"] and t["id"] != key)
        if not 0 < quantity <= pickup["recyclable"] - used:
            raise ValueError(f'Enter a positive weight of at most {pickup["recyclable"] - used} kg.')
        row = dict(id=key, collection=pickup["id"], date=day, quantity=quantity)
        updated = {**self.transactions, key: row}
        write_file(self.json, as_json(list(updated.values())))
        self.transactions = updated
        return key


def environmental_impact(material, recovered):
    """Use recorded recovery, never the potentially recyclable amount."""
    total = sum(material.values())
    diverted = sum(recovered.values())
    represented = sum(value > 0 for value in material.values())
    avoided = {kind: recovered[kind] * factor * 1000 / SHORT_TON_KG
               for kind, factor in AVOIDED_PER_SHORT_TON.items()}
    return dict(represented=represented, diversity=percent(represented, len(TYPES)),
                diversion=percent(diverted, total) if total else None,
                recovered=recovered, avoidedByType=avoided, co2eKg=sum(avoided.values()),
                landfillM3=diverted / LANDFILL_KG_PER_M3, density=LANDFILL_KG_PER_M3)


def summarize(rows):
    areas = defaultdict(lambda: dict(total=0, recycled=0, recyclable=0, pending=0, pickups=0))
    material = dict.fromkeys(TYPES, 0)
    recovered = dict.fromkeys(TYPES, 0)
    frequency = Counter()
    for row in rows:
        group = areas[row["area"]]
        if row["status"] == "Pending":
            group["pending"] += 1
            continue
        for field in ("recycled", "recyclable"):
            group[field] += row[field]
        group["total"] += row["quantity"]
        group["pickups"] += 1
        material[row["type"]] += row["quantity"]
        recovered[row["type"]] += row["recycled"]
        frequency[row["type"]] += 1
    ranked = sorted(areas.items(), key=lambda item: -item[1]["total"])
    for name, group in ranked:
        group.update(area=name, rate=percent(group["recycled"], group["total"]))
        group["low"] = bool(group["total"] and group["rate"] < LOW_RATE)
    totals = {key: sum(g[key] for g in areas.values())
              for key in ("total", "recycled", "recyclable", "pending", "pickups")}
    count = sum(bool(g["pickups"]) for g in areas.values())
    return dict(**totals, rate=percent(totals["recycled"], totals["total"]),
                average=round(totals["total"] / count, 2) if count else 0,
                common=[k for k in frequency if frequency[k] == max(frequency.values())],
                materials=material, areas=[g for _, g in ranked], threshold=LOW_RATE,
                impact=environmental_impact(material, recovered))


def snapshot(store, days):
    rows = store.rows()
    today = date.today()
    start = today - timedelta(days=days - 1) if days else None
    current = [r for r in rows if not days or start.isoformat() <= r["date"] <= today.isoformat()]
    previous = [r for r in rows if days and
                (start - timedelta(days=days)).isoformat() <= r["date"] < start.isoformat()]
    return dict(rows=rows, transactions=list(store.transactions.values())[::-1],
                today=today.isoformat(), start=start.isoformat() if start else "",
                stats=summarize(current), previous=summarize(previous), types=TYPES)


def sample_data():
    """Fictional Bengaluru pickups for the separate demo workspace."""
    rng = random.Random(24)
    areas = ["Indiranagar", "Koramangala", "Jayanagar", "Whitefield", "HSR Layout",
             "Malleshwaram", "JP Nagar", "Rajajinagar"]
    records, transactions = [], []
    for ago in reversed(range(60)):
        day = (date.today() - timedelta(days=ago)).isoformat()
        target = [2480, 1920, 2250, 1480, 1820, 1240, 980][ago] if ago < 7 else rng.randrange(850, 2050)
        parts = [rng.randint(8, 26) for _ in range(8)]
        total = 0
        for i, part in enumerate(parts):
            area = areas[(i + ago * 3) % 8]
            kind = rng.choices(TYPES, [34, 26, 19, 13, 8])[0]
            pending = ago < 7 and i in ([3, 6] if ago in (0, 2, 5) else [4])
            qty = round(target * part / sum(parts))
            if i == 7:
                qty = target - total
            if not pending:
                total += qty
            available = round(qty * rng.uniform(.68, .99))
            key = f"GC-{1001 + len(records)}"
            records.append(dict(id=key, area=area, date=day, type=kind, quantity=qty,
                                status="Pending" if pending else "Collected", recyclable=available))
            if not pending:
                ratio = rng.uniform(.24, .46) if area in areas[3:5] else rng.uniform(.68, .99)
                transactions.append(dict(id=f"RC-{1001 + len(transactions)}", collection=key,
                                         date=day, quantity=round(available * ratio)))
    return records, transactions
