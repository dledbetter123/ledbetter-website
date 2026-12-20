/* Light / dark switch for the whole site. White is the default whatever the device's own setting; the choice is kept
   in localStorage. Loaded in <head> (not deferred) so a dark page never flashes white first. Any element with
   data-theme-toggle flips it; its two labels (.t-dark, .t-light) are shown by CSS, so buttons that React renders later
   need no wiring. The pages also carry <meta name="color-scheme" content="light dark"> and <meta name="darkreader-lock">
   (the site has its own dark theme), so dark-mode extensions such as Dark Reader and Noir leave the white theme white
   instead of repainting it grey; the CSS pins color-scheme to light unless the switch is on. */
(function () {
  var KEY = "ld-theme", root = document.documentElement;
  function apply(t) {
    if (t === "dark") root.setAttribute("data-theme", "dark"); else root.removeAttribute("data-theme");
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute("content", t === "dark" ? "#000000" : "#FFFFFF");
  }
  var saved = null; try { saved = localStorage.getItem(KEY); } catch (e) {}
  apply(saved === "dark" ? "dark" : "light");
  document.addEventListener("DOMContentLoaded", function () { apply(root.getAttribute("data-theme") === "dark" ? "dark" : "light"); });
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-theme-toggle]"); if (!b) return;
    e.preventDefault();
    var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    apply(next); try { localStorage.setItem(KEY, next); } catch (er) {}
  });
})();
