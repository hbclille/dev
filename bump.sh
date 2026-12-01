#!/bin/sh
# Nouvelle version : les pages ouvertes se rechargent toutes seules, et les fichiers css/js sont redemandés (?v=…)
B=$(date +%Y%m%d%H%M%S)
sed -i "s/const HBCL_BUILD = \"[^\"]*\"/const HBCL_BUILD = \"$B\"/" index.html
sed -i -E "s/\.(js|css)\?v=[A-Za-z0-9]+\"/.\1?v=$B\"/g" index.html
sed -i -E "s/\.(js|css)\?v=[A-Za-z0-9]+\"/.\1?v=$B\"/g" overlay.html
sed -i "s/const OV_BUILD = \"[^\"]*\"/const OV_BUILD = \"$B\"/" overlay.html
