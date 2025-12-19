import * as migration_20251219_221935_initial from './20251219_221935_initial';

export const migrations = [
  {
    up: migration_20251219_221935_initial.up,
    down: migration_20251219_221935_initial.down,
    name: '20251219_221935_initial'
  },
];
