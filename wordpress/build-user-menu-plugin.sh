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

# Create zip file
cd "$SCRIPT_DIR"
zip -r "$OUTPUT_FILE" brand-platform-user-menu \
    -x "*.DS_Store" \
    -x "*__MACOSX*" \
    -x "*.git*"

echo ""
echo "✅ Plugin built successfully!"
echo "   Output: $OUTPUT_FILE"
echo ""
echo "To install:"
echo "1. Go to WordPress Admin → Plugins → Add New → Upload Plugin"
echo "2. Choose the zip file and click 'Install Now'"
echo "3. Activate the plugin"
echo "4. Go to Appearance → Menus and add the 'Brand Platform Account' item"
echo "5. Optionally configure under Settings → Brand Platform Menu"
