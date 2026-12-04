(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var input = $("file"), drop = $("drop"), quality = $("quality"), qout = $("qout"),
      format = $("format"), maxw = $("maxw"), list = $("results"), msg = $("msg");
  var files = [], urls = [], runId = 0;
  var EXT = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" };

  function size(n) {
    if (n < 1024) return n + " o";
    if (n < 1048576) return (n / 1024).toFixed(1).replace(".", ",") + " Ko";
    return (n / 1048576).toFixed(2).replace(".", ",") + " Mo";
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function load(file) {
    if (window.createImageBitmap) {
      return createImageBitmap(file, { imageOrientation: "from-image" }).catch(function () { return viaImg(file); });
    }
    return viaImg(file);
  }
  function viaImg(file) {
    return new Promise(function (ok, ko) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { URL.revokeObjectURL(u); ok(im); };
      im.onerror = function () { URL.revokeObjectURL(u); ko(new Error("lecture")); };
      im.src = u;
    });
  }
  function toBlob(canvas, type, q) {
    return new Promise(function (ok) { canvas.toBlob(ok, type, q); });
  }
  async function compress(file) {
    var img = await load(file);
    var w = img.width, h = img.height, max = +maxw.value;
    if (max && w > max) { h = Math.round(h * max / w); w = max; }
    var c = document.createElement("canvas");
    c.width = w; c.height = h;
    var ctx = c.getContext("2d");
    if (format.value === "image/jpeg") { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); }
    ctx.drawImage(img, 0, 0, w, h);
    if (img.close) img.close();
    var blob = await toBlob(c, format.value, quality.value / 100);
    if (!blob) throw new Error("format");
    return blob;
  }
  function row(file) {
    var li = el("li", "item");
    li.appendChild(el("strong", "", file.name));
    var info = el("span", "info", "Compression…");
    li.appendChild(info);
    list.appendChild(li);
    return { li: li, info: info };
  }
  async function run() {
    var id = ++runId;
    urls.forEach(URL.revokeObjectURL); urls = [];
    list.textContent = ""; msg.textContent = "";
    if (!files.length) return;
    var before = 0, after = 0;
    for (var i = 0; i < files.length; i++) {
      var f = files[i], r = row(f);
      try {
        var blob = await compress(f);
        if (id !== runId) return;
        var url = URL.createObjectURL(blob); urls.push(url);
        var gain = Math.round((1 - blob.size / f.size) * 100);
        before += f.size; after += blob.size;
        r.info.textContent = size(f.size) + " → " + size(blob.size) + (gain > 0 ? " (−" + gain + " %)" : " (aucun gain)");
        var a = el("a", "btn small", "Télécharger");
        a.href = url;
        a.download = f.name.replace(/\.[^.]+$/, "") + "-compresse." + EXT[format.value];
        r.li.appendChild(a);
      } catch (e) {
        r.info.textContent = "Impossible de lire cette image (format non pris en charge).";
      }
    }
    if (id === runId && before) {
      msg.textContent = "Total : " + size(before) + " → " + size(after) + " (−" + Math.max(0, Math.round((1 - after / before) * 100)) + " %)";
    }
  }
  function add(fl) {
    files = Array.prototype.filter.call(fl, function (f) { return /^image\//.test(f.type); });
    if (!files.length) { list.textContent = ""; msg.textContent = "Choisissez un fichier image."; return; }
    run();
  }
  input.addEventListener("change", function () { add(input.files); });
  [quality, format, maxw].forEach(function (e) { e.addEventListener("change", run); });
  quality.addEventListener("input", function () { qout.textContent = quality.value; });
  ["dragenter", "dragover"].forEach(function (t) {
    drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.add("over"); });
  });
  ["dragleave", "drop"].forEach(function (t) {
    drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.remove("over"); });
  });
  drop.addEventListener("drop", function (e) { add(e.dataTransfer.files); });
})();
