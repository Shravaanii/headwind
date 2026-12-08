"""Reads every DGCA monthly report in data/raw/dgca/ and writes tidy CSVs to data/clean/.

    python src/parse_dgca.py

What it extracts from each report (report month = file name, e.g. 2025-12.pdf):
  * industry  : cancellation rate, complaints, complaints per 10k, pax affected (CAR summary)
  * airline   : cancellation rate, OTP (metro airports), complaints and per 10k (Table 2)
  * monthly   : passengers + market share for EVERY month of the year so far (market share table)
                and load factor for every month so far (Table 1), so one report fills earlier months
  * airport   : OTP by airport (all airlines) and by airline x airport
  * reasons   : cancellation, complaint and delay reasons (% shares)

Every number keeps the file it came from. Nothing is typed by hand.
"""
import csv, math, pathlib, re, sys
import pdfplumber

ROOT = pathlib.Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw" / "dgca"
CLEAN = ROOT / "data" / "clean"
MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
NUM = r"-?\d+(?:\.\d+)?"
AIRPORTS = {"BLR", "DEL", "HYD", "BOM", "MAA", "CCU", "AMD", "COK", "GAU", "LKO", "PNQ", "GOI", "GOX", "JAI", "CCJ"}
WARN = []


def warn(f, msg):
    WARN.append(f"{f}: {msg}")


def is_num(s):
    return re.fullmatch(NUM + r"\*?", s) is not None     # '4.15*' = value with a footnote


def clean_name(s):
    return re.sub(r"\s+", " ", s.replace("*", "")).strip()


# ----------------------------------------------------------------- text helpers
def page_texts(pdf):
    return [(pg, pg.extract_text() or "") for pg in pdf.pages]


def find_page(pages, *keys):
    for pg, t in pages:
        if all(k.lower() in t.lower() for k in keys):
            return pg, t
    return None, ""


def bar_lines(lines, start_idx):
    """Read 'Name 12.3' lines after start_idx until the chart axis line ('0.00 10.00 ...' or '0 20 40')."""
    out = []
    for ln in lines[start_idx + 1:]:
        s = ln.strip()
        if re.fullmatch(rf"(?:{NUM}\s+){{3,}}{NUM}", s):        # axis line
            break
        m = re.fullmatch(rf"(.+?)\s+({NUM})", s)
        if m and not is_num(m.group(1)):
            out.append((clean_name(m.group(1)), float(m.group(2))))
        elif out:
            break
    return out


def nearest_labels(page, labels, region_top=None, region_bottom=None):
    """Pie-chart labels: match each label to the nearest 'x%' word on the page (or inside a band)."""
    words = page.extract_words(keep_blank_chars=False, use_text_flow=False)
    if region_top is not None:
        words = [w for w in words if region_top <= w["top"] <= region_bottom]
    found = {}
    # labels glued to their value, e.g. 'Technical2.3%'
    glued = re.compile(r"^([A-Za-z][A-Za-z ]*?)(\d+(?:\.\d+)?)%$")
    for w in words:
        m = glued.match(w["text"])
        if m and m.group(1).strip().lower() in {l.lower() for l in labels}:
            lab = next(l for l in labels if l.lower() == m.group(1).strip().lower())
            found[lab] = float(m.group(2))
    pct = [w for w in words if re.fullmatch(r"\d+(?:\.\d+)?%", w["text"])]
    # build label word boxes (labels can be 2 words, e.g. 'Flight Problem')
    boxes = []
    for lab in labels:
        if lab in found:
            continue
        parts = lab.split()
        for i, w in enumerate(words):
            if w["text"].lower() != parts[0].lower():
                continue
            seq = words[i:i + len(parts)]
            if len(seq) == len(parts) and all(a["text"].lower() == b.lower() for a, b in zip(seq, parts)):
                x = (seq[0]["x0"] + seq[-1]["x1"]) / 2
                y = (seq[0]["top"] + seq[0]["bottom"]) / 2
                boxes.append((lab, x, y))
                break
        else:
            # two-word label broken over two lines ('Customer' / 'Service'): anchor on the first word
            if len(parts) > 1:
                w = next((w for w in words if w["text"].lower() == parts[0].lower()), None)
                if w:
                    boxes.append((lab, (w["x0"] + w["x1"]) / 2, (w["top"] + w["bottom"]) / 2))
    used = set()
    pairs = []
    for lab, x, y in boxes:
        for j, w in enumerate(pct):
            px, py = (w["x0"] + w["x1"]) / 2, (w["top"] + w["bottom"]) / 2
            pairs.append((math.hypot(px - x, (py - y) * 1.5), lab, j))
    pairs.sort()
    for d, lab, j in pairs:
        if lab in found or j in used:
            continue
        found[lab] = float(pct[j]["text"].rstrip("%"))
        used.add(j)
    return found


