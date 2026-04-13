<?php
/**
 * Plugin Name: Brand Platform Dashboard Widget
 * Plugin URI: https://github.com/your-org/brand-platform
 * Description: Adds a WordPress dashboard widget showing Brand Platform SSO connection status, configuration, user sync stats, and emergency login audit log.
 * Version: 1.0.0
 * Author: Brand Platform
 * Author URI: https://github.com/your-org/brand-platform
 * License: GPL-2.0+
 * Text Domain: brand-platform-dashboard-widget
 * Domain Path: /languages
 * Requires at least: 6.0
 * Requires PHP: 7.4
 * Requires Plugins: brand-platform-sso
 */

if (!defined('ABSPATH')) {
    exit;
}

define('BP_DASHBOARD_WIDGET_VERSION', '1.0.0');
define('BP_DASHBOARD_WIDGET_DIR', plugin_dir_path(__FILE__));
define('BP_DASHBOARD_WIDGET_URL', plugin_dir_url(__FILE__));

// Load dependencies
require_once BP_DASHBOARD_WIDGET_DIR . 'includes/class-data-collector.php';
require_once BP_DASHBOARD_WIDGET_DIR . 'includes/class-widget-renderer.php';

/**
 * Main plugin class — singleton
 */
class Brand_Platform_Dashboard_Widget {

    private static $instance = null;

    /** @var BP_Dashboard_Data_Collector */
    private $data_collector;

    /** @var BP_Dashboard_Widget_Renderer */
    private $renderer;

    public static function get_instance() {
        if (null === self::$instance) {
            self::$instance = new self();
        }
        return self::$instance;
    }

    private function __construct() {
        // Load translations
        add_action('init', array($this, 'load_textdomain'));

        // Check dependency on every admin load
        add_action('admin_init', array($this, 'check_dependency'));

        // Enqueue admin assets on dashboard
        add_action('admin_enqueue_scripts', array($this, 'enqueue_assets'));

        // Register AJAX handlers
        add_action('wp_ajax_bp_dashboard_refresh', array($this, 'ajax_refresh'));

        // Invalidate health cache when telemetry is sent
        add_action('brand_platform_send_telemetry', array($this, 'invalidate_health_cache'));

        // Init sub-components
        $this->data_collector = new BP_Dashboard_Data_Collector();
        $this->renderer = new BP_Dashboard_Widget_Renderer($this->data_collector);
    }

    /**
     * Load plugin translations
     */
    public function load_textdomain() {
        load_plugin_textdomain(
            'brand-platform-dashboard-widget',
            false,
            dirname(plugin_basename(__FILE__)) . '/languages'
        );
    }

    /**
     * Show admin notice if SSO plugin is not active
     */
    public function check_dependency() {
        if (!$this->is_sso_plugin_active()) {
            add_action('admin_notices', array($this, 'dependency_notice'));
        }
    }

    /**
     * Check whether the SSO plugin class exists
     */
    private function is_sso_plugin_active() {
        return class_exists('Brand_Platform_SSO');
    }

    /**
     * Admin notice when SSO plugin is missing
     */
    public function dependency_notice() {
        echo '<div class="notice notice-warning"><p>';
        echo esc_html__(
            'Brand Platform Dashboard Widget requires the Brand Platform SSO plugin to be active.',
            'brand-platform-dashboard-widget'
        );
        echo '</p></div>';
    }

    /**
     * Enqueue CSS/JS on the dashboard page only
     */
    public function enqueue_assets($hook) {
        if ($hook !== 'index.php') {
            return;
        }

        wp_enqueue_style(
            'bp-dashboard-widget',
            BP_DASHBOARD_WIDGET_URL . 'assets/css/dashboard-widget.css',
            array(),
            BP_DASHBOARD_WIDGET_VERSION
        );

        wp_enqueue_script(
            'bp-dashboard-widget',
            BP_DASHBOARD_WIDGET_URL . 'assets/js/dashboard-widget.js',
            array('jquery'),
            BP_DASHBOARD_WIDGET_VERSION,
            true
        );

        wp_localize_script('bp-dashboard-widget', 'bpDashboardWidget', array(
            'ajaxUrl' => admin_url('admin-ajax.php'),
            'refreshNonce' => wp_create_nonce('bp_dashboard_refresh'),
            'i18n' => array(
                'refreshing' => esc_html__('Refreshing…', 'brand-platform-dashboard-widget'),
                'refreshError' => esc_html__('Refresh failed. Please try again.', 'brand-platform-dashboard-widget'),
            ),
        ));
    }

    /**
     * AJAX: Refresh widget data (force-recheck Brand Platform health)
     */
    public function ajax_refresh() {
        check_ajax_referer('bp_dashboard_refresh', 'nonce');

        if (!current_user_can('manage_options')) {
            wp_send_json_error('Forbidden', 403);
        }

        $this->data_collector->refresh_cache();

        ob_start();
        $this->renderer->render_widget_content();
        $html = ob_get_clean();

        wp_send_json_success(array('html' => $html));
    }

    /**
     * Delete cached health data so next widget load fetches fresh data
     */
    public function invalidate_health_cache() {
        $this->data_collector->refresh_cache();
    }
}

// ── Activation hook ──────────────────────────────────────────────────────────

register_activation_hook(__FILE__, function () {
    if (!class_exists('Brand_Platform_SSO')) {
        deactivate_plugins(plugin_basename(__FILE__));
        wp_die(
            esc_html__(
                'Brand Platform Dashboard Widget requires the Brand Platform SSO plugin. Please activate it first.',
                'brand-platform-dashboard-widget'
            ),
            'Plugin Activation Error',
            array('back_link' => true)
        );
    }
});

// ── Bootstrap ────────────────────────────────────────────────────────────────

add_action('plugins_loaded', array('Brand_Platform_Dashboard_Widget', 'get_instance'));
