<?php
/**
 * Widget renderer for the Brand Platform Dashboard Widget.
 *
 * Registers the WP dashboard widget and outputs 4 configurable sections:
 *   1. Connection Status
 *   2. Configuration
 *   3. User Sync
 *   4. Audit Log
 */

if (!defined('ABSPATH')) {
    exit;
}

class BP_Dashboard_Widget_Renderer {

    /** @var BP_Dashboard_Data_Collector */
    private $collector;

    /** Section keys in display order */
    private $sections = array('connection', 'configuration', 'user_sync', 'audit_log');

    public function __construct(BP_Dashboard_Data_Collector $collector) {
        $this->collector = $collector;
        add_action('wp_dashboard_setup', array($this, 'register_widget'));
    }

    /**
     * Register the dashboard widget (admin-only).
     */
    public function register_widget() {
        if (!current_user_can('manage_options')) {
            return;
        }

        wp_add_dashboard_widget(
            'bp_sso_status',
            __('Brand Platform SSO', 'brand-platform-dashboard-widget'),
            array($this, 'render_widget'),
            array($this, 'render_configure'),
            null,
            'side',
            'high'
        );
    }

    // ─── Main widget output ──────────────────────────────────────────────

    /**
     * Callback used by wp_add_dashboard_widget.
     */
    public function render_widget() {
        // Graceful degradation when SSO plugin is missing
        if (!class_exists('Brand_Platform_SSO')) {
            echo '<p class="bp-widget-notice">';
            echo esc_html__('Brand Platform SSO plugin is not active.', 'brand-platform-dashboard-widget');
            echo '</p>';
            return;
        }

        echo '<div id="bp-dashboard-widget-inner">';
        $this->render_widget_content();
        echo '</div>';

        // Refresh button
        echo '<p class="bp-widget-footer">';
        echo '<button type="button" class="button button-small" id="bp-dashboard-refresh">';
        echo '<span class="dashicons dashicons-update bp-refresh-icon"></span> ';
        echo esc_html__('Refresh', 'brand-platform-dashboard-widget');
        echo '</button>';
        echo '<span class="spinner bp-refresh-spinner"></span>';
        echo '</p>';
    }

    /**
     * Render the actual widget body (called directly + via AJAX).
     */
    public function render_widget_content() {
        $prefs = $this->get_section_prefs();

        if (!empty($prefs['connection'])) {
            $this->render_connection_section();
        }
        if (!empty($prefs['configuration'])) {
            $this->render_configuration_section();
        }
        if (!empty($prefs['user_sync'])) {
            $this->render_user_sync_section();
        }
        if (!empty($prefs['audit_log'])) {
            $this->render_audit_log_section();
        }
    }

    // ─── Configure callback (gear icon) ──────────────────────────────────

    /**
     * Widget configure form (section visibility toggles).
     *
     * WordPress calls this on both render and submit. On POST we save,
     * then always render the form.
     */
    public function render_configure() {
        // Save on submit
        if (isset($_POST['bp_widget_sections_submit'])) {
            $prefs = array();
            foreach ($this->sections as $key) {
                $prefs[$key] = !empty($_POST['bp_section_' . $key]);
            }
            update_user_meta(get_current_user_id(), 'bp_dashboard_sections', $prefs);
        }

        $prefs  = $this->get_section_prefs();
        $labels = $this->get_section_labels();

        echo '<p class="bp-configure-desc">';
        echo esc_html__('Choose which sections to display:', 'brand-platform-dashboard-widget');
        echo '</p>';

        foreach ($this->sections as $key) {
            $checked = !empty($prefs[$key]) ? 'checked' : '';
            printf(
                '<p><label><input type="checkbox" name="bp_section_%s" value="1" %s /> %s</label></p>',
                esc_attr($key),
                $checked,
                esc_html($labels[$key])
            );
        }

        // Hidden field so we can detect form submission
        echo '<input type="hidden" name="bp_widget_sections_submit" value="1" />';
    }

    // ─── Section renderers ───────────────────────────────────────────────

