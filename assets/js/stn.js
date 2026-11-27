/* Stage Tuning Nashville. Vanilla, no dependencies, no build step.
   Everything degrades: with JavaScript off the site still reads and the
   forms still submit to wherever the action points. */

(function () {
  "use strict";

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  };

  /* ---------------------------------------------------- sticky header state */

  var head = $("[data-head]");
  if (head) {
    var onScroll = function () {
      head.classList.toggle("is-stuck", window.scrollY > 24);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* ------------------------------------------------------------ mobile menu */

  var burger = $("[data-burger]");
  var nav = $(".nav");
  if (burger && nav) {
    burger.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      burger.setAttribute("aria-expanded", open ? "true" : "false");
      document.body.style.overflow = open ? "hidden" : "";
    });

    // On touch widths the top level link opens its panel on the first tap.
    $$(".nav__item--has-panel > .nav__link").forEach(function (link) {
      link.addEventListener("click", function (e) {
        if (!nav.classList.contains("is-open")) return;
        var item = link.parentNode;
        if (!item.classList.contains("is-expanded")) {
          e.preventDefault();
          $$(".nav__item.is-expanded").forEach(function (other) {
            if (other !== item) other.classList.remove("is-expanded");
          });
          item.classList.add("is-expanded");
          link.setAttribute("aria-expanded", "true");
        }
      });
    });

    window.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) burger.click();
    });
  }

  /* --------------------------------------------------------- vehicle picker */

  $$("[data-picker]").forEach(function (form) {
    var raw = form.getAttribute("data-vehicles") || "";
    var rows = raw.split(";").filter(Boolean).map(function (r) {
      var p = r.split("|");
      return { make: p[0], slug: p[1], label: p[2], url: p[3] };
    });

    var makeSel = $("[data-picker-make]", form);
    var modelSel = $("[data-picker-model]", form);
    var go = $("[data-picker-go]", form);
    if (!makeSel || !modelSel || !go) return;

    makeSel.addEventListener("change", function () {
      var list = rows.filter(function (r) { return r.make === makeSel.value; });
      modelSel.innerHTML = '<option value="">Choose a model</option>';
      list.forEach(function (r) {
        var o = document.createElement("option");
        o.value = r.url;
        o.textContent = r.label;
        modelSel.appendChild(o);
      });
      modelSel.disabled = list.length === 0;
      go.disabled = true;
    });

    modelSel.addEventListener("change", function () {
      go.disabled = !modelSel.value;
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (modelSel.value) window.location.href = modelSel.value;
    });
  });

  /* ---------------------------------------------------------------- gallery */

  var box = null;
  function lightbox(src) {
    if (!box) {
      box = document.createElement("div");
      box.className = "lightbox";
      box.innerHTML = '<img alt="">';
      box.addEventListener("click", function () { close(); });
      document.body.appendChild(box);
      window.addEventListener("keydown", function (e) {
        if (e.key === "Escape") close();
      });
    }
    $("img", box).src = src;
    box.classList.add("is-open");
    document.body.style.overflow = "hidden";
  }
  function close() {
    if (box) box.classList.remove("is-open");
    document.body.style.overflow = "";
  }

  $$("[data-gallery] .gal__i").forEach(function (btn) {
    btn.addEventListener("click", function () {
      lightbox(btn.getAttribute("data-full"));
    });
  });

  /* ------------------------------------------------------------------ forms */

  $$("[data-form]").forEach(function (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var bad = false;

      $$("input[required], select[required]", form).forEach(function (input) {
        var field = input.closest(".field");
        var old = $(".field__err", field);
        if (old) old.remove();
        field.classList.remove("has-error");
        if (!input.value.trim()) {
          field.classList.add("has-error");
          var msg = document.createElement("span");
          msg.className = "field__err";
          msg.textContent = "This one is needed";
          field.appendChild(msg);
          if (!bad) input.focus();
          bad = true;
        }
      });

      if (bad) return;

      var ok = document.createElement("p");
      ok.className = "form__ok";
      ok.textContent =
        "Demo form, nothing was sent. On the live site this posts to the shop inbox " +
        "and to the CRM, and you get a confirmation by text.";
      form.innerHTML = "";
      form.appendChild(ok);
    });
  });

  /* ----------------------------------------------------------- reveal on scroll */

  var targets = $$(".sec > .shell > *, .hero__card, .barow, .stable-wrap, .dyno-wrap, .mapwrap__map");
  if ("IntersectionObserver" in window && targets.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.04 });

    targets.forEach(function (el) {
      el.setAttribute("data-reveal", "");
      io.observe(el);
    });
  }
})();

/* Open or closed, worked out in the shop's own timezone rather than the
   visitor's. A shop that can tell you it is open right now feels like a place
   with people in it. */
(function () {
  "use strict";
  var NODES = Array.prototype.slice.call(document.querySelectorAll("[data-open]"));
  if (!NODES.length) return;
  var DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  function fmt(h) {
    var hr = Math.floor(h), m = Math.round((h - hr) * 60);
    var ap = hr >= 12 ? "pm" : "am";
    var h12 = hr % 12 === 0 ? 12 : hr % 12;
    return h12 + (m ? ":" + (m < 10 ? "0" + m : m) : "") + " " + ap;
  }

  function nowIn(tz) {
    try {
      var parts = {};
      new Intl.DateTimeFormat("en-US", {
        timeZone: tz, hour12: false, weekday: "short", hour: "2-digit", minute: "2-digit",
      }).formatToParts(new Date()).forEach(function (p) { parts[p.type] = p.value; });
      var map = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
      var h = parseInt(parts.hour, 10);
      return { d: map[parts.weekday], h: (h === 24 ? 0 : h) + parseInt(parts.minute, 10) / 60 };
    } catch (e) {
      var d = new Date();
      return { d: d.getDay(), h: d.getHours() + d.getMinutes() / 60 };
    }
  }

  function paint(el) {
    var sched;
    try { sched = JSON.parse(el.getAttribute("data-schedule") || "{}"); } catch (e) { return; }
    var t = nowIn(el.getAttribute("data-tz") || "America/Chicago");
    var today = sched[String(t.d)];
    var out = el.querySelector("[data-open-text]");
    el.classList.remove("is-open", "is-closed");

    if (today && t.h >= today[0] && t.h < today[1]) {
      el.classList.add("is-open");
      if (out) out.textContent = "Open until " + fmt(today[1]);
      return;
    }
    el.classList.add("is-closed");
    if (!out) return;
    if (today && t.h < today[0]) { out.textContent = "Opens at " + fmt(today[0]); return; }
    for (var i = 1; i <= 7; i++) {
      var k = (t.d + i) % 7, next = sched[String(k)];
      if (next) {
        out.textContent = (i === 1 ? "Opens tomorrow " : "Opens " + DAY[k] + " ") + fmt(next[0]);
        return;
      }
    }
    out.textContent = "Closed";
  }

  NODES.forEach(paint);
  setInterval(function () { NODES.forEach(paint); }, 60000);
})();
