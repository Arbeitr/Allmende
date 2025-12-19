<?php
/**
 * Plugin Name: Brand Platform SSO
 * Plugin URI: https://github.com/your-org/brand-platform
 * Description: Single Sign-On Integration mit Brand Platform über better-auth
 * Version: 1.0.0
 * Author: Brand Platform Team
 * License: GPL v2 or later
 * 
 * Installation:
 * 1. Copy this folder to wp-content/plugins/brand-platform-sso/
 * 2. Activate the plugin in WordPress admin
 * 3. Configure the settings under Settings > Brand Platform SSO
 * 
 * Required Constants (wp-config.php):
 * define('BRAND_PLATFORM_SSO_SECRET', 'your-shared-secret-here');
 * define('BRAND_PLATFORM_URL', 'http://localhost:3000');
 */

if (!defined('ABSPATH')) {
    exit; // Exit if accessed directly
}

// Plugin constants
define('BRAND_PLATFORM_SSO_VERSION', '1.0.0');
define('BRAND_PLATFORM_SSO_PLUGIN_DIR', plugin_dir_path(__FILE__));

/**
 * Main plugin class
 */
class Brand_Platform_SSO {
    
    private static $instance = null;
    private $used_tokens_option = 'brand_platform_used_tokens';
    
    public static function get_instance() {
        if (null === self::$instance) {
            self::$instance = new self();
        }
        return self::$instance;
    }
    
    private function __construct() {
        // Initialize hooks
        add_action('init', array($this, 'handle_sso_login'));
        add_action('admin_menu', array($this, 'add_admin_menu'));
        add_action('admin_init', array($this, 'register_settings'));
        add_action('login_form', array($this, 'add_sso_button'));
        add_filter('login_message', array($this, 'show_sso_message'));
        add_action('login_enqueue_scripts', array($this, 'enqueue_login_styles'));
        
        // Cleanup old tokens periodically
        add_action('wp_scheduled_delete', array($this, 'cleanup_used_tokens'));
    }
    
    /**
     * Handle SSO login from Brand Platform
     */
    public function handle_sso_login() {
        // Check if this is an SSO login request
        if (!isset($_GET['sso_token'])) {
            return;
        }
        
        $token = sanitize_text_field($_GET['sso_token']);
        
        // Validate the token
        $payload = $this->validate_token($token);
        
        if (is_wp_error($payload)) {
            wp_die($payload->get_error_message(), 'SSO-Fehler', array('response' => 403));
            return;
        }
        
        // Check if token was already used
        if ($this->is_token_used($payload['jti'])) {
            wp_die('Dieser Anmelde-Token wurde bereits verwendet.', 'SSO-Fehler', array('response' => 403));
            return;
        }
        
        // Mark token as used
        $this->mark_token_used($payload['jti'], $payload['exp']);
        
        // Find or create WordPress user
        $user = $this->get_or_create_user($payload);
        
        if (is_wp_error($user)) {
            wp_die($user->get_error_message(), 'SSO-Fehler', array('response' => 500));
            return;
        }
        
        // Log the user in
        wp_set_current_user($user->ID);
        wp_set_auth_cookie($user->ID, true);
        
        // Redirect to admin dashboard
        $redirect_to = isset($_GET['redirect_to']) ? esc_url($_GET['redirect_to']) : admin_url();
        wp_safe_redirect($redirect_to);
        exit;
    }
    
    /**
     * Validate JWT token from Brand Platform
     */
    private function validate_token($token) {
        $secret = defined('BRAND_PLATFORM_SSO_SECRET') 
            ? BRAND_PLATFORM_SSO_SECRET 
            : get_option('brand_platform_sso_secret', '');
        
        if (empty($secret)) {
            return new WP_Error('config_error', 'SSO-Geheimnis nicht konfiguriert');
        }
        
        // Split the token
        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            return new WP_Error('invalid_token', 'Ungültiges Token-Format');
        }
        
        list($header_b64, $payload_b64, $signature_b64) = $parts;
        
        // Verify signature
        $expected_signature = hash_hmac(
            'sha256',
            $header_b64 . '.' . $payload_b64,
            $secret,
            true
        );
        $expected_signature_b64 = $this->base64url_encode($expected_signature);
        
        if (!hash_equals($expected_signature_b64, $signature_b64)) {
            return new WP_Error('invalid_signature', 'Ungültige Token-Signatur');
        }
        
        // Decode payload
        $payload = json_decode($this->base64url_decode($payload_b64), true);
        
        if (!$payload) {
            return new WP_Error('invalid_payload', 'Ungültige Token-Daten');
        }
        
