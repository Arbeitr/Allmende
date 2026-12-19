import * as migration_20251219_221935_initial from './20251219_221935_initial';
import * as migration_20251220_142704 from './20251220_142704';
import * as migration_20260107_121547_auto_generate_preview from './20260107_121547_auto_generate_preview';
import * as migration_20260413_141116_sso_audit_log from './20260413_141116_sso_audit_log';
import * as migration_20260415_131056_component_libraries_and_template_fields from './20260415_131056_component_libraries_and_template_fields';
import * as migration_20260417_214359_search_plugin from './20260417_214359_search_plugin';
import * as migration_20260418_211543 from './20260418_211543';
import * as migration_20260419_141800 from './20260419_141800';
import * as migration_20260420_102817_add_invitations_activitylog_quotas from './20260420_102817_add_invitations_activitylog_quotas';
import * as migration_20260513_095903 from './20260513_095903';
import * as migration_20260513_101547 from './20260513_101547';
import * as migration_20260529_080959 from './20260529_080959';
import * as migration_20260529_120000_moodboard_color_id from './20260529_120000_moodboard_color_id';
import * as migration_20260601_000000_yunohost_pending_sessions from './20260601_000000_yunohost_pending_sessions';
import * as migration_20260602_000000_yunohost_invitation_context from './20260602_000000_yunohost_invitation_context';
import * as migration_20260605_000007 from './20260605_000007';
import * as migration_20260628_094749 from './20260628_094749';
import * as migration_20260628_125648 from './20260628_125648';
import * as migration_20260707_213728 from './20260707_213728';
import * as migration_20260708_113047 from './20260708_113047';
import * as migration_20260804_223842 from './20260804_223842';
import * as migration_20260805_101514 from './20260805_101514';
import * as migration_20260808_005557 from './20260808_005557';
import * as migration_20260808_123842 from './20260808_123842';
import * as migration_20260809_153119 from './20260809_153119';
import * as migration_20261024_000934 from './20261024_000934';
import * as migration_20261024_162417 from './20261024_162417';
import * as migration_20261024_193632_layout_grids from './20261024_193632_layout_grids';
import * as migration_20261107_172437 from './20261107_172437';
import * as migration_20261212_005200_hub_accent_logo from './20261212_005200_hub_accent_logo';
import * as migration_20261212_020000_invitation_token_hash from './20261212_020000_invitation_token_hash';
import * as migration_20261213_190000_brands_unlisted_members_only from './20261213_190000_brands_unlisted_members_only';
import * as migration_20261214_000000_shared_rate_limits from './20261214_000000_shared_rate_limits';
import * as migration_20261219_162659_reset_password_requested_at from './20261219_162659_reset_password_requested_at';

