import * as migration_20251219_030002_add_better_auth_id from './20251219_030002_add_better_auth_id';
import * as migration_20251219_170404 from './20251219_170404';

export const migrations = [
  {
    up: migration_20251219_030002_add_better_auth_id.up,
    down: migration_20251219_030002_add_better_auth_id.down,
    name: '20251219_030002_add_better_auth_id',
  },
  {
    up: migration_20251219_170404.up,
    down: migration_20251219_170404.down,
    name: '20251219_170404'
  },
];