        // Check expiration
        if (isset($payload['exp']) && $payload['exp'] < time()) {
            return new WP_Error('token_expired', 'Token ist abgelaufen');
        }
        
        // Validate required claims
        $required_claims = array('sub', 'email', 'role', 'jti');
        foreach ($required_claims as $claim) {
            if (!isset($payload[$claim])) {
                return new WP_Error('missing_claim', "Erforderliches Feld fehlt: $claim");
            }
        }
        
        return $payload;
    }
    
    /**
     * Get or create WordPress user from SSO payload
     */
    private function get_or_create_user($payload) {
        $email = sanitize_email($payload['email']);
        $name = sanitize_text_field($payload['name'] ?? '');
        $role = $this->map_role($payload['role']);
        
        // Check if user exists
        $user = get_user_by('email', $email);
        
        if ($user) {
            // Update existing user's role if changed
            $user->set_role($role);
            
            // Update name if provided
            if (!empty($name) && $user->display_name !== $name) {
                wp_update_user(array(
                    'ID' => $user->ID,
                    'display_name' => $name,
                ));
            }
            
            return $user;
        }
        
        // Create new user
        $username = $this->generate_username($email);
        $password = wp_generate_password(24, true, true);
        
        $user_id = wp_create_user($username, $password, $email);
        
        if (is_wp_error($user_id)) {
            return $user_id;
        }
        
        // Set user meta
        $user = get_user_by('id', $user_id);
        $user->set_role($role);
        
        if (!empty($name)) {
            wp_update_user(array(
                'ID' => $user_id,
                'display_name' => $name,
                'first_name' => explode(' ', $name)[0],
            ));
        }
        
        // Mark user as SSO user
        update_user_meta($user_id, '_brand_platform_sso', true);
        update_user_meta($user_id, '_brand_platform_user_id', $payload['sub']);
        
        return $user;
    }
    
    /**
     * Map Brand Platform role to WordPress role
     */
    private function map_role($brand_platform_role) {
        $role_map = array(
            'administrator' => 'administrator',
            'editor' => 'editor',
            'subscriber' => 'subscriber',
            // Fallback for direct role names
            'admin' => 'administrator',
            'creator' => 'editor',
            'viewer' => 'subscriber',
        );
        
        return isset($role_map[$brand_platform_role]) 
            ? $role_map[$brand_platform_role] 
            : 'subscriber';
    }
    
    /**
     * Generate username from email
     */
    private function generate_username($email) {
        $base_username = sanitize_user(explode('@', $email)[0], true);
        $username = $base_username;
        $counter = 1;
        
        while (username_exists($username)) {
            $username = $base_username . $counter;
            $counter++;
        }
        
        return $username;
    }
    
    /**
     * Check if token has been used
     */
    private function is_token_used($jti) {
        $used_tokens = get_option($this->used_tokens_option, array());
        return isset($used_tokens[$jti]);
    }
    
    /**
     * Mark token as used
     */
    private function mark_token_used($jti, $exp) {
        $used_tokens = get_option($this->used_tokens_option, array());
        $used_tokens[$jti] = $exp;
        update_option($this->used_tokens_option, $used_tokens);
    }
    
    /**
     * Cleanup expired token records
     */
    public function cleanup_used_tokens() {
        $used_tokens = get_option($this->used_tokens_option, array());
        $current_time = time();
        
        foreach ($used_tokens as $jti => $exp) {
            if ($exp < $current_time - 300) { // Keep for 5 minutes after expiry
                unset($used_tokens[$jti]);
            }
        }
        
        update_option($this->used_tokens_option, $used_tokens);
    }
    
    /**
     * Enqueue login page styles and scripts for hiding WP form
     */
    public function enqueue_login_styles() {
        $hide_form = $this->should_hide_wp_login_form();
        
        if (!$hide_form) {
            return;
        }
        
        ?>
        <style type="text/css">
            /* Style the SSO container */
            .brand-platform-sso-container {
                text-align: center;
                margin: 0 0 20px 0;
                padding: 0;
                display: block !important;
            }
            
            .brand-platform-sso-button {
                display: block;
                width: 100%;
                padding: 12px 20px;
                background: #2271b1;
                color: #fff;
                text-decoration: none;
                border-radius: 4px;
                font-size: 14px;
                font-weight: 500;
                transition: background 0.2s ease;
                box-sizing: border-box;
            }
            
            .brand-platform-sso-button:hover {
                background: #135e96;
                color: #fff;
            }
            
            .brand-platform-sso-button:focus {
                background: #135e96;
                color: #fff;
                outline: 2px solid #2271b1;
                outline-offset: 2px;
            }
            
            .brand-platform-sso-desc {
                margin-top: 10px;
                color: #50575e;
                font-size: 12px;
            }
            
            /* Fallback link styles */
            .brand-platform-fallback {
                text-align: center;
                margin-top: 15px;
                padding-top: 15px;
                border-top: 1px solid #ddd;
                display: block !important;
            }
            
            .brand-platform-fallback a {
                color: #72777c;
                font-size: 12px;
                text-decoration: none;
            }
            
            .brand-platform-fallback a:hover {
                color: #2271b1;
                text-decoration: underline;
            }
            
            /* Elements hidden by JS will have this class */
            .brand-platform-hidden {
                display: none !important;
            }
            
            /* Divider when form is visible */
            #loginform.show-wp-form .brand-platform-sso-container {
                padding-bottom: 20px;
                border-bottom: 1px solid #ddd;
                margin-bottom: 20px;
            }
            
            /* Hide fallback when form is shown */
            #loginform.show-wp-form .brand-platform-fallback {
                display: none !important;
            }
        </style>
        <script type="text/javascript">
            document.addEventListener('DOMContentLoaded', function() {
                var loginForm = document.getElementById('loginform');
                if (!loginForm) return;
                
                // Hide all children except our SSO elements
                var children = loginForm.children;
                for (var i = 0; i < children.length; i++) {
                    var child = children[i];
                    if (!child.classList.contains('brand-platform-sso-container') && 
                        !child.classList.contains('brand-platform-fallback')) {
                        child.classList.add('brand-platform-hidden');
                    }
                }
                
                // Handle fallback link click
                var fallbackLink = document.querySelector('.brand-platform-fallback-link');
                if (fallbackLink) {
                    fallbackLink.addEventListener('click', function(e) {
                        e.preventDefault();
                        
                        // Show all hidden elements
                        var hiddenElements = loginForm.querySelectorAll('.brand-platform-hidden');
                        for (var i = 0; i < hiddenElements.length; i++) {
                            hiddenElements[i].classList.remove('brand-platform-hidden');
                        }
                        
                        // Mark form as showing WP form
                        loginForm.classList.add('show-wp-form');
                        
                        // Focus the username field
                        var userLogin = document.getElementById('user_login');
                        if (userLogin) {
                            userLogin.focus();
                        }
                    });
                }
            });
        </script>
        <?php
    }
    
    /**
     * Check if WP login form should be hidden
     */
    private function should_hide_wp_login_form() {
        // Check for URL parameter to force show form
        if (isset($_GET['show_wp_form']) && $_GET['show_wp_form'] === '1') {
            return false;
        }
        
        // Check setting (default to true - hide the form)
        $hide_form = get_option('brand_platform_hide_wp_form', '1');
        return $hide_form === '1';
    }

    /**
     * Add SSO button to login form
     */
    public function add_sso_button() {
        $platform_url = defined('BRAND_PLATFORM_URL') 
            ? BRAND_PLATFORM_URL 
            : get_option('brand_platform_url', 'http://localhost:3000');
        
        if (empty($platform_url)) {
            return;
        }
        
        $login_url = trailingslashit($platform_url) . 'login?redirect=wordpress';
        $hide_form = $this->should_hide_wp_login_form();
        
        echo '<p class="brand-platform-sso-container">';
        echo '<a href="' . esc_url($login_url) . '" class="brand-platform-sso-button">Mit Brand Platform fortfahren</a>';
        echo '<span class="brand-platform-sso-desc">Mit Ihrem Brand Platform Konto anmelden</span>';
        echo '</p>';
        
        // Add fallback link only when form is hidden
        if ($hide_form) {
            echo '<p class="brand-platform-fallback">';
            echo '<a href="#" class="brand-platform-fallback-link">Stattdessen mit WordPress-Zugangsdaten anmelden</a>';
            echo '</p>';
        }
    }
    
    /**
     * Show SSO message on login page
     */
    public function show_sso_message($message) {
        if (isset($_GET['sso_logout'])) {
            $message .= '<p class="message">Sie wurden von Brand Platform abgemeldet.</p>';
        }
        return $message;
    }
    
    /**
     * Add admin menu
     */
    public function add_admin_menu() {
        add_options_page(
            'Brand Platform SSO',
            'Brand Platform SSO',
            'manage_options',
            'brand-platform-sso',
            array($this, 'render_settings_page')
        );
    }
    
    /**
     * Register settings
     */
    public function register_settings() {
        register_setting('brand_platform_sso_settings', 'brand_platform_url');
        register_setting('brand_platform_sso_settings', 'brand_platform_sso_secret');
        register_setting('brand_platform_sso_settings', 'brand_platform_hide_wp_form');
        
        add_settings_section(
            'brand_platform_sso_main',
            'SSO-Konfiguration',
            array($this, 'render_settings_section'),
            'brand-platform-sso'
        );
        
        add_settings_field(
            'brand_platform_url',
            'Brand Platform URL',
            array($this, 'render_url_field'),
            'brand-platform-sso',
            'brand_platform_sso_main'
        );
        
        add_settings_field(
            'brand_platform_sso_secret',
            'SSO-Geheimnis',
            array($this, 'render_secret_field'),
            'brand-platform-sso',
            'brand_platform_sso_main'
        );
        
        add_settings_field(
            'brand_platform_hide_wp_form',
            'WordPress-Anmeldeformular ausblenden',
            array($this, 'render_hide_form_field'),
            'brand-platform-sso',
            'brand_platform_sso_main'
        );
    }
    
    /**
     * Render settings page
     */
    public function render_settings_page() {
        ?>
        <div class="wrap">
            <h1>Brand Platform SSO Einstellungen</h1>
            <form method="post" action="options.php">
                <?php
                settings_fields('brand_platform_sso_settings');
                do_settings_sections('brand-platform-sso');
                submit_button('Einstellungen speichern');
                ?>
            </form>
            
            <hr>
            
            <h2>Konfiguration über wp-config.php (Empfohlen)</h2>
            <p>Für mehr Sicherheit können Sie diese Konstanten in Ihrer <code>wp-config.php</code>-Datei definieren:</p>
            <pre style="background: #f0f0f0; padding: 15px; border-radius: 4px;">
define('BRAND_PLATFORM_URL', 'http://localhost:3000');
define('BRAND_PLATFORM_SSO_SECRET', 'ihr-geheimnis-hier');
            </pre>
            <p>Wenn in wp-config.php definiert, überschreiben diese Werte die obigen Einstellungen.</p>
        </div>
        <?php
    }
    
    /**
     * Render settings section description
     */
    public function render_settings_section() {
        echo '<p>Konfigurieren Sie die Verbindung zu Ihrer Brand Platform Instanz.</p>';
    }
    
    /**
     * Render URL field
     */
    public function render_url_field() {
        $value = defined('BRAND_PLATFORM_URL') 
            ? BRAND_PLATFORM_URL 
            : get_option('brand_platform_url', 'http://localhost:3000');
        $disabled = defined('BRAND_PLATFORM_URL') ? 'disabled' : '';
        
        echo '<input type="url" name="brand_platform_url" value="' . esc_attr($value) . '" class="regular-text" ' . $disabled . '>';
        if (defined('BRAND_PLATFORM_URL')) {
            echo '<p class="description">In wp-config.php definiert</p>';
        }
    }
    
    /**
     * Render secret field
     */
    public function render_secret_field() {
        $value = defined('BRAND_PLATFORM_SSO_SECRET') 
            ? '********' 
            : get_option('brand_platform_sso_secret', '');
        $disabled = defined('BRAND_PLATFORM_SSO_SECRET') ? 'disabled' : '';
        
        echo '<input type="password" name="brand_platform_sso_secret" value="' . esc_attr($value) . '" class="regular-text" ' . $disabled . '>';
        if (defined('BRAND_PLATFORM_SSO_SECRET')) {
            echo '<p class="description">In wp-config.php definiert (empfohlen)</p>';
        } else {
            echo '<p class="description">Muss mit dem WORDPRESS_SSO_SECRET in Brand Platform übereinstimmen</p>';
        }
    }
    
    /**
     * Render hide form field
     */
    public function render_hide_form_field() {
        $value = get_option('brand_platform_hide_wp_form', '1');
        $checked = $value === '1' ? 'checked' : '';
        
        echo '<label>';
        echo '<input type="checkbox" name="brand_platform_hide_wp_form" value="1" ' . $checked . '>';
        echo ' Das Standard-WordPress-Anmeldeformular auf der Login-Seite ausblenden';
        echo '</label>';
        echo '<p class="description">Wenn aktiviert, wird nur die Schaltfläche "Mit Brand Platform fortfahren" angezeigt. Benutzer können auf "Stattdessen mit WordPress-Zugangsdaten anmelden" klicken, um das Formular anzuzeigen.</p>';
        echo '<p class="description">Sie können auch <code>?show_wp_form=1</code> an die Login-URL anhängen, um das WordPress-Formular anzuzeigen.</p>';
    }
    
    /**
     * Base64 URL encode
     */
    private function base64url_encode($data) {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }
    
    /**
     * Base64 URL decode
     */
    private function base64url_decode($data) {
        return base64_decode(strtr($data, '-_', '+/'));
    }
}

// Initialize plugin
Brand_Platform_SSO::get_instance();
