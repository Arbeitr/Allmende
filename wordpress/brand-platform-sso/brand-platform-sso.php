<?php
/**
 * Plugin Name: Brand Platform SSO
 * Plugin URI: https://github.com/your-org/brand-platform
 * Description: Single Sign-On Integration mit Brand Platform über better-auth
 * Version: 2.5.2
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
 * 
 * New in v2.5.2:
 * - Bulk actions and role change controls hidden on users list page (managed via Brand Platform)
 *
 * New in v2.5.1:
 * - Fix: Login page no longer shows white space when Brand Platform is offline
 * - Emergency login form renders correctly inside WP login form (no nested forms)
 * - Offline notice with WP login fallback when emergency access is disabled
 * - "Mit lokalem Konto anmelden" link added next to "Passwort vergessen?" when offline
 * - Health check cache bypassed on login page when status is offline (immediate recovery)
 * - JS whitelist for emergency container prevents hiding during cache transition
 *
 * New in v2.5.0:
 * - Health endpoint returns remaining backup codes and active emergency tokens
 * - Dashboard displays aggregated emergency credential counts per SSO user
 * 
 * New in v2.4.0:
 * - Health endpoint returns telemetry, user deletion, and soft delete status
 * - Fix: SSO user count query uses correct meta key (_brand_platform_sso)
 * - Fix: Emergency access status uses stored setting instead of inline logic
 * 
 * New in v2.3.1:
 * - Fix: Health check endpoint now always registered (was incorrectly gated by user deletion setting)
 * 
 * New in v2.3.0:
 * - HMAC-authenticated health check endpoint (GET /wp-json/brand-platform-sso/v1/health)
 * - Returns plugin version, WP version, SSO user count, emergency access status
 * 
 * New in v2.2.0:
 * - Application passwords disabled for non-admin users (enforces SSO authentication)
 * - Info notice on profile page for non-admin users about application password restrictions
 * 
 * New in v2.1.1:
 * - "Herkunft" column in users table showing user origin (Brand Platform / Lokal)
 * - Role change blocking for Brand Platform users (UI disabled + validation)
 * - Bulk role change protection for Brand Platform users
 * 
 * New in v2.1.0:
 * - Centralized user management (user creation blocked, managed via Brand Platform)
 * - Email change blocking for SSO users on profile.php
 * - Email sync from Brand Platform via REST endpoint
 * - Password reset link hidden for SSO users on users.php
 * - Admin notice on users.php with link to Brand Platform
 * - BRAND_PLATFORM_SSO_ALLOW_LOCAL_USERS constant for emergency local user creation
 * 
 * New in v2.0.0:
 * - Emergency access support (offline login when Brand Platform is unavailable)
 * - Session invalidation sync (password changes invalidate WordPress sessions)
 * - Audit logging for emergency logins
 * - Password operation blocking for SSO users
 * - Telemetry push to Brand Platform
 * - Challenge-response authentication flow
 * 
 * New in v1.5.0:
 * - User sync: deletion and deactivation of SSO users
 * - Hard delete: fully remove user, reassign content to fallback admin
 * - Soft delete: deactivate user instead of deleting (login blocked)
 * - Automatic reactivation on next SSO login
 * - REST endpoints: /delete-user, /reactivate-user
 * - HMAC-SHA256 signed webhooks for secure communication
 * - Admin settings for deletion mode and fallback user
 * 
 * New in v1.0.0:
 * - Initial release
 * - JWT token validation
 * - User creation and role mapping
 * - Admin settings page
 * - Login form integration
 */

if (!defined('ABSPATH')) {
    exit; // Exit if accessed directly
}

// Plugin constants
define('BRAND_PLATFORM_SSO_VERSION', '2.5.2');
define('BRAND_PLATFORM_SSO_PLUGIN_DIR', plugin_dir_path(__FILE__));
define('BRAND_PLATFORM_SSO_DB_VERSION', '2.0.0');

/**
 * Configuration Constants (define in wp-config.php):
 * 
 * BRAND_PLATFORM_SSO_SECRET              - Shared secret for JWT/signature verification (required)
 * BRAND_PLATFORM_URL                     - Brand Platform URL (required)
 * BRAND_PLATFORM_SSO_ENABLE_USER_DELETION - Enable/disable user deletion feature (optional, default: false)
 * BRAND_PLATFORM_SSO_FALLBACK_USER_ID    - User ID to reassign content to on deletion (optional, defaults to first admin)
 * BRAND_PLATFORM_SSO_SOFT_DELETE         - Set to true to deactivate users instead of deleting (optional, default: false)
 * BRAND_PLATFORM_SSO_ENABLE_EMERGENCY_ACCESS - Enable emergency access when Brand Platform is offline (optional, default: true)
 * BRAND_PLATFORM_SSO_HEALTH_CHECK_TIMEOUT - Timeout for health check in seconds (optional, default: 3)
 * BRAND_PLATFORM_SSO_HEALTH_CACHE_TTL    - Cache TTL for health check in seconds (optional, default: 300)
 * BRAND_PLATFORM_SSO_EMERGENCY_RATE_LIMIT - Max emergency login attempts before lockout (optional, default: 5)
 * BRAND_PLATFORM_SSO_EMERGENCY_LOCKOUT   - Lockout duration in seconds (optional, default: 900)
 * BRAND_PLATFORM_SSO_TELEMETRY_ENABLED   - Push telemetry to Brand Platform (optional, default: true)
 * BRAND_PLATFORM_SSO_ALLOW_LOCAL_USERS   - Allow admins to create local WordPress users (optional, default: false)
 */

/**
 * Main plugin class
 */
class Brand_Platform_SSO {
    
    private static $instance = null;
    private $used_tokens_option = 'brand_platform_used_tokens';
    private $health_cache_transient = 'bp_health_status';
    private $emergency_rate_limit_prefix = 'bp_emergency_limit_';
    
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
        add_action('login_footer', array($this, 'add_local_login_link'));
        
        // Cleanup old tokens periodically
        add_action('wp_scheduled_delete', array($this, 'cleanup_used_tokens'));
        
        // Register REST API endpoints for user sync
        add_action('rest_api_init', array($this, 'register_rest_routes'));
        
        // Block login for disabled SSO users
        add_filter('authenticate', array($this, 'block_disabled_user_login'), 30, 3);
        
        // Block password operations for SSO users
        add_filter('show_password_fields', array($this, 'hide_password_fields_for_sso'), 10, 2);
        add_filter('allow_password_reset', array($this, 'block_password_reset_for_sso'), 10, 2);
        add_action('user_profile_update_errors', array($this, 'block_profile_changes_for_sso'), 10, 3);
        
        // Centralized user management restrictions
        add_action('load-user-new.php', array($this, 'restrict_user_creation'));
        add_action('admin_menu', array($this, 'modify_admin_menus'));
        add_action('show_user_profile', array($this, 'restrict_email_field'));
        add_action('edit_user_profile', array($this, 'restrict_email_field'));
        add_filter('user_row_actions', array($this, 'modify_user_row_actions'), 10, 2);
        add_action('admin_notices', array($this, 'show_user_management_notice'));
        
        // Brand Platform column in users table
        add_filter('manage_users_columns', array($this, 'add_brand_platform_column'));
        add_filter('manage_users_custom_column', array($this, 'fill_brand_platform_column'), 10, 3);
        add_action('admin_head-users.php', array($this, 'add_users_table_styles'));
        
        // Block role changes for Brand Platform users
        add_action('show_user_profile', array($this, 'restrict_role_field'));
        add_action('edit_user_profile', array($this, 'restrict_role_field'));
        add_action('set_user_role', array($this, 'block_bulk_role_change'), 10, 3);
        
        // Disable application passwords for non-admin users
        add_filter('wp_is_application_passwords_available_for_user', array($this, 'restrict_application_passwords'), 10, 2);
        
        // Emergency login handling
        add_action('login_init', array($this, 'handle_emergency_login'));
        
        // Plugin activation
        register_activation_hook(__FILE__, array($this, 'activate'));
        
