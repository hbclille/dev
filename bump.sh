#!/bin/sh
# set a new build id so open pages reload themselves
sed -i "s/const HBCL_BUILD = \"[^\"]*\"/const HBCL_BUILD = \"$(date +%Y%m%d%H%M%S)\"/" index.html
sed -i "s/const OV_BUILD = \"[^\"]*\"/const OV_BUILD = \"$(date +%Y%m%d%H%M%S)\"/" overlay.html