# ----------------------------------------------------------------- table with 2-line airline header
def column_table(page, first_row_regex, stop_regex=None):
    """Tables whose header is airline names split over two lines. Uses x-positions of the first data row's
    numbers as column anchors and assigns header words to the nearest anchor."""
    words = page.extract_words()
    lines = {}
    for w in words:
        key = round(w["top"])
        lines.setdefault(key, []).append(w)
    keys = sorted(lines)
    # merge lines within 2px
    merged = []
    for k in keys:
        if merged and k - merged[-1][0] <= 2:
            merged[-1][1].extend(lines[k])
        else:
            merged.append([k, list(lines[k])])
    rows = [(k, sorted(ws, key=lambda w: w["x0"])) for k, ws in merged]
    first = None
    for i, (k, ws) in enumerate(rows):
        txt = " ".join(w["text"] for w in ws)
        nums = [w for w in ws if is_num(w["text"]) or w["text"] == "-"]
        if re.search(first_row_regex, txt) and len(nums) >= 3:
            first = i
            break
    if first is None:
        return None, []
    anchors = [((w["x0"] + w["x1"]) / 2) for w in rows[first][1] if is_num(w["text"]) or w["text"] == "-"]
    gap = min(b - a for a, b in zip(anchors, anchors[1:])) if len(anchors) > 1 else 50
    # header = up to 4 text lines above the first data row
    head = {i: [] for i in range(len(anchors))}
    for k, ws in rows[max(0, first - 4):first]:
        for w in ws:
            if is_num(w["text"]):
                continue
            cx = (w["x0"] + w["x1"]) / 2
            if cx < anchors[0] - gap * 0.75:
                continue
            j = min(range(len(anchors)), key=lambda a: abs(anchors[a] - cx))
            head[j].append((k, w["x0"], w["text"]))
    names = []
    for j in range(len(anchors)):
        toks = [t for _, _, t in sorted(head[j])]
        names.append(clean_name(" ".join(toks)))
    return names, rows[first:]


def column_names(page, first_row_regex, f):
    names, rows = column_table(page, first_row_regex)
    if names:
        names = [resolve_header(n, f) for n in names]
    return names, rows


def nums_in(ws):
    return [None if w["text"] == "-" else float(w["text"].rstrip("*")) for w in ws if is_num(w["text"]) or w["text"] == "-"]


def load_aliases():
    path = ROOT / "data" / "seed" / "map_airline_alias.csv"
    return {r["alias"] for r in csv.DictReader(path.open())} if path.exists() else set()


ALIASES = load_aliases()


def resolve_header(name, f):
    """Header cells can pick up words from the table title ('SEAT FACTOR (PASSENGER LOAD Akasa Air').
    Keep the longest ending that is a known airline alias."""
    toks = name.split()
    for i in range(len(toks)):
        cand = " ".join(toks[i:]).lower()
        if cand in ALIASES:
            return " ".join(toks[i:])
    warn(f, f"unknown airline column header '{name}'")
    return name


