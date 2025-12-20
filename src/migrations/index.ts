import * as migration_20251219_221935_initial from './20251219_221935_initial';
import * as migration_20251220_142704 from './20251220_142704';

export const migrations = [
  {
    up: migration_20251219_221935_initial.up,
    down: migration_20251219_221935_initial.down,
    name: '20251219_221935_initial',
  },
  {
    up: migration_20251220_142704.up,
    down: migration_20251220_142704.down,
    name: '20251220_142704'
  },
];
