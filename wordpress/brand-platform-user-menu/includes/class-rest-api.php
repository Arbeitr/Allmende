<?php
/**
 * REST API endpoint for Brand Platform User Menu.
 * Provides /wp-json/brand-platform-user-menu/v1/me for cache-safe JS rendering.
 */

if (!defined('ABSPATH')) {
    exit;
}

class BPUM_Rest_API {

    const NAMESPACE = 'brand-platform-user-menu/v1';

    /**
     * Role mapping: WordPress role => Brand Platform label.
     * Non-SSO roles will display their WordPress role name (ucfirst).
     */
    const ROLE_MAP = [
        'administrator' => 'Admin',
        'editor'        => 'Creator',
        'subscriber'    => 'Viewer',
    ];

    public static function init() {
        add_action('rest_api_init', [__CLASS__, 'register_routes']);
    }

    /**
     * Register REST routes.
     */
    public static function register_routes() {
        register_rest_route(self::NAMESPACE, '/me', [
            'methods'             => 'GET',
            'callback'            => [__CLASS__, 'handle_me'],
            'permission_callback' => '__return_true', // Auth checked via cookies
        ]);
    }

    /**
     * Handle GET /me — return current user state.
     *
     * @param WP_REST_Request $request
     * @return WP_REST_Response
     */
    public static function handle_me($request) {
        $user = wp_get_current_user();

        if (!$user->exists()) {
            $referrer = $request->get_header('referer');
            $redirect_to = !empty($referrer) ? $referrer : home_url();

            $response = new WP_REST_Response([
                'logged_in' => false,
                'login_url' => wp_login_url($redirect_to),
            ], 200);
        } else {
            $platform_url = bpum_get_platform_url();
            $role = self::get_primary_role($user);
            $role_label = self::get_role_label($role);
            $is_admin = in_array('administrator', (array) $user->roles, true);

            // Check if user was created via Brand Platform SSO
            $is_local = !get_user_meta($user->ID, '_brand_platform_user_id', true);

            // Admin gets /dashboard, others get Brand Platform home
            $dashboard_url = '';
            $dashboard_label = '';
            if (!empty($platform_url)) {
                if ($is_admin) {
                    $dashboard_url = $platform_url . '/dashboard';
                    $dashboard_label = __('Dashboard', 'brand-platform-user-menu');
                } else {
                    $dashboard_url = $platform_url;
                    $dashboard_label = __('Brand Platform', 'brand-platform-user-menu');
                }
            }

            $referrer = $request->get_header('referer');
            $redirect_to = !empty($referrer) ? $referrer : home_url();

            $response = new WP_REST_Response([
                'logged_in'       => true,
                'display_name'    => $user->display_name,
                'email'           => $user->user_email,
                'initials'        => self::get_initials($user->display_name),
                'role'            => $role,
                'role_label'      => $role_label,
                'is_admin'        => $is_admin,
                'is_local'        => $is_local,
                'dashboard_url'   => $dashboard_url,
                'dashboard_label' => $dashboard_label,
                'change_password_url' => !empty($platform_url) ? $platform_url . '/settings/password' : '',
                'two_factor_url'  => !empty($platform_url) ? $platform_url . '/settings/two-factor' : '',
                'emergency_url'   => !empty($platform_url) ? $platform_url . '/settings/emergency-access' : '',
                'logout_url'      => wp_logout_url($redirect_to),
            ], 200);
        }

        // Prevent CDN/browser caching of user-specific data
        $response->header('Cache-Control', 'no-store, no-cache, must-revalidate, private');
        $response->header('Pragma', 'no-cache');

        return $response;
    }

    /**
     * Get the user's primary WordPress role.
     *
     * @param WP_User $user
     * @return string
     */
    private static function get_primary_role($user) {
        $roles = (array) $user->roles;
        return !empty($roles) ? reset($roles) : 'subscriber';
    }

    /**
     * Get the display label for a WordPress role.
     * SSO roles use Brand Platform terminology, others use WordPress role name.
     *
     * @param string $role
     * @return string
     */
    private static function get_role_label($role) {
        if (isset(self::ROLE_MAP[$role])) {
            return self::ROLE_MAP[$role];
        }

        // Non-SSO roles: display WordPress role name, capitalized
        return ucfirst(str_replace('_', ' ', $role));
    }

    /**
     * Extract initials from a display name.
     *
     * @param string $name
     * @return string 1-2 character initials, uppercase.
     */
    private static function get_initials($name) {
        $name = trim($name);
        if (empty($name)) {
            return '?';
        }

        $parts = preg_split('/\s+/', $name);
        if (count($parts) >= 2) {
            return mb_strtoupper(mb_substr($parts[0], 0, 1) . mb_substr(end($parts), 0, 1));
        }

        return mb_strtoupper(mb_substr($name, 0, 2));
    }
}
