"use strict";
// 由電視 App 以 postMessage 控制；只接受上層視窗的訊息，不儲存任何資料。
(function () {
  var player = null, ready = false, want = null, top_ = window.parent;
  if (top_ === window) { document.getElementById("about").hidden = false; document.getElementById("p").hidden = true; return; }
  function send(o) { o.sr = 1; top_.postMessage(o, "*"); }          // 電視 App 的來源是本機檔案，沒有可指定的網域
  var ERR = { 2: "影片編號不正確", 5: "這部影片無法在電視播放", 100: "影片不存在或已設為私人", 101: "作者不開放嵌入播放", 150: "作者不開放嵌入播放", 153: "YouTube 無法辨識播放來源" };
  function state(s) {
    var d = player.getVideoData ? player.getVideoData() : {};
    send({ type: "state", state: s, id: d.video_id, title: d.title });
  }
  window.onYouTubeIframeAPIReady = function () {
    player = new YT.Player("p", { width: "100%", height: "100%", playerVars: { playsinline: 1, rel: 0, fs: 0, disablekb: 1, origin: location.origin },
      events: { onReady: function () { ready = true; send({ type: "ready" }); if (want) load(want); },
        onStateChange: function (e) { state(e.data); }, onError: function (e) { send({ type: "error", text: ERR[e.data] || "播放失敗（" + e.data + "）" }); },
        onAutoplayBlocked: function () { send({ type: "error", text: "電視擋下自動播放，請再按一次播放" }); } } });
  };
  function load(m) {
    if (!ready) { want = m; return; }
    want = null;
    if (m.list) player.loadPlaylist({ listType: "playlist", list: m.list }); else player.loadVideoById(m.id);
  }
  function search(m) {
    var u = "https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&safeSearch=moderate&maxResults=8&regionCode=TW&relevanceLanguage=zh-Hant&q=" + encodeURIComponent(m.q) + "&key=" + encodeURIComponent(m.key);
    fetch(u).then(function (r) { return r.json(); }).then(function (d) {
      if (d.error) { var w = (d.error.errors && d.error.errors[0] || {}).reason; send({ type: "results", error: /quota|rate/i.test(w || "") ? "今天的搜尋次數用完了" : "搜尋失敗：" + String(d.error.message || "").replace(/<[^>]+>/g, "").slice(0, 120) }); return; }
      var t = document.createElement("textarea"), txt = function (s) { t.innerHTML = s; return t.value; };
      send({ type: "results", items: (d.items || []).map(function (x) { return { id: x.id.videoId, title: txt(x.snippet.title), ch: txt(x.snippet.channelTitle), img: (x.snippet.thumbnails.medium || x.snippet.thumbnails.default).url }; }) });
    }).catch(function () { send({ type: "results", error: "搜尋失敗，請檢查網路" }); });
  }
  window.addEventListener("message", function (e) {
    if (e.source !== top_ || !e.data || !e.data.sr) return;
    var m = e.data;
    if (m.cmd === "load") load(m); else if (m.cmd === "search") search(m);
    else if (!ready) return;
    else if (m.cmd === "rate") player.setPlaybackRate(m.rate);
    else if (m.cmd === "play") player.playVideo(); else if (m.cmd === "pause") player.pauseVideo();
    else if (m.cmd === "next") player.nextVideo(); else if (m.cmd === "prev") player.previousVideo();
  });
  document.addEventListener("keydown", function (e) { send({ type: "key", code: e.keyCode }); e.preventDefault(); });
  var s = document.createElement("script"); s.src = "https://www.youtube.com/iframe_api";
  s.onerror = function () { send({ type: "error", text: "無法載入 YouTube" }); }; document.head.appendChild(s);
  send({ type: "hello" });
})();
