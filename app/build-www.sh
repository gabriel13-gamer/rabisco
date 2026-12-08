#!/usr/bin/env bash
# Gera www/ a partir de ../public/index.html (fonte única da app web).
set -euo pipefail
cd "$(dirname "$0")"
rm -rf www && mkdir -p www
cp ../public/index.html www/index.html
cp native.js www/native.js
python3 - <<'PY'
import re
p='www/index.html'
s=open(p).read()
needle='<script>\nconst API='
if 'native.js' not in s:
    assert needle in s, 'estrutura do index.html mudou'
    s=s.replace(needle,'<script src="native.js"></script>\n'+needle,1)
open(p,'w').write(s)
print('www/ pronto')
PY
