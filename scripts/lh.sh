#!/bin/sh
# Lighthouse mobile run on a local preview: sh scripts/lh.sh <path> [port]   (lab data only; needs `astro preview` and Edge)
EDGE="${CHROME_PATH:-C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe}"
OUT="${TEMP:-/tmp}/lh-run.json"
CHROME_PATH="$EDGE" npx --no-install lighthouse "http://127.0.0.1:${2:-4400}$1" --quiet --chrome-flags="${LH_FLAGS:---headless=new}" --only-categories=performance,accessibility,best-practices,seo --output=json --output-path="$OUT" >/dev/null 2>&1
node -e "const r=require(process.argv[1]),a=r.audits;console.log(process.argv[2],Object.entries(r.categories).map(([k,v])=>k.slice(0,4)+':'+Math.round(v.score*100)).join(' '),'FCP',a['first-contentful-paint'].displayValue,'LCP',a['largest-contentful-paint'].displayValue,'CLS',a['cumulative-layout-shift'].displayValue,'TBT',a['total-blocking-time'].displayValue)" "$OUT" "$1"
