// 질문 로그인 + 노래 추가 (GitHub 저장소의 data.js에 저장)
(() => {
  const QUESTIONS = [
    {
      "q": "내가 제일 좋아하는 밴드는?",
      "h": "b1680d136360526cda1fc70d142367835200baef68be2fd491085c079f52dbc3"
    },
    {
      "q": "나의 젠존제 캐릭터 게시대 첫 번째 캐릭터는?",
      "h": "dfcb19524e6a20cf079a156f74e4e44d4bf8061ec583db133b313438491dba99"
    },
    {
      "q": "최근에 태영이와 대방어를 먹은 횟집 이름은?",
      "h": "b6cf579ec2e6d86c2a1916c6cf1507a1d3dc78c2c159f9ae1100b68b6eac069c"
    },
    {
      "q": "군대 시절 가장 친했던 선임 이름은?",
      "h": "f7344794f0b86259ca36d8bc5fae0df7f9c4032162facac1da4f112e57b38550"
    },
    {
      "q": "자취 시절 자주 들었던 비틀즈 노래는?",
      "h": "55991b115ba8bbca9fcdd431f39ba878a83dab98c1098d64c8bbcef09df38093"
    }
  ];
  const SALT = "colorise-mysongs";
  const API = "https://api.github.com/repos/colorise/colorise/contents/data.js";
  const $ = id => document.getElementById(id);
  const A = window.ARTISTS;
  const key = s => s.toLowerCase().replace(/\s+/g, "");
  const loggedIn = () => sessionStorage.getItem("login") === "1";
  let question, found = null;

  async function hash(text) {
    const enc = new TextEncoder();
    const k = await crypto.subtle.importKey("raw", enc.encode(key(text.normalize("NFC"))), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(SALT), iterations: 200000 }, k, 256);
    return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, "0")).join("");
  }
  function videoId(link) {
    try {
      const u = new URL(/^https?:/i.test(link) ? link : "https://" + link);
      const host = u.hostname.replace(/^(www|m|music)\./, "");
      let id = null;
      if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0];
      else if (host === "youtube.com") id = u.searchParams.get("v") || (u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/) || [])[1];
      return /^[\w-]{11}$/.test(id || "") ? id : null;
    } catch { return null; }
  }
  // 영상 제목과 채널명에서 아티스트, 곡 제목을 추정
  function guess(title, channel) {
    const clean = title
      .replace(/[\(\[【][^\)\]】]*(official|video|audio|m\/?v|lyric|remaster|visualizer|가사|뮤직\s?비디오|공식)[^\)\]】]*[\)\]】]/gi, "")
      .replace(/\s+/g, " ").trim();
    const author = channel.replace(/ - Topic$|VEVO$|\s*official.*$/i, "").trim();
    if (/ - Topic$/.test(channel)) return { artist: author, title: clean };
    const m = clean.match(/^(.+?)\s+[-–—_|]\s+(.+)$/);
    let artist = m ? m[1] : author, song = m ? m[2] : clean;
    // "곡 - 아티스트" 순서인 경우
    if (m && key(m[2]) === key(author)) [artist, song] = [m[2], m[1]];
    return { artist: artist.trim(), title: song.replace(/^["'“‘]+|["'”’]+$/g, "").trim() };
  }
  // 이미 있는 아티스트면 기존 이름을 사용
  function existing(name) {
    const names = [name, ...name.split(/[\(\)]/)].map(key).filter(Boolean);
    return A.find(a => [a.name, ...a.name.split(/[\(\)]/)].map(key).filter(Boolean).some(n => names.includes(n)));
  }
  function insert(list, artist, song) {
    let a = list.find(x => key(x.name) === key(artist));
    if (!a) list.push(a = { name: artist, songs: [] });
    if (a.songs.some(s => s.id === song.id || key(s.title) === key(song.title))) return false;
    a.songs.push(song);
    return true;
  }

  // 저장 직후 사이트가 다시 배포되기 전까지, 이 브라우저에서는 바로 보이게 함
  let waiting = [];
  try { waiting = JSON.parse(localStorage.getItem("pendingSongs")) || []; } catch {}
  waiting = waiting.filter(p => !A.some(a => a.songs.some(s => s.id === p.song.id)));
  localStorage.setItem("pendingSongs", JSON.stringify(waiting));
  waiting.forEach(p => insert(A, p.artist, p.song));
  if (waiting.length) window.app.refresh();

  async function save(token, artist, song) {
    const headers = { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" };
    for (let attempt = 0; attempt < 2; attempt++) {
      const got = await fetch(API, { headers, cache: "no-store" });
      if (got.status === 401) { localStorage.removeItem("ghToken"); throw new Error("토큰이 올바르지 않거나 만료되었어요."); }
      if (!got.ok) throw new Error("저장소를 읽지 못했어요 (" + got.status + ").");
      const file = await got.json();
      const text = new TextDecoder().decode(Uint8Array.from(atob(file.content.replace(/\n/g, "")), c => c.charCodeAt(0)));
      const list = JSON.parse(text.slice(text.indexOf("=") + 1).trim().replace(/;$/, ""));
      if (!insert(list, artist, song)) throw new Error("이미 저장된 곡이에요.");
      const bytes = new TextEncoder().encode("window.ARTISTS=" + JSON.stringify(list) + ";");
      const content = btoa(Array.from(bytes, b => String.fromCharCode(b)).join(""));
      const put = await fetch(API, { method: "PUT", headers, body: JSON.stringify({ message: `곡 추가: ${artist} - ${song.title}`, content, sha: file.sha }) });
      if (put.ok) return;
      if (put.status === 409) continue;
      throw new Error(put.status === 403 || put.status === 404 ? "이 토큰에는 저장 권한(Contents: Read and write)이 없어요." : "저장하지 못했어요 (" + put.status + ").");
    }
    throw new Error("다른 변경과 겹쳤어요. 다시 시도해 주세요.");
  }

  function sync() {
    $("logout").hidden = !loggedIn();
    $("tokenBox").hidden = !!localStorage.getItem("ghToken");
    $("forget").hidden = !localStorage.getItem("ghToken");
  }
  // 유튜브 영상으로 확인된 링크만 추가할 수 있음
  function check(message, rejected = false) {
    $("addMsg").textContent = message;
    $("link").classList.toggle("invalid", rejected);
    $("link").setAttribute("aria-invalid", rejected);
    $("save").disabled = !found;
  }
  function openAdd() {
    $("addForm").reset(); found = null; check(""); $("addMsg").textContent = ""; sync(); $("addDialog").showModal();
  }
  $("add").onclick = () => {
    if (loggedIn()) return openAdd();
    question = QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)];
    $("loginForm").reset(); $("loginMsg").textContent = ""; $("question").textContent = question.q;
    $("loginDialog").showModal();
  };
  $("loginForm").onsubmit = async e => {
    e.preventDefault();
    if (await hash($("answer").value) !== question.h) { $("loginMsg").textContent = "답이 달라요. 다시 입력해 주세요."; return; }
    sessionStorage.setItem("login", "1"); $("loginDialog").close(); openAdd();
  };
  $("logout").onclick = () => { sessionStorage.removeItem("login"); sync(); };
  $("forget").onclick = () => { localStorage.removeItem("ghToken"); sync(); $("addMsg").textContent = "저장해 둔 토큰을 지웠어요."; };
  document.querySelectorAll("[data-close]").forEach(b => b.onclick = () => b.closest("dialog").close());

  $("link").oninput = async () => {
    const id = videoId($("link").value.trim());
    found = null; $("newArtist").value = ""; $("newTitle").value = "";
    const typed = $("link").value.trim();
    if (!id) return check(typed ? "유튜브 영상 링크가 아니어서 추가할 수 없어요." : "", !!typed);
    check("영상 정보를 읽는 중...");
    try {
      const r = await fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + id));
      if (!r.ok) throw 0;
      const v = await r.json();
      if (videoId($("link").value.trim()) !== id) return;
      const g = guess(v.title, v.author_name);
      $("newArtist").value = existing(g.artist)?.name || g.artist; $("newTitle").value = g.title;
      found = { id, yt: v.title, ch: v.author_name, official: / - Topic$|VEVO$|official/i.test(v.author_name) || key(v.author_name) === key(g.artist) };
      check("자동으로 채웠어요. 틀린 부분은 고쳐 주세요.");
    } catch {
      if (videoId($("link").value.trim()) !== id) return;
      check("영상을 확인할 수 없어 추가할 수 없어요. 없는 영상이거나 비공개, 퍼가기가 막힌 영상일 수 있어요.", true);
    }
  };
  $("addForm").onsubmit = async e => {
    e.preventDefault();
    if (!loggedIn()) return;
    const id = videoId($("link").value.trim()), typed = $("newArtist").value.trim(), title = $("newTitle").value.trim();
    if (!found || found.id !== id) { return check("유튜브 영상 링크가 아니면 추가할 수 없어요.", true); }
    if (!typed || !title) { $("addMsg").textContent = "아티스트와 노래 제목을 채워 주세요."; return; }
    const artist = existing(typed)?.name || typed, song = { title, ...found };
    if (existing(artist)?.songs.some(s => s.id === id || key(s.title) === key(title))) { $("addMsg").textContent = "이미 목록에 있는 곡이에요."; return; }
    const token = localStorage.getItem("ghToken") || $("token").value.trim();
    if (!token) { $("addMsg").textContent = "GitHub 토큰을 입력해 주세요."; return; }
    $("save").disabled = true; $("addMsg").textContent = "저장하는 중...";
    try {
      await save(token, artist, song);
      localStorage.setItem("ghToken", token);
      waiting.push({ artist, song }); localStorage.setItem("pendingSongs", JSON.stringify(waiting));
      insert(A, artist, song); window.app.refresh(artist);
      $("addDialog").close();
    } catch (err) {
      $("addMsg").textContent = err.message; sync();
    } finally { $("save").disabled = !found; }
  };
  sync();
})();