# ----------------------------------------------------------------- sections
def parse_market_share(f, page, year):
    names, rows = column_names(page, r"Pax Carried", f)
    if not names:
        warn(f, "market share table not found")
        return []
    label_re = re.compile(r"^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|IstQtr|IIndQtr|IIIrdQtr|IVthQtr|TOTAL)\b")
    out, pending_pax, pending_label = [], None, None
    for k, ws in rows:
        txt = " ".join(w["text"] for w in ws)
        lab = None
        m = label_re.match(txt)
        if m:
            lab = m.group(1)
        vals = nums_in(ws)
        if "Pax Carried" in txt:
            pending_pax = vals if vals else None
            pending_label = lab
            continue
        if "Market Share" in txt:
            lab = lab or pending_label
            if pending_pax and vals and lab in MONTHS:
                if len(pending_pax) != len(names) or len(vals) != len(names):
                    warn(f, f"market share {lab}: {len(pending_pax)} pax / {len(vals)} share values vs {len(names)} airlines")
                else:
                    for n, p, s in zip(names, pending_pax, vals):
                        out.append({"month_date": f"{year}-{MONTHS.index(lab) + 1:02d}-01", "airline": n,
                                    "passengers_lakh": p, "market_share_pct": s})
            pending_pax, pending_label = None, None
            continue
        if lab and pending_pax is not None:
            pending_label = lab
    return out


def parse_load_factor(f, page, year):
    names, rows = column_names(page, r"^Jan\b", f)
    if not names:
        warn(f, "load factor table not found")
        return []
    out = []
    for k, ws in rows:
        txt = " ".join(w["text"] for w in ws)
        m = re.match(r"^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b", txt)
        if not m:
            continue
        vals = nums_in(ws)
        if len(vals) != len(names):
            if vals:
                warn(f, f"load factor {m.group(1)}: {len(vals)} values vs {len(names)} airlines")
            continue
        for n, v in zip(names, vals):
            out.append({"month_date": f"{year}-{MONTHS.index(m.group(1)) + 1:02d}-01", "airline": n, "load_factor_pct": v})
    return out


