"""Downloads DGCA's monthly domestic traffic reports (PDF) into data/raw/dgca/.

Run on YOUR computer (needs internet):
    python src/fetch_dgca.py                 # Jan 2023 to last month
    python src/fetch_dgca.py --start 2022-01 # go further back

DGCA keeps the reports in a public file store, but the file names are not consistent
(e.g. 'April2023.pdf', 'Traffic data Jan 2021.pdf', 'traffic Data Oct 25.pdf',
'traffic Data June 26.pdf'). So for each month the script tries the known naming
patterns until one exists. Files are saved untouched as YYYY-MM.pdf, and the original
URL is recorded in data/raw/dgca/_download_log.csv.

Resumable: months already downloaded are skipped.
"""
import argparse, calendar, csv, datetime, pathlib, time, urllib.error, urllib.parse, urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "raw" / "dgca"
BASE = ("https://public-prd-dgca.s3.ap-south-1.amazonaws.com/InventoryList/dataReports/"
        "aviationDataStatistics/airTransport/domestic/airTraffic/")
UA = {"User-Agent": "Mozilla/5.0 (headwind-portfolio-project)"}


def candidates(y, m):
    full = calendar.month_name[m]            # 'January'
    abbr = calendar.month_abbr[m]            # 'Jan'
    names = [abbr, full] + (["Sept"] if m == 9 else [])
    yy, yyyy = f"{y % 100:02d}", str(y)
    seen = []
    # most common recent patterns first
    for pre in ["traffic Data ", "Traffic Data ", "Traffic data ", "traffic data ", "TRAFFIC DATA "]:
        for n in names:
            for yr in (yy, yyyy):
                seen.append(f"{pre}{n} {yr}.pdf")
    for n in names:                           # older pattern: 'April2023.pdf', 'Dec2021.pdf'
        for yr in (yyyy, yy):
            seen += [f"{n}{yr}.pdf", f"{n} {yr}.pdf", f"{n}-{yr}.pdf", f"{n.upper()}{yr}.pdf"]
    out = []
    for s in seen:
        if s not in out:
            out.append(s)
    return out


def exists(url):
    req = urllib.request.Request(url, headers=UA, method="HEAD")
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status == 200
    except urllib.error.HTTPError:
        return False
    except urllib.error.URLError:
        time.sleep(2)
        return False


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--start", default="2023-01")
    ap.add_argument("--end", default=None, help="YYYY-MM (default: last month)")
    args = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    today = datetime.date.today()
    end = args.end or (f"{today.year}-{today.month - 1:02d}" if today.month > 1 else f"{today.year - 1}-12")
    y, m = map(int, args.start.split("-"))
    ey, em = map(int, end.split("-"))

    log_path = OUT / "_download_log.csv"
    log = list(csv.DictReader(log_path.open())) if log_path.exists() else []
    missing = []
    while (y, m) <= (ey, em):
        target = OUT / f"{y}-{m:02d}.pdf"
        if target.exists():
            y, m = (y + 1, 1) if m == 12 else (y, m + 1)
            continue
        found = None
        for name in candidates(y, m):
            url = BASE + urllib.parse.quote(name)
            if exists(url):
                found = url
                break
        if found:
            with urllib.request.urlopen(urllib.request.Request(found, headers=UA), timeout=60) as r:
                data = r.read()
            target.write_bytes(data)
            log.append({"month": f"{y}-{m:02d}", "url": found,
                        "downloaded_utc": datetime.datetime.utcnow().isoformat(timespec="seconds"),
                        "bytes": len(data)})
            print(f"  {y}-{m:02d}  OK   {urllib.parse.unquote(found.rsplit('/', 1)[1])}")
        else:
            missing.append(f"{y}-{m:02d}")
            print(f"  {y}-{m:02d}  not found on DGCA's file store")
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)

    with log_path.open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["month", "url", "downloaded_utc", "bytes"])
        w.writeheader()
        w.writerows(log)
    have = len(list(OUT.glob("20*.pdf")))
    print(f"\nDone. {have} monthly reports in {OUT}")
    if missing:
        print("Missing months (not on DGCA's file store; if you find one, save it as data/raw/dgca/YYYY-MM.pdf):", ", ".join(missing))


if __name__ == "__main__":
    main()
