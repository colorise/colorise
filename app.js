// 동작: 아티스트 선택 -> 곡 목록 -> 유튜브 재생
(() => {
  const A = window.ARTISTS, $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const thumb = id => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
  const cover = a => (a.songs.find(s => s.id) || {}).id;
  let cur = null, playing = null, player = null, ready = false, pending = null;

  function artists(filter = "") {
    const box = $("artists"); box.textContent = ""; let letter = "";
    const order = A.map((a, i) => [a, i]);
    if (box.dataset.groups) order.sort(([x], [y]) => x.name.replace(/^The /, "").localeCompare(y.name.replace(/^The /, ""), "ko"));
    order.forEach(([a, i]) => {
      if (filter && !(a.name + a.songs.map(s => s.title).join(" ")).toLowerCase().includes(filter.toLowerCase())) return;
      const c = a.name.replace(/^The /, "")[0].toUpperCase();
      const group = /[가-힣]/.test(c) ? "가나다" : c;
      if (box.dataset.groups && group !== letter) box.append(el("h3", "group", letter = group));
      const b = el("button", "artist" + (i === cur ? " on" : "")); b.dataset.i = i; b.style.setProperty("--i", i);
      if (box.dataset.art && cover(a)) { const img = el("img"); img.loading = "lazy"; img.alt = ""; img.src = thumb(cover(a)); b.append(img); }
      b.append(el("span", "name", a.name), el("span", "count", a.songs.length));
      b.onclick = () => select(i);
      box.append(b);
    });
  }
  function select(i) {
    cur = i; const a = A[i];
    document.body.classList.add("picked");
    document.querySelectorAll(".artist").forEach(b => b.classList.toggle("on", +b.dataset.i === i));
    $("artistName").textContent = a.name;
    const box = $("songs"); box.textContent = ""; box.scrollTop = 0;
    a.songs.forEach((s, n) => {
      const b = el("button", "song" + (s === playing ? " on" : "")); b.disabled = !s.id;
      b.append(el("span", "no", String(n + 1).padStart(2, "0")));
      if (box.dataset.art && s.id) { const img = el("img"); img.loading = "lazy"; img.alt = ""; img.src = thumb(s.id); b.append(img); }
      b.append(el("span", "title", s.title));
      b.append(el("span", "tag", !s.id ? "영상 없음" : s.official ? "" : "비공식"));
      b.onclick = () => play(s, a, b);
      box.append(b);
    });
  }
  function play(s, a, button) {
    button.scrollIntoView({ block: "nearest" });
    playing = s;
    document.querySelectorAll(".song").forEach(x => x.classList.toggle("on", x === button));
    document.body.classList.add("playing");
    $("nowTitle").textContent = s.title; $("nowArtist").textContent = a.name;
    $("ytm").href = "https://music.youtube.com/watch?v=" + s.id; $("ytm").hidden = false;
    $("note").textContent = "";
    if (ready) player.loadVideoById(s.id); else { pending = s.id; if (!player) create(); }
  }
  function next() {
    const list = [...document.querySelectorAll(".song:not(:disabled)")];
    const i = list.findIndex(x => x.classList.contains("on"));
    if (i >= 0 && list[i + 1]) list[i + 1].click();
  }
  function create() {
    if (!window.YT || !window.YT.Player) return;
    player = new YT.Player("video", {
      width: "100%", height: "100%", playerVars: { autoplay: 1, rel: 0, playsinline: 1 },
      events: {
        onReady: () => { ready = true; if (pending) player.loadVideoById(pending); },
        onStateChange: e => { document.body.classList.toggle("spinning", e.data === 1); if (e.data === 0) next(); },
        onError: () => { $("note").textContent = "이 영상은 외부 재생이 막혀 있어요. YouTube Music 링크로 들어주세요."; }
      }
    });
  }
  window.onYouTubeIframeAPIReady = () => { if (pending) create(); };
  const s = document.createElement("script"); s.src = "https://www.youtube.com/iframe_api"; document.head.append(s);

  $("q").oninput = e => artists(e.target.value);
  artists();
  select(Math.max(0, A.findIndex(a => a.name === "Queen")));
  window.app = {
    refresh(name) {
      $("q").value = ""; artists();
      const i = name ? A.findIndex(a => a.name === name) : cur;
      select(i);
      if (name) document.querySelector(".artist.on")?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  };
})();