def parse_report(path):
    f = path.name
    ym = path.stem
    year = int(ym[:4])
    rec = {"industry": {}, "airline": {}, "monthly_pax": [], "monthly_lf": [], "airport": [], "airline_airport": [],
           "reasons": []}
    month_date = f"{ym}-01"
    with pdfplumber.open(path) as pdf:
        pages = page_texts(pdf)
        alltext = "\n".join(t for _, t in pages)

        # sanity: the report really is for this month
        m = re.search(r"analysed for the\s+month of\s+([A-Za-z]+)\s+(\d{4})", alltext)
        if m and (m.group(1)[:3] != MONTHS[int(ym[5:]) - 1] or int(m.group(2)) != year):
            warn(f, f"file name says {ym} but report says {m.group(1)} {m.group(2)}")

        ind = rec["industry"]
        # --- cancellations
        pg, t = find_page(pages, "cancellation rate of scheduled domestic airlines")
        if pg:
            m = re.search(rf"has been\s+({NUM})\s*%", t)
            ind["cancellation_rate_pct"] = float(m.group(1)) if m else None
            lines = t.splitlines()
            i = next((n for n, l in enumerate(lines) if "Airline-wise details of cancellations" in l), None)
            if i is not None:
                for name, v in bar_lines(lines, i):
                    rec["airline"].setdefault(name, {})["cancellation_rate_pct"] = v
            for lab, v in nearest_labels(pg, ["Technical", "Weather", "Operational", "Commercial", "Misc"]).items():
                rec["reasons"].append(("cancellation", lab, v))
        else:
            warn(f, "cancellation page not found")

        # --- complaints (text + Table 2)
        pg, t = find_page(pages, "passenger", "complaints per 10,000")
        if pg:
            m = re.search(r"a total of\s+(\d+)\s+passenger", t)
            ind["complaints"] = int(m.group(1)) if m else None
            m = re.search(rf"has been\s+around\s+({NUM})", t)
            ind["complaints_per_10k"] = float(m.group(1)) if m else None
            labels = ["Fare", "Refund", "Flight Problem", "Baggage", "Customer Service", "Disability",
                      "Staff Behaviour", "Catering", "Others"]
            for lab, v in nearest_labels(pg, labels).items():
                rec["reasons"].append(("complaint", lab, v))
        else:
            warn(f, "complaints page not found")
        pg, t = find_page(pages, "Complaints Redressal Status")
        if pg:
            for ln in t.splitlines():
                m = re.fullmatch(rf"(.+?)\s+(\d+)\s+({NUM})\s+(\d+)\s+(\d+)", ln.strip())
                if m and not m.group(1).lower().startswith("total"):
                    a = rec["airline"].setdefault(clean_name(m.group(1)), {})
                    a["complaints"] = int(m.group(2))
                    a["complaints_per_10k"] = float(m.group(3))
                elif m:
                    ind["complaints_table_total"] = int(m.group(2))
        else:
            warn(f, "Table 2 (complaints) not found")

        # --- OTP
        pg, t = find_page(pages, "On-Time Performance (OTP) of scheduled domestic airlines has been computed")
        if pg:
            m = re.search(r"computed\s+for\s+(\w+)\s+(?:metro\s+)?airports", t.replace("\n", " "), re.I)
            ind["otp_airport_count_text"] = m.group(1) if m else None
            lines = t.splitlines()
            i = next((n for n, l in enumerate(lines) if re.match(r"^OTP at .*Airports", l, re.I)), None)
            if i is not None:
                for name, v in bar_lines(lines, i):
                    rec["airline"].setdefault(name, {})["otp_pct"] = v
            i = next((n for n, l in enumerate(lines) if re.match(r"^OTP of .*Airports", l, re.I)), None)
            if i is not None:
                for code, v in bar_lines(lines, i):
                    if code in AIRPORTS:
                        rec["airport"].append((code, v))
        else:
            warn(f, "OTP page not found")
        # airline x airport OTP pages: an airline name line followed by 'XXX nn.n' lines
        start = next((n for n, (_, t) in enumerate(pages) if "Airport-wise On-Time Performance" in t), None)
        if start is not None:
            for _, t in pages[start:start + 4]:
                cur = None
                for ln in t.splitlines():
                    s = ln.strip()
                    m = re.fullmatch(rf"([A-Z]{{3}})\s+({NUM})", s)
                    if m and cur and m.group(1) in AIRPORTS:
                        rec["airline_airport"].append((cur, m.group(1), float(m.group(2))))
                    elif re.fullmatch(r"[A-Z]{3}", s):            # code and value split across lines
                        cur_code = s
                    elif re.fullmatch(NUM, s) and cur and 'cur_code' in locals() and cur_code:
                        rec["airline_airport"].append((cur, cur_code, float(s)))
                        cur_code = None
                    elif re.fullmatch(r"[A-Za-z][A-Za-z0-9 ]+", s) and not s.startswith(("OTP", "Reasons", "Airport-wise")) \
                            and len(s) < 25 and not re.fullmatch(r"(?:\d+\s*)+", s):
                        cur = clean_name(s)
                        cur_code = None
                    if s.startswith("Reasons for delay"):
                        break
        # delay reasons
        pg_d, t_d = find_page(pages, "Reasons for delay")
        t_d = t_d.split("Reasons for delay", 1)[1] if "Reasons for delay" in t_d else ""
        m_iter = re.findall(r"(Reactionary|Airport|Wx|ATC|Misc|Pax|Ramp|Tech|Ops)\s*(\d+(?:\.\d+)?)%", t_d)
        seen = set()
        for lab, v in m_iter:
            if lab not in seen:
                rec["reasons"].append(("delay", lab, float(v)))
                seen.add(lab)

        # --- CAR summary (pax affected)
        pg, t = find_page(pages, "SUMMARY", "Denied Boarding")
        if pg:
            body = t.split("SUMMARY", 1)[1]
            ints = [int(x) for x in re.findall(r"(?<![\d.])(\d{2,})(?![\d.])", body)
                    if not re.search(r"\.", x)]
            ints = [x for x in ints if x < 100000000]
            if len(ints) >= 3:
                ind["denied_boarding_pax"], ind["pax_affected_cancellations"], ind["pax_affected_delays"] = ints[:3]
            else:
                warn(f, f"CAR summary: could not read 3 counts ({ints})")
            # money spent on facilities & compensation (Rs lakh), read by column position:
            # denied boarding | cancellations | delays
            for w in pg.extract_words():
                txt = re.sub(r"^Rs\.?", "", w["text"])
                if re.fullmatch(r"[\d,]+\.\d+", txt):
                    v = float(txt.replace(",", ""))
                    col = "comp_denied_lakh" if w["x0"] < 260 else ("comp_cancel_lakh" if w["x0"] < 430 else "comp_delay_lakh")
                    ind.setdefault(col, v)

        # --- market share (all months so far this year) + load factor
        pg, t = find_page(pages, "MARKET SHARE OF SCHEDULE")
        if pg:
            rec["monthly_pax"] = parse_market_share(f, pg, year)
        pg, t = find_page(pages, "SEAT FACTOR")
        if pg:
            rec["monthly_lf"] = parse_load_factor(f, pg, year)
    return month_date, rec


