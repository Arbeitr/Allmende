<?php
/**
 * Settings page for Brand Platform User Menu.
 * Registers settings under Settings > Brand Platform Menu.
 */

if (!defined('ABSPATH')) {
    exit;
}

class BPUM_Settings {

    public static function init() {
        add_action('admin_menu', [__CLASS__, 'add_settings_page']);
        add_action('admin_init', [__CLASS__, 'register_settings']);
    }

    /**
     * Add settings page under Settings menu.
     */
    public static function add_settings_page() {
        add_options_page(
            __('Brand Platform Menu', 'brand-platform-user-menu'),
            __('Brand Platform Menu', 'brand-platform-user-menu'),
            'manage_options',
            'bpum-settings',
            [__CLASS__, 'render_settings_page']
        );
    }

    /**
     * Register settings with WordPress Settings API.
     */
    public static function register_settings() {
        register_setting('bpum_settings', 'bpum_platform_url', [
            'type' => 'string',
            'sanitize_callback' => 'esc_url_raw',
            'default' => '',
        ]);

        register_setting('bpum_settings', 'bpum_login_button_text', [
            'type' => 'string',
            'sanitize_callback' => 'sanitize_text_field',
            'default' => 'Login',
        ]);

        register_setting('bpum_settings', 'bpum_hide_admin_bar_account', [
            'type' => 'boolean',
            'sanitize_callback' => 'rest_sanitize_boolean',
            'default' => false,
        ]);

        add_settings_section(
            'bpum_general',
            __('General Settings', 'brand-platform-user-menu'),
            [__CLASS__, 'render_section_description'],
            'bpum-settings'
        );

        add_settings_field(
            'bpum_platform_url',
            __('Brand Platform URL', 'brand-platform-user-menu'),
            [__CLASS__, 'render_platform_url_field'],
            'bpum-settings',
            'bpum_general'
        );

        add_settings_field(
            'bpum_login_button_text',
            __('Login Button Text', 'brand-platform-user-menu'),
            [__CLASS__, 'render_login_text_field'],
            'bpum-settings',
            'bpum_general'
        );

        add_settings_field(
            'bpum_hide_admin_bar_account',
            __('Admin Bar', 'brand-platform-user-menu'),
            [__CLASS__, 'render_hide_admin_bar_field'],
            'bpum-settings',
            'bpum_general'
        );
    }

    /**
     * Render section description.
     */
    public static function render_section_description() {
        if (defined('BRAND_PLATFORM_URL')) {
            echo '<p>' . sprintf(
                /* translators: %s: Brand Platform URL from SSO plugin */
                esc_html__('Brand Platform URL auto-detected from SSO plugin: %s. You can override it below.', 'brand-platform-user-menu'),
                '<code>' . esc_html(BRAND_PLATFORM_URL) . '</code>'
            ) . '</p>';
        } else {
            echo '<p>' . esc_html__('Configure the connection to your Brand Platform instance.', 'brand-platform-user-menu') . '</p>';
        }
    }

    /**
     * Render platform URL field.
     */
    public static function render_platform_url_field() {
        $value = get_option('bpum_platform_url', '');
        $placeholder = defined('BRAND_PLATFORM_URL') ? BRAND_PLATFORM_URL : 'https://brand.example.com';
        ?>
        <input
            type="url"
            name="bpum_platform_url"
            id="bpum_platform_url"
            value="<?php echo esc_attr($value); ?>"
            placeholder="<?php echo esc_attr($placeholder); ?>"
            class="regular-text"
        />
        <p class="description">
            <?php esc_html_e('The base URL of your Brand Platform instance (without trailing slash).', 'brand-platform-user-menu'); ?>
        </p>
        <?php
    }

    /**
     * Render login button text field.
     */
    public static function render_login_text_field() {
        $value = get_option('bpum_login_button_text', 'Login');
        ?>
        <input
            type="text"
            name="bpum_login_button_text"
            id="bpum_login_button_text"
            value="<?php echo esc_attr($value); ?>"
            placeholder="Login"
            class="regular-text"
        />
        <p class="description">
            <?php esc_html_e('Text shown on the login button when users are not logged in.', 'brand-platform-user-menu'); ?>
        </p>
        <?php
    }

    /**
     * Render hide admin bar account checkbox.
     */
    public static function render_hide_admin_bar_field() {
        $checked = get_option('bpum_hide_admin_bar_account', false);
        ?>
        <label for="bpum_hide_admin_bar_account">
            <input
                type="checkbox"
                name="bpum_hide_admin_bar_account"
                id="bpum_hide_admin_bar_account"
                value="1"
                <?php checked($checked); ?>
            />
            <?php esc_html_e('Hide the "Howdy" / account menu in the WordPress admin bar', 'brand-platform-user-menu'); ?>
        </label>
        <?php
    }

    /**
     * Render the settings page.
     */
    public static function render_settings_page() {
        if (!current_user_can('manage_options')) {
            return;
        }
        ?>
        <div class="wrap">
            <h1><?php echo esc_html(get_admin_page_title()); ?></h1>
            <form action="options.php" method="post">
                <?php
                settings_fields('bpum_settings');
                do_settings_sections('bpum-settings');
                submit_button();
                ?>
            </form>

            <hr />
            <h2><?php esc_html_e('Setup Instructions', 'brand-platform-user-menu'); ?></h2>
            <ol>
                <li><?php esc_html_e('Go to Appearance → Menus.', 'brand-platform-user-menu'); ?></li>
                <li><?php esc_html_e('Find the "Brand Platform Account" box in the left sidebar.', 'brand-platform-user-menu'); ?></li>
                <li><?php esc_html_e('Check "Account Menu" and click "Add to Menu".', 'brand-platform-user-menu'); ?></li>
                <li><?php esc_html_e('Drag the menu item to your desired position and save.', 'brand-platform-user-menu'); ?></li>
            </ol>
        </div>
        <?php
    }
}
