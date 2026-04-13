<?php
/**
 * Data collector for the Brand Platform Dashboard Widget.
 *
 * Gathers connection health (cached), SSO configuration, user-sync stats,
 * and audit-log entries from local WordPress data + the Brand Platform
 * health endpoint.
 */

if (!defined('ABSPATH')) {
    exit;
}

class BP_Dashboard_Data_Collector {

    /** Transient key for cached health-check response */
    private $cache_key = 'bp_dashboard_health';

    // ─── Connection Status (remote, cached) ──────────────────────────────

    /**
     * Ping Brand Platform's health API and return connection info.
     * Uses a cached transient so we don't hit the remote on every page load.
     *
     * @return array{reachable:bool, latency_ms:int|null, plugin_version:string|null,
     *               wp_version:string|null, sso_users_count:int|null,
     *               remaining_backup_codes:int|null, active_emergency_tokens:int|null,
     *               emergency_access_enabled:bool|null, telemetry_enabled:bool|null,
     *               user_deletion_enabled:bool|null, soft_delete:bool|null,
     *               error:string|null}
     */
    public function get_connection_status() {
        $cached = get_transient($this->cache_key);
        if ($cached !== false) {
            return $cached;
        }

        $result = $this->ping_brand_platform();

        $ttl = defined('BRAND_PLATFORM_SSO_HEALTH_CACHE_TTL')
            ? intval(BRAND_PLATFORM_SSO_HEALTH_CACHE_TTL)
            : 300;

        set_transient($this->cache_key, $result, $ttl);

        return $result;
    }

    /**
     * Delete the cached health data so the next call re-pings.
     */
    public function refresh_cache() {
        delete_transient($this->cache_key);
    }

    // ─── Configuration (local) ───────────────────────────────────────────

    /**
     * Gather SSO configuration from wp-config constants / WP options.
     *
     * @return array{platform_url:string|null, sso_secret_configured:bool,
     *               soft_delete:bool, telemetry_enabled:bool,
     *               user_deletion_enabled:bool, emergency_token_days:int,
     *               backup_code_count:int}
     */
    public function get_configuration() {
        $secret = defined('BRAND_PLATFORM_SSO_SECRET')
            ? BRAND_PLATFORM_SSO_SECRET
            : get_option('brand_platform_sso_secret', '');

        return array(
            'platform_url'           => $this->get_platform_url(),
            'sso_secret_configured'  => !empty($secret),
            'soft_delete'            => $this->get_bool_setting('BRAND_PLATFORM_SSO_SOFT_DELETE', 'brand_platform_sso_soft_delete', false),
            'telemetry_enabled'      => $this->get_bool_setting('BRAND_PLATFORM_SSO_TELEMETRY_ENABLED', 'brand_platform_sso_telemetry_enabled', true),
            'user_deletion_enabled'  => $this->get_bool_setting('BRAND_PLATFORM_SSO_ENABLE_USER_DELETION', 'brand_platform_sso_enable_user_deletion', false),
            'emergency_token_days'   => defined('BRAND_PLATFORM_SSO_EMERGENCY_TOKEN_DAYS')
                ? intval(BRAND_PLATFORM_SSO_EMERGENCY_TOKEN_DAYS)
                : intval(get_option('brand_platform_sso_emergency_token_days', 30)),
            'backup_code_count'      => defined('BRAND_PLATFORM_SSO_BACKUP_CODE_COUNT')
                ? intval(BRAND_PLATFORM_SSO_BACKUP_CODE_COUNT)
                : intval(get_option('brand_platform_sso_backup_code_count', 10)),
        );
    }

    // ─── User Sync Stats (local queries) ─────────────────────────────────

    /**
     * Query local user-meta tables for SSO user statistics.
     *
     * @return array{sso_users:int, remaining_backup_codes:int,
     *               active_emergency_tokens:int, emergency_access_enabled:bool}
     */
    public function get_user_sync_stats() {
        global $wpdb;

        $sso_users = (int) $wpdb->get_var(
            "SELECT COUNT(DISTINCT user_id)
             FROM {$wpdb->usermeta}
             WHERE meta_key = '_brand_platform_sso' AND meta_value = '1'"
        );

        $remaining_codes = (int) $wpdb->get_var(
            "SELECT COALESCE(SUM(CAST(rm.meta_value AS UNSIGNED)), 0)
             FROM {$wpdb->usermeta} rm
             INNER JOIN {$wpdb->usermeta} sm
                ON rm.user_id = sm.user_id
             WHERE rm.meta_key = '_remaining_backup_codes'
               AND sm.meta_key = '_brand_platform_sso' AND sm.meta_value = '1'"
        );

        $now_ms = time() * 1000;
        $active_tokens = (int) $wpdb->get_var($wpdb->prepare(
            "SELECT COUNT(DISTINCT th.user_id)
             FROM {$wpdb->usermeta} th
             INNER JOIN {$wpdb->usermeta} te
                ON th.user_id = te.user_id AND te.meta_key = '_emergency_token_expires'
             INNER JOIN {$wpdb->usermeta} sm
                ON th.user_id = sm.user_id AND sm.meta_key = '_brand_platform_sso' AND sm.meta_value = '1'
             WHERE th.meta_key = '_emergency_token_hash' AND th.meta_value != ''
               AND CAST(te.meta_value AS UNSIGNED) >= %d",
            $now_ms
        ));

        $emergency_access = $this->get_bool_setting(
            'BRAND_PLATFORM_SSO_ENABLE_EMERGENCY_ACCESS',
            'brand_platform_sso_emergency_access',
            true
        );

        return array(
            'sso_users'                => $sso_users,
            'remaining_backup_codes'   => $remaining_codes,
            'active_emergency_tokens'  => $active_tokens,
            'emergency_access_enabled' => $emergency_access,
        );
    }