def main():
    CLEAN.mkdir(parents=True, exist_ok=True)
    files = sorted(RAW.glob("20*.pdf"))
    if not files:
        sys.exit("No PDFs in data/raw/dgca. Run: python src/fetch_dgca.py")
    out = {k: [] for k in ["industry", "airline", "pax", "lf", "airport", "airline_airport", "reasons"]}
    for p in files:
        md, r = parse_report(p)
        out["industry"].append({"month_date": md, "source_file": p.name, **r["industry"]})
        for name, d in r["airline"].items():
            out["airline"].append({"month_date": md, "airline": name, "source_file": p.name, **d})
        for row in r["monthly_pax"]:
            out["pax"].append({**row, "source_file": p.name})
        for row in r["monthly_lf"]:
            out["lf"].append({**row, "source_file": p.name})
        for code, v in r["airport"]:
            out["airport"].append({"month_date": md, "airport_code": code, "otp_pct": v, "source_file": p.name})
        for a, code, v in r["airline_airport"]:
            out["airline_airport"].append({"month_date": md, "airline": a, "airport_code": code, "otp_pct": v,
                                           "source_file": p.name})
        for typ, lab, v in r["reasons"]:
            out["reasons"].append({"month_date": md, "reason_type": typ, "reason": lab, "share_pct": v,
                                   "source_file": p.name})
        print(f"  {p.name}: {len(r['airline'])} airlines, {len(r['monthly_pax'])} pax cells, "
              f"{len(r['airport'])} airports, {len(r['reasons'])} reasons")
    names = {"industry": "dgca_industry_month", "airline": "dgca_airline_month", "pax": "dgca_pax_by_month",
             "lf": "dgca_load_factor_by_month", "airport": "dgca_airport_otp", "airline_airport": "dgca_airline_airport_otp",
             "reasons": "dgca_reasons"}
    for k, rows in out.items():
        cols = []
        for r in rows:
            for c in r:
                if c not in cols:
                    cols.append(c)
        with (CLEAN / f"{names[k]}.csv").open("w", newline="", encoding="utf-8") as fh:
            w = csv.DictWriter(fh, fieldnames=cols)
            w.writeheader()
            w.writerows(rows)
    (ROOT / "docs").mkdir(exist_ok=True)
    (ROOT / "docs" / "parse_warnings.txt").write_text("\n".join(WARN) or "no warnings", encoding="utf-8")
    print(f"\nWrote {len(out)} CSVs to data/clean/. Warnings: {len(WARN)} (docs/parse_warnings.txt)")
    for w_ in WARN[:30]:
        print("  !", w_)


if __name__ == "__main__":
    main()
