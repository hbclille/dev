#!/bin/sh
# set a new build id so open pages reload themselves
sed -i "s/const HBCL_BUILD = \"[^\"]*\"/const HBCL_BUILD = \"$(date +%Y%m%d%H%M%S)\"/" index.html
