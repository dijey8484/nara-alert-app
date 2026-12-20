#!/bin/sh
# 앱을 고친 뒤 실행: 버전을 올려 휴대폰의 예전 화면이 자동으로 새로고침되게 한다
v="$(date +%Y-%m-%d).$(date +%H%M%S)"
sed -i "s/^const APP_VERSION = \"[^\"]*\"/const APP_VERSION = \"$v\"/" index.html
sed -i "s/board.js?v=[^\"]*\"/board.js?v=$v\"/" index.html b.html
printf '{"v": "%s"}\n' "$v" > version.json
echo "버전: $v"
