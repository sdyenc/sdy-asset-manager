from __future__ import annotations

import json
import re
import sys
from datetime import date, datetime
from pathlib import Path
from typing import Any

import openpyxl


PLATE_PATTERN = re.compile(r"^\d{2,3}\s*[가-힣]\s*\d{4}$")
DATE_PATTERN = re.compile(r"(20\d{2})[.\-/](\d{1,2})[.\-/](\d{1,2})")


def clean_lines(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, (date, datetime)):
        return value.strftime("%Y-%m-%d")
    lines = []
    for line in str(value).replace("\r", "").split("\n"):
        cleaned = re.sub(r"[ \t]+", " ", line).strip()
        if cleaned:
            lines.append(cleaned)
    return "\n".join(lines)


def clean_inline(value: Any) -> str:
    return " ".join(clean_lines(value).splitlines())


def normalize_plate(value: Any) -> str:
    return re.sub(r"\s+", "", clean_inline(value))


def iso_date(value: Any) -> str | None:
    if value is None or value == "":
        return None
    if isinstance(value, (date, datetime)):
        return value.strftime("%Y-%m-%d")
    match = DATE_PATTERN.search(str(value))
    if not match:
        return None
    year, month, day = (int(part) for part in match.groups())
    return f"{year:04d}-{month:02d}-{day:02d}"


def amount(value: Any) -> int | float | None:
    if value is None or value == "":
        return None
    if isinstance(value, (int, float)):
        return int(value) if float(value).is_integer() else value
    match = re.search(r"[\d,]+(?:\.\d+)?", str(value))
    if not match:
        return None
    number = float(match.group(0).replace(",", ""))
    return int(number) if number.is_integer() else number


def vehicle_from_row(sheet: Any, row: int, archived: bool) -> dict[str, Any]:
    inspection_period = clean_inline(sheet.cell(row, 8).value)
    inspection_expiry = iso_date(sheet.cell(row, 26).value)
    if inspection_expiry is None:
        matches = DATE_PATTERN.findall(inspection_period)
        if matches:
            year, month, day = (int(part) for part in matches[-1])
            inspection_expiry = f"{year:04d}-{month:02d}-{day:02d}"

    status_label = clean_inline(sheet.cell(row, 2).value) if archived else "운영 중"
    return {
        "registrationNo": normalize_plate(sheet.cell(row, 4).value),
        "user": clean_inline(sheet.cell(row, 5).value),
        "completionDate": clean_inline(sheet.cell(row, 6).value),
        "vehicleType": clean_inline(sheet.cell(row, 7).value) or "차종 미입력",
        "inspectionPeriod": inspection_period,
        "inspectionExpiry": inspection_expiry,
        "useStartDate": iso_date(sheet.cell(row, 9).value),
        "useStartText": clean_inline(sheet.cell(row, 9).value),
        "insuranceStart": iso_date(sheet.cell(row, 10).value),
        "insuranceEnd": iso_date(sheet.cell(row, 11).value),
        "insurer": clean_inline(sheet.cell(row, 12).value),
        "emergencyCoverage": clean_inline(sheet.cell(row, 13).value),
        "emergencyPhone": clean_inline(sheet.cell(row, 14).value),
        "driverScope": clean_inline(sheet.cell(row, 15).value),
        "transmission": clean_inline(sheet.cell(row, 16).value),
        "vehicleValueManwon": amount(sheet.cell(row, 17).value),
        "insurancePremium": amount(sheet.cell(row, 23).value),
        "note": clean_lines(sheet.cell(row, 24).value),
        "repairHistory": clean_lines(sheet.cell(row, 25).value),
        "modelYear": clean_inline(sheet.cell(row, 27).value),
        "equipment": clean_inline(sheet.cell(row, 28).value),
        "status": "처분·이전" if archived else "운영 중",
        "statusLabel": status_label or "처분·이전",
    }


def main() -> None:
    if len(sys.argv) != 3:
        raise SystemExit("usage: import-vehicle-assets.py SOURCE.xlsx OUTPUT.json")

    source = Path(sys.argv[1])
    output = Path(sys.argv[2])
    workbook = openpyxl.load_workbook(source, data_only=True)
    sheet = workbook["차량보유 및 보험가입 현황"]

    vehicles: list[dict[str, Any]] = []
    for row in range(4, sheet.max_row + 1):
        raw_plate = clean_inline(sheet.cell(row, 4).value)
        if not PLATE_PATTERN.fullmatch(raw_plate):
            continue
        archived = row >= 55
        vehicles.append(vehicle_from_row(sheet, row, archived))

    plates = [vehicle["registrationNo"] for vehicle in vehicles]
    if len(plates) != len(set(plates)):
        raise ValueError("duplicate vehicle registration numbers found")
    if len(vehicles) < 1:
        raise ValueError("no vehicles found")

    output.write_text(
        json.dumps(vehicles, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    active = sum(vehicle["status"] == "운영 중" for vehicle in vehicles)
    print(f"Imported {len(vehicles)} vehicles: {active} active, {len(vehicles) - active} archived")


if __name__ == "__main__":
    main()
