#!/bin/bash

# Build script for Brand Platform User Menu WordPress plugin
# Creates a zip file ready for WordPress upload

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PLUGIN_DIR="$SCRIPT_DIR/brand-platform-user-menu"
OUTPUT_FILE="$SCRIPT_DIR/brand-platform-user-menu.zip"

echo "Building Brand Platform User Menu WordPress plugin..."

# Check if plugin directory exists
if [ ! -d "$PLUGIN_DIR" ]; then
    echo "Error: Plugin directory not found at $PLUGIN_DIR"
    exit 1
fi

# Remove old zip if exists
if [ -f "$OUTPUT_FILE" ]; then
    rm "$OUTPUT_FILE"
    echo "Removed existing zip file"
fi

# Verify version consistency (header comment vs PHP constant)
HEADER_VER=$(grep -oP '\* Version: \K[0-9.]+' "$PLUGIN_DIR/brand-platform-user-menu.php" | head -1)
CONSTANT_VER=$(grep -oP "define\('BPUM_VERSION',\s*'\K[0-9.]+" "$PLUGIN_DIR/brand-platform-user-menu.php" | head -1)
if [ "$HEADER_VER" != "$CONSTANT_VER" ]; then
    echo "Error: Version mismatch! Header=$HEADER_VER, Constant=$CONSTANT_VER"
    exit 1
fi
echo "Version: $HEADER_VER"

# Create zip file
cd "$SCRIPT_DIR"
zip -r "$OUTPUT_FILE" brand-platform-user-menu \
    -x "*.DS_Store" \
    -x "*__MACOSX*" \
    -x "*.git*" \
    -x "*.env*" \
    -x "*phpunit*" \
    -x "*tests/*" \
    -x "*.phpcs*" \
    -x "*phpstan*"

# Generate SHA256 checksum
CHECKSUM=$(sha256sum "$OUTPUT_FILE" | awk '{print $1}')
echo "$CHECKSUM  $(basename "$OUTPUT_FILE")" > "$OUTPUT_FILE.sha256"

echo ""
echo "✅ Plugin built successfully!"
echo "   Output: $OUTPUT_FILE"
echo "   SHA256: $CHECKSUM"
echo ""
echo "To install:"
echo "1. Go to WordPress Admin → Plugins → Add New → Upload Plugin"
echo "2. Choose the zip file and click 'Install Now'"
echo "3. Activate the plugin"
echo "4. Go to Appearance → Menus and add the 'Brand Platform Account' item"
echo "5. Optionally configure under Settings → Brand Platform Menu"
