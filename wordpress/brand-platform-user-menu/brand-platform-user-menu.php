<?php
/**
 * Plugin Name: Brand Platform User Menu
 * Plugin URI: https://github.com/your-org/brand-platform
 * Description: Adds a login/logout button with Brand Platform-styled avatar dropdown to WordPress navigation menus. Cache-safe via JS-based rendering.
 * Version: 1.5.1
 * Author: Brand Platform Team
 * License: GPL v2 or later
 * Requires PHP: 8.2
 * Text Domain: brand-platform-user-menu
 *
 * Installation:
 * 1. Copy this folder to wp-content/plugins/brand-platform-user-menu/
 * 2. Activate the plugin in WordPress admin
 * 3. Go to Appearance > Menus and add the "Brand Platform Account" item to your menu
 * 4. Optionally configure Brand Platform URL under Settings > Brand Platform Menu
 *
 * Works with any theme including Blocksy Free. Compatible with all page caching plugins.
 */

if (!defined('ABSPATH')) {
    exit;
}

define('BPUM_VERSION', '1.5.1');
define('BPUM_PLUGIN_DIR', plugin_dir_path(__FILE__));
define('BPUM_PLUGIN_URL', plugin_dir_url(__FILE__));

/**
 * Get the Brand Platform URL, auto-detecting from SSO plugin if available.
 *
 * @return string
 */
function bpum_get_platform_url() {
    // Check settings first
    $url = get_option('bpum_platform_url', '');
    if (!empty($url)) {
        return untrailingslashit($url);
    }

    // Auto-detect from SSO plugin constant
    if (defined('BRAND_PLATFORM_URL')) {
        return untrailingslashit(BRAND_PLATFORM_URL);
    }

    return '';
}

/**
 * Get the login button text.
 *
 * @return string
 */
function bpum_get_login_text() {
    return get_option('bpum_login_button_text', __('Login', 'brand-platform-user-menu'));
}

// Load includes
require_once BPUM_PLUGIN_DIR . 'includes/class-settings.php';
require_once BPUM_PLUGIN_DIR . 'includes/class-menu-meta-box.php';
require_once BPUM_PLUGIN_DIR . 'includes/class-menu-renderer.php';
require_once BPUM_PLUGIN_DIR . 'includes/class-rest-api.php';

// Initialize components
add_action('init', function () {
    BPUM_Settings::init();
    BPUM_Menu_Meta_Box::init();
    BPUM_Menu_Renderer::init();
    BPUM_Rest_API::init();
});

/**
 * Enqueue frontend assets.
 */
add_action('wp_enqueue_scripts', function () {
    wp_enqueue_style(
        'bpum-user-menu',
        BPUM_PLUGIN_URL . 'assets/css/user-menu.css',
        [],
        BPUM_VERSION
    );

    wp_enqueue_script(
        'bpum-user-menu',
        BPUM_PLUGIN_URL . 'assets/js/user-menu.js',
        [],
        BPUM_VERSION,
        ['strategy' => 'defer', 'in_footer' => true]
    );

    // Pass the REST nonce so JS can authenticate cookie-based requests
    wp_localize_script('bpum-user-menu', 'bpumData', [
        'nonce' => wp_create_nonce('wp_rest'),
    ]);
});

/**
 * Hide the WordPress admin bar "My Account" menu on the frontend if enabled in settings.
 */
add_action('wp_before_admin_bar_render', function () {
    if (is_admin()) return;
    global $wp_admin_bar;
    if (get_option('bpum_hide_admin_bar_account', false)) {
        $wp_admin_bar->remove_node('my-account');
    }
});

/**
 * Add settings link on plugin page.
 */
add_filter('plugin_action_links_' . plugin_basename(__FILE__), function ($links) {
    $settings_link = '<a href="' . esc_url(admin_url('options-general.php?page=bpum-settings')) . '">'
        . esc_html__('Settings', 'brand-platform-user-menu') . '</a>';
    array_unshift($links, $settings_link);
    return $links;
});