        // Telemetry sync
        add_action('brand_platform_send_telemetry', array($this, 'send_pending_telemetry'));
    }
    
    /**
     * Plugin activation - create audit log table
     */
    public function activate() {
        $this->create_audit_log_table();
        
        // Schedule telemetry sync
        if (!wp_next_scheduled('brand_platform_send_telemetry')) {
            wp_schedule_event(time(), 'hourly', 'brand_platform_send_telemetry');
        }
    }
    
    /**
     * Create audit log table for emergency logins
     */
    private function create_audit_log_table() {
        global $wpdb;
        
        $table_name = $wpdb->prefix . 'brand_platform_emergency_log';
        $charset_collate = $wpdb->get_charset_collate();
        
        $sql = "CREATE TABLE IF NOT EXISTS $table_name (
            id bigint(20) NOT NULL AUTO_INCREMENT,
            user_id bigint(20) DEFAULT NULL,
            email varchar(255) NOT NULL,
            method enum('emergency_token','backup_code') NOT NULL,
            success tinyint(1) NOT NULL DEFAULT 0,
            ip_address varchar(45) NOT NULL,
            user_agent text,
            failure_reason varchar(255) DEFAULT NULL,
            created_at datetime DEFAULT CURRENT_TIMESTAMP,
            synced_to_bp tinyint(1) NOT NULL DEFAULT 0,
            PRIMARY KEY (id),
            KEY idx_user_id (user_id),
            KEY idx_created_at (created_at),
            KEY idx_synced (synced_to_bp),
            KEY idx_email (email)
        ) $charset_collate;";
        
        require_once(ABSPATH . 'wp-admin/includes/upgrade.php');
        dbDelta($sql);
        
        update_option('brand_platform_sso_db_version', BRAND_PLATFORM_SSO_DB_VERSION);
    }
    
    /**
     * Register REST API routes for user synchronization
     */
    public function register_rest_routes() {
        // Emergency credentials endpoint (always enabled)
        register_rest_route('brand-platform-sso/v1', '/emergency-credentials', array(
            'methods' => 'POST',
            'callback' => array($this, 'handle_emergency_credentials'),
            'permission_callback' => array($this, 'verify_sso_signature'),
        ));
        
        // Session invalidation endpoint (always enabled)
        register_rest_route('brand-platform-sso/v1', '/invalidate-sessions', array(
            'methods' => 'POST',
            'callback' => array($this, 'handle_invalidate_sessions'),
            'permission_callback' => array($this, 'verify_sso_signature'),
        ));
        
        // Email update endpoint (always enabled)
        register_rest_route('brand-platform-sso/v1', '/update-email', array(
            'methods' => 'POST',
            'callback' => array($this, 'handle_update_email'),
            'permission_callback' => array($this, 'verify_sso_signature'),
        ));
        
        // Health check endpoint (always enabled, uses separate signature verification without email)
        register_rest_route('brand-platform-sso/v1', '/health', array(
            'methods' => 'GET',
            'callback' => array($this, 'handle_health_check'),
            'permission_callback' => array($this, 'verify_health_signature'),
        ));
        
        // Only register deletion endpoints if feature is enabled
        if (!$this->is_user_deletion_enabled()) {
            return;
        }
        
        // Delete/deactivate user endpoint
        register_rest_route('brand-platform-sso/v1', '/delete-user', array(
            'methods' => 'DELETE',
            'callback' => array($this, 'handle_delete_user'),
            'permission_callback' => array($this, 'verify_sso_signature'),
        ));
        
        // Reactivate user endpoint
        register_rest_route('brand-platform-sso/v1', '/reactivate-user', array(
            'methods' => 'POST',
            'callback' => array($this, 'handle_reactivate_user'),
            'permission_callback' => array($this, 'verify_sso_signature'),
        ));
    }
    
    // =========================================================================
    // Emergency Credentials Management
    // =========================================================================
    
    /**
     * Handle emergency credentials sync from Brand Platform
     * 
     * @param WP_REST_Request $request
     * @return WP_REST_Response|WP_Error
     */
    public function handle_emergency_credentials($request) {
        $body = $request->get_json_params();
        $email = sanitize_email($body['email']);
        
        // Find user by email
        $user = get_user_by('email', $email);
        
        if (!$user) {
            return new WP_Error(
                'user_not_found',
                'User not found',
                array('status' => 404)
            );
        }
        
        // Store emergency credentials
        if (isset($body['token_hash'])) {
            update_user_meta($user->ID, '_emergency_token_hash', sanitize_text_field($body['token_hash']));
        }
        if (isset($body['token_expires_at'])) {
            update_user_meta($user->ID, '_emergency_token_expires', intval($body['token_expires_at']));
        }
        if (isset($body['backup_code_hashes']) && is_array($body['backup_code_hashes'])) {
            $sanitized_hashes = array_map('sanitize_text_field', $body['backup_code_hashes']);
            update_user_meta($user->ID, '_backup_code_hashes', $sanitized_hashes);
        }
        if (isset($body['backup_code_salt'])) {
            update_user_meta($user->ID, '_backup_code_salt', sanitize_text_field($body['backup_code_salt']));
        }
        
        return new WP_REST_Response(array(
            'success' => true,
            'user_id' => $user->ID,
            'message' => 'Emergency credentials updated',
        ), 200);
    }
    
    /**
     * Handle session invalidation from Brand Platform
     * 
     * Called when user changes password in Brand Platform.
     * 
     * @param WP_REST_Request $request
     * @return WP_REST_Response|WP_Error
     */
    public function handle_invalidate_sessions($request) {
        $body = $request->get_json_params();
        $email = sanitize_email($body['email']);
        
        // Find user by email
        $user = get_user_by('email', $email);
        
        if (!$user) {
            return new WP_Error(
                'user_not_found',
                'User not found',
                array('status' => 404)
            );
        }
        
        // Destroy all sessions for this user
        $sessions = WP_Session_Tokens::get_instance($user->ID);
        $sessions->destroy_all();
        
        /**
         * Fires after WordPress sessions are invalidated for a user
         * 
         * @param int $user_id WordPress user ID
         * @param string $email User email
         */
        do_action('brand_platform_sso_sessions_invalidated', $user->ID, $email);
        
        return new WP_REST_Response(array(
            'success' => true,
            'user_id' => $user->ID,
            'message' => 'All sessions invalidated',
        ), 200);
    }
    
    /**
     * Handle email update sync from Brand Platform
     * 
     * Called when user changes their email in Brand Platform.
     * Uses old email for signature verification, updates to new email.
     * 
     * @param WP_REST_Request $request
     * @return WP_REST_Response|WP_Error
     */
    public function handle_update_email($request) {
        $body = $request->get_json_params();
        $old_email = sanitize_email($body['email']); // Used for signature verification
        $new_email = sanitize_email($body['new_email']);
        
        if (empty($new_email)) {
            return new WP_Error(
                'missing_new_email',
                'New email is required',
                array('status' => 400)
            );
        }
        
        // Find user by current (old) email
        $user = get_user_by('email', $old_email);
        
        if (!$user) {
            return new WP_Error(
                'user_not_found',
                'User not found',
                array('status' => 404)
            );
        }
        
        // Check if new email is already taken
        $existing = get_user_by('email', $new_email);
        if ($existing && $existing->ID !== $user->ID) {
            return new WP_Error(
                'email_exists',
                'New email is already in use',
                array('status' => 409)
            );
        }
        
        // Update user email
        $result = wp_update_user(array(
            'ID' => $user->ID,
            'user_email' => $new_email,
        ));
        
        if (is_wp_error($result)) {
            return new WP_Error(
                'update_failed',
                $result->get_error_message(),
                array('status' => 500)
            );
        }
        
        /**
         * Fires after a user's email is updated via Brand Platform sync
         * 
         * @param int $user_id WordPress user ID
         * @param string $old_email Previous email address
         * @param string $new_email New email address
         */
        do_action('brand_platform_sso_email_updated', $user->ID, $old_email, $new_email);
        
        return new WP_REST_Response(array(
            'success' => true,
            'user_id' => $user->ID,
            'old_email' => $old_email,
            'new_email' => $new_email,
            'message' => 'Email updated successfully',
        ), 200);
    }
    
    // =========================================================================
    // Password Operation Blocking
    // =========================================================================
    
    /**
     * Hide password fields for SSO users
     * 
     * @param bool $show Whether to show password fields
     * @param WP_User $user The user object
     * @return bool
     */
    public function hide_password_fields_for_sso($show, $user) {
        if ($user && get_user_meta($user->ID, '_brand_platform_sso', true)) {
            return false;
        }
        return $show;
    }
    
    /**
     * Block password reset for SSO users
     * 
     * @param bool $allow Whether to allow password reset
     * @param int $user_id User ID
     * @return bool
     */
    public function block_password_reset_for_sso($allow, $user_id) {
        if (get_user_meta($user_id, '_brand_platform_sso', true)) {
            return false;
        }
        return $allow;
    }
    
    /**
     * Block password and email changes for SSO users via profile update
     * 
     * @param WP_Error $errors Error object
     * @param bool $update Whether this is an update
     * @param object $user User object
     */
    public function block_profile_changes_for_sso($errors, $update, $user) {
        if (!$update || !isset($user->ID)) {
            return;
        }
        
        if (!get_user_meta($user->ID, '_brand_platform_sso', true)) {
            return;
        }
        
        // Block password changes
        if (!empty($_POST['pass1']) || !empty($_POST['pass2'])) {
            $errors->add(
                'sso_password_blocked',
                __('Passwörter für SSO-Benutzer werden über Brand Platform verwaltet.', 'brand-platform-sso')
            );
        }
        
        // Block email changes
        $current_user = get_user_by('id', $user->ID);
        if ($current_user && isset($user->user_email) && $user->user_email !== $current_user->user_email) {
            $errors->add(
                'sso_email_blocked',
                __('E-Mail-Adressen für SSO-Benutzer werden über Brand Platform verwaltet.', 'brand-platform-sso')
            );
            // Restore original email to prevent change
            $user->user_email = $current_user->user_email;
        }
        
        // Block role changes
        if ($current_user && isset($_POST['role'])) {
            $current_role = !empty($current_user->roles) ? $current_user->roles[0] : '';
            if ($_POST['role'] !== $current_role) {
                $errors->add(
                    'sso_role_blocked',
                    __('Rollen für Brand Platform-Benutzer werden über Brand Platform verwaltet.', 'brand-platform-sso')
                );
            }
        }
    }
    
    // =========================================================================
    // Centralized User Management Restrictions
    // =========================================================================
    
    /**
     * Check if local user creation is allowed
     * 
     * Checks constant first, then falls back to database option.
     * 
     * @return bool
     */
    private function allow_local_user_creation() {
        if (defined('BRAND_PLATFORM_SSO_ALLOW_LOCAL_USERS')) {
            return BRAND_PLATFORM_SSO_ALLOW_LOCAL_USERS;
        }
        return get_option('brand_platform_allow_local_users', '0') === '1';
    }
    
    /**
     * Restrict access to user-new.php page
     * 
     * Blocks user creation unless BRAND_PLATFORM_SSO_ALLOW_LOCAL_USERS is true
     * and user has create_users capability (administrator).
     */
    public function restrict_user_creation() {
        if ($this->allow_local_user_creation() && current_user_can('create_users')) {
            return;
        }
        
        wp_die(
            sprintf(
                __('Benutzerverwaltung erfolgt zentral über <a href="%s">Brand Platform</a>.', 'brand-platform-sso'),
                esc_url($this->get_platform_url() . '/admin/collections/users')
            ),
            __('Zugriff verweigert', 'brand-platform-sso'),
            array('response' => 403, 'back_link' => true)
        );
    }
    
    /**
     * Modify admin menus to hide user creation when restricted
     */
    public function modify_admin_menus() {
        if (!$this->allow_local_user_creation()) {
            remove_submenu_page('users.php', 'user-new.php');
        }
    }
    
    /**
     * Make email field read-only for SSO users on profile page
     * 
     * @param WP_User $user The user being edited
     */
    public function restrict_email_field($user) {
        if (!get_user_meta($user->ID, '_brand_platform_sso', true)) {
            return;
        }
        
        $brand_platform_url = $this->get_platform_url();
        $users_url = esc_url($brand_platform_url . '/admin/collections/users');
        ?>
        <script>
        document.addEventListener('DOMContentLoaded', function() {
            var emailField = document.getElementById('email');
            if (emailField) {
                emailField.readOnly = true;
                emailField.style.backgroundColor = '#f0f0f1';
                emailField.style.cursor = 'not-allowed';
                emailField.title = '<?php echo esc_js(__('E-Mail wird über Brand Platform verwaltet', 'brand-platform-sso')); ?>';
            }
            
            // Add notice after email field
            var emailRow = emailField ? emailField.closest('tr') : null;
            if (emailRow) {
                var notice = document.createElement('p');
                notice.className = 'description';
                notice.style.color = '#d63638';
                
                var link = document.createElement('a');
                link.href = '<?php echo $users_url; ?>';
                link.target = '_blank';
                link.textContent = 'Brand Platform';
                
                notice.appendChild(document.createTextNode('<?php echo esc_js(__('E-Mail-Adresse wird über ', 'brand-platform-sso')); ?>'));
                notice.appendChild(link);
                notice.appendChild(document.createTextNode('<?php echo esc_js(__(' verwaltet.', 'brand-platform-sso')); ?>'));
                
                emailRow.querySelector('td').appendChild(notice);
            }
        });
        </script>
        <?php
    }
    
    /**
     * Remove password reset action from user row for SSO users
     * 
     * @param array $actions Row actions
     * @param WP_User $user User object
     * @return array Modified actions
     */
    public function modify_user_row_actions($actions, $user) {
        if (get_user_meta($user->ID, '_brand_platform_sso', true)) {
            unset($actions['resetpassword']);
        }
        return $actions;
    }
    
    /**
     * Show informational notice on users.php about centralized management
     */
    public function show_user_management_notice() {
        $screen = get_current_screen();
        if (!$screen || $screen->id !== 'users') {
            return;
        }
        
        $brand_platform_url = $this->get_platform_url();
        ?>
        <div class="notice notice-info">
            <p>
                <strong><?php _e('Zentrale Benutzerverwaltung', 'brand-platform-sso'); ?></strong><br>
                <?php 
                printf(
                    __('Benutzer werden zentral über <a href="%s" target="_blank">Brand Platform</a> verwaltet. Passwort-Zurücksetzungen und E-Mail-Änderungen für SSO-Benutzer müssen dort vorgenommen werden.', 'brand-platform-sso'),
                    esc_url($brand_platform_url . '/admin/collections/users')
                ); 
                ?>
            </p>
        </div>
        <?php
    }
    
    /**
     * Add Brand Platform column to users table
     * 
     * @param array $columns Existing columns
     * @return array Modified columns
     */
    public function add_brand_platform_column($columns) {
        // Insert after 'username' column
        $new_columns = array();
        foreach ($columns as $key => $value) {
            $new_columns[$key] = $value;
            if ($key === 'username') {
                $new_columns['brand_platform'] = __('Herkunft', 'brand-platform-sso');
            }
        }
        return $new_columns;
    }
    
    /**
     * Fill Brand Platform column content for each user
     * 
     * @param string $value Column value
     * @param string $column_name Column name
     * @param int $user_id User ID
     * @return string Column content
     */
    public function fill_brand_platform_column($value, $column_name, $user_id) {
        if ($column_name !== 'brand_platform') {
            return $value;
        }
        
        $is_sso = get_user_meta($user_id, '_brand_platform_sso', true);
        $is_disabled = get_user_meta($user_id, '_brand_platform_sso_disabled', true);
        
        if ($is_sso) {
            if ($is_disabled) {
                return '<span class="bp-badge bp-badge-disabled" title="' . esc_attr__('Benutzer wurde in Brand Platform deaktiviert', 'brand-platform-sso') . '"><span class="bp-badge-dot"></span>' . esc_html__('Brand Platform (deaktiviert)', 'brand-platform-sso') . '</span>';
            }
            return '<span class="bp-badge bp-badge-active" title="' . esc_attr__('Verwaltet über Brand Platform', 'brand-platform-sso') . '"><span class="bp-badge-dot"></span>' . esc_html__('Brand Platform', 'brand-platform-sso') . '</span>';
        }
        
        return '<span class="bp-badge bp-badge-local" title="' . esc_attr__('Lokaler WordPress-Benutzer', 'brand-platform-sso') . '"><span class="bp-badge-dot"></span>' . esc_html__('Lokal', 'brand-platform-sso') . '</span>';
    }
    
    /**
     * Add CSS styles for users table
     */
    public function add_users_table_styles() {
        ?>
        <style>
            .bp-badge {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                padding: 3px 8px;
                border-radius: 3px;
                font-size: 12px;
                font-weight: 500;
                white-space: nowrap;
            }
            .bp-badge-dot {
                width: 8px;
                height: 8px;
                border-radius: 50%;
                flex-shrink: 0;
            }
            .bp-badge-active {
                background-color: #edfaef;
                color: #1e7e34;
            }
            .bp-badge-active .bp-badge-dot {
                background-color: #00a32a;
            }
            .bp-badge-disabled {
                background-color: #fcf0f1;
                color: #8a2424;
            }
            .bp-badge-disabled .bp-badge-dot {
                background-color: #d63638;
            }
            .bp-badge-local {
                background-color: #f0f0f1;
                color: #50575e;
            }
            .bp-badge-local .bp-badge-dot {
                background-color: #8c8f94;
            }
            .column-brand_platform {
                width: 160px;
            }
            /* Hide bulk actions and role change controls - managed via Brand Platform */
            .bulkactions,
            .tablenav .actions:not(.bulkactions) {
                display: none !important;
            }
        </style>
        <?php
    }
    
    /**
     * Make role field read-only for Brand Platform users on profile page
     * 
     * @param WP_User $user The user being edited
     */
    public function restrict_role_field($user) {
        if (!get_user_meta($user->ID, '_brand_platform_sso', true)) {
            return;
        }
        
        $brand_platform_url = $this->get_platform_url();
        $users_url = esc_url($brand_platform_url . '/admin/collections/users');
        ?>
        <script>
        document.addEventListener('DOMContentLoaded', function() {
            var roleField = document.getElementById('role');
            if (roleField) {
                roleField.disabled = true;
                roleField.style.backgroundColor = '#f0f0f1';
                roleField.style.cursor = 'not-allowed';
                roleField.title = '<?php echo esc_js(__('Rolle wird über Brand Platform verwaltet', 'brand-platform-sso')); ?>';
                
                // Add a hidden field to submit the current role value
                var hiddenRole = document.createElement('input');
                hiddenRole.type = 'hidden';
                hiddenRole.name = 'role';
                hiddenRole.value = roleField.value;
                roleField.parentNode.appendChild(hiddenRole);
            }
            
            // Add notice after role field
            var roleRow = roleField ? roleField.closest('tr') : null;
            if (roleRow) {
                var notice = document.createElement('p');
                notice.className = 'description';
                notice.style.color = '#d63638';
                notice.style.marginTop = '8px';
                
                var link = document.createElement('a');
                link.href = '<?php echo $users_url; ?>';
                link.target = '_blank';
                link.textContent = 'Brand Platform';
                
                notice.appendChild(document.createTextNode('<?php echo esc_js(__('Rolle wird über ', 'brand-platform-sso')); ?>'));
                notice.appendChild(link);
                notice.appendChild(document.createTextNode('<?php echo esc_js(__(' verwaltet.', 'brand-platform-sso')); ?>'));
                
                roleRow.querySelector('td').appendChild(notice);
            }
        });
        </script>
        <?php
    }
    
    /**
     * Block bulk role changes for Brand Platform users
     * 
     * This fires when set_role() is called. We need to revert the change
     * for Brand Platform users unless it's called from our own SSO sync.
     * 
     * @param int $user_id User ID
     * @param string $role New role
     * @param array $old_roles Old roles
     */
    public function block_bulk_role_change($user_id, $role, $old_roles) {
        // Skip if this is an internal SSO operation (check for our context flag)
        if (defined('BRAND_PLATFORM_SSO_SYNCING') && BRAND_PLATFORM_SSO_SYNCING) {
            return;
        }
        
        // Skip if not a Brand Platform user
        if (!get_user_meta($user_id, '_brand_platform_sso', true)) {
            return;
        }
        
        // Skip if role didn't actually change
        if (!empty($old_roles) && in_array($role, $old_roles)) {
            return;
        }
        
        // Revert to old role
        if (!empty($old_roles)) {
            $user = get_user_by('id', $user_id);
            if ($user) {
                // Temporarily define flag to prevent recursion
                if (!defined('BRAND_PLATFORM_SSO_SYNCING')) {
                    define('BRAND_PLATFORM_SSO_SYNCING', true);
                }
                $user->set_role($old_roles[0]);
            }
        }
        
        // Show admin notice about blocked change
        add_action('admin_notices', function() use ($user_id) {
            $user = get_user_by('id', $user_id);
            $username = $user ? $user->user_login : "ID: $user_id";
            ?>
            <div class="notice notice-error is-dismissible">
                <p>
                    <?php 
                    printf(
                        __('Die Rolle von <strong>%s</strong> kann nicht geändert werden. Dieser Benutzer wird über Brand Platform verwaltet.', 'brand-platform-sso'),
                        esc_html($username)
                    ); 
                    ?>
                </p>
            </div>
            <?php
        });
    }
    
    /**
     * Restrict application passwords to admin users only
     * 
     * Application passwords allow users to authenticate via REST API without
     * going through SSO. This is disabled for non-admin users to ensure all
     * authentication flows go through Brand Platform SSO.
     * 
     * @param bool $available Whether application passwords are available
     * @param WP_User $user The user being checked
     * @return bool
     */
    public function restrict_application_passwords($available, $user) {
        // Add notice on profile page for non-admins
        if (!user_can($user, 'administrator')) {
            add_action('admin_notices', function() {
                $screen = get_current_screen();
                if ($screen && $screen->id === 'profile') {
                    ?>
                    <div class="notice notice-info">
                        <p><?php _e('Anwendungspasswörter sind nur für Administratoren verfügbar.', 'brand-platform-sso'); ?></p>
                    </div>
                    <?php
                }
            });
            return false;
        }
        
        return $available;
    }
    
    // =========================================================================
    // Emergency Login Handling
    // =========================================================================
    
    /**
     * Handle emergency login on login page init
     */
    public function handle_emergency_login() {
        // Check for emergency login form submission (identified by the emergency submit button)
        if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !isset($_POST['bp_emergency_submit'])) {
            return;
        }
        
        // Verify nonce
        if (!wp_verify_nonce($_POST['bp_emergency_nonce'], 'bp_emergency_login')) {
            return;
        }
        
        $email = sanitize_email($_POST['bp_emergency_email']);
        $credential = sanitize_text_field($_POST['bp_emergency_credential']);
        $method = sanitize_text_field($_POST['bp_emergency_method']);
        $ip = $this->get_client_ip();
        $user_agent = isset($_SERVER['HTTP_USER_AGENT']) ? sanitize_text_field($_SERVER['HTTP_USER_AGENT']) : '';
        
        // Check rate limiting
        if ($this->is_emergency_rate_limited($ip)) {
            $lockout_time = $this->get_emergency_lockout_duration();
            wp_die(
                sprintf(
                    __('Zu viele fehlgeschlagene Anmeldeversuche. Bitte versuchen Sie es in %d Minuten erneut.', 'brand-platform-sso'),
                    ceil($lockout_time / 60)
                ),
                __('Anmeldung gesperrt', 'brand-platform-sso'),
                array('response' => 429)
            );
            return;
        }
        
        // Verify credentials
        $result = $this->verify_emergency_credentials($email, $credential, $method);
        
        if (is_wp_error($result)) {
            // Log failed attempt
            $this->log_emergency_attempt($email, $method, false, $ip, $user_agent, $result->get_error_message());
            
            // Increment rate limit counter
            $this->increment_emergency_rate_limit($ip);
            
            // Show error
            add_filter('login_message', function($message) use ($result) {
                return '<div id="login_error">' . esc_html($result->get_error_message()) . '</div>' . $message;
            });
            return;
        }
        
        // Success - log and authenticate
        $user = $result;
        $this->log_emergency_attempt($email, $method, true, $ip, $user_agent);
        
        // Clear rate limit
        $this->clear_emergency_rate_limit($ip);
        
        // If backup code was used, decrement the counter
        if ($method === 'backup_code') {
            $remaining = get_user_meta($user->ID, '_remaining_backup_codes', true);
            if ($remaining === '' || $remaining === false) {
                $remaining = 10;
            }
            update_user_meta($user->ID, '_remaining_backup_codes', max(0, intval($remaining) - 1));
        }
        
        // Log user in
        wp_set_current_user($user->ID);
        wp_set_auth_cookie($user->ID, true);
        
        // Redirect
        $redirect_to = isset($_POST['redirect_to']) ? esc_url($_POST['redirect_to']) : admin_url();
        wp_safe_redirect($redirect_to);
        exit;
    }
    
    /**
     * Verify emergency credentials
     * 
     * @param string $email User email
     * @param string $credential Token or backup code
     * @param string $method 'emergency_token' or 'backup_code'
     * @return WP_User|WP_Error
     */
    private function verify_emergency_credentials($email, $credential, $method) {
        $user = get_user_by('email', $email);
        
        if (!$user) {
            return new WP_Error('user_not_found', __('Benutzer nicht gefunden.', 'brand-platform-sso'));
        }
        
        // Check if user is an SSO user
        if (!get_user_meta($user->ID, '_brand_platform_sso', true)) {
            return new WP_Error('not_sso_user', __('Notfall-Anmeldung nur für SSO-Benutzer verfügbar.', 'brand-platform-sso'));
        }
        
        // Check if user is disabled
        if (get_user_meta($user->ID, '_brand_platform_sso_disabled', true)) {
            return new WP_Error('account_disabled', __('Dieses Konto wurde deaktiviert.', 'brand-platform-sso'));
        }
        
        if ($method === 'emergency_token') {
            return $this->verify_emergency_token($user, $credential);
        } else if ($method === 'backup_code') {
            return $this->verify_backup_code($user, $credential);
        }
        
        return new WP_Error('invalid_method', __('Ungültige Anmeldemethode.', 'brand-platform-sso'));
    }
    
    /**
     * Verify emergency token
     * 
     * @param WP_User $user User object
     * @param string $token Emergency token
     * @return WP_User|WP_Error
     */
    private function verify_emergency_token($user, $token) {
        $stored_hash = get_user_meta($user->ID, '_emergency_token_hash', true);
        $expires_at = get_user_meta($user->ID, '_emergency_token_expires', true);
        
        if (empty($stored_hash)) {
            return new WP_Error('no_token', __('Keine Notfall-Zugangsdaten konfiguriert.', 'brand-platform-sso'));
        }
        
        // Check expiry
        if ($expires_at && $expires_at < time() * 1000) {
            return new WP_Error('token_expired', __('Notfall-Token ist abgelaufen.', 'brand-platform-sso'));
        }
        
        // Verify token hash
        $secret = $this->get_sso_secret();
        if (empty($secret)) {
            return new WP_Error('config_error', __('SSO nicht konfiguriert.', 'brand-platform-sso'));
        }
        
        $computed_hash = hash_hmac('sha256', $token, $secret);
        
        if (!hash_equals($stored_hash, $computed_hash)) {
            return new WP_Error('invalid_token', __('Ungültiger Notfall-Token.', 'brand-platform-sso'));
        }
        
        // Invalidate token after single use — user must request a new one
        delete_user_meta($user->ID, '_emergency_token_hash');
        delete_user_meta($user->ID, '_emergency_token_expires');
        
        return $user;
    }
    
    /**
     * Verify backup code
     * 
     * @param WP_User $user User object
     * @param string $code Backup code
     * @return WP_User|WP_Error
     */
    private function verify_backup_code($user, $code) {
        $stored_hashes = get_user_meta($user->ID, '_backup_code_hashes', true);
        $salt = get_user_meta($user->ID, '_backup_code_salt', true);
        
        if (empty($stored_hashes) || !is_array($stored_hashes) || empty($salt)) {
            return new WP_Error('no_codes', __('Keine Backup-Codes konfiguriert.', 'brand-platform-sso'));
        }
        
        // Normalize code (uppercase, remove dashes/spaces)
        $code = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $code));
        
        // Hash the submitted code
        $code_hash = hash_pbkdf2('sha256', $code, $salt, 100000, 64);
        
        // Check against stored hashes
        foreach ($stored_hashes as $index => $stored_hash) {
            if (!empty($stored_hash) && hash_equals($stored_hash, $code_hash)) {
                // Remove used code
                $stored_hashes[$index] = '';
                update_user_meta($user->ID, '_backup_code_hashes', $stored_hashes);
                
                return $user;
            }
        }
        
        return new WP_Error('invalid_code', __('Ungültiger Backup-Code.', 'brand-platform-sso'));
    }
    
    /**
     * Get SSO secret
     * 
     * @return string
     */
    private function get_sso_secret() {
        return defined('BRAND_PLATFORM_SSO_SECRET') 
            ? BRAND_PLATFORM_SSO_SECRET 
            : get_option('brand_platform_sso_secret', '');
    }
    
    // =========================================================================
    // Health Check
    // =========================================================================
    
    /**
     * Check if Brand Platform is available
     * 
     * @return bool
     */
    private function is_brand_platform_available() {
        // Check cache first
        $cached = get_transient($this->health_cache_transient);
        if ($cached !== false) {
            // On the login page, recheck if cached status is "offline"
            // so users get immediate feedback when platform recovers
            if ($cached === 'offline' && $this->is_login_page()) {
                delete_transient($this->health_cache_transient);
            } else {
                return $cached === 'online';
            }
        }
        
        // Perform health check
        $platform_url = $this->get_platform_url();
        if (empty($platform_url)) {
            return false;
        }
        
        $timeout = defined('BRAND_PLATFORM_SSO_HEALTH_CHECK_TIMEOUT') 
            ? intval(BRAND_PLATFORM_SSO_HEALTH_CHECK_TIMEOUT) 
            : 3;
        
        $response = wp_remote_get(
            trailingslashit($platform_url) . 'api/health',
            array(
                'timeout' => $timeout,
                'sslverify' => true,
            )
        );
        
        $is_available = !is_wp_error($response) && wp_remote_retrieve_response_code($response) === 200;
        
        // Cache result
        $cache_ttl = defined('BRAND_PLATFORM_SSO_HEALTH_CACHE_TTL') 
            ? intval(BRAND_PLATFORM_SSO_HEALTH_CACHE_TTL) 
            : 300;
        
        set_transient($this->health_cache_transient, $is_available ? 'online' : 'offline', $cache_ttl);
        
        return $is_available;
    }
    
    /**
     * Check if current request is the login page
     * 
     * @return bool
     */
    private function is_login_page() {
        return isset($GLOBALS['pagenow']) && $GLOBALS['pagenow'] === 'wp-login.php';
    }
    
    /**
     * Get Brand Platform URL
     * 
     * @return string
     */
    private function get_platform_url() {
        return defined('BRAND_PLATFORM_URL') 
            ? BRAND_PLATFORM_URL 
            : get_option('brand_platform_url', '');
    }
    
    // =========================================================================
    // Rate Limiting for Emergency Login
    // =========================================================================
    
    /**
     * Check if IP is rate limited
     * 
     * @param string $ip Client IP
     * @return bool
     */
    private function is_emergency_rate_limited($ip) {
        $transient_key = $this->emergency_rate_limit_prefix . md5($ip);
        $attempts = get_transient($transient_key);
        
        $max_attempts = defined('BRAND_PLATFORM_SSO_EMERGENCY_RATE_LIMIT') 
            ? intval(BRAND_PLATFORM_SSO_EMERGENCY_RATE_LIMIT) 
            : 5;
        
        return $attempts !== false && intval($attempts) >= $max_attempts;
    }
    
    /**
     * Increment rate limit counter
     * 
     * @param string $ip Client IP
     */
    private function increment_emergency_rate_limit($ip) {
        $transient_key = $this->emergency_rate_limit_prefix . md5($ip);
        $attempts = get_transient($transient_key);
        $lockout_duration = $this->get_emergency_lockout_duration();
        
        if ($attempts === false) {
            set_transient($transient_key, 1, $lockout_duration);
        } else {
            set_transient($transient_key, intval($attempts) + 1, $lockout_duration);
        }
    }
    
    /**
     * Clear rate limit counter
     * 
     * @param string $ip Client IP
     */
    private function clear_emergency_rate_limit($ip) {
        delete_transient($this->emergency_rate_limit_prefix . md5($ip));
    }
    
    /**
     * Get emergency lockout duration
     * 
     * @return int Duration in seconds
     */
    private function get_emergency_lockout_duration() {
        return defined('BRAND_PLATFORM_SSO_EMERGENCY_LOCKOUT') 
            ? intval(BRAND_PLATFORM_SSO_EMERGENCY_LOCKOUT) 
            : 900; // 15 minutes
    }
    
    /**
     * Get client IP address
     * 
     * @return string
     */
    private function get_client_ip() {
        if (!empty($_SERVER['HTTP_X_FORWARDED_FOR'])) {
            $ips = explode(',', $_SERVER['HTTP_X_FORWARDED_FOR']);
            return trim($ips[0]);
        }
        if (!empty($_SERVER['HTTP_X_REAL_IP'])) {
            return $_SERVER['HTTP_X_REAL_IP'];
        }
        return $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
    }
    
    // =========================================================================
    // Audit Logging
    // =========================================================================
    
    /**
     * Log emergency login attempt
     * 
     * @param string $email User email
     * @param string $method 'emergency_token' or 'backup_code'
     * @param bool $success Whether login was successful
     * @param string $ip Client IP
     * @param string $user_agent User agent
     * @param string|null $failure_reason Failure reason if unsuccessful
     */
    private function log_emergency_attempt($email, $method, $success, $ip, $user_agent, $failure_reason = null) {
        global $wpdb;
        
        $table_name = $wpdb->prefix . 'brand_platform_emergency_log';
        
        $user = get_user_by('email', $email);
        $user_id = $user ? $user->ID : null;
        
        $wpdb->insert(
            $table_name,
            array(
                'user_id' => $user_id,
                'email' => $email,
                'method' => $method,
                'success' => $success ? 1 : 0,
                'ip_address' => $ip,
                'user_agent' => $user_agent,
                'failure_reason' => $failure_reason,
                'created_at' => current_time('mysql'),
                'synced_to_bp' => 0,
            ),
            array('%d', '%s', '%s', '%d', '%s', '%s', '%s', '%s', '%d')
        );
    }
    
    // =========================================================================
    // Telemetry
    // =========================================================================
    
    /**
     * Send pending telemetry to Brand Platform
     */
    public function send_pending_telemetry() {
        if (!$this->is_telemetry_enabled()) {
            return;
        }
        
        // Only send when Brand Platform is available
        if (!$this->is_brand_platform_available()) {
            return;
        }
        
        global $wpdb;
        $table_name = $wpdb->prefix . 'brand_platform_emergency_log';
        
        // Get unsynced entries
        $entries = $wpdb->get_results(
            "SELECT * FROM $table_name WHERE synced_to_bp = 0 ORDER BY created_at ASC LIMIT 100"
        );
        
        if (empty($entries)) {
            return;
        }
        
        // Format events
        $events = array();
        foreach ($entries as $entry) {
            $events[] = array(
                'user_id' => $entry->user_id,
                'email' => $entry->email,
                'method' => $entry->method,
                'success' => (bool) $entry->success,
                'ip_address' => $entry->ip_address,
                'user_agent' => $entry->user_agent,
                'failure_reason' => $entry->failure_reason,
                'timestamp' => strtotime($entry->created_at) * 1000,
            );
        }
        
        // Send to Brand Platform
        $platform_url = $this->get_platform_url();
        $secret = $this->get_sso_secret();
        
        if (empty($platform_url) || empty($secret)) {
            return;
        }
        
        $timestamp = time() * 1000;
        $signature = hash_hmac('sha256', $platform_url . ':' . $timestamp, $secret);
        
        $response = wp_remote_post(
            trailingslashit($platform_url) . 'api/wordpress-telemetry',
            array(
                'timeout' => 10,
                'headers' => array(
                    'Content-Type' => 'application/json',
                    'X-SSO-Signature' => $signature,
                    'X-SSO-Timestamp' => (string) $timestamp,
                ),
                'body' => wp_json_encode(array(
                    'events' => $events,
                    'wordpress_url' => home_url(),
                )),
            )
        );
        
        if (!is_wp_error($response) && wp_remote_retrieve_response_code($response) === 200) {
            // Mark entries as synced
            $ids = array_map(function($e) { return $e->id; }, $entries);
            $ids_placeholder = implode(',', array_fill(0, count($ids), '%d'));
            $wpdb->query(
                $wpdb->prepare(
                    "UPDATE $table_name SET synced_to_bp = 1 WHERE id IN ($ids_placeholder)",
                    $ids
                )
            );
        }
    }
    
    /**
     * Check if telemetry is enabled
     * 
     * @return bool
     */
    private function is_telemetry_enabled() {
        if (defined('BRAND_PLATFORM_SSO_TELEMETRY_ENABLED')) {
            return (bool) BRAND_PLATFORM_SSO_TELEMETRY_ENABLED;
        }
        return get_option('brand_platform_telemetry_enabled', '1') === '1';
    }
    
    /**
     * Check if user deletion/deactivation feature is enabled
     * 
     * @return bool
     */
    private function is_user_deletion_enabled() {
        // Check for constant override first
        if (defined('BRAND_PLATFORM_SSO_ENABLE_USER_DELETION')) {
            return (bool) BRAND_PLATFORM_SSO_ENABLE_USER_DELETION;
        }
        
        // Fall back to option (default: disabled for safety)
        return get_option('brand_platform_enable_user_deletion', '0') === '1';
    }
    
    /**
     * Verify HMAC-SHA256 signature for REST API requests
     * 
     * @param WP_REST_Request $request
     * @return bool|WP_Error
     */
    // =========================================================================
    // Health Check
    // =========================================================================
    
    /**
     * Verify HMAC signature for health check endpoint
     * 
     * Uses "health:{timestamp}" as the HMAC message since there is no email context.
     * 
     * @param WP_REST_Request $request
     * @return true|WP_Error
     */
    public function verify_health_signature($request) {
        $signature = $request->get_header('X-SSO-Signature');
        $timestamp = $request->get_header('X-SSO-Timestamp');
        
        if (empty($signature) || empty($timestamp)) {
            return new WP_Error(
                'missing_signature',
                'Missing signature or timestamp headers',
                array('status' => 401)
            );
        }
        
        // Verify timestamp is within 5 minutes
        $timestamp_int = intval($timestamp);
        $current_time = time() * 1000;
        $time_diff = abs($current_time - $timestamp_int);
        
        if ($time_diff > 5 * 60 * 1000) {
            return new WP_Error(
                'expired_signature',
                'Signature timestamp expired',
                array('status' => 401)
            );
        }
        
        // Get secret
        $secret = defined('BRAND_PLATFORM_SSO_SECRET') 
            ? BRAND_PLATFORM_SSO_SECRET 
            : get_option('brand_platform_sso_secret', '');
        
        if (empty($secret)) {
            return new WP_Error(
                'config_error',
                'SSO secret not configured',
                array('status' => 500)
            );
        }
        
        // Verify signature: HMAC-SHA256(health:timestamp, secret)
        $expected_signature = hash_hmac('sha256', 'health:' . $timestamp, $secret);
        
        if (!hash_equals($expected_signature, $signature)) {
            return new WP_Error(
                'invalid_signature',
                'Invalid signature',
                array('status' => 401)
            );
        }
        
        return true;
    }
    
    /**
     * Handle health check request from Brand Platform
     * 
     * Returns plugin status information for the SSO dashboard.
     * 
     * @param WP_REST_Request $request
     * @return WP_REST_Response
     */
    public function handle_health_check($request) {
        global $wpdb;
        
        // Count SSO-managed users (users with _brand_platform_sso meta)
        $sso_users_count = $wpdb->get_var(
            "SELECT COUNT(DISTINCT user_id) FROM {$wpdb->usermeta} WHERE meta_key = '_brand_platform_sso' AND meta_value = '1'"
        );
        
        // Count remaining backup codes across all SSO users
        $remaining_backup_codes = $wpdb->get_var(
            "SELECT COALESCE(SUM(CAST(rm.meta_value AS UNSIGNED)), 0)
             FROM {$wpdb->usermeta} rm
             INNER JOIN {$wpdb->usermeta} sm ON rm.user_id = sm.user_id
             WHERE rm.meta_key = '_remaining_backup_codes'
             AND sm.meta_key = '_brand_platform_sso' AND sm.meta_value = '1'"
        );
        
        // Count active (non-expired) emergency tokens
        $now_ms = time() * 1000;
        $active_emergency_tokens = $wpdb->get_var($wpdb->prepare(
            "SELECT COUNT(DISTINCT th.user_id)
             FROM {$wpdb->usermeta} th
             INNER JOIN {$wpdb->usermeta} te ON th.user_id = te.user_id AND te.meta_key = '_emergency_token_expires'
             INNER JOIN {$wpdb->usermeta} sm ON th.user_id = sm.user_id AND sm.meta_key = '_brand_platform_sso' AND sm.meta_value = '1'
             WHERE th.meta_key = '_emergency_token_hash' AND th.meta_value != ''
             AND CAST(te.meta_value AS UNSIGNED) >= %d",
            $now_ms
        ));
        
        // Check if emergency access is enabled
        $emergency_access_enabled = $this->is_emergency_access_enabled();
        
        return new WP_REST_Response(array(
            'active' => true,
            'plugin_version' => BRAND_PLATFORM_SSO_VERSION,
            'php_version' => phpversion(),
            'wp_version' => get_bloginfo('version'),
            'sso_users_count' => intval($sso_users_count),
            'remaining_backup_codes' => intval($remaining_backup_codes),
            'active_emergency_tokens' => intval($active_emergency_tokens),
            'emergency_access_enabled' => (bool) $emergency_access_enabled,
            'telemetry_enabled' => (bool) $this->is_telemetry_enabled(),
            'user_deletion_enabled' => (bool) $this->is_user_deletion_enabled(),
            'soft_delete' => (bool) $this->get_default_soft_delete(),
        ), 200);
    }
    
    // =========================================================================
    // Signature Verification
    // =========================================================================
    
    public function verify_sso_signature($request) {
        $signature = $request->get_header('X-SSO-Signature');
        $timestamp = $request->get_header('X-SSO-Timestamp');
        
        if (empty($signature) || empty($timestamp)) {
            return new WP_Error(
                'missing_signature',
                'Missing signature or timestamp headers',
                array('status' => 401)
            );
        }
        
        // Verify timestamp is within 5 minutes
        $timestamp_int = intval($timestamp);
        $current_time = time() * 1000; // Convert to milliseconds to match JS Date.now()
        $time_diff = abs($current_time - $timestamp_int);
        
        if ($time_diff > 5 * 60 * 1000) { // 5 minutes in milliseconds
            return new WP_Error(
                'expired_signature',
                'Signature timestamp expired',
                array('status' => 401)
            );
        }
        
        // Get secret
        $secret = defined('BRAND_PLATFORM_SSO_SECRET') 
            ? BRAND_PLATFORM_SSO_SECRET 
            : get_option('brand_platform_sso_secret', '');
        
        if (empty($secret)) {
            return new WP_Error(
                'config_error',
                'SSO secret not configured',
                array('status' => 500)
            );
        }
        
        // Get email from request body
        $body = $request->get_json_params();
        $email = isset($body['email']) ? sanitize_email($body['email']) : '';
        
        if (empty($email)) {
            return new WP_Error(
                'missing_email',
                'Email is required',
                array('status' => 400)
            );
        }
        
        // Verify signature: HMAC-SHA256(email:timestamp, secret)
        $expected_signature = hash_hmac('sha256', $email . ':' . $timestamp, $secret);
        
        if (!hash_equals($expected_signature, $signature)) {
            return new WP_Error(
                'invalid_signature',
                'Invalid signature',
                array('status' => 401)
            );
        }
        
        return true;
    }
    
    /**
     * Handle user deletion/deactivation REST API request
     * 
     * @param WP_REST_Request $request
     * @return WP_REST_Response|WP_Error
     */
    public function handle_delete_user($request) {
        $body = $request->get_json_params();
        $email = sanitize_email($body['email']);
        $soft_delete = isset($body['soft_delete']) ? (bool) $body['soft_delete'] : $this->get_default_soft_delete();
        
        // Find user by email
        $user = get_user_by('email', $email);
        
        if (!$user) {
            return new WP_Error(
                'user_not_found',
                'User not found',
                array('status' => 404)
            );
        }
        
        // Only delete/deactivate SSO users for safety
        $is_sso_user = get_user_meta($user->ID, '_brand_platform_sso', true);
        if (!$is_sso_user) {
            return new WP_Error(
                'not_sso_user',
                'User is not an SSO user',
                array('status' => 400)
            );
        }
        
        if ($soft_delete) {
            // Soft delete: Deactivate user
            return $this->deactivate_user($user);
        } else {
            // Hard delete: Remove user and reassign content
            return $this->delete_user($user);
        }
    }
    
    /**
     * Deactivate (soft delete) a user
     * 
     * @param WP_User $user
     * @return WP_REST_Response
     */
    private function deactivate_user($user) {
        // Set disabled flag
        update_user_meta($user->ID, '_brand_platform_sso_disabled', true);
        update_user_meta($user->ID, '_brand_platform_sso_disabled_at', current_time('mysql'));
        
        // Demote to subscriber role (with sync flag to bypass block)
        if (!defined('BRAND_PLATFORM_SSO_SYNCING')) {
            define('BRAND_PLATFORM_SSO_SYNCING', true);
        }
        $user->set_role('subscriber');
        
        // Destroy all sessions for this user
        $sessions = WP_Session_Tokens::get_instance($user->ID);
        $sessions->destroy_all();
        
        /**
         * Fires after an SSO user is deactivated (soft deleted)
         * 
         * @param int $user_id WordPress user ID
         * @param string $email User email
         */
        do_action('brand_platform_sso_user_disabled', $user->ID, $user->user_email);
        
        return new WP_REST_Response(array(
            'success' => true,
            'action' => 'disabled',
            'user_id' => $user->ID,
            'message' => 'User deactivated successfully',
        ), 200);
    }
    
    /**
     * Delete a user and reassign their content
     * 
     * @param WP_User $user
     * @return WP_REST_Response|WP_Error
     */
    private function delete_user($user) {
        // Get fallback user ID for content reassignment
        $fallback_user_id = $this->get_fallback_user_id();
        
        if (!$fallback_user_id) {
            return new WP_Error(
                'no_fallback_user',
                'No fallback user available for content reassignment',
                array('status' => 500)
            );
        }
        
        // Don't allow deleting the fallback user
        if ($user->ID === $fallback_user_id) {
            return new WP_Error(
                'cannot_delete_fallback',
                'Cannot delete the fallback admin user',
                array('status' => 400)
            );
        }
        
        // Include required file for wp_delete_user
        require_once(ABSPATH . 'wp-admin/includes/user.php');
        
        $user_id = $user->ID;
        $user_email = $user->user_email;
        
        // Delete user and reassign content to fallback user
        $result = wp_delete_user($user_id, $fallback_user_id);
        
        if (!$result) {
            return new WP_Error(
                'delete_failed',
                'Failed to delete user',
                array('status' => 500)
            );
        }
        
        /**
         * Fires after an SSO user is deleted
         * 
         * @param int $user_id WordPress user ID (now deleted)
         * @param string $email User email
         * @param int $fallback_user_id User ID content was reassigned to
         */
        do_action('brand_platform_sso_user_deleted', $user_id, $user_email, $fallback_user_id);
        
        return new WP_REST_Response(array(
            'success' => true,
            'action' => 'deleted',
            'user_id' => $user_id,
            'reassigned_to' => $fallback_user_id,
            'message' => 'User deleted and content reassigned',
        ), 200);
    }
    
    /**
     * Handle user reactivation REST API request
     * 
     * @param WP_REST_Request $request
     * @return WP_REST_Response|WP_Error
     */
    public function handle_reactivate_user($request) {
        $body = $request->get_json_params();
        $email = sanitize_email($body['email']);
        
        // Find user by email
        $user = get_user_by('email', $email);
        
        if (!$user) {
            return new WP_Error(
                'user_not_found',
                'User not found',
                array('status' => 404)
            );
        }
        
        // Check if user is disabled
        $is_disabled = get_user_meta($user->ID, '_brand_platform_sso_disabled', true);
        
        if (!$is_disabled) {
            return new WP_REST_Response(array(
                'success' => true,
                'action' => 'already_active',
                'user_id' => $user->ID,
                'message' => 'User is already active',
            ), 200);
        }
        
        // Clear disabled flag
        delete_user_meta($user->ID, '_brand_platform_sso_disabled');
        delete_user_meta($user->ID, '_brand_platform_sso_disabled_at');
        
        /**
         * Fires after an SSO user is reactivated
         * 
         * @param int $user_id WordPress user ID
         * @param string $email User email
         */
        do_action('brand_platform_sso_user_reactivated', $user->ID, $user->user_email);
        
        return new WP_REST_Response(array(
            'success' => true,
            'action' => 'reactivated',
            'user_id' => $user->ID,
            'message' => 'User reactivated successfully',
        ), 200);
    }
    
    /**
     * Block login for disabled SSO users
     * 
     * @param WP_User|WP_Error|null $user
     * @param string $username
     * @param string $password
     * @return WP_User|WP_Error
     */
    public function block_disabled_user_login($user, $username, $password) {
        // If already an error, pass through
        if (is_wp_error($user)) {
            return $user;
        }
        
        // If no user, pass through
        if (!($user instanceof WP_User)) {
            return $user;
        }
        
        // Check if user is disabled
        $is_disabled = get_user_meta($user->ID, '_brand_platform_sso_disabled', true);
        
        if ($is_disabled) {
            return new WP_Error(
                'account_disabled',
                __('Dieses Konto wurde deaktiviert. Bitte kontaktieren Sie den Administrator.', 'brand-platform-sso')
            );
        }
        
        return $user;
    }
    
    /**
     * Get the fallback user ID for content reassignment
     * 
     * @return int|null
     */
    private function get_fallback_user_id() {
        // First, check for configured constant
        if (defined('BRAND_PLATFORM_SSO_FALLBACK_USER_ID')) {
            $user_id = intval(BRAND_PLATFORM_SSO_FALLBACK_USER_ID);
            $user = get_user_by('id', $user_id);
            if ($user && user_can($user, 'manage_options')) {
                return $user_id;
            }
        }
        
        // Fall back to first administrator
        $admins = get_users(array(
            'role' => 'administrator',
            'orderby' => 'ID',
            'order' => 'ASC',
            'number' => 1,
        ));
        
        if (!empty($admins)) {
            return $admins[0]->ID;
        }
        
        return null;
    }
    
    /**
     * Get default soft delete setting
     * 
     * @return bool
     */
    private function get_default_soft_delete() {
        if (defined('BRAND_PLATFORM_SSO_SOFT_DELETE')) {
            return (bool) BRAND_PLATFORM_SSO_SOFT_DELETE;
        }
        return get_option('brand_platform_soft_delete', '0') === '1';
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
            // Check if user was soft-deleted (disabled) and reactivate
            $is_disabled = get_user_meta($user->ID, '_brand_platform_sso_disabled', true);
            if ($is_disabled) {
                delete_user_meta($user->ID, '_brand_platform_sso_disabled');
                delete_user_meta($user->ID, '_brand_platform_sso_disabled_at');
                
                /**
                 * Fires after an SSO user is reactivated via login
                 * 
                 * @param int $user_id WordPress user ID
                 * @param array $payload SSO payload data
                 */
                do_action('brand_platform_sso_user_reactivated', $user->ID, $user->user_email);
            }
            
            // Update existing user's role if changed (with sync flag to bypass block)
            if (!defined('BRAND_PLATFORM_SSO_SYNCING')) {
                define('BRAND_PLATFORM_SSO_SYNCING', true);
            }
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
        
        // Set role with sync flag to bypass block
        if (!defined('BRAND_PLATFORM_SSO_SYNCING')) {
            define('BRAND_PLATFORM_SSO_SYNCING', true);
        }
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
     * 
     * Uses a unique suffix to avoid race conditions when multiple users
     * with the same email prefix register simultaneously.
     */
    private function generate_username($email) {
        $base_username = sanitize_user(explode('@', $email)[0], true);
        
        // Generate a unique 6-character suffix from email + microtime
        // This eliminates race conditions since no existence check is needed
        $suffix = substr(md5($email . microtime(true) . wp_rand()), 0, 6);
        $username = $base_username . '_' . $suffix;
        
        // Ensure username meets WordPress requirements (max 60 chars)
        if (strlen($username) > 60) {
            $base_username = substr($base_username, 0, 53);
            $username = $base_username . '_' . $suffix;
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
            
            /* When form is shown, ensure inputs are interactive */
            #loginform.show-wp-form input[type="text"],
            #loginform.show-wp-form input[type="password"],
            #loginform.show-wp-form input[type="email"] {
                display: block !important;
                visibility: visible !important;
                pointer-events: auto !important;
                opacity: 1 !important;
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
                        !child.classList.contains('brand-platform-fallback') &&
                        !child.classList.contains('brand-platform-emergency-container') &&
                        !child.classList.contains('brand-platform-offline-notice')) {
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
                        
                        // Ensure all input fields are enabled and visible
                        var inputs = loginForm.querySelectorAll('input');
                        for (var j = 0; j < inputs.length; j++) {
                            inputs[j].removeAttribute('disabled');
                            inputs[j].removeAttribute('readonly');
                            inputs[j].removeAttribute('tabindex');
                            inputs[j].style.display = '';
                            inputs[j].style.visibility = '';
                            inputs[j].style.pointerEvents = '';
                            inputs[j].style.position = '';
                            inputs[j].style.opacity = '';
                            inputs[j].style.zIndex = '';
                        }
                        
                        // Also ensure password field parent containers are visible
                        var userPass = document.getElementById('user_pass');
                        if (userPass) {
                            // Make sure the password field itself is interactable
                            userPass.type = 'password';
                            userPass.removeAttribute('disabled');
                            userPass.removeAttribute('readonly');
                            
                            var parent = userPass.parentElement;
                            while (parent && parent !== loginForm) {
                                parent.style.display = '';
                                parent.style.visibility = '';
                                parent.style.position = '';
                                parent.style.opacity = '';
                                parent.classList.remove('brand-platform-hidden');
                                parent = parent.parentElement;
                            }
                        }
                        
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
        
        // Don't hide form when Brand Platform is offline and emergency access is disabled
        // (users need the WP form to log in; emergency form is not available)
        if (!$this->is_brand_platform_available() && !$this->is_emergency_access_enabled()) {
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
        $is_emergency_mode = isset($_GET['emergency']) && $_GET['emergency'] === '1';
        $show_wp_form = isset($_GET['show_wp_form']) && $_GET['show_wp_form'] === '1';
        $platform_available = $this->is_brand_platform_available();
        
        // If local WP form explicitly requested, don't render any SSO/emergency UI
        if ($show_wp_form) {
            return;
        }
        
        // If Brand Platform is offline and emergency mode enabled, show emergency login form
        if (!$platform_available && $this->is_emergency_access_enabled()) {
            $this->render_emergency_login_form();
            return;
        }
        
        // If Brand Platform is offline and emergency mode disabled, show offline notice
        if (!$platform_available && !$this->is_emergency_access_enabled()) {
            echo '<div class="brand-platform-offline-notice">';
            echo '<strong>' . esc_html__('Brand Platform ist derzeit nicht erreichbar', 'brand-platform-sso') . '</strong>';
            echo '<p>' . esc_html__('Bitte melden Sie sich mit Ihren WordPress-Zugangsdaten an.', 'brand-platform-sso') . '</p>';
            echo '</div>';
            echo '<style type="text/css">';
            echo '.brand-platform-offline-notice { background: #fef8ee; border-left: 4px solid #f0b849; padding: 12px; margin-bottom: 20px; }';
            echo '.brand-platform-offline-notice strong { display: block; margin-bottom: 5px; }';
            echo '.brand-platform-offline-notice p { margin: 0; font-size: 13px; }';
            echo '</style>';
            return;
        }
        
        // If emergency mode requested explicitly
        if ($is_emergency_mode && $this->is_emergency_access_enabled()) {
            $this->render_emergency_login_form();
            return;
        }
        
        echo '<p class="brand-platform-sso-container">';
        echo '<a href="' . esc_url($login_url) . '" class="brand-platform-sso-button">Mit Brand Platform fortfahren</a>';
        echo '<span class="brand-platform-sso-desc">Mit Ihrem Brand Platform Konto anmelden</span>';
        echo '</p>';
        
        // Add fallback link only when form is hidden
        if ($hide_form) {
            echo '<p class="brand-platform-fallback">';
            echo '<a href="#" class="brand-platform-fallback-link">Stattdessen mit WordPress-Zugangsdaten anmelden</a>';
            
            // Add emergency login link if enabled
            if ($this->is_emergency_access_enabled()) {
                echo ' | <a href="' . esc_url(wp_login_url() . '?emergency=1') . '" class="brand-platform-emergency-link">Notfall-Anmeldung</a>';
            }
            echo '</p>';
        }
    }
    
    /**
     * Render emergency login form
     */
    private function render_emergency_login_form() {
        $platform_available = $this->is_brand_platform_available();
        $redirect_to = isset($_REQUEST['redirect_to']) ? esc_url($_REQUEST['redirect_to']) : admin_url();
        
        ?>
        <div class="brand-platform-emergency-container">
            <?php if (!$platform_available): ?>
            <div class="brand-platform-emergency-notice">
                <strong><?php _e('Brand Platform ist derzeit nicht erreichbar', 'brand-platform-sso'); ?></strong>
                <p><?php _e('Verwenden Sie Ihren Notfall-Token oder einen Backup-Code, um sich anzumelden.', 'brand-platform-sso'); ?></p>
            </div>
            <?php else: ?>
            <div class="brand-platform-emergency-notice brand-platform-emergency-notice-info">
                <strong><?php _e('Notfall-Anmeldung', 'brand-platform-sso'); ?></strong>
                <p><?php _e('Verwenden Sie diese Option nur, wenn Sie keinen Zugang zur normalen Anmeldung haben.', 'brand-platform-sso'); ?></p>
            </div>
            <?php endif; ?>
            
            <?php wp_nonce_field('bp_emergency_login', 'bp_emergency_nonce'); ?>
            <input type="hidden" name="redirect_to" value="<?php echo esc_attr($redirect_to); ?>" />
            
            <p class="brand-platform-form-row">
                <label for="bp_emergency_email"><?php _e('E-Mail-Adresse', 'brand-platform-sso'); ?></label>
                <input type="email" name="bp_emergency_email" id="bp_emergency_email" class="input" required />
            </p>
            
            <p class="brand-platform-form-row">
                <label for="bp_emergency_method"><?php _e('Anmeldemethode', 'brand-platform-sso'); ?></label>
                <select name="bp_emergency_method" id="bp_emergency_method" class="input">
                    <option value="emergency_token"><?php _e('Notfall-Token', 'brand-platform-sso'); ?></option>
                    <option value="backup_code"><?php _e('Backup-Code', 'brand-platform-sso'); ?></option>
                </select>
            </p>
            
            <p class="brand-platform-form-row">
                <label for="bp_emergency_credential" id="bp_credential_label"><?php _e('Notfall-Token', 'brand-platform-sso'); ?></label>
                <input type="text" name="bp_emergency_credential" id="bp_emergency_credential" class="input" required autocomplete="off" />
                <span class="brand-platform-credential-hint" id="bp_credential_hint">
                    <?php _e('Geben Sie Ihren Notfall-Token aus Brand Platform ein', 'brand-platform-sso'); ?>
                </span>
            </p>
            
            <p class="submit">
                <input type="submit" name="bp_emergency_submit" class="button button-primary button-large" value="<?php esc_attr_e('Anmelden', 'brand-platform-sso'); ?>" />
            </p>
            
            <?php if ($platform_available): ?>
            <p class="brand-platform-emergency-back">
                <a href="<?php echo esc_url(wp_login_url()); ?>">&larr; <?php _e('Zurück zur normalen Anmeldung', 'brand-platform-sso'); ?></a>
            </p>
            <?php endif; ?>
        </div>
        
        <style type="text/css">
            .brand-platform-emergency-container {
                margin-bottom: 20px;
            }
            .brand-platform-emergency-notice {
                background: #fef8ee;
                border-left: 4px solid #f0b849;
                padding: 12px;
                margin-bottom: 20px;
            }
            .brand-platform-emergency-notice-info {
                background: #f0f6fc;
                border-left-color: #2271b1;
            }
            .brand-platform-emergency-notice strong {
                display: block;
                margin-bottom: 5px;
            }
            .brand-platform-emergency-notice p {
                margin: 0;
                font-size: 13px;
            }
            .brand-platform-form-row {
                margin-bottom: 15px;
            }
            .brand-platform-form-row label {
                display: block;
                margin-bottom: 5px;
                font-weight: 600;
            }
            .brand-platform-form-row .input {
                width: 100%;
                padding: 8px 10px;
            }
            .brand-platform-credential-hint {
                display: block;
                margin-top: 5px;
                font-size: 12px;
                color: #646970;
            }
            .brand-platform-emergency-back {
                text-align: center;
                margin-top: 15px;
                padding-top: 15px;
                border-top: 1px solid #dcdcde;
            }
            .brand-platform-emergency-back a {
                color: #646970;
                text-decoration: none;
            }
            .brand-platform-emergency-back a:hover {
                color: #2271b1;
            }
        </style>
        
        <script type="text/javascript">
            document.addEventListener('DOMContentLoaded', function() {
                var methodSelect = document.getElementById('bp_emergency_method');
                var credentialLabel = document.getElementById('bp_credential_label');
                var credentialHint = document.getElementById('bp_credential_hint');
                var credentialInput = document.getElementById('bp_emergency_credential');
                
                function updateLabels() {
                    if (methodSelect.value === 'emergency_token') {
                        credentialLabel.textContent = '<?php echo esc_js(__('Notfall-Token', 'brand-platform-sso')); ?>';
                        credentialHint.textContent = '<?php echo esc_js(__('Geben Sie Ihren Notfall-Token aus Brand Platform ein', 'brand-platform-sso')); ?>';
                        credentialInput.placeholder = '';
                    } else {
                        credentialLabel.textContent = '<?php echo esc_js(__('Backup-Code', 'brand-platform-sso')); ?>';
                        credentialHint.textContent = '<?php echo esc_js(__('Einer Ihrer 10 einmaligen Backup-Codes (Format: XXXX-XXXX-XXXX)', 'brand-platform-sso')); ?>';
                        credentialInput.placeholder = 'XXXX-XXXX-XXXX';
                    }
                }
                
                methodSelect.addEventListener('change', updateLabels);
                updateLabels();
            });
        </script>
        <?php
    }
    
    /**
     * Check if emergency access is enabled
     * 
     * @return bool
     */
    /**
     * Add local account login link next to "Passwort vergessen?" when Brand Platform is offline
     */
    public function add_local_login_link() {
        if ($this->is_brand_platform_available()) {
            return;
        }
        ?>
        <script type="text/javascript">
            document.addEventListener('DOMContentLoaded', function() {
                var lostPw = document.getElementById('nav');
                if (!lostPw) return;
                var sep = document.createTextNode(' | ');
                var link = document.createElement('a');
                link.href = '<?php echo esc_url(wp_login_url() . '?show_wp_form=1'); ?>';
                link.textContent = '<?php echo esc_js(__('Mit lokalem Konto anmelden', 'brand-platform-sso')); ?>';
                lostPw.appendChild(sep);
                lostPw.appendChild(link);
            });
        </script>
        <?php
    }

    private function is_emergency_access_enabled() {
        if (defined('BRAND_PLATFORM_SSO_EMERGENCY_ACCESS')) {
            return (bool) BRAND_PLATFORM_SSO_EMERGENCY_ACCESS;
        }
        return get_option('brand_platform_emergency_access', '1') === '1';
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
        register_setting('brand_platform_sso_settings', 'brand_platform_enable_user_deletion');
        register_setting('brand_platform_sso_settings', 'brand_platform_soft_delete');
        register_setting('brand_platform_sso_settings', 'brand_platform_emergency_access');
        register_setting('brand_platform_sso_settings', 'brand_platform_telemetry_enabled');
        register_setting('brand_platform_sso_settings', 'brand_platform_allow_local_users');
        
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
        
        // Emergency Access Settings Section
        add_settings_section(
            'brand_platform_sso_emergency',
            'Notfall-Zugang',
            array($this, 'render_emergency_settings_section'),
            'brand-platform-sso'
        );
        
        add_settings_field(
            'brand_platform_emergency_access',
            'Notfall-Zugang aktivieren',
            array($this, 'render_emergency_access_field'),
            'brand-platform-sso',
            'brand_platform_sso_emergency'
        );
        
        add_settings_field(
            'brand_platform_telemetry_enabled',
            'Telemetrie aktivieren',
            array($this, 'render_telemetry_field'),
            'brand-platform-sso',
            'brand_platform_sso_emergency'
        );
        
        // User Deletion Settings Section
        add_settings_section(
            'brand_platform_sso_deletion',
            'Benutzer-Synchronisation',
            array($this, 'render_deletion_settings_section'),
            'brand-platform-sso'
        );
        
        add_settings_field(
            'brand_platform_enable_user_deletion',
            'Benutzer-Löschung aktivieren',
            array($this, 'render_enable_deletion_field'),
            'brand-platform-sso',
            'brand_platform_sso_deletion'
        );
        
        add_settings_field(
            'brand_platform_soft_delete',
            'Soft-Delete-Modus',
            array($this, 'render_soft_delete_field'),
            'brand-platform-sso',
            'brand_platform_sso_deletion'
        );
        
        // Centralized User Management Settings Section
        add_settings_section(
            'brand_platform_sso_user_management',
            'Zentrale Benutzerverwaltung',
            array($this, 'render_user_management_settings_section'),
            'brand-platform-sso'
        );
        
        add_settings_field(
            'brand_platform_allow_local_users',
            'Lokale Benutzer erlauben',
            array($this, 'render_allow_local_users_field'),
            'brand-platform-sso',
            'brand_platform_sso_user_management'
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
// Erforderliche Einstellungen
define('BRAND_PLATFORM_URL', 'http://localhost:3000');
define('BRAND_PLATFORM_SSO_SECRET', 'ihr-geheimnis-hier');

// Optionale Einstellungen für Benutzer-Synchronisation
define('BRAND_PLATFORM_SSO_ENABLE_USER_DELETION', true);  // Löschung aktivieren
define('BRAND_PLATFORM_SSO_SOFT_DELETE', true);           // Soft-Delete-Modus
define('BRAND_PLATFORM_SSO_FALLBACK_USER_ID', 1);         // Benutzer-ID für Inhalts-Übernahme

// Notfall-Zugang Einstellungen
define('BRAND_PLATFORM_SSO_EMERGENCY_ACCESS', true);      // Notfall-Zugang aktivieren
define('BRAND_PLATFORM_SSO_TELEMETRY_ENABLED', true);     // Telemetrie an Brand Platform senden

// Zentrale Benutzerverwaltung
define('BRAND_PLATFORM_SSO_ALLOW_LOCAL_USERS', false);    // Lokale WordPress-Benutzer erlauben

// Optionale Performance-Einstellungen
define('BRAND_PLATFORM_SSO_HEALTH_CHECK_TIMEOUT', 3);     // Timeout für Health-Check in Sekunden
define('BRAND_PLATFORM_SSO_HEALTH_CACHE_TTL', 300);       // Cache-Dauer für Health-Check in Sekunden
define('BRAND_PLATFORM_SSO_EMERGENCY_RATE_LIMIT', 5);     // Max. Anmeldeversuche vor Sperre
define('BRAND_PLATFORM_SSO_EMERGENCY_LOCKOUT', 900);      // Sperrdauer in Sekunden (15 Min.)
            </pre>
            <p>Wenn in wp-config.php definiert, überschreiben diese Werte die obigen Einstellungen.</p>
            
            <hr>
            
            <h2>Notfall-Zugang Information</h2>
            <p>Wenn Brand Platform nicht erreichbar ist, können SSO-Benutzer sich mit folgenden Methoden anmelden:</p>
            <ol>
                <li><strong>Notfall-Token:</strong> Ein einmaliger Token, der über Brand Platform generiert wird (gültig für 30 Tage)</li>
                <li><strong>Backup-Codes:</strong> 10 einmalige Codes (Format: XXXX-XXXX-XXXX), die in Brand Platform generiert werden</li>
            </ol>
            <p><strong>Hinweis:</strong> Die Notfall-Zugangsdaten werden von Brand Platform an WordPress synchronisiert und nur als sichere Hashes gespeichert.</p>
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
     * Render deletion settings section description
     */
    public function render_deletion_settings_section() {
        echo '<p>Konfigurieren Sie, wie Benutzer-Löschungen von Brand Platform behandelt werden.</p>';
        echo '<p class="description" style="color: #d63638;"><strong>Achtung:</strong> Die Benutzer-Löschung ermöglicht es Brand Platform, WordPress-Benutzer zu löschen oder zu deaktivieren. Aktivieren Sie diese Funktion nur, wenn Sie dies wirklich benötigen.</p>';
    }
    
    /**
     * Render enable deletion field
     */
    public function render_enable_deletion_field() {
        // Check if overridden by constant
        if (defined('BRAND_PLATFORM_SSO_ENABLE_USER_DELETION')) {
            $value = BRAND_PLATFORM_SSO_ENABLE_USER_DELETION ? '1' : '0';
            $disabled = 'disabled';
        } else {
            $value = get_option('brand_platform_enable_user_deletion', '0');
            $disabled = '';
        }
        $checked = $value === '1' ? 'checked' : '';
        
        echo '<label>';
        echo '<input type="checkbox" name="brand_platform_enable_user_deletion" value="1" ' . $checked . ' ' . $disabled . '>';
        echo ' Benutzer-Löschung über die REST-API aktivieren';
        echo '</label>';
        
        if (defined('BRAND_PLATFORM_SSO_ENABLE_USER_DELETION')) {
            echo '<p class="description">In wp-config.php definiert</p>';
        } else {
            echo '<p class="description">Wenn aktiviert, kann Brand Platform SSO-Benutzer in WordPress löschen oder deaktivieren, wenn sie dort gelöscht werden.</p>';
        }
        
        // Show current status
        $status = $this->is_user_deletion_enabled() ? 
            '<span style="color: #00a32a;">✓ Aktiviert</span>' : 
            '<span style="color: #d63638;">✗ Deaktiviert</span>';
        echo '<p class="description"><strong>Aktueller Status:</strong> ' . $status . '</p>';
    }
    
    /**
     * Render soft delete field
     */
    public function render_soft_delete_field() {
        // Check if overridden by constant
        if (defined('BRAND_PLATFORM_SSO_SOFT_DELETE')) {
            $value = BRAND_PLATFORM_SSO_SOFT_DELETE ? '1' : '0';
            $disabled = 'disabled';
        } else {
            $value = get_option('brand_platform_soft_delete', '0');
            $disabled = '';
        }
        $checked = $value === '1' ? 'checked' : '';
        
        echo '<label>';
        echo '<input type="checkbox" name="brand_platform_soft_delete" value="1" ' . $checked . ' ' . $disabled . '>';
        echo ' Benutzer deaktivieren statt löschen (Soft-Delete)';
        echo '</label>';
        
        if (defined('BRAND_PLATFORM_SSO_SOFT_DELETE')) {
            echo '<p class="description">In wp-config.php definiert</p>';
        } else {
            echo '<p class="description">Wenn aktiviert, werden Benutzer nur deaktiviert (Login blockiert), anstatt vollständig gelöscht. Deaktivierte Benutzer werden automatisch reaktiviert, wenn sie sich erneut über SSO anmelden.</p>';
        }
    }
    
    /**
     * Render emergency settings section description
     */
    public function render_emergency_settings_section() {
        echo '<p>Konfigurieren Sie den Notfall-Zugang für den Fall, dass Brand Platform nicht erreichbar ist.</p>';
    }
    
    /**
     * Render emergency access field
     */
    public function render_emergency_access_field() {
        // Check if overridden by constant
        if (defined('BRAND_PLATFORM_SSO_EMERGENCY_ACCESS')) {
            $value = BRAND_PLATFORM_SSO_EMERGENCY_ACCESS ? '1' : '0';
            $disabled = 'disabled';
        } else {
            $value = get_option('brand_platform_emergency_access', '1');
            $disabled = '';
        }
        $checked = $value === '1' ? 'checked' : '';
        
        echo '<label>';
        echo '<input type="checkbox" name="brand_platform_emergency_access" value="1" ' . $checked . ' ' . $disabled . '>';
        echo ' Notfall-Zugang aktivieren';
        echo '</label>';
        
        if (defined('BRAND_PLATFORM_SSO_EMERGENCY_ACCESS')) {
            echo '<p class="description">In wp-config.php definiert</p>';
        } else {
            echo '<p class="description">Wenn aktiviert, können sich SSO-Benutzer mit einem Notfall-Token oder Backup-Code anmelden, wenn Brand Platform nicht erreichbar ist.</p>';
        }
    }
    
    /**
     * Render telemetry field
     */
    public function render_telemetry_field() {
        // Check if overridden by constant
        if (defined('BRAND_PLATFORM_SSO_TELEMETRY_ENABLED')) {
            $value = BRAND_PLATFORM_SSO_TELEMETRY_ENABLED ? '1' : '0';
            $disabled = 'disabled';
        } else {
            $value = get_option('brand_platform_telemetry_enabled', '1');
            $disabled = '';
        }
        $checked = $value === '1' ? 'checked' : '';
        
        echo '<label>';
        echo '<input type="checkbox" name="brand_platform_telemetry_enabled" value="1" ' . $checked . ' ' . $disabled . '>';
        echo ' Telemetrie an Brand Platform senden';
        echo '</label>';
        
        if (defined('BRAND_PLATFORM_SSO_TELEMETRY_ENABLED')) {
            echo '<p class="description">In wp-config.php definiert</p>';
        } else {
            echo '<p class="description">Wenn aktiviert, werden Notfall-Anmeldeversuche (erfolgreich und fehlgeschlagen) an Brand Platform gemeldet. Dies dient nur Audit-Zwecken und hat keinen Einfluss auf die Authentifizierung.</p>';
        }
    }
    
    /**
     * Render user management settings section description
     */
    public function render_user_management_settings_section() {
        echo '<p>Konfigurieren Sie, wie Benutzer in WordPress verwaltet werden. Standardmäßig erfolgt die Benutzerverwaltung zentral über Brand Platform.</p>';
        echo '<p><strong>Hinweis:</strong> SSO-Benutzer können ihre E-Mail-Adresse und ihr Passwort nicht in WordPress ändern. Diese Änderungen müssen in Brand Platform vorgenommen werden.</p>';
    }
    
    /**
     * Render allow local users field
     */
    public function render_allow_local_users_field() {
        // Check if overridden by constant
        if (defined('BRAND_PLATFORM_SSO_ALLOW_LOCAL_USERS')) {
            $value = BRAND_PLATFORM_SSO_ALLOW_LOCAL_USERS ? '1' : '0';
            $disabled = 'disabled';
        } else {
            $value = get_option('brand_platform_allow_local_users', '0');
            $disabled = '';
        }
        $checked = $value === '1' ? 'checked' : '';
        
        echo '<label>';
        echo '<input type="checkbox" name="brand_platform_allow_local_users" value="1" ' . $checked . ' ' . $disabled . '>';
        echo ' Administratoren erlauben, lokale WordPress-Benutzer zu erstellen';
        echo '</label>';
        
        if (defined('BRAND_PLATFORM_SSO_ALLOW_LOCAL_USERS')) {
            echo '<p class="description">In wp-config.php definiert</p>';
        } else {
            echo '<p class="description">Wenn aktiviert, können Administratoren über "Benutzer → Neu hinzufügen" lokale WordPress-Benutzer erstellen, die nicht mit Brand Platform verbunden sind. Dies ist für Notfall-Szenarien gedacht.</p>';
        }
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