    private function render_connection_section() {
        $conn = $this->collector->get_connection_status();

        echo '<div class="bp-widget-section" data-section="connection">';
        echo '<h4 class="bp-widget-section-title">';
        printf(
            '<span class="bp-status-dot %s"></span> %s',
            $conn['reachable'] ? 'bp-status-dot--ok' : 'bp-status-dot--error',
            esc_html__('Connection Status', 'brand-platform-dashboard-widget')
        );
        echo '</h4>';
        echo '<p class="bp-widget-section-desc">';
        echo $conn['reachable']
            ? esc_html__('Connected to Brand Platform', 'brand-platform-dashboard-widget')
            : esc_html__('Brand Platform unreachable', 'brand-platform-dashboard-widget');
        echo '</p>';

        echo '<dl class="bp-dl">';
        $config = $this->collector->get_configuration();
        $this->dl_row(
            __('Brand Platform URL', 'brand-platform-dashboard-widget'),
            '<code>' . esc_html($config['platform_url'] ?: '—') . '</code>'
        );
        if ($conn['latency_ms'] !== null) {
            $this->dl_row(
                __('Latency', 'brand-platform-dashboard-widget'),
                esc_html($conn['latency_ms'] . 'ms')
            );
        }
        if ($conn['plugin_version']) {
            $this->dl_row(
                __('Plugin Version', 'brand-platform-dashboard-widget'),
                esc_html($conn['plugin_version'])
            );
        }
        if ($conn['wp_version']) {
            $this->dl_row(
                __('WordPress Version', 'brand-platform-dashboard-widget'),
                esc_html($conn['wp_version'])
            );
        }
        if ($conn['error']) {
            $this->dl_row(
                __('Error', 'brand-platform-dashboard-widget'),
                '<span class="bp-text-error">' . esc_html($conn['error']) . '</span>'
            );
        }
        echo '</dl>';
        echo '</div>';
    }

    private function render_configuration_section() {
        $cfg = $this->collector->get_configuration();

        echo '<div class="bp-widget-section" data-section="configuration">';
        echo '<h4 class="bp-widget-section-title">';
        echo esc_html__('Configuration', 'brand-platform-dashboard-widget');
        echo '</h4>';
        echo '<p class="bp-widget-section-desc">';
        echo esc_html__('Current SSO settings', 'brand-platform-dashboard-widget');
        echo '</p>';

        echo '<dl class="bp-dl">';
        $this->dl_row(
            __('SSO Secret', 'brand-platform-dashboard-widget'),
            $cfg['sso_secret_configured']
                ? '<span class="bp-badge bp-badge--success">' . esc_html__('Configured', 'brand-platform-dashboard-widget') . '</span>'
                : '<span class="bp-badge bp-badge--error">' . esc_html__('Not configured', 'brand-platform-dashboard-widget') . '</span>'
        );
        $this->dl_row(
            __('Soft Delete', 'brand-platform-dashboard-widget'),
            $this->enabled_label($cfg['soft_delete'])
        );
        $this->dl_row(
            __('Telemetry', 'brand-platform-dashboard-widget'),
            $this->enabled_label($cfg['telemetry_enabled'])
        );
        $this->dl_row(
            __('User Deletion', 'brand-platform-dashboard-widget'),
            $this->enabled_label($cfg['user_deletion_enabled'])
        );
        $this->dl_row(
            __('Emergency Token Validity', 'brand-platform-dashboard-widget'),
            /* translators: %d = number of days */
            sprintf(esc_html__('%d days', 'brand-platform-dashboard-widget'), $cfg['emergency_token_days'])
        );
        $this->dl_row(
            __('Backup Codes', 'brand-platform-dashboard-widget'),
            esc_html($cfg['backup_code_count'])
        );
        echo '</dl>';
        echo '</div>';
    }

    private function render_user_sync_section() {
        $stats = $this->collector->get_user_sync_stats();
        $conn  = $this->collector->get_connection_status();

        echo '<div class="bp-widget-section" data-section="user_sync">';
        echo '<h4 class="bp-widget-section-title">';
        echo esc_html__('User Sync', 'brand-platform-dashboard-widget');
        echo '</h4>';
        echo '<p class="bp-widget-section-desc">';
        echo esc_html__('Push-only (Brand Platform → WordPress)', 'brand-platform-dashboard-widget');
        echo '</p>';

        echo '<dl class="bp-dl">';
        $this->dl_row(
            __('WordPress SSO Users', 'brand-platform-dashboard-widget'),
            '<strong>' . esc_html($stats['sso_users']) . '</strong>'
        );
        if ($conn['sso_users_count'] !== null) {
            $this->dl_row(
                __('Remote SSO Users', 'brand-platform-dashboard-widget'),
                '<strong>' . esc_html($conn['sso_users_count']) . '</strong>'
            );
        }
        $this->dl_row(
            __('Remaining Backup Codes', 'brand-platform-dashboard-widget'),
            '<strong>' . esc_html($stats['remaining_backup_codes']) . '</strong>'
        );
        $this->dl_row(
            __('Active Emergency Tokens', 'brand-platform-dashboard-widget'),
            '<strong>' . esc_html($stats['active_emergency_tokens']) . '</strong>'
        );
        $this->dl_row(
            __('Emergency Access', 'brand-platform-dashboard-widget'),
            $stats['emergency_access_enabled']
                ? '<span class="bp-badge bp-badge--success">' . esc_html__('Enabled', 'brand-platform-dashboard-widget') . '</span>'
                : '<span class="bp-badge bp-badge--muted">' . esc_html__('Disabled', 'brand-platform-dashboard-widget') . '</span>'
        );
        echo '</dl>';
        echo '</div>';
    }

