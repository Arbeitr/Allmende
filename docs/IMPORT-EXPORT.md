# Data Import/Export Feature

This feature enables easy migration and backup of all Brand Platform data in JSON format.

## Overview

The import/export feature provides both API endpoints and CLI commands to:
- Export all collections to a single JSON file
- Import data from JSON back into the database
- Support multiple import modes (create, update, upsert)
- Handle relationships and dependencies correctly

## Supported Collections

All 13 collections are supported:
- Users
- Media
- Brands
- Color Palettes
- Typography Specs
- Logo Sets
- Iconography Guidelines
- Layout Systems
- Imagery Guidelines
- Downloadable Assets
- Templates
- Guidelines
- User Creations

## CLI Commands

### Export Data

Export all data to a timestamped JSON file:

```bash
pnpm export-data
```

This creates a file like `brand-platform-export-2024-12-21T10-30-45.json` in the project root.

### Import Data

Import data from a JSON file:

```bash
# Basic import (create mode - only create new documents)
pnpm import-data <path-to-file.json>

# Update mode (only update existing documents)
pnpm import-data <path-to-file.json> update

# Upsert mode (create if new, update if exists)
pnpm import-data <path-to-file.json> upsert

# Skip existing documents (in create mode)
pnpm import-data <path-to-file.json> create --skip-existing
```

**Import Modes:**
- `create` (default): Only create new documents, fail if ID exists
- `update`: Only update existing documents, skip if ID doesn't exist
- `upsert`: Create if new, update if exists (recommended for migrations)

## API Endpoints

### Export Endpoint

**GET** `/api/data-export`

**Authentication:** Admin only

**Query Parameters:**
- `collections` (optional): Comma-separated list of collections to export (e.g., `brands,templates`)
- `includeMedia` (optional): Set to `false` to exclude media collection (default: `true`)

**Example:**
```bash
# Export all data
curl -H "Authorization: Bearer <token>" \
  http://localhost:3000/api/data-export > export.json

# Export specific collections
curl -H "Authorization: Bearer <token>" \
  "http://localhost:3000/api/data-export?collections=brands,templates" > export.json

# Export without media
curl -H "Authorization: Bearer <token>" \
  "http://localhost:3000/api/data-export?includeMedia=false" > export.json
```

**Response:**
```json
{
  "metadata": {
    "exportedAt": "2024-12-21T10:30:45.123Z",
    "version": "1.0.0",
    "source": "Brand Platform",
    "collections": ["users", "media", "brands", ...]
  },
  "data": {
    "users": [...],
    "media": [...],
    "brands": [...],
    ...
  }
}
```

### Import Endpoint

**POST** `/api/data-import`

**Authentication:** Admin only

**Query Parameters:**
- `mode` (optional): Import mode - `create`, `update`, or `upsert` (default: `create`)
- `skipExisting` (optional): Set to `true` to skip existing documents in create mode (default: `false`)

**Request Body:**
Send the entire export JSON file as the request body.

**Example:**
```bash
# Import with upsert mode
curl -X POST \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d @export.json \
  "http://localhost:3000/api/data-import?mode=upsert"

# Import with skip existing
curl -X POST \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d @export.json \
  "http://localhost:3000/api/data-import?skipExisting=true"
```

**Response:**
```json
{
  "metadata": {
    "importedAt": "2024-12-21T10:35:12.456Z",
    "mode": "upsert",
    "skipExisting": false
  },
  "collections": {
    "users": {
      "total": 5,
      "created": 2,
      "updated": 3,
      "skipped": 0,
      "errors": []
    },
    "brands": {
      "total": 3,
      "created": 3,
      "updated": 0,
      "skipped": 0,
      "errors": []
    },
    ...
  },
  "summary": {
    "total": 150,
    "created": 80,
    "updated": 70,
    "skipped": 0,
    "errors": 0
  }
}
```

## JSON Format

The export JSON file has the following structure:

```json
{
  "metadata": {
    "exportedAt": "ISO 8601 timestamp",
    "version": "1.0.0",
    "source": "Brand Platform",
    "collections": ["list", "of", "collections"]
  },
  "data": {
    "collection-slug": [
      {
        "id": "document-id",
        "field1": "value1",
        "field2": "value2",
        "relationshipField": "related-id-or-object",
        ...
      }
    ]
  }
}
```

## Use Cases

### 1. Database Migration

Moving data from one environment to another:

```bash
# On source environment
pnpm export-data

# Copy the JSON file to target environment
# On target environment
pnpm import-data brand-platform-export-2024-12-21T10-30-45.json upsert
```

### 2. Backup Before Major Changes

Create a backup before making significant changes:

```bash
pnpm export-data
# File saved: brand-platform-export-2024-12-21T10-30-45.json
```

### 3. Restore from Backup

Restore data from a backup file:

```bash
pnpm import-data backup-file.json upsert
```

### 4. Selective Collection Migration

Export and import specific collections:

```bash
# Via API
curl -H "Authorization: Bearer <token>" \
  "http://localhost:3000/api/data-export?collections=brands,templates" > brands-templates.json

curl -X POST \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d @brands-templates.json \
  "http://localhost:3000/api/data-import?mode=upsert"
```

### 5. Data Seeding

Use export to create seed data for development:

```bash
# Export from production
pnpm export-data

# Import to development
pnpm import-data brand-platform-export-2024-12-21T10-30-45.json
```

## Important Notes

### Relationships

- Relationships are exported with full objects (depth: 2)
- During import, only IDs are used for relationships
- Ensure dependent collections are imported before collections that reference them
- The import process follows correct dependency order automatically

### Media Files

- Media collection exports metadata and URLs, not the actual files
- When importing to a new environment, media files need to be copied separately
- Consider excluding media from exports using `includeMedia=false` for faster exports

### IDs and Conflicts

- Documents retain their original IDs during export
- In `create` mode, importing with existing IDs will fail
- Use `upsert` mode for safe migrations that update existing records
- Use `skipExisting` flag to ignore documents that already exist

### Large Datasets

- The export includes a limit of 10,000 documents per collection
- For very large datasets, consider exporting collections individually
- The API returns the full JSON in memory - may timeout for extremely large datasets

### Authentication

- All import/export operations require admin authentication
- CLI commands use database credentials from `.env`
- API endpoints require valid authentication tokens

## Security Considerations

1. **Access Control**: Only admins can export/import data
2. **Sensitive Data**: Exports may contain sensitive information (passwords are hashed, but other data isn't)
3. **File Storage**: Store export files securely
4. **Environment Variables**: Never commit export files with production credentials

## Troubleshooting

### Export Issues

**Problem:** Export returns empty collections
- **Solution:** Check that you're authenticated and have admin role

**Problem:** Export times out
- **Solution:** Try exporting specific collections or increase server timeout

### Import Issues

**Problem:** Import fails with "Document already exists"
- **Solution:** Use `upsert` mode or `--skip-existing` flag

**Problem:** Import shows errors for specific documents
- **Solution:** Check the error details in the response, likely related to validation or missing relationships

**Problem:** Relationships not working after import
- **Solution:** Ensure all dependent collections are imported first (the automatic ordering should handle this)

## Future Enhancements

Potential improvements for future versions:
- Streaming large exports
- Incremental backups (only changed data)
- Media file bundling
- Progress indicators for long operations
- Selective field export/import
- Data transformation during import
