/* ==========================================================================
   WorldCup Bites — client-side logic
   Cart (localStorage), category filters, mobile nav, toast notifications.
   Prices are handled in whole US dollars/cents as numbers and formatted as $.
   ========================================================================== */

(function () {
  "use strict";

  var STORAGE_KEY = "wcb_cart_v1";

  /* ---------- Cart state ---------- */
  function loadCart() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    } catch (e) {
      return {};
    }
  }

  function saveCart(cart) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
  }

  var cart = loadCart();

  function money(value) {
    return "$" + value.toFixed(2);
  }

  function cartCount() {
    return Object.keys(cart).reduce(function (sum, id) {
      return sum + cart[id].qty;
    }, 0);
  }

  function cartTotal() {
    return Object.keys(cart).reduce(function (sum, id) {
      return sum + cart[id].qty * cart[id].price;
    }, 0);
  }

  /* ---------- DOM helpers ---------- */
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $all(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

  /* ---------- Toast ---------- */
  var toastEl;
  var toastTimer;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "toast";
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove("show");
    }, 2200);
  }

  /* ---------- Render cart badge ---------- */
  function renderBadge() {
    var count = cartCount();
    $all(".cart-count").forEach(function (el) {
      el.textContent = count;
      el.style.display = count > 0 ? "inline-grid" : "none";
    });
  }

  /* ---------- Render cart drawer ---------- */
  function renderDrawer() {
    var body = $("#cartBody");
    var footTotal = $("#cartTotal");
    if (!body) return;

    var ids = Object.keys(cart);
    if (ids.length === 0) {
      body.innerHTML =
        '<div class="cart-empty"><div class="e">🛒</div>' +
        "<p>Корзина пуста.<br>Добавьте еду, напитки или билеты!</p></div>";
      if (footTotal) footTotal.textContent = money(0);
      return;
    }

    body.innerHTML = ids.map(function (id) {
      var item = cart[id];
      return (
        '<div class="cart-item" data-id="' + id + '">' +
          '<div class="ci-emoji">' + (item.emoji || "🍽️") + "</div>" +
          '<div class="ci-info">' +
            "<h4>" + item.name + "</h4>" +
            '<div class="ci-price">' + money(item.price) + " × " + item.qty + " = <b>" + money(item.price * item.qty) + "</b></div>" +
          "</div>" +
          '<div class="qty">' +
            '<button data-act="dec" aria-label="Меньше">−</button>' +
            '<span class="n">' + item.qty + "</span>" +
            '<button data-act="inc" aria-label="Больше">+</button>' +
          "</div>" +
          '<button class="ci-remove" data-act="rm" aria-label="Удалить">✕</button>' +
        "</div>"
      );
    }).join("");

    if (footTotal) footTotal.textContent = money(cartTotal());
  }

  function refresh() {
    renderBadge();
    renderDrawer();
  }

  /* ---------- Cart operations ---------- */
  function addToCart(product) {
    if (cart[product.id]) {
      cart[product.id].qty += 1;
    } else {
      cart[product.id] = {
        name: product.name,
        price: product.price,
        emoji: product.emoji,
        qty: 1
      };
    }
    saveCart(cart);
    refresh();
    toast(product.name + " — добавлено в корзину");
  }

  function changeQty(id, delta) {
    if (!cart[id]) return;
    cart[id].qty += delta;
    if (cart[id].qty <= 0) delete cart[id];
    saveCart(cart);
    refresh();
  }

  function removeItem(id) {
    delete cart[id];
    saveCart(cart);
    refresh();
  }

  /* ---------- Drawer open/close ---------- */
  function openDrawer() {
    var d = $("#cartDrawer"), o = $("#drawerOverlay");
    if (d) d.classList.add("open");
    if (o) o.classList.add("open");
  }
  function closeDrawer() {
    var d = $("#cartDrawer"), o = $("#drawerOverlay");
    if (d) d.classList.remove("open");
    if (o) o.classList.remove("open");
  }

  /* ---------- Wire up on load ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    refresh();

    /* Add-to-cart buttons (data attributes carry product info) */
    $all("[data-add]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        addToCart({
          id: btn.getAttribute("data-id"),
          name: btn.getAttribute("data-name"),
          price: parseFloat(btn.getAttribute("data-price")),
          emoji: btn.getAttribute("data-emoji")
        });
      });
    });

    /* Drawer controls */
    $all("[data-open-cart]").forEach(function (b) {
      b.addEventListener("click", openDrawer);
    });
    var closeBtn = $("#drawerClose");
    if (closeBtn) closeBtn.addEventListener("click", closeDrawer);
    var overlay = $("#drawerOverlay");
    if (overlay) overlay.addEventListener("click", closeDrawer);

    /* Delegated qty / remove inside drawer */
    var body = $("#cartBody");
    if (body) {
      body.addEventListener("click", function (e) {
        var actBtn = e.target.closest("[data-act]");
        if (!actBtn) return;
        var row = e.target.closest(".cart-item");
        if (!row) return;
        var id = row.getAttribute("data-id");
        var act = actBtn.getAttribute("data-act");
        if (act === "inc") changeQty(id, 1);
        else if (act === "dec") changeQty(id, -1);
        else if (act === "rm") removeItem(id);
      });
    }

    /* Checkout */
    var checkout = $("#checkoutBtn");
    if (checkout) {
      checkout.addEventListener("click", function () {
        if (cartCount() === 0) {
          toast("Корзина пуста");
          return;
        }
        toast("Спасибо! Заказ на " + money(cartTotal()) + " оформлен 🎉");
        cart = {};
        saveCart(cart);
        refresh();
        closeDrawer();
      });
    }

    /* Category filters */
    var chips = $all(".filter-chip");
    if (chips.length) {
      chips.forEach(function (chip) {
        chip.addEventListener("click", function () {
          chips.forEach(function (c) { c.classList.remove("active"); });
          chip.classList.add("active");
          var cat = chip.getAttribute("data-filter");
          $all(".product-grid .card").forEach(function (card) {
            var match = cat === "all" || card.getAttribute("data-cat") === cat;
            card.style.display = match ? "flex" : "none";
          });
        });
      });
    }

    /* Mobile nav toggle */
    var navToggle = $(".nav-toggle");
    var navLinks = $(".nav-links");
    if (navToggle && navLinks) {
      navToggle.addEventListener("click", function () {
        navLinks.classList.toggle("open");
      });
    }

    /* Contact form (demo only) */
    var contactForm = $("#contactForm");
    if (contactForm) {
      contactForm.addEventListener("submit", function (e) {
        e.preventDefault();
        contactForm.reset();
        toast("Сообщение отправлено! Мы свяжемся с вами.");
      });
    }
  });
})();
