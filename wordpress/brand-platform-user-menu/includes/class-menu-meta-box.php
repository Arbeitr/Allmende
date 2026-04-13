<?php
/**
 * Menu Meta Box for Brand Platform User Menu.
 * Adds a "Brand Platform Account" meta box to Appearance > Menus.
 */

if (!defined('ABSPATH')) {
    exit;
}

class BPUM_Menu_Meta_Box {

    /**
     * Placeholder URL used to identify the custom menu item.
     */
    const PLACEHOLDER_URL = '#brand-platform-user-menu';

    public static function init() {
        add_action('admin_head-nav-menus.php', [__CLASS__, 'add_meta_box']);
        add_filter('wp_setup_nav_menu_item', [__CLASS__, 'setup_nav_menu_item']);
    }

    /**
     * Register the meta box on the Menus admin screen.
     */
    public static function add_meta_box() {
        add_meta_box(
            'bpum-account-menu',
            __('Brand Platform Account', 'brand-platform-user-menu'),
            [__CLASS__, 'render_meta_box'],
            'nav-menus',
            'side',
            'default'
        );
    }

    /**
     * Render the meta box content.
     */
    public static function render_meta_box() {
        global $_nav_menu_placeholder, $nav_menu_selected_id;

        $_nav_menu_placeholder = $_nav_menu_placeholder < -1 ? $_nav_menu_placeholder - 1 : -1;

        ?>
        <div id="bpum-account-menu" class="posttypediv">
            <div class="tabs-panel tabs-panel-active">
                <ul class="categorychecklist form-no-clear">
                    <li>
                        <label class="menu-item-title">
                            <input
                                type="checkbox"
                                class="menu-item-checkbox"
                                name="menu-item[<?php echo esc_attr($_nav_menu_placeholder); ?>][menu-item-object-id]"
                                value="<?php echo esc_attr($_nav_menu_placeholder); ?>"
                            />
                            <?php esc_html_e('Account Menu', 'brand-platform-user-menu'); ?>
                        </label>
                        <input
                            type="hidden"
                            class="menu-item-type"
                            name="menu-item[<?php echo esc_attr($_nav_menu_placeholder); ?>][menu-item-type]"
                            value="custom"
                        />
                        <input
                            type="hidden"
                            class="menu-item-title"
                            name="menu-item[<?php echo esc_attr($_nav_menu_placeholder); ?>][menu-item-title]"
                            value="<?php echo esc_attr(__('Account', 'brand-platform-user-menu')); ?>"
                        />
                        <input
                            type="hidden"
                            class="menu-item-url"
                            name="menu-item[<?php echo esc_attr($_nav_menu_placeholder); ?>][menu-item-url]"
                            value="<?php echo esc_attr(self::PLACEHOLDER_URL); ?>"
                        />
                        <input
                            type="hidden"
                            class="menu-item-classes"
                            name="menu-item[<?php echo esc_attr($_nav_menu_placeholder); ?>][menu-item-classes]"
                            value="bp-user-menu-item"
                        />
                    </li>
                </ul>
            </div>
            <p class="button-controls wp-clearfix">
                <span class="add-to-menu">
                    <input
                        type="submit"
                        <?php wp_nav_menu_disabled_check($nav_menu_selected_id); ?>
                        class="button submit-add-to-menu right"
                        value="<?php echo esc_attr__('Add to Menu', 'brand-platform-user-menu'); ?>"
                        name="add-bpum-menu-item"
                        id="submit-bpum-account-menu"
                    />
                    <span class="spinner"></span>
                </span>
            </p>
        </div>
        <?php
    }

    /**
     * Set the type label for the custom menu item in the menu editor.
     *
     * @param WP_Post $menu_item The menu item object.
     * @return WP_Post
     */
    public static function setup_nav_menu_item($menu_item) {
        if (isset($menu_item->url) && $menu_item->url === self::PLACEHOLDER_URL) {
            $menu_item->type_label = __('Brand Platform Account', 'brand-platform-user-menu');
        }
        return $menu_item;
    }
}
