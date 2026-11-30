#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
# Quick live-deploy helper for testing luci-app-emergency-intercom on any OpenWrt router.
# Usage: ./install-live.sh root@192.168.1.1

TARGET="${1:-root@192.168.1.1}"
SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"

echo "Deploying luci-app-emergency-intercom to $TARGET ..."

# Compile Turkish translation if po2lmo is available in PATH, or point
# PO2LMO at your OpenWrt build tree's staging_dir/host/bin/po2lmo, e.g.:
#   PO2LMO=/path/to/openwrt/staging_dir/host/bin/po2lmo ./install-live.sh root@192.168.1.1
LMO_TMP=""
PO2LMO="${PO2LMO:-$(command -v po2lmo 2>/dev/null)}"
if [ -n "$PO2LMO" ] && [ -x "$PO2LMO" ]; then
	LMO_TMP="/tmp/emergency-intercom.tr.lmo"
	"$PO2LMO" "$SCRIPT_DIR/po/tr/emergency-intercom.po" "$LMO_TMP"
	echo "Compiled Turkish translation via $PO2LMO"
fi

ssh "$TARGET" "mkdir -p /www/luci-static/resources/view/emergency-intercom /usr/libexec /usr/share/luci/menu.d /usr/share/rpcd/acl.d /usr/lib/lua/luci/i18n" || exit 1

scp -O "$SCRIPT_DIR/htdocs/luci-static/resources/view/emergency-intercom/intercom.js" \
       "$TARGET:/www/luci-static/resources/view/emergency-intercom/intercom.js" || exit 1
scp -O "$SCRIPT_DIR/root/usr/libexec/emergency-intercom" \
       "$TARGET:/usr/libexec/emergency-intercom" || exit 1
scp -O "$SCRIPT_DIR/root/usr/share/luci/menu.d/luci-app-emergency-intercom.json" \
       "$TARGET:/usr/share/luci/menu.d/luci-app-emergency-intercom.json" || exit 1
scp -O "$SCRIPT_DIR/root/usr/share/rpcd/acl.d/luci-app-emergency-intercom.json" \
       "$TARGET:/usr/share/rpcd/acl.d/luci-app-emergency-intercom.json" || exit 1

# Install default UCI config only if not already present
ssh "$TARGET" "[ -f /etc/config/emergency_intercom ]" || \
	scp -O "$SCRIPT_DIR/root/etc/config/emergency_intercom" "$TARGET:/etc/config/emergency_intercom"

if [ -n "$LMO_TMP" ] && [ -f "$LMO_TMP" ]; then
	scp -O "$LMO_TMP" "$TARGET:/usr/lib/lua/luci/i18n/emergency-intercom.tr.lmo" || true
	rm -f "$LMO_TMP"
fi

ssh "$TARGET" "chmod 755 /usr/libexec/emergency-intercom && rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache && /etc/init.d/rpcd restart" || exit 1
echo "Done! Open LuCI -> Services -> Emergency Intercom (Servisler -> Acil Durum Intercom)."
