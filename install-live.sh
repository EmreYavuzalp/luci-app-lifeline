#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
# Quick live-deploy helper for testing luci-app-lifeline on any OpenWrt router.
# Usage: ./install-live.sh root@192.168.1.1

TARGET="${1:-root@192.168.1.1}"
SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"

echo "Deploying luci-app-lifeline to $TARGET ..."

# Compile Turkish translation if po2lmo is available in PATH, or point
# PO2LMO at your OpenWrt build tree's staging_dir/host/bin/po2lmo, e.g.:
#   PO2LMO=/path/to/openwrt/staging_dir/host/bin/po2lmo ./install-live.sh root@192.168.1.1
LMO_TMP=""
PO2LMO="${PO2LMO:-$(command -v po2lmo 2>/dev/null)}"
if [ -n "$PO2LMO" ] && [ -x "$PO2LMO" ]; then
	LMO_TMP="/tmp/lifeline.tr.lmo"
	"$PO2LMO" "$SCRIPT_DIR/po/tr/lifeline.po" "$LMO_TMP"
	echo "Compiled Turkish translation via $PO2LMO"
fi

ssh "$TARGET" "mkdir -p /www/luci-static/resources/view/lifeline /usr/libexec /usr/share/luci/menu.d /usr/share/rpcd/acl.d /usr/lib/lua/luci/i18n" || exit 1

scp -O "$SCRIPT_DIR/htdocs/luci-static/resources/view/lifeline/lifeline.js" \
       "$TARGET:/www/luci-static/resources/view/lifeline/lifeline.js" || exit 1
scp -O "$SCRIPT_DIR/root/usr/libexec/lifeline" \
       "$TARGET:/usr/libexec/lifeline" || exit 1
scp -O "$SCRIPT_DIR/root/usr/share/luci/menu.d/luci-app-lifeline.json" \
       "$TARGET:/usr/share/luci/menu.d/luci-app-lifeline.json" || exit 1
scp -O "$SCRIPT_DIR/root/usr/share/rpcd/acl.d/luci-app-lifeline.json" \
       "$TARGET:/usr/share/rpcd/acl.d/luci-app-lifeline.json" || exit 1

# Install default UCI config only if not already present
ssh "$TARGET" "[ -f /etc/config/lifeline ]" || \
	scp -O "$SCRIPT_DIR/root/etc/config/lifeline" "$TARGET:/etc/config/lifeline"

if [ -n "$LMO_TMP" ] && [ -f "$LMO_TMP" ]; then
	scp -O "$LMO_TMP" "$TARGET:/usr/lib/lua/luci/i18n/lifeline.tr.lmo" || true
	rm -f "$LMO_TMP"
fi

ssh "$TARGET" "chmod 755 /usr/libexec/lifeline && rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache && /etc/init.d/rpcd restart" || exit 1
echo "Done! Open LuCI -> Services -> Lifeline (Servisler -> Lifeline)."
