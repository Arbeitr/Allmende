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
      '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12.5 21h-7.5a2 2 0 0 1-2-2v-14a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v7.5"/><path d="M16 3v4"/><path d="M8 3v4"/><path d="M3 11h18"/><path d="M18 18m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0"/><path d="M20.2 20.2l1.8 1.8"/></svg>',
    logout:
      '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 8v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2v-2"/><path d="M9 12h12l-3-3"/><path d="M18 15l3-3"/></svg>',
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
    header.innerHTML =
      '<span class="bp-user-name">' +
      escapeHtml(data.display_name || '') +
      '</span>' +
      '<span class="bp-user-email">' +
      escapeHtml(data.email || '') +
      '</span>'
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

    // Role badge
    var roleDisplay = document.createElement('div')
    roleDisplay.className = 'bp-dropdown-item bp-role-display'
    roleDisplay.setAttribute('role', 'none')

    var badge = document.createElement('span')
    var badgeClass = ROLE_CLASSES[data.role] || 'bp-badge-default'
    badge.className = 'bp-badge ' + badgeClass
    badge.textContent = data.role_label || data.role || ''
    roleDisplay.appendChild(badge)
    dropdown.appendChild(roleDisplay)

    dropdown.appendChild(createDivider())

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