export const migrations = [
  {
    up: migration_20251219_221935_initial.up,
    down: migration_20251219_221935_initial.down,
    name: '20251219_221935_initial',
  },
  {
    up: migration_20251220_142704.up,
    down: migration_20251220_142704.down,
    name: '20251220_142704',
  },
  {
    up: migration_20260107_121547_auto_generate_preview.up,
    down: migration_20260107_121547_auto_generate_preview.down,
    name: '20260107_121547_auto_generate_preview',
  },
  {
    up: migration_20260413_141116_sso_audit_log.up,
    down: migration_20260413_141116_sso_audit_log.down,
    name: '20260413_141116_sso_audit_log',
  },
  {
    up: migration_20260415_131056_component_libraries_and_template_fields.up,
    down: migration_20260415_131056_component_libraries_and_template_fields.down,
    name: '20260415_131056_component_libraries_and_template_fields',
  },
  {
    up: migration_20260417_214359_search_plugin.up,
    down: migration_20260417_214359_search_plugin.down,
    name: '20260417_214359_search_plugin',
  },
  {
    up: migration_20260418_211543.up,
    down: migration_20260418_211543.down,
    name: '20260418_211543',
  },
  {
    up: migration_20260419_141800.up,
    down: migration_20260419_141800.down,
    name: '20260419_141800',
  },
  {
    up: migration_20260420_102817_add_invitations_activitylog_quotas.up,
    down: migration_20260420_102817_add_invitations_activitylog_quotas.down,
    name: '20260420_102817_add_invitations_activitylog_quotas',
  },
  {
    up: migration_20260513_095903.up,
    down: migration_20260513_095903.down,
    name: '20260513_095903',
  },
  {
    up: migration_20260513_101547.up,
    down: migration_20260513_101547.down,
    name: '20260513_101547',
  },
  {
    up: migration_20260529_080959.up,
    down: migration_20260529_080959.down,
    name: '20260529_080959',
  },
  {
    up: migration_20260529_120000_moodboard_color_id.up,
    down: migration_20260529_120000_moodboard_color_id.down,
    name: '20260529_120000_moodboard_color_id',
  },
  {
    up: migration_20260601_000000_yunohost_pending_sessions.up,
    down: migration_20260601_000000_yunohost_pending_sessions.down,
    name: '20260601_000000_yunohost_pending_sessions',
  },
  {
    up: migration_20260602_000000_yunohost_invitation_context.up,
    down: migration_20260602_000000_yunohost_invitation_context.down,
    name: '20260602_000000_yunohost_invitation_context',
  },
  {
    up: migration_20260605_000007.up,
    down: migration_20260605_000007.down,
    name: '20260605_000007',
  },
  {
    up: migration_20260628_094749.up,
    down: migration_20260628_094749.down,
    name: '20260628_094749',
  },
  {
    up: migration_20260628_125648.up,
    down: migration_20260628_125648.down,
    name: '20260628_125648',
  },
  {
    up: migration_20260707_213728.up,
    down: migration_20260707_213728.down,
    name: '20260707_213728',
  },
  {
    up: migration_20260708_113047.up,
    down: migration_20260708_113047.down,
    name: '20260708_113047',
  },
  {
    up: migration_20260804_223842.up,
    down: migration_20260804_223842.down,
    name: '20260804_223842',
  },
  {
    up: migration_20260805_101514.up,
    down: migration_20260805_101514.down,
    name: '20260805_101514',
  },
  {
    up: migration_20260808_005557.up,
    down: migration_20260808_005557.down,
    name: '20260808_005557',
  },
  {
    up: migration_20260808_123842.up,
    down: migration_20260808_123842.down,
    name: '20260808_123842',
  },
  {
    up: migration_20260809_153119.up,
    down: migration_20260809_153119.down,
    name: '20260809_153119',
  },
  {
    up: migration_20261024_000934.up,
    down: migration_20261024_000934.down,
    name: '20261024_000934',
  },
  {
    up: migration_20261024_162417.up,
    down: migration_20261024_162417.down,
    name: '20261024_162417',
  },
  {
    up: migration_20261024_193632_layout_grids.up,
    down: migration_20261024_193632_layout_grids.down,
    name: '20261024_193632_layout_grids',
  },
  {
    up: migration_20261107_172437.up,
    down: migration_20261107_172437.down,
    name: '20261107_172437',
  },
  {
    up: migration_20261212_005200_hub_accent_logo.up,
    down: migration_20261212_005200_hub_accent_logo.down,
    name: '20261212_005200_hub_accent_logo',
  },
  {
    up: migration_20261212_020000_invitation_token_hash.up,
    down: migration_20261212_020000_invitation_token_hash.down,
    name: '20261212_020000_invitation_token_hash',
  },
  {
    up: migration_20261213_190000_brands_unlisted_members_only.up,
    down: migration_20261213_190000_brands_unlisted_members_only.down,
    name: '20261213_190000_brands_unlisted_members_only',
  },
  {
    up: migration_20261214_000000_shared_rate_limits.up,
    down: migration_20261214_000000_shared_rate_limits.down,
    name: '20261214_000000_shared_rate_limits',
  },
  {
    up: migration_20261219_162659_reset_password_requested_at.up,
    down: migration_20261219_162659_reset_password_requested_at.down,
    name: '20261219_162659_reset_password_requested_at'
  },
];
