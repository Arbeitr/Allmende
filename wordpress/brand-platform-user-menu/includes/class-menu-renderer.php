<?php
/**
 * Menu Renderer for Brand Platform User Menu.
 * Replaces the placeholder nav menu item with a cache-safe skeleton.
 */

if (!defined('ABSPATH')) {
    exit;
}

class BPUM_Menu_Renderer {

    public static function init() {
        add_filter('walker_nav_menu_start_el', [__CLASS__, 'render_menu_item'], 10, 4);
    }

    /**
     * Replace the placeholder menu item with the user menu shell.
     *
     * @param string   $item_output The menu item HTML output.
     * @param WP_Post  $item        Menu item data object.
     * @param int      $depth       Depth of menu item.
     * @param stdClass $args        Menu arguments.
     * @return string
     */
    public static function render_menu_item($item_output, $item, $depth, $args) {
        if (!self::is_account_item($item)) {
            return $item_output;
        }

        $rest_url = esc_url(rest_url('brand-platform-user-menu/v1/me'));
        $login_text = esc_attr(bpum_get_login_text());
        $platform_url = esc_attr(bpum_get_platform_url());

        // Render a neutral skeleton — no user data in HTML, fully cacheable
        $output = sprintf(
            '<div class="bp-user-menu" data-bp-user-menu data-rest-url="%s" data-login-text="%s" data-platform-url="%s">'
            . '<div class="bp-avatar-skeleton" aria-hidden="true"></div>'
            . '</div>',
            $rest_url,
            $login_text,
            $platform_url
        );

        return $output;
    }

    /**
     * Check if a menu item is the Brand Platform Account placeholder.
     *
     * @param WP_Post $item
     * @return bool
     */
    private static function is_account_item($item) {
        // Check by placeholder URL
        if (isset($item->url) && $item->url === BPUM_Menu_Meta_Box::PLACEHOLDER_URL) {
            return true;
        }

        // Fallback: check by CSS class
        if (isset($item->classes) && is_array($item->classes)) {
            return in_array('bp-user-menu-item', $item->classes, true);
        }

        return false;
    }
}
