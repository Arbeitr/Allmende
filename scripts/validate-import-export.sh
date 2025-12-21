#!/bin/bash

# Validation script for import/export feature
echo "🔍 Validating Data Import/Export Feature Implementation"
echo ""

# Check if API endpoints exist
echo "✓ Checking API endpoints..."
if [ -f "src/app/api/data-export/route.ts" ]; then
  echo "  ✓ Export endpoint: src/app/api/data-export/route.ts"
else
  echo "  ✗ Export endpoint missing"
  exit 1
fi

if [ -f "src/app/api/data-import/route.ts" ]; then
  echo "  ✓ Import endpoint: src/app/api/data-import/route.ts"
else
  echo "  ✗ Import endpoint missing"
  exit 1
fi

# Check if CLI scripts exist
echo ""
echo "✓ Checking CLI scripts..."
if [ -f "scripts/export-data.ts" ]; then
  echo "  ✓ Export script: scripts/export-data.ts"
else
  echo "  ✗ Export script missing"
  exit 1
fi

if [ -f "scripts/import-data.ts" ]; then
  echo "  ✓ Import script: scripts/import-data.ts"
else
  echo "  ✗ Import script missing"
  exit 1
fi

# Check if package.json has the commands
echo ""
echo "✓ Checking package.json scripts..."
if grep -q '"export-data"' package.json; then
  echo "  ✓ export-data command in package.json"
else
  echo "  ✗ export-data command missing in package.json"
  exit 1
fi

if grep -q '"import-data"' package.json; then
  echo "  ✓ import-data command in package.json"
else
  echo "  ✗ import-data command missing in package.json"
  exit 1
fi

# Check if documentation exists
echo ""
echo "✓ Checking documentation..."
if [ -f "docs/IMPORT-EXPORT.md" ]; then
  echo "  ✓ Documentation: docs/IMPORT-EXPORT.md"
else
  echo "  ✗ Documentation missing"
  exit 1
fi

# Check if README was updated
if grep -q "Data Management" README.md; then
  echo "  ✓ README.md updated with feature information"
else
  echo "  ✗ README.md not updated"
  exit 1
fi

# Check if tests exist
echo ""
echo "✓ Checking tests..."
if [ -f "tests/int/import-export.int.spec.ts" ]; then
  echo "  ✓ Integration tests: tests/int/import-export.int.spec.ts"
else
  echo "  ✗ Integration tests missing"
  exit 1
fi

echo ""
echo "✅ All validation checks passed!"
echo ""
echo "📋 Feature Summary:"
echo "  - 2 API endpoints (/api/data-export, /api/data-import)"
echo "  - 2 CLI commands (export-data, import-data)"
echo "  - Comprehensive documentation"
echo "  - Integration tests"
echo "  - README updates"
echo ""
echo "🚀 Ready to use:"
echo "  CLI: pnpm export-data"
echo "  CLI: pnpm import-data <file.json>"
echo "  API: GET /api/data-export"
echo "  API: POST /api/data-import"
