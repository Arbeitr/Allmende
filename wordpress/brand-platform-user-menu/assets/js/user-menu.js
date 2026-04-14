/**
 * Brand Platform User Menu — Client-side rendering & interaction.
 *
 * Fetches user state from REST API and renders either a login button
 * or avatar dropdown. Fully cache-safe: no user data in server HTML.
 */

;(function () {
  'use strict'

  // =========================================================================
  // SVG Icons (Tabler-style, 24×24 viewBox, stroke-based)
  // =========================================================================

  var ICONS = {
    login:
      '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 8v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2v-2"/><path d="M21 12h-13l3-3"/><path d="M11 15l-3-3"/></svg>',
    dashboard:
      '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l-2 0l9-9l9 9l-2 0"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/><path d="M9 21v-6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v6"/></svg>',
    logout:
      '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 8v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2v-2"/><path d="M9 12h12l-3-3"/><path d="M18 15l3-3"/></svg>',
    twoFactor:
      '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a12 12 0 0 0 8.5 3a12 12 0 0 1-8.5 15a12 12 0 0 1-8.5-15a12 12 0 0 0 8.5-3"/><path d="M12 11m-1 0a1 1 0 1 0 2 0a1 1 0 1 0-2 0"/><path d="M12 12l0 2.5"/></svg>',
    emergency:
      '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 9v4"/><path d="M10.363 3.591l-8.106 13.534a1.914 1.914 0 0 0 1.636 2.871h16.214a1.914 1.914 0 0 0 1.636-2.87l-8.106-13.536a1.914 1.914 0 0 0-3.274 0z"/><path d="M12 16h.01"/></svg>',
    lock: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2" ry="2"/><path d="M12 3a4 4 0 0 0-4 4v4h8v-4a4 4 0 0 0-4-4z"/></svg>',
  }

  // =========================================================================
  // Role badge CSS class mapping
  // =========================================================================

  var ROLE_CLASSES = {
    administrator: 'bp-badge-administrator',
    editor: 'bp-badge-editor',
    subscriber: 'bp-badge-subscriber',
  }

  // =========================================================================
  // Initialization
  // =========================================================================

  document.addEventListener('DOMContentLoaded', function () {
    var containers = document.querySelectorAll('[data-bp-user-menu]')
    if (!containers.length) return

    containers.forEach(function (container) {
      initUserMenu(container)
    })
  })

  /**
   * Initialize a single user menu instance.
   *
   * @param {HTMLElement} container
   */
  function initUserMenu(container) {
    var restUrl = container.getAttribute('data-rest-url')
    var loginText = container.getAttribute('data-login-text') || 'Login'

    if (!restUrl) return

    // WordPress REST API requires X-WP-Nonce header for cookie auth
    var nonce = typeof bpumData !== 'undefined' && bpumData.nonce ? bpumData.nonce : ''

    fetch(restUrl, {
      credentials: 'same-origin',
      headers: { Accept: 'application/json', 'X-WP-Nonce': nonce },
    })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status)
        return res.json()
      })
      .then(function (data) {
        container.innerHTML = ''

        if (data.logged_in) {
          renderLoggedIn(container, data)
        } else {
          renderLoggedOut(container, data, loginText)
        }
      })
      .catch(function () {
        // On error, fall back to a simple login link
        container.innerHTML = ''
        renderLoggedOut(container, { login_url: '#' }, loginText)
      })
  }

  // =========================================================================
  // Render: Logged Out
  // =========================================================================

  /**
   * @param {HTMLElement} container
   * @param {Object} data
   * @param {string} loginText
   */
  function renderLoggedOut(container, data, loginText) {
    var link = document.createElement('a')
    link.href = data.login_url || '#'
    link.className = 'bp-login-button'
    link.innerHTML = ICONS.login + '<span>' + escapeHtml(loginText) + '</span>'
    container.appendChild(link)
  }

  // =========================================================================
  // Render: Logged In
  // =========================================================================

  /**
   * @param {HTMLElement} container
   * @param {Object} data
   */
  function renderLoggedIn(container, data) {
    // Avatar trigger button
    var trigger = document.createElement('button')
    trigger.type = 'button'
    trigger.className = 'bp-avatar-trigger'
    trigger.setAttribute('aria-expanded', 'false')
    trigger.setAttribute('aria-haspopup', 'true')
    trigger.setAttribute('aria-label', data.display_name || 'Account')

    var avatar = document.createElement('span')
    avatar.className = 'bp-avatar'
    avatar.textContent = data.initials || '?'
    trigger.appendChild(avatar)

    // Dropdown
    var dropdown = document.createElement('div')
    dropdown.className = 'bp-user-dropdown'
    dropdown.setAttribute('role', 'menu')
    dropdown.setAttribute('aria-hidden', 'true')

    // Header
    var header = document.createElement('div')
    header.className = 'bp-dropdown-header'

    var nameRow = document.createElement('div')
    nameRow.className = 'bp-name-row'

    var nameSpan = document.createElement('span')
    nameSpan.className = 'bp-user-name'
    nameSpan.textContent = data.display_name || ''
    nameRow.appendChild(nameSpan)

    header.appendChild(nameRow)

    var emailSpan = document.createElement('span')
    emailSpan.className = 'bp-user-email'
    emailSpan.textContent = data.email || ''
    header.appendChild(emailSpan)

    // Badges row (role + extra badges like Local)
    var headerDivider = document.createElement('hr')
    headerDivider.className = 'bp-header-divider'
    header.appendChild(headerDivider)

    var badgesRow = document.createElement('div')
    badgesRow.className = 'bp-badges-row'

    var badge = document.createElement('span')
    var badgeClass = ROLE_CLASSES[data.role] || 'bp-badge-default'
    badge.className = 'bp-badge ' + badgeClass
    badge.textContent = data.role_label || data.role || ''
    badgesRow.appendChild(badge)

    if (data.is_local) {
      var localBadge = document.createElement('span')
      localBadge.className = 'bp-badge bp-badge-local'
      localBadge.textContent = 'Local'
      badgesRow.appendChild(localBadge)
    }

    header.appendChild(badgesRow)

    dropdown.appendChild(header)

    dropdown.appendChild(createDivider())

    // Dashboard / Brand Platform link
    if (data.dashboard_url) {
      var dashItem = createMenuItem(
        ICONS.dashboard,
        data.dashboard_label || 'Dashboard',
        data.dashboard_url,
      )
      dashItem.setAttribute('target', '_blank')
      dashItem.setAttribute('rel', 'noopener')
      dropdown.appendChild(dashItem)

      dropdown.appendChild(createDivider())
    }

    // Change password link
    if (data.change_password_url) {
      var pwItem = createMenuItem(ICONS.lock, 'Passwort ändern', data.change_password_url)
      pwItem.setAttribute('target', '_blank')
      pwItem.setAttribute('rel', 'noopener')
      dropdown.appendChild(pwItem)
    }

    // 2FA link
    if (data.two_factor_url) {
      var tfaItem = createMenuItem(ICONS.twoFactor, '2FA', data.two_factor_url)
      tfaItem.setAttribute('target', '_blank')
      tfaItem.setAttribute('rel', 'noopener')
      dropdown.appendChild(tfaItem)
    }

    // Emergency access link
    if (data.emergency_url) {
      var emergencyItem = createMenuItem(ICONS.emergency, 'Notfallzugang', data.emergency_url)
      emergencyItem.setAttribute('target', '_blank')
      emergencyItem.setAttribute('rel', 'noopener')
      dropdown.appendChild(emergencyItem)
    }

    if (data.change_password_url || data.two_factor_url || data.emergency_url) {
      dropdown.appendChild(createDivider())
    }

    // Logout
    var logoutItem = createMenuItem(ICONS.logout, 'Logout', data.logout_url || '#')
    logoutItem.classList.add('bp-logout')
    dropdown.appendChild(logoutItem)

    // Assemble
    container.appendChild(trigger)
    container.appendChild(dropdown)

    // Interaction
    setupDropdownBehavior(trigger, dropdown)
  }

  // =========================================================================
  // Dropdown Behavior (toggle, close, keyboard, focus trap)
  // =========================================================================

  /**
   * @param {HTMLElement} trigger
   * @param {HTMLElement} dropdown
   */
  function setupDropdownBehavior(trigger, dropdown) {
    var isOpen = false

    function open() {
      isOpen = true
      trigger.setAttribute('aria-expanded', 'true')
      dropdown.setAttribute('aria-hidden', 'false')

      // Focus first menu item
      var firstItem = dropdown.querySelector('[role="menuitem"]')
      if (firstItem) firstItem.focus()
    }

    function close() {
      isOpen = false
      trigger.setAttribute('aria-expanded', 'false')
      dropdown.setAttribute('aria-hidden', 'true')
      trigger.focus()
    }

    function toggle() {
      if (isOpen) {
        close()
      } else {
        open()
      }
    }

    // Toggle on click
    trigger.addEventListener('click', function (e) {
      e.preventDefault()
      e.stopPropagation()
      toggle()
    })

    // Close on Escape
    dropdown.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        e.preventDefault()
        close()
        return
      }

      // Arrow key navigation
      var items = Array.from(dropdown.querySelectorAll('[role="menuitem"]'))
      if (!items.length) return

      var currentIndex = items.indexOf(document.activeElement)

      if (e.key === 'ArrowDown') {
        e.preventDefault()
        var nextIndex = currentIndex < items.length - 1 ? currentIndex + 1 : 0
        items[nextIndex].focus()
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        var prevIndex = currentIndex > 0 ? currentIndex - 1 : items.length - 1
        items[prevIndex].focus()
      } else if (e.key === 'Tab') {
        // Tab out closes the dropdown
        close()
      }
    })

    // Also handle Escape on trigger
    trigger.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen) {
        e.preventDefault()
        close()
      } else if (e.key === 'ArrowDown' && !isOpen) {
        e.preventDefault()
        open()
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        toggle()
      }
    })

    // Close on click outside
    document.addEventListener('click', function (e) {
      if (isOpen && !trigger.contains(e.target) && !dropdown.contains(e.target)) {
        close()
      }
    })
  }

  // =========================================================================
  // Helpers
  // =========================================================================

  /**
   * Create a dropdown menu item link.
   *
   * @param {string} iconHtml SVG icon string.
   * @param {string} label    Text label.
   * @param {string} href     URL.
   * @return {HTMLElement}
   */
  function createMenuItem(iconHtml, label, href) {
    var a = document.createElement('a')
    a.href = href
    a.className = 'bp-dropdown-item'
    a.setAttribute('role', 'menuitem')
    a.innerHTML = iconHtml + '<span>' + escapeHtml(label) + '</span>'
    return a
  }

  /**
   * Create a dropdown divider.
   *
   * @return {HTMLElement}
   */
  function createDivider() {
    var div = document.createElement('div')
    div.className = 'bp-dropdown-divider'
    div.setAttribute('role', 'separator')
    return div
  }

  /**
   * Escape HTML to prevent XSS.
   *
   * @param {string} str
   * @return {string}
   */
  function escapeHtml(str) {
    var div = document.createElement('div')
    div.appendChild(document.createTextNode(str))
    return div.innerHTML
  }
})()
