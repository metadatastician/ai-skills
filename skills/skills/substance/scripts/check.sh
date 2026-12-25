#!/usr/bin/env bash
# SPDX-License-Identifier: MPL-2.0
# SPDX-FileCopyrightText: 2026 metadatastician
#
# check.sh: read-only input checks for the substance skill.
#
# What it does, in order:
#   1. Copies every input into a work folder next to the source folder
#      (<source folder>-work/inputs/) and records sha256, size and date.
#      It never writes inside the source folder and never edits an input.
#   2. For every CSV column: rows, blanks, numeric or text, mixed signs,
#      share of round numbers, header words that hint at a semantic type,
#      and the columns with no type words.
#   3. Identities from an identities file: does each total equal the sum of
#      its parts? Prints holds or fails, the difference and the tolerance.
#      When exactly one value in an identity is blank, prints the value the
#      identity implies.
#   4. Frozen-value signal: the same non-round number in the same row across
#      3 or more period columns.
#   5. Duplicate rows.
#   6. Optional, for .xlsx inputs: formula cells against typed numbers, per
#      sheet, using unzip.
#
# Every output line says what it counted. A check that could not run says
# NOT RUN and why. Nothing here proves a number true: a holding identity shows
# that values agree with each other, not that they are right.
#
# Usage:
#   check.sh [--identities FILE] [--name NAME] [--round N] [--min-periods N] INPUT...
#
#   --identities FILE  lines of: total part part ... (a leading minus subtracts;
#                      an optional ~N token sets that line's tolerance)
#   --name NAME        work folder name (default: <source folder name>-work)
#   --round N          a value is "round" when it is a whole multiple of N
#                      (default 10)
#   --min-periods N    frozen signal needs this many repeats (default 3)
#
# Limits: simple CSV only. Quoted fields may hold commas, but not line breaks.
# Numbers may carry a currency sign, thousands commas or brackets for negatives;
# anything else counts as text.

set -euo pipefail
export LC_ALL=C

IDS=""
NAME=""
ROUND=10
MINP=3
INPUTS=()

die() { echo "check.sh: $*" >&2; exit 2; }

while [ $# -gt 0 ]; do
  case "$1" in
    --identities) [ $# -ge 2 ] || die "--identities needs a value"; IDS="$2"; shift 2 ;;
    --name) [ $# -ge 2 ] || die "--name needs a value"; NAME="$2"; shift 2 ;;
    --round) [ $# -ge 2 ] || die "--round needs a value"; ROUND="$2"; shift 2 ;;
    --min-periods) [ $# -ge 2 ] || die "--min-periods needs a value"; MINP="$2"; shift 2 ;;
    -h|--help) sed -n '2,40p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    --) shift; while [ $# -gt 0 ]; do INPUTS+=("$1"); shift; done ;;
    -*) die "unknown option: $1" ;;
    *) INPUTS+=("$1"); shift ;;
  esac
done

[ "${#INPUTS[@]}" -gt 0 ] || die "no inputs given (try --help)"
[[ "$ROUND" =~ ^[0-9]*\.?[0-9]+$ && "$ROUND" =~ [1-9] ]] || die "--round must be a number above zero"
[[ "$MINP" =~ ^[0-9]+$ ]] && [ "$MINP" -ge 2 ] || die "--min-periods must be a whole number, 2 or more"
for f in "${INPUTS[@]}"; do [ -f "$f" ] || die "not a file: $f"; done
[ -z "$IDS" ] || [ -f "$IDS" ] || die "identities file not found: $IDS"
for t in sha256sum awk cp date; do command -v "$t" >/dev/null || die "missing tool: $t"; done

