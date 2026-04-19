import dotenv from 'dotenv'

// Load .env.local first (higher priority), then .env as fallback.
// dotenv won't override vars already set, so .env.local values take precedence.
dotenv.config({ path: '.env.local' })
dotenv.config({ path: '.env' })
