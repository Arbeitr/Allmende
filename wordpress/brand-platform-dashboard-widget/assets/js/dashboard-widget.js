/**
 * Brand Platform Dashboard Widget – client-side behaviour.
 *
 * Handles:
 *  - AJAX refresh (re-fetch health data without full page reload)
 *  - Section visibility toggle persistence via user meta
 */
;(function ($) {
  'use strict'

  var cfg = window.bpDashboardWidget || {}

  // ── Refresh button ───────────────────────────────────────────────────

  $(document).on('click', '#bp-dashboard-refresh', function (e) {
    e.preventDefault()

    var $btn = $(this)
    var $spinner = $btn.siblings('.bp-refresh-spinner')
    var $inner = $('#bp-dashboard-widget-inner')

    if ($btn.prop('disabled')) {
      return
    }

    $btn.prop('disabled', true).addClass('bp-refreshing')
    $spinner.addClass('is-active')

    $.post(cfg.ajaxUrl, {
      action: 'bp_dashboard_refresh',
      nonce: cfg.refreshNonce,
    })
      .done(function (res) {
        if (res.success && res.data && res.data.html) {
          $inner.html(res.data.html)
        } else {
          showRefreshError()
        }
      })
      .fail(function () {
        showRefreshError()
      })
      .always(function () {
        $btn.prop('disabled', false).removeClass('bp-refreshing')
        $spinner.removeClass('is-active')
      })

    function showRefreshError() {
      var msg = cfg.i18n ? cfg.i18n.refreshError : 'Refresh failed.'
      $inner.prepend(
        '<div class="notice notice-error inline" style="margin:0 0 12px"><p>' +
          $('<span/>').text(msg).html() +
          '</p></div>',
      )
    }
  })
})(jQuery)