SRC_DIR="$(cd "$(dirname "${INPUTS[0]}")" && pwd)"
PARENT="$(dirname "$SRC_DIR")"
[ -n "$NAME" ] || NAME="$(basename "$SRC_DIR")-work"
case "$NAME" in */*|.|..|"") die "--name must be a plain folder name" ;; esac
WORK="$PARENT/$NAME"
[ "$WORK" != "$SRC_DIR" ] || die "work folder would be the source folder"
case "$WORK/" in "$SRC_DIR"/*) die "work folder would be inside the source folder" ;; esac
# Inputs may come from several folders; none of them may receive the work folder.
for f in "${INPUTS[@]}"; do
  d="$(cd "$(dirname "$f")" && pwd)"
  case "$WORK/" in "$d"/*) die "work folder would be inside the source folder $d; put the inputs in one folder or use --name" ;; esac
done

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$WORK/inputs"
OUT="$WORK/check-$STAMP.txt"
MAN="$WORK/manifest-$STAMP.tsv"

# ---------- 1. copy and record ----------
printf 'file\tsha256\tbytes\tmodified_utc\tcopied_to\n' > "$MAN"
COPIES=()
for f in "${INPUTS[@]}"; do
  base="$(basename "$f")"
  dest="$WORK/inputs/$base"
  sum="$(sha256sum "$f" | awk '{print $1}')"
  if [ -e "$dest" ]; then
    old="$(sha256sum "$dest" | awk '{print $1}')"
    [ "$old" = "$sum" ] || die "a different $base is already in $WORK/inputs; use --name for a new work folder"
  else
    cp -p "$f" "$dest"
    chmod a-w "$dest"
  fi
  bytes="$(wc -c < "$f" | tr -d ' ')"
  mod="$(date -u -r "$f" +%Y-%m-%dT%H:%M:%SZ)"
  printf '%s\t%s\t%s\t%s\t%s\n' "$f" "$sum" "$bytes" "$mod" "$dest" >> "$MAN"
  COPIES+=("$dest")
done

# Shared awk helpers: quote-aware CSV split and number parsing.
read -r -d '' AWKLIB <<'AWK' || true
function csvsplit(s, a,    n, i, c, q, f) {
  n = 0; f = ""; q = 0
  for (i = 1; i <= length(s); i++) {
    c = substr(s, i, 1)
    if (q) {
      if (c == "\"") { if (substr(s, i + 1, 1) == "\"") { f = f "\""; i++ } else q = 0 }
      else f = f c
    } else if (c == "\"") q = 1
    else if (c == ",") { a[++n] = f; f = "" }
    else f = f c
  }
  a[++n] = f
  return n
}
function trim(s) { sub(/^[ \t\r]+/, "", s); sub(/[ \t\r]+$/, "", s); return s }
# isnum: sets NUMV to the value. Accepts 1,234.50  -12  (12)  GBP sign
function isnum(s,    t, neg) {
  t = trim(s); neg = 0
  if (t ~ /^\(.*\)$/) { neg = 1; t = substr(t, 2, length(t) - 2) }
  gsub(/^\302\243/, "", t); gsub(/^\$/, "", t)
  if (t ~ /^-?[0-9]+(,[0-9][0-9][0-9])+(\.[0-9]+)?$/) gsub(/,/, "", t)
  if (t !~ /^-?([0-9]+\.?[0-9]*|\.[0-9]+)$/) return 0
  NUMV = t + 0; if (neg) NUMV = -NUMV
  return 1
}
function isround(v, r,    q) { q = v / r; return (q == int(q)) }
function fmt(v) { if (v > -0.005 && v < 0.005) v = 0; return sprintf("%.2f", v) }
function base(p) { sub(/.*\//, "", p); return p }
AWK

{
echo "substance check.sh run $STAMP"
echo "work folder: $WORK"
echo "manifest: $MAN (sha256, bytes and date of each input; copies are read-only)"
echo "inputs counted: ${#INPUTS[@]}"
echo
echo "Reminder: these checks find disagreements and patterns. They do not show that any number is true."
echo

# ---------- 2, 4, 5. per-file CSV checks ----------
for f in "${COPIES[@]}"; do
  case "$f" in
    *.csv|*.CSV)
      echo "== $(basename "$f") =="
      awk -v ROUND="$ROUND" -v MINP="$MINP" "$AWKLIB"'
      NR == 1 {
        sub(/^\357\273\277/, "")
        nh = csvsplit($0, H); for (i = 1; i <= nh; i++) H[i] = trim(H[i]); next
      }
      {
        line = $0; sub(/\r$/, "", line)
        if (trim(line) == "") { emptylines++; next }
        rows++
        seen[line]++; if (seen[line] == 2) dups = dups " " NR; else if (seen[line] > 2) dups = dups " " NR
        n = csvsplit(line, F)
        if (n != nh) bad = bad " " NR
        rowlabel = trim(F[1])
        delete cnt
        for (i = 1; i <= nh; i++) {
          v = (i <= n) ? trim(F[i]) : ""
          if (v == "") { blank[i]++; continue }
          if (isnum(v)) {
            num[i]++
            if (NUMV < 0) neg[i]++; else if (NUMV > 0) pos[i]++
            if (isround(NUMV, ROUND)) rnd[i]++
            if (i > 1 && !isround(NUMV, ROUND)) { k = fmt(NUMV); cnt[k]++; cols[k] = cols[k] " " H[i] }
          } else txt[i]++
        }
        for (k in cnt) if (cnt[k] >= MINP) frozen = frozen sprintf("\n  frozen signal: row \"%s\" (line %d) has the same non-round value %s in %d columns:%s", rowlabel, NR, k, cnt[k], cols[k])
        delete cols
      }
      END {
        printf "rows counted (excluding header and empty lines): %d\n", rows
        printf "columns counted in header: %d\n", nh
        if (bad != "") printf "lines whose field count differs from the header (%d fields):%s\n", nh, bad
        if (emptylines) printf "empty lines skipped: %d\n", emptylines
        notype = ""
        for (i = 1; i <= nh; i++) {
          b = blank[i] + 0; nu = num[i] + 0; tx = txt[i] + 0
          kind = (nu && tx) ? "mixed numeric and text" : (nu ? "numeric" : (tx ? "text" : "all blank"))
          printf "column %d \"%s\": %d rows, %d blank, %d numeric, %d text, kind %s", i, H[i], rows, b, nu, tx, kind
          if (nu) {
            printf "; %d negative, %d positive", neg[i] + 0, pos[i] + 0
            if (neg[i] && pos[i]) printf " (mixed signs)"
            printf "; round (multiple of %s) %d of %d numeric", ROUND, rnd[i] + 0, nu
          }
          h = tolower(H[i]); hint = ""
          if (h ~ /gross|inc_vat|incl|inc vat/) hint = hint " gross?"
          if (h ~ /net|ex_vat|excl|ex vat/) hint = hint " net?"
          if (h ~ /vat|tax/) hint = hint " VAT/tax"
          if (h ~ /cash|bank|takings|receipt|payment/) hint = hint " cash-basis?"
          if (h ~ /accru|invoice|billed|deferred|prepaid/) hint = hint " accruals-basis?"
          if (h ~ /month|period|date|year|week|quarter|^q[1-4]|^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/) hint = hint " period"
          if (h ~ /gbp|eur|usd|cost|price|sales|income|rent|amount|value|budget/) hint = hint " money"
          if (h ~ /meals|sessions|qty|quantity|count|hours|units|visits|m2|area|share|rate|percent|pct/) hint = hint " unit/count"
          if (h ~ /debit|credit|^dr$|^cr$|sign|refund|negative/) hint = hint " sign"
          if (h ~ /total|sum|subtotal/) hint = hint " total"
          if (hint == "") { printf "; type words: none"; notype = notype " \"" H[i] "\"" }
          else printf "; type words:%s", hint
          printf "\n"
        }
        if (notype != "") printf "columns with no type words in the header:%s\n", notype
        else printf "columns with no type words in the header: none\n"
        if (frozen != "") printf "frozen-value signals (same non-round value in %d or more columns of one row):%s\n", MINP, frozen
        else printf "frozen-value signals (same non-round value in %d or more columns of one row): none found\n", MINP
        if (dups != "") printf "duplicate rows (exact repeats), at lines:%s\n", dups
        else printf "duplicate rows (exact repeats): none found\n"
      }' "$f"
      echo
      ;;
    *.xlsx|*.XLSX)
      echo "== $(basename "$f") (xlsx) =="
      if ! command -v unzip >/dev/null; then echo "xlsx formula check: NOT RUN (unzip not installed)"; echo; continue; fi
      names="$(unzip -p "$f" xl/workbook.xml 2>/dev/null | grep -o '<sheet [^>]*>' | sed 's/.*name="\([^"]*\)".*/\1/' || true)"
      i=0
      for sx in $(unzip -Z1 "$f" 2>/dev/null | grep -E '^xl/worksheets/sheet[0-9]+\.xml$' | sort -V); do
        i=$((i + 1))
        sname="$(printf '%s\n' "$names" | sed -n "${i}p")"
        unzip -p "$f" "$sx" | tr -d '\n' | sed 's/<c /\n<c /g; s/<\/row>/\n<\/row>/g' | awk -v S="${sname:-?}" -v X="$sx" '
          /^<c / {
            ref = $0; sub(/^<c r="/, "", ref); sub(/".*/, "", ref)
            r = ref; gsub(/[A-Z]/, "", r)
            if ($0 ~ /<f[ >]/) { f++; rowf[r]++ }
            else if ($0 ~ /<v>/ && $0 !~ /t="(s|str|inlineStr|b|e)"/) { k++; rowk[r] = rowk[r] " " ref }
          }
          END {
            printf "sheet \"%s\" (%s): %d formula cells, %d typed number cells\n", S, X, f + 0, k + 0
            for (r in rowk) if (rowf[r]) printf "  typed numbers in row %s, a row that also holds formulas (a formula may have been typed over):%s\n", r, rowk[r]
          }'
      done
      [ "$i" -gt 0 ] || echo "xlsx formula check: NOT RUN (no worksheets found)"
      echo
      ;;
    *)
      echo "== $(basename "$f") =="
      echo "not CSV or xlsx: copied and recorded only; no column checks run"
      echo
      ;;
  esac