    // ─── Audit Log (local table) ─────────────────────────────────────────

    /**
     * Fetch recent emergency-login audit log entries.
     *
     * @param  int $limit Maximum rows to return.
     * @return array      List of log rows (associative arrays).
     */
    public function get_audit_log($limit = 10) {
        global $wpdb;

        $table = $wpdb->prefix . 'brand_platform_emergency_log';

        // Guard: table might not exist if SSO plugin was never activated
        // phpcs:ignore WordPress.DB.DirectDatabaseQuery
        if ($wpdb->get_var($wpdb->prepare('SHOW TABLES LIKE %s', $table)) !== $table) {
            return array();
        }

        // phpcs:ignore WordPress.DB.DirectDatabaseQuery
        return $wpdb->get_results(
            $wpdb->prepare(
                "SELECT id, email, method, success, ip_address, user_agent,
                        failure_reason, created_at
                 FROM {$table}
                 ORDER BY created_at DESC
                 LIMIT %d",
                $limit
            ),
            ARRAY_A
        );
    }

    // ─── Private helpers ─────────────────────────────────────────────────

    /**
     * Ping the Brand Platform health endpoint with HMAC authentication.
     *
     * @return array  Connection status array (same shape as get_connection_status).
     */
    private function ping_brand_platform() {
        $url    = $this->get_platform_url();
        $secret = defined('BRAND_PLATFORM_SSO_SECRET')
            ? BRAND_PLATFORM_SSO_SECRET
            : get_option('brand_platform_sso_secret', '');

        $empty_result = array(
            'reachable'                => false,
            'latency_ms'               => null,
            'plugin_version'           => null,
            'wp_version'               => null,
            'sso_users_count'          => null,
            'remaining_backup_codes'   => null,
            'active_emergency_tokens'  => null,
            'emergency_access_enabled' => null,
            'telemetry_enabled'        => null,
            'user_deletion_enabled'    => null,
            'soft_delete'              => null,
            'error'                    => null,
        );

        if (empty($url) || empty($secret)) {
            $empty_result['error'] = __('WordPress SSO not configured', 'brand-platform-dashboard-widget');
            return $empty_result;
        }

        // HMAC-SHA256 signature (same scheme as Brand Platform status route)
        $timestamp = (string) round(microtime(true) * 1000);
        $signature = hash_hmac('sha256', 'health:' . $timestamp, $secret);

        $timeout = defined('BRAND_PLATFORM_SSO_HEALTH_CHECK_TIMEOUT')
            ? intval(BRAND_PLATFORM_SSO_HEALTH_CHECK_TIMEOUT)
            : 3;

        $start = microtime(true);

        $response = wp_remote_get(
            trailingslashit($url) . 'wp-json/brand-platform-sso/v1/health',
            array(
                'timeout'   => $timeout,
                'sslverify' => !WP_DEBUG,
                'headers'   => array(
                    'X-SSO-Signature' => $signature,
                    'X-SSO-Timestamp' => $timestamp,
                ),
            )
        );

        $latency = round((microtime(true) - $start) * 1000);

        if (is_wp_error($response)) {
            $empty_result['latency_ms'] = (int) $latency;
            $empty_result['error']      = $response->get_error_message();
            return $empty_result;
        }

        $code = wp_remote_retrieve_response_code($response);
        if ($code !== 200) {
            $empty_result['latency_ms'] = (int) $latency;
            $empty_result['error']      = sprintf('HTTP %d', $code);
            return $empty_result;
        }

        $body = json_decode(wp_remote_retrieve_body($response), true);
        if (!is_array($body)) {
            $empty_result['latency_ms'] = (int) $latency;
            $empty_result['error']      = __('Invalid response', 'brand-platform-dashboard-widget');
            return $empty_result;
        }

        return array(
            'reachable'                => true,
            'latency_ms'               => (int) $latency,
            'plugin_version'           => $body['plugin_version'] ?? null,
            'wp_version'               => $body['wp_version'] ?? null,
            'sso_users_count'          => isset($body['sso_users_count']) ? (int) $body['sso_users_count'] : null,
            'remaining_backup_codes'   => isset($body['remaining_backup_codes']) ? (int) $body['remaining_backup_codes'] : null,
            'active_emergency_tokens'  => isset($body['active_emergency_tokens']) ? (int) $body['active_emergency_tokens'] : null,
            'emergency_access_enabled' => $body['emergency_access_enabled'] ?? null,
            'telemetry_enabled'        => $body['telemetry_enabled'] ?? null,
            'user_deletion_enabled'    => $body['user_deletion_enabled'] ?? null,
            'soft_delete'              => $body['soft_delete'] ?? null,
            'error'                    => null,
        );
    }

    /**
     * Read a boolean setting from a constant (priority) or WP option.
     *
     * @param  string $constant  Constant name.
     * @param  string $option    WP option key.
     * @param  bool   $default   Default value.
     * @return bool
     */
    private function get_bool_setting($constant, $option, $default) {
        if (defined($constant)) {
            return (bool) constant($constant);
        }
        return (bool) get_option($option, $default);
    }

    /**
     * Get the Brand Platform URL from constant or option.
     *
     * @return string
     */
    private function get_platform_url() {
        return defined('BRAND_PLATFORM_URL')
            ? BRAND_PLATFORM_URL
            : get_option('brand_platform_url', '');
    }
}