    private function render_audit_log_section() {
        $events = $this->collector->get_audit_log(10);

        echo '<div class="bp-widget-section" data-section="audit_log">';
        echo '<h4 class="bp-widget-section-title">';
        echo esc_html__('Audit Log', 'brand-platform-dashboard-widget');
        echo '</h4>';
        echo '<p class="bp-widget-section-desc">';
        echo esc_html__('Recent emergency login events', 'brand-platform-dashboard-widget');
        echo '</p>';

        if (empty($events)) {
            echo '<p class="bp-widget-empty">';
            echo esc_html__('No emergency login events recorded.', 'brand-platform-dashboard-widget');
            echo '</p>';
        } else {
            echo '<table class="widefat striped bp-audit-table">';
            echo '<thead><tr>';
            echo '<th>' . esc_html__('Email', 'brand-platform-dashboard-widget') . '</th>';
            echo '<th>' . esc_html__('Method', 'brand-platform-dashboard-widget') . '</th>';
            echo '<th>' . esc_html__('Result', 'brand-platform-dashboard-widget') . '</th>';
            echo '<th>' . esc_html__('IP', 'brand-platform-dashboard-widget') . '</th>';
            echo '<th>' . esc_html__('Timestamp', 'brand-platform-dashboard-widget') . '</th>';
            echo '</tr></thead>';
            echo '<tbody>';

            foreach ($events as $row) {
                echo '<tr>';
                echo '<td class="bp-mono">' . esc_html($row['email']) . '</td>';

                // Method badge
                $method_label = $row['method'] === 'emergency_token'
                    ? __('Emergency Token', 'brand-platform-dashboard-widget')
                    : __('Backup Code', 'brand-platform-dashboard-widget');
                echo '<td><span class="bp-badge bp-badge--outline">' . esc_html($method_label) . '</span></td>';

                // Result badge
                $success = (bool) $row['success'];
                $result_label = $success
                    ? __('Success', 'brand-platform-dashboard-widget')
                    : __('Failure', 'brand-platform-dashboard-widget');
                $result_class = $success ? 'bp-badge--success' : 'bp-badge--error';
                echo '<td>';
                echo '<span class="bp-badge ' . esc_attr($result_class) . '">' . esc_html($result_label) . '</span>';
                if (!$success && !empty($row['failure_reason'])) {
                    echo ' <span class="bp-text-muted">' . esc_html($row['failure_reason']) . '</span>';
                }
                echo '</td>';

                echo '<td class="bp-mono">' . esc_html($row['ip_address'] ?: '—') . '</td>';
                echo '<td>' . esc_html($row['created_at'] ?: '—') . '</td>';
                echo '</tr>';
            }

            echo '</tbody></table>';
        }

        echo '</div>';
    }

    // ─── Helpers ─────────────────────────────────────────────────────────

    /**
     * Print a definition-list row.
     */
    private function dl_row($label, $value) {
        echo '<div class="bp-dl-row">';
        echo '<dt>' . esc_html($label) . '</dt>';
        // $value may contain safe HTML (badges, code), so not double-escaping
        echo '<dd>' . $value . '</dd>'; // phpcs:ignore WordPress.Security.EscapeOutput
        echo '</div>';
    }

    /**
     * Enabled / Disabled plain text.
     */
    private function enabled_label($flag) {
        return $flag
            ? esc_html__('Enabled', 'brand-platform-dashboard-widget')
            : esc_html__('Disabled', 'brand-platform-dashboard-widget');
    }

    /**
     * Get per-user section visibility preferences.
     * Defaults: all sections visible.
     */
    private function get_section_prefs() {
        $prefs = get_user_meta(get_current_user_id(), 'bp_dashboard_sections', true);
        if (!is_array($prefs)) {
            $prefs = array();
        }

        $defaults = array_fill_keys($this->sections, true);
        return wp_parse_args($prefs, $defaults);
    }

    /**
     * Human-readable labels for each section.
     */
    private function get_section_labels() {
        return array(
            'connection'    => __('Connection Status', 'brand-platform-dashboard-widget'),
            'configuration' => __('Configuration', 'brand-platform-dashboard-widget'),
            'user_sync'     => __('User Sync', 'brand-platform-dashboard-widget'),
            'audit_log'     => __('Audit Log', 'brand-platform-dashboard-widget'),
        );
    }
}