done

# ---------- 3. identities ----------
echo "== identities =="
if [ -z "$IDS" ]; then
  echo "identities: NOT RUN (no --identities file given)"
else
  cp -p "$IDS" "$WORK/inputs/$(basename "$IDS").identities-used" 2>/dev/null || true
  CSVS=(); for f in "${COPIES[@]}"; do case "$f" in *.csv|*.CSV) CSVS+=("$f") ;; esac; done
  ncsv=${#CSVS[@]}
  awk "$AWKLIB"'
  FNR == 1 { fi++; fname[fi] = FILENAME; sub(/^\357\273\277/, "") }
  FILENAME == IDF {
    s = $0; sub(/#.*/, "", s); s = trim(s); if (s == "") next
    ni++; idl[ni] = s; next
  }
  FNR == 1 {
    nh = csvsplit($0, T)
    for (i = 1; i <= nh; i++) { h = trim(T[i]); hdr[fi, h] = i; colname[fi, i] = h }
    ncol[fi] = nh; nrow[fi] = 0; next
  }
  {
    line = $0; sub(/\r$/, "", line); if (trim(line) == "") next
    n = csvsplit(line, T); nrow[fi]++; r = nrow[fi]
    for (i = 1; i <= ncol[fi]; i++) cell[fi, r, i] = (i <= n) ? trim(T[i]) : ""
    lab = trim(T[1]); rowof[fi, lab] = r; rowlabel[fi, r] = lab; labn[fi, lab]++
  }
  function val(s) { if (s == "") return "BLANK"; if (isnum(s)) return NUMV; return "TEXT" }
  END {
    for (k = 1; k <= ni; k++) {
      np = split(idl[k], P, /[ \t]+/); tol = 0.01; m = 0
      delete L; delete SG
      for (j = 1; j <= np; j++) {
        if (P[j] ~ /^~/) { tol = substr(P[j], 2) + 0; continue }
        m++; SG[m] = 1; L[m] = P[j]
        if (L[m] ~ /^-/) { SG[m] = -1; L[m] = substr(L[m], 2) }
      }
      if (m < 2) { printf "identity %d: NOT RUN (needs a total and at least one part): %s\n", k, idl[k]; continue }
      printf "identity %d: %s = ", k, L[1]
      for (j = 2; j <= m; j++) printf "%s%s", (j > 2 ? (SG[j] < 0 ? " - " : " + ") : (SG[j] < 0 ? "- " : "")), L[j]
      printf " (tolerance %s)\n", tol
      # orientation A: all labels are headers of one file -> check each row
      done = 0; delete inA
      for (f = 1; f <= fi; f++) {
        if (fname[f] == IDF) continue
        ok = 1; for (j = 1; j <= m; j++) if (!((f, L[j]) in hdr)) ok = 0
        if (!ok) continue
        done++; inA[f] = 1; checked = 0
        for (r = 1; r <= nrow[f]; r++) {
          where = sprintf("%s line %d (%s %s)", base(fname[f]), r + 1, cell[f, r, 1], cell[f, r, 2])
          check(f, r, 0, where); checked++
        }
        printf "  rows checked in %s: %d\n", base(fname[f]), checked
      }
      # orientation B: all labels are row labels (first column) of one file -> check each numeric column
      for (f = 1; f <= fi; f++) {
        if (fname[f] == IDF || (f in inA)) continue
        ok = 1; for (j = 1; j <= m; j++) if (!((f, L[j]) in rowof)) ok = 0
        if (!ok) continue
        done++; checked = 0
        for (j = 1; j <= m; j++) if (labn[f, L[j]] > 1) printf "  warning: label \"%s\" appears %d times in %s; this check used the last one\n", L[j], labn[f, L[j]], base(fname[f])
        for (c = 2; c <= ncol[f]; c++) {
          where = sprintf("%s column \"%s\"", base(fname[f]), colname[f, c])
          check(f, 0, c, where); checked++
        }
        printf "  columns checked in %s: %d\n", base(fname[f]), checked
      }
      if (!done) printf "  NOT RUN: no single CSV holds all these labels, as headers or as first-column row labels\n"
    }
    printf "identity lines counted: %d\n", ni
  }
  function check(f, r, c,  where,    j, v, s, blanks, bj, x, nonnum) {
    s = 0; blanks = 0; nonnum = 0; bj = 0
    for (j = 1; j <= m; j++) {
      x = (r > 0) ? cell[f, r, hdr[f, L[j]]] : cell[f, rowof[f, L[j]], c]
      v = val(x)
      if (v == "BLANK") { blanks++; bj = j; continue }
      if (v == "TEXT") { nonnum++; continue }
      V[j] = v
    }
    if (nonnum) { printf "  %s: NOT RUN (%d value(s) are text)\n", where, nonnum; return }
    if (blanks == 0) {
      s = V[1]; for (j = 2; j <= m; j++) s -= SG[j] * V[j]
      d = (s < 0) ? -s : s
      printf "  %s: %s, difference %s (total minus parts)\n", where, (d <= tol + 1e-9 ? "holds" : "FAILS"), fmt(s)
    } else if (blanks == 1) {
      if (bj == 1) { x = 0; for (j = 2; j <= m; j++) x += SG[j] * V[j] }
      else { x = V[1]; for (j = 2; j <= m; j++) if (j != bj) x -= SG[j] * V[j]; x = x * SG[bj] }
      printf "  %s: one blank (%s); the identity implies %s, exact only if the other values are right\n", where, L[bj], fmt(x)
    } else printf "  %s: %d blanks; not identified by this identity alone\n", where, blanks
  }' IDF="$IDS" "$IDS" ${CSVS[@]+"${CSVS[@]}"}
  [ "$ncsv" -gt 0 ] || echo "identities: NOT RUN (no CSV inputs)"
fi
echo
echo "end of checks. Grades, gap types and warnings are assigned in step 5 of the skill, not by this script."
} | tee "$OUT"

echo "written: $OUT" >&2
echo "written: $MAN" >&2
