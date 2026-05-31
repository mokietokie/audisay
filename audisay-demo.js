/* ============================================================
   Audisay — landing interactions
   1) scroll reveal   2) embedded order demo state machine
   ============================================================ */
(function () {
  "use strict";

  /* ---------- scroll reveal ---------- */
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    });
  }, { threshold: 0.14, rootMargin: "0px 0px -8% 0px" });
  document.querySelectorAll(".reveal").forEach(function (el) { io.observe(el); });

  /* ---------- demo data ---------- */
  function freshOrder() {
    return [
      { id: "kimchi", name: "김치찌개", price: 9000, qty: 2, opts: ["덜 맵게"] },
      { id: "egg",    name: "계란말이", price: 8000, qty: 1, opts: [] },
      { id: "cola",   name: "콜라",     price: 2000, qty: 2, opts: ["차갑게"] }
    ];
  }

  var TRANSCRIPT = "김치찌개 두 개랑 계란말이 하나, 콜라 두 개 주세요. 김치찌개는 덜 맵게요";

  var order = freshOrder();
  var timers = [];
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }
  function later(fn, ms) { var t = setTimeout(fn, ms); timers.push(t); return t; }

  /* ---------- element refs ---------- */
  var screens = {};
  document.querySelectorAll("[data-screen]").forEach(function (el) {
    screens[el.getAttribute("data-screen")] = el;
  });
  var dsteps = {};
  document.querySelectorAll("[data-stepkey]").forEach(function (el) {
    dsteps[el.getAttribute("data-stepkey")] = el;
  });

  var elPartial  = document.getElementById("partial");
  var elOrder    = document.getElementById("orderList");
  var elTotal    = document.getElementById("totalVal");
  var elInvTotal = document.getElementById("invTotal");
  var elInvNo    = document.getElementById("invNo");

  var STEPMAP = {
    start: null, listening: "say", processing: "hear",
    confirm: "check", done: "done"
  };
  var STEPORDER = ["say", "hear", "check", "done"];

  function won(n) { return n.toLocaleString("ko-KR") + "원"; }

  function showScreen(name) {
    Object.keys(screens).forEach(function (k) {
      screens[k].classList.toggle("is-on", k === name);
    });
    var active = STEPMAP[name];
    var activeIdx = STEPORDER.indexOf(active);
    STEPORDER.forEach(function (k, i) {
      var el = dsteps[k]; if (!el) return;
      el.classList.toggle("is-active", k === active);
      el.classList.toggle("is-done", activeIdx > -1 && i < activeIdx);
    });
  }

  /* ---------- transcript typing ---------- */
  function typeTranscript(done) {
    var i = 0;
    elPartial.innerHTML = '<span class="caret"></span>';
    function tick() {
      i++;
      var shown = TRANSCRIPT.slice(0, i);
      elPartial.innerHTML = "“" + shown + "”<span class=\"caret\"></span>";
      if (i < TRANSCRIPT.length) {
        var ch = TRANSCRIPT.charAt(i - 1);
        var d = (ch === "," || ch === ".") ? 220 : (28 + Math.random() * 48);
        later(tick, d);
      } else {
        later(done, 700);
      }
    }
    later(tick, 350);
  }

  /* ---------- confirm order rendering ---------- */
  function total() {
    return order.reduce(function (s, it) { return s + it.price * it.qty; }, 0);
  }
  function renderTotals() {
    var t = won(total());
    if (elTotal) elTotal.textContent = t;
    if (elInvTotal) elInvTotal.textContent = t;
  }
  function renderOrder() {
    elOrder.innerHTML = "";
    if (!order.length) {
      elOrder.innerHTML = '<p style="font:var(--w-body2);color:var(--w-label-assistive);text-align:center;padding:24px 0">메뉴가 비었어요. 다시 말해 주세요.</p>';
      renderTotals(); return;
    }
    order.forEach(function (it, idx) {
      var row = document.createElement("div");
      row.className = "oitem";
      var opts = it.opts.map(function (o) { return "<span>" + o + "</span>"; }).join("");
      row.innerHTML =
        '<div class="oitem__main">' +
          '<div class="oitem__name">' + it.name + "</div>" +
          (opts ? '<div class="oitem__opt">' + opts + "</div>" : "") +
          '<div class="oitem__price">' + won(it.price) + "</div>" +
        "</div>" +
        '<div class="qty">' +
          '<button data-act="dec" data-i="' + idx + '" aria-label="수량 줄이기">−</button>' +
          "<span>" + it.qty + "</span>" +
          '<button data-act="inc" data-i="' + idx + '" aria-label="수량 늘리기">+</button>' +
        "</div>" +
        '<button class="oitem__rm" data-act="rm" data-i="' + idx + '" aria-label="삭제">' +
          '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>' +
        "</button>";
      elOrder.appendChild(row);
    });
    renderTotals();
  }

  elOrder.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-act]");
    if (!btn) return;
    var i = parseInt(btn.getAttribute("data-i"), 10);
    var act = btn.getAttribute("data-act");
    if (!order[i]) return;
    if (act === "inc") order[i].qty++;
    else if (act === "dec") { order[i].qty--; if (order[i].qty <= 0) order.splice(i, 1); }
    else if (act === "rm") order.splice(i, 1);
    renderOrder();
  });

  /* ---------- flow ---------- */
  function goStart() {
    clearTimers();
    order = freshOrder();
    showScreen("start");
  }
  function goListening() {
    clearTimers();
    showScreen("listening");
    typeTranscript(goProcessing);
  }
  function goProcessing() {
    clearTimers();
    showScreen("processing");
    later(goConfirm, 1400);
  }
  function goConfirm() {
    clearTimers();
    renderOrder();
    showScreen("confirm");
  }
  function goDone() {
    clearTimers();
    renderTotals();
    var n = 2800 + Math.floor(Math.random() * 199);
    if (elInvNo) elInvNo.textContent = "#A-" + n;
    showScreen("done");
  }

  /* ---------- wire buttons ---------- */
  function on(id, fn) { var el = document.getElementById(id); if (el) el.addEventListener("click", fn); }
  on("talkBtn", goListening);
  on("stopBtn", goProcessing);
  on("submitBtn", goDone);
  on("redoBtn", goListening);
  on("againBtn", function () { order = freshOrder(); goListening(); });
  on("homeBtn", goStart);
  on("demoReset", goStart);

  showScreen("start");
})();
