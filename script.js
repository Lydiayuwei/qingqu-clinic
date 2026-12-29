/* ============================================================
   清渠中醫診所｜互動效果 script.js
   ------------------------------------------------------------
   1. 圖片缺漏時顯示佔位框
   2. 手機版選單
   3. 平滑滾動
   4. 滾動視差（Parallax）
   5. 捲動漸進浮現（Scroll Reveal）
   6. 頁尾年份自動更新
   7. 最新消息（讀取 data/news.json、分類篩選、展開內文）
   8. 頂部臨時公告列
   9. 圖片放大燈箱
   ------------------------------------------------------------
   一般改文字、換圖片不需要動這個檔案。
   要發「臨時公告」只要改下面的 CLINIC_NOTICE。
   ============================================================ */


/* ╔══════════════════════════════════════════════════════════════╗
   ║  【頂部臨時公告列 設定】所有頁面共用這一則公告                     ║
   ║                                                                  ║
   ║  ✏️ 發公告：把文字寫在 text 的雙引號裡，存檔後重新整理網頁         ║
   ║       text: "12/24（三）晚診臨時休診，造成不便敬請見諒",           ║
   ║                                                                  ║
   ║  ✏️ 撤掉公告：把 text 改回空的雙引號（兩個引號中間什麼都不寫）      ║
   ║       text: "",                                                  ║
   ║     公告列就會完全消失，不會留下空白。                              ║
   ║                                                                  ║
   ║  🔗 連結（選填）：想讓訪客點「詳情 →」看完整說明時填寫               ║
   ║       連到最新消息頁：      link: "news.html"                     ║
   ║       直接展開某一則消息：  link: "news.html#news-2026-12-10-1"   ║
   ║         （# 後面是「news-日期-1」；同一天有兩則時，                ║
   ║           在 data/news.json 裡排在上面的是 -1，下面那則是 -2）     ║
   ║       不需要連結：          link: ""                              ║
   ║                                                                  ║
   ║  ⚠️ 注意事項：                                                     ║
   ║     ・文字要放在英文雙引號 "  " 之間，裡面要用引號請用「」          ║
   ║     ・訪客按 × 關掉後，這次瀏覽期間不會再出現；                     ║
   ║       只要公告文字有改，就會重新顯示給所有人                        ║
   ║     ・文案請避免「治癒」「保證」「根治」等字眼（醫療法規範）          ║
   ╚══════════════════════════════════════════════════════════════╝ */
const CLINIC_NOTICE = {
  text: "【測試公告】這是臨時公告列的範例，正式上線前請改成實際內容或清空",
  link: "news.html"
};


(function () {
  'use strict';

  const root = document.documentElement;
  const header = document.querySelector('.site-header');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const isMobile = window.matchMedia('(max-width: 820px)');


  /* ---------- 1. 圖片缺漏時顯示佔位框 ----------
     還沒把照片放進 images/ 時，會改顯示細框線與「請放入的檔名」，版面不會壞掉。 */
  document.querySelectorAll('.photo-frame img, .hero-media img').forEach((img) => {
    const markEmpty = () => {
      img.parentElement.classList.add('is-empty');
      img.remove();
    };
    // 延遲載入（lazy）的圖片尚未開始下載，交給 error 事件判斷
    if (img.loading !== 'lazy' && img.complete && img.naturalWidth === 0) markEmpty();
    else img.addEventListener('error', markEmpty, { once: true });
  });


  /* ---------- 2. 手機版選單 ---------- */
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.getElementById('site-nav');

  function setMenu(open) {
    root.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? '關閉選單' : '開啟選單');
  }

  toggle.addEventListener('click', () => setMenu(!root.classList.contains('menu-open')));
  nav.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
  isMobile.addEventListener('change', () => setMenu(false));


  /* ---------- 3. 平滑滾動（扣除固定頁首的高度） ---------- */
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const id = link.getAttribute('href');
      if (id === '#') return;                    // 尚未設定網址的按鈕，不處理
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      const top = id === '#top'
        ? 0
        : target.getBoundingClientRect().top + window.scrollY - header.offsetHeight;
      window.scrollTo({ top, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
      history.replaceState(null, '', id);
    });
  });


  /* ---------- 4. 滾動視差 ----------
     index.html 中有 data-parallax="數字" 的元素會隨捲動緩慢位移。
     數字越大位移越明顯；負數代表反方向。
     手機或「減少動態效果」時自動關閉。 */
  const layers = [...document.querySelectorAll('[data-parallax]')];
  let ticking = false;

  function parallaxEnabled() {
    return !reduceMotion.matches && !isMobile.matches;
  }

  function updateParallax() {
    ticking = false;
    const vh = window.innerHeight;

    layers.forEach((el) => {
      if (!el.isConnected) return;               // 圖片缺漏已被移除
      if (!parallaxEnabled()) { el.style.transform = ''; return; }

      const speed = parseFloat(el.dataset.parallax) || 0;
      const box = el.parentElement.getBoundingClientRect();
      if (box.bottom < -100 || box.top > vh + 100) return;   // 不在畫面附近就略過

      let offset;
      if (el.classList.contains('hero-img')) {
        // 主視覺：隨捲動距離以較慢速率往下移，營造景深
        offset = window.scrollY * speed;
      } else {
        // 其他：以元素與畫面中心的距離計算，並限制在照片框預留的範圍內
        offset = (box.top + box.height / 2 - vh / 2) * -speed;
        const limit = box.height * 0.06;
        offset = Math.max(-limit, Math.min(limit, offset));
      }
      el.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
    });
  }

  function requestParallax() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(updateParallax);
    }
  }

  window.addEventListener('scroll', requestParallax, { passive: true });
  window.addEventListener('resize', requestParallax);
  reduceMotion.addEventListener('change', requestParallax);
  updateParallax();


  // 插入頂部臨時公告列（程式在檔案最下方第 8 段）
  setupNotice();

  // 讀取最新消息（程式在檔案最下方第 7 段）：從 data/news.json 讀取，
  // 資料到了才產生消息，產生後會交給下面第 5 段的浮現動畫（watchReveal）
  renderNews();


  /* ---------- 5. 捲動漸進浮現 ----------
     加上 class="reveal" 的元素，進入畫面時會緩緩浮現。 */
  // watchReveal(元素們)：讓元素套用浮現效果。
  // 之後才產生的內容（例如從 data/news.json 讀進來的最新消息）也用它補上。
  let watchReveal = (els) => els.forEach((el) => el.classList.add('is-visible'));

  if ('IntersectionObserver' in window && !reduceMotion.matches) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });

    // 同一層的元素依序錯開浮現（手機上間隔較短）
    watchReveal = (els) => els.forEach((el) => {
      const group = [...el.parentElement.children].filter((c) => c.classList.contains('reveal'));
      const step = isMobile.matches ? 0.06 : 0.12;
      el.style.transitionDelay = `${Math.min(group.indexOf(el), 4) * step}s`;
      io.observe(el);
    });
  }
  watchReveal([...document.querySelectorAll('.reveal')]);


  /* ---------- 6. 頁尾年份自動更新 ---------- */
  document.querySelectorAll('[data-year]').forEach((el) => {
    el.textContent = new Date().getFullYear();
  });


  /* ---------- 6-2. 首頁 Header Logo 淡入 ----------
     首頁主視覺圖本身已有完整 Logo，為了「同一畫面不出現兩個完整 Logo」：
     首頁一開始先隱藏 Header 的 Logo，主視覺捲過約一半（圖中的 Logo 離開畫面）後才淡入。
     其他頁面沒有主視覺（.hero），Header Logo 一直顯示，不受影響。
     ✏️ 想更早或更晚出現：改下面的 0.5（主視覺高度的比例） */
  const heroForLogo = document.querySelector('.hero');
  if (heroForLogo) {
    document.documentElement.classList.add('has-hero-logo');
    const toggleHeaderLogo = () => {
      const passed = window.scrollY > heroForLogo.offsetHeight * 0.5;
      document.documentElement.classList.toggle('brand-visible', passed);
    };
    toggleHeaderLogo();
    window.addEventListener('scroll', toggleHeaderLogo, { passive: true });
    window.addEventListener('resize', toggleHeaderLogo);
  }


  /* ---------- 7. 最新消息 ----------
     資料來源：data/news.json（{ "news": [ 每則消息, ... ] }，之後由 Pages CMS 後台編輯）
     ・用 fetch 讀取；讀取失敗時，消息區顯示一行小字「消息載入中，請稍後重新整理」
     ・⚠️ 直接雙擊打開 HTML 時瀏覽器不允許讀 JSON，本機請用預覽伺服器 http://localhost:8000 看
     ・首頁：<ul data-news-list data-limit="3" data-mode="link">
             只列最新幾則，點標題會到 news.html 並展開該則
     ・news.html：<ul data-news-list data-mode="accordion">
             全部列出，點標題在原地展開內文；上方可依分類篩選
     ・置頂（pinned: true）：永遠排最前面；news.html 固定展開（不能收合）並以「置頂」取代日期
             首頁：有圖片的置頂消息顯示在 <div data-news-feature>（左文右圖、固定展開），見 7-1
     ・圖片（image）：顯示在內文下方，點擊用第 9 段的燈箱放大
     要新增或修改消息請改 data/news.json（欄位說明見 news.html 的註解框），不需要改這裡。 */
  function renderNews() {
    const lists = document.querySelectorAll('[data-news-list]');
    if (!lists.length) return;

    fetch('data/news.json', { cache: 'no-cache' })     // no-cache：後台改完，網站盡快看到新內容
      .then((res) => { if (!res.ok) throw new Error(res.status); return res.json(); })
      .then((json) => {
        const data = json && json.news;
        if (!Array.isArray(data)) throw new Error('format');
        buildNews(lists, data);
      })
      .catch(() => {
        // 讀不到檔案、或 JSON 格式寫錯：只在消息區顯示一行小字，頁面其他部分照常
        const featureBox = document.querySelector('[data-news-feature]');
        if (featureBox) featureBox.hidden = true;
        lists.forEach((list) => {
          list.insertAdjacentHTML('afterend', '<p class="news-empty">消息載入中，請稍後重新整理</p>');
        });
      });
  }

  // 用讀到的資料產生消息（data/news.json 的欄位：date、title、category、pinned、image、image_alt、body）
  function buildNews(lists, data) {

    // 依日期由新到舊排序，並給每則一個固定的 id（首頁連結會用到）
    const seen = {};
    const items = data
      .filter((n) => n && n.date && n.title)
      .slice()
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))
      .map((n) => {
        seen[n.date] = (seen[n.date] || 0) + 1;
        return {
          id: `news-${n.date}-${seen[n.date]}`,
          date: String(n.date),
          category: n.category || '',
          title: String(n.title),
          // body：一段文字，每一行（換行）是一個段落；沒填就是空的
          content: String(n.body || '').split(/\r?\n/).map((p) => p.trim()).filter(Boolean),
          pinned: n.pinned === true,
          image: n.image ? String(n.image) : '',
          imageAlt: n.image_alt ? String(n.image_alt) : String(n.title),
        };
      })
      // 置頂的消息排到最前面（置頂之間仍依日期新到舊）
      .sort((a, b) => Number(b.pinned) - Number(a.pinned));

    const formatDate = (d) => d.replace(/-/g, '.');

    function el(tag, className, text) {
      const node = document.createElement(tag);
      if (className) node.className = className;
      if (text != null) node.textContent = text;
      return node;
    }

    // news.html 消息圖片：顯示在內文下方，點一下全螢幕放大（第 9 段）
    function newsFigure(n) {
      const fig = el('figure', 'news-figure');
      const zoom = el('button', 'news-image');
      zoom.type = 'button';
      zoom.dataset.lightbox = '';
      zoom.setAttribute('aria-label', `放大檢視：${n.imageAlt}`);
      const img = el('img');
      img.src = n.image;
      img.alt = n.imageAlt;
      img.loading = 'lazy';
      zoom.append(img);
      fig.append(zoom, el('figcaption', 'news-figure-hint', '點擊圖片可放大檢視'));
      return fig;
    }

    // pinPlace：置頂標籤放在哪裡 —— 'date'＝取代日期（news.html）、'title'＝標題前面（首頁）
    function rowContent(row, n, pinPlace) {
      const showPinInDate = n.pinned && pinPlace === 'date';
      let first;
      if (showPinInDate) {
        first = el('span', 'news-pin', '置頂');
      } else {
        first = el('time', 'news-date', formatDate(n.date));
        first.dateTime = n.date;
      }
      const cat = el('span', 'news-cat', n.category);
      cat.dataset.cat = n.category;
      const title = el('span', 'news-title');
      if (n.pinned && pinPlace === 'title') title.append(el('span', 'news-pin', '置頂'));
      title.append(document.createTextNode(n.title));
      row.append(first, cat, title);
    }

    /* ----- 7-1. 首頁置頂區塊（左文右圖，固定展開） -----
       ・找第一則「pinned: true 而且有 image」的消息，放進 <div data-news-feature>
       ・下方清單就不再重複列這一則
       ・沒有符合的消息：區塊隱藏，清單自動多列 1 則（恢復原本的則數） */
    const featureBox = document.querySelector('[data-news-feature]');
    const featured = featureBox ? (items.find((n) => n.pinned && n.image) || null) : null;
    if (featureBox) {
      if (featured) renderFeature(featureBox, featured);
      else featureBox.hidden = true;
    }

    function renderFeature(box, n) {
      const text = el('div', 'news-feature-text reveal');
      const meta = el('p', 'news-feature-meta');
      const cat = el('span', 'news-cat', n.category);
      cat.dataset.cat = n.category;
      meta.append(el('span', 'news-pin', '置頂'), cat);
      text.append(meta, el('h3', 'news-feature-title', n.title));
      if (n.content.length) {                          // 只有圖片、沒有內文：不留空白的內文區
        const body = el('div', 'news-feature-body');
        n.content.forEach((p) => body.append(el('p', null, p)));
        text.append(body);
      }

      // 圖片：點一下用第 9 段的燈箱放大
      const fig = el('figure', 'news-feature-figure reveal');
      const zoom = el('button', 'photo-frame news-feature-image');
      zoom.type = 'button';
      zoom.dataset.lightbox = '';
      zoom.setAttribute('aria-label', `放大檢視：${n.imageAlt}`);
      const img = el('img');
      img.src = n.image;
      img.alt = n.imageAlt;
      img.loading = 'lazy';
      const hint = el('span', 'news-feature-hint', '點圖放大');
      hint.setAttribute('aria-hidden', 'true');
      zoom.append(img, hint);
      fig.append(zoom);

      box.append(text, fig);
    }

    lists.forEach((list) => {
      const mode = list.dataset.mode || 'accordion';
      // 首頁：已經放進置頂區塊的那一則，清單不重複列
      const pool = (mode === 'link' && featured) ? items.filter((n) => n !== featured) : items;
      let limit = parseInt(list.dataset.limit, 10) || pool.length;
      if (mode === 'link' && featureBox && !featured) limit += 1;
      const shown = pool.slice(0, limit);

      if (!shown.length) {
        list.insertAdjacentHTML('afterend', '<p class="news-empty">目前沒有最新消息。</p>');
        return;
      }

      shown.forEach((n) => {
        const li = el('li', 'news-item reveal');
        li.dataset.category = n.category;
        if (n.pinned) li.classList.add('is-pinned');

        if (mode === 'link') {
          // 首頁：整列是連結，到 news.html 並自動展開（只顯示標題，不顯示圖片）
          const a = el('a', 'news-row');
          a.href = `news.html#${n.id}`;
          rowContent(a, n, 'title');
          li.append(a);
        } else {
          li.id = n.id;
          if (n.pinned && (n.content.length || n.image)) {
            // 置頂：永遠展開，沒有「＋／－」，點標題也不會收合
            li.classList.add('is-open', 'is-fixed');
            const row = el('div', 'news-row is-static');
            rowContent(row, n, 'date');
            const body = el('div', 'news-body is-visible');
            n.content.forEach((p) => body.append(el('p', null, p)));
            if (n.image) body.append(newsFigure(n));
            li.append(row, body);
          } else if (n.content.length || n.image) {
            // 有內文或圖片：可展開
            const btn = el('button', 'news-row');
            btn.type = 'button';
            btn.setAttribute('aria-expanded', 'false');
            btn.setAttribute('aria-controls', `${n.id}-body`);
            rowContent(btn, n, 'date');
            btn.append(el('span', 'news-toggle'));

            const body = el('div', 'news-body');
            body.id = `${n.id}-body`;
            body.hidden = true;
            n.content.forEach((p) => body.append(el('p', null, p)));

            if (n.image) body.append(newsFigure(n));

            btn.addEventListener('click', () => toggleNews(li));
            li.append(btn, body);
          } else {
            // 沒有內文：只顯示標題
            const row = el('div', 'news-row is-static');
            rowContent(row, n, 'date');
            li.append(row);
          }
        }
        list.append(li);
      });
    });

    // 新產生的消息補上浮現效果（第 5 段）
    watchReveal([...document.querySelectorAll('[data-news-list] .reveal, [data-news-feature] .reveal')]);

    setupNewsFilter();
    setupLightbox();
    openNewsFromHash();
    window.addEventListener('hashchange', openNewsFromHash);
  }

  // 展開／收合一則消息
  function toggleNews(li, forceOpen) {
    if (li.classList.contains('is-fixed')) return;   // 置頂消息永遠展開，不切換
    const btn = li.querySelector('.news-row');
    const body = li.querySelector('.news-body');
    if (!btn || !body) return;
    const open = forceOpen != null ? forceOpen : btn.getAttribute('aria-expanded') !== 'true';

    btn.setAttribute('aria-expanded', String(open));
    li.classList.toggle('is-open', open);
    if (open) {
      body.hidden = false;
      requestAnimationFrame(() => body.classList.add('is-visible'));   // 內文淡入
    } else {
      body.classList.remove('is-visible');
      body.hidden = true;
    }
  }

  // 分類篩選（news.html）
  function setupNewsFilter() {
    const bar = document.querySelector('[data-news-filter]');
    const list = document.querySelector('[data-news-list][data-mode="accordion"]');
    if (!bar || !list) return;
    const empty = document.querySelector('[data-news-empty]');

    bar.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-filter]');
      if (!btn) return;
      const filter = btn.dataset.filter;

      bar.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));

      let count = 0;
      list.querySelectorAll('.news-item').forEach((li) => {
        const match = filter === 'all' || li.dataset.category === filter;
        li.hidden = !match;
        if (match) { count += 1; li.classList.add('is-visible'); }
      });
      if (empty) empty.hidden = count > 0;
    });
  }

  // 從首頁點進來（網址帶 #news-日期）時，自動展開並捲到那一則
  function openNewsFromHash() {
    const id = decodeURIComponent(location.hash.slice(1));
    if (!id.startsWith('news-')) return;
    const li = document.getElementById(id);
    if (!li) return;
    toggleNews(li, true);
    li.classList.add('is-visible');
    setTimeout(() => {
      const top = li.getBoundingClientRect().top + window.scrollY - header.offsetHeight - 24;
      window.scrollTo({ top, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    }, 80);
  }


  /* ---------- 8. 頂部臨時公告列 ----------
     公告內容請改檔案最上方的 CLINIC_NOTICE，不需要改這裡。
     ・公告列放在頁面最上方，會跟著頁面捲走
     ・Header 依公告列高度往下讓位，捲動時平順回到最頂端
     ・關閉後記在 sessionStorage（這次瀏覽期間有效），公告文字改了就重新顯示 */
  function setupNotice() {
    const config = (typeof CLINIC_NOTICE === 'object' && CLINIC_NOTICE) || {};
    const text = String(config.text || '').trim();
    const link = String(config.link || '').trim();
    if (!text) return;                                   // 沒有公告：完全不顯示

    const STORAGE_KEY = 'qingqu-notice-dismissed';
    try {
      if (sessionStorage.getItem(STORAGE_KEY) === text) return;   // 這則已被關閉
    } catch (e) { /* 瀏覽器不允許暫存時，照常顯示 */ }

    // 建立公告列
    const bar = document.createElement('div');
    bar.className = 'notice-bar';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', '臨時公告');

    const p = document.createElement('p');
    p.className = 'notice-text';
    const span = document.createElement('span');
    span.textContent = text;
    p.append(span);
    if (link) {
      const a = document.createElement('a');
      a.className = 'notice-link';
      a.href = link;
      a.textContent = '詳情';
      p.append(a);
    }

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'notice-close';
    close.setAttribute('aria-label', '關閉公告');

    bar.append(p, close);
    document.body.prepend(bar);

    // 依公告列高度，讓 Header 與頁面內容往下讓位
    let barHeight = 0;
    let ticking = false;

    function setOffset() {
      ticking = false;
      if (!root.classList.contains('has-notice')) return;
      const offset = Math.max(0, barHeight - window.scrollY);
      root.style.setProperty('--notice-offset', `${offset}px`);
    }
    function measure() {
      if (!root.classList.contains('has-notice')) return;
      barHeight = bar.offsetHeight;
      root.style.setProperty('--notice-h', `${barHeight}px`);
      setOffset();
    }
    const onScroll = () => {
      if (!ticking) { ticking = true; requestAnimationFrame(setOffset); }
    };

    const animate = !reduceMotion.matches;

    // 出現：由上往下滑入，Header 跟著平順下移
    root.style.setProperty('--notice-h', '0px');
    root.style.setProperty('--notice-offset', '0px');
    root.classList.add('has-notice');
    if (animate) root.classList.add('notice-animating');
    void bar.offsetHeight;                                   // 讓瀏覽器先套用起始狀態
    measure();
    bar.classList.add('is-shown');
    if (animate) setTimeout(() => root.classList.remove('notice-animating'), 600);

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', measure);

    // 關閉：淡出收合
    close.addEventListener('click', () => {
      try { sessionStorage.setItem(STORAGE_KEY, text); } catch (e) { /* 忽略 */ }
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', measure);

      const finish = () => {
        bar.remove();
        root.classList.remove('has-notice', 'notice-animating');
        root.style.removeProperty('--notice-h');
        root.style.removeProperty('--notice-offset');
      };

      if (!animate || window.scrollY >= barHeight) {
        // 公告列已捲出畫面（或不播動畫）：直接移除，並補回捲動位置避免畫面跳動
        const y = window.scrollY;
        finish();
        if (y >= barHeight) window.scrollTo(0, y - barHeight);
        return;
      }

      root.classList.add('notice-animating');
      bar.classList.remove('is-shown');
      bar.classList.add('is-closing');
      root.style.setProperty('--notice-h', '0px');
      root.style.setProperty('--notice-offset', '0px');
      setTimeout(finish, 500);
    });
  }


  /* ---------- 9. 圖片放大燈箱 ----------
     任何加上 data-lightbox 的按鈕（裡面放一張 <img>），點了就全螢幕顯示大圖。
     目前用在首頁置頂區塊與 news.html 的消息圖片（例如門診時間表）。
     點背景、點 ×、或按 Esc 關閉；手機上可用兩指縮放。 */
  function setupLightbox() {
    if (!document.querySelector('[data-lightbox]')) return;

    let box = null;
    let lastFocus = null;

    function build() {
      box = document.createElement('div');
      box.className = 'lightbox';
      box.hidden = true;
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-label', '圖片放大檢視');

      const img = document.createElement('img');
      img.className = 'lightbox-img';

      const close = document.createElement('button');
      close.type = 'button';
      close.className = 'lightbox-close';
      close.setAttribute('aria-label', '關閉放大圖片');

      box.append(img, close);
      document.body.append(box);

      // 點背景或 × 關閉（點圖片本身不關閉）
      box.addEventListener('click', (e) => { if (e.target !== img) closeBox(); });
    }

    function openBox(src, alt, trigger) {
      if (!box) build();
      const img = box.querySelector('.lightbox-img');
      img.src = src;
      img.alt = alt;
      lastFocus = trigger;
      box.hidden = false;
      requestAnimationFrame(() => box.classList.add('is-open'));   // 淡入
      root.classList.add('lightbox-open');
      box.querySelector('.lightbox-close').focus();
    }

    function closeBox() {
      if (!box || box.hidden) return;
      box.classList.remove('is-open');
      root.classList.remove('lightbox-open');
      setTimeout(() => { box.hidden = true; }, reduceMotion.matches ? 0 : 300);
      if (lastFocus) lastFocus.focus();
    }

    document.addEventListener('click', (e) => {
      const trigger = e.target.closest('[data-lightbox]');
      if (!trigger) return;
      const img = trigger.querySelector('img');
      if (img) openBox(img.currentSrc || img.src, img.alt, trigger);
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeBox(); });
  }


  /* ---------- 10. 可展開清單（醫師頁「查看全部著作」） ----------
     HTML 用 <details data-collapse>，沒有 JS 也能正常展開／收合；
     這裡只負責加上約 0.3 秒的高度淡入動畫（減少動態效果時直接切換）。
     summary 的文字（查看全部／收合）由 CSS 依 [open] 切換，不用改這裡。 */
  document.querySelectorAll('details[data-collapse]').forEach((details) => {
    const summary = details.querySelector('summary');
    const body = summary && summary.nextElementSibling;
    if (!body || !body.animate) return;
    let anim = null;

    summary.addEventListener('click', (e) => {
      if (reduceMotion.matches) return;              // 不播動畫，交給瀏覽器
      e.preventDefault();
      if (anim) anim.cancel();
      const opening = !details.open;
      details.classList.toggle('is-closing', !opening);
      if (opening) details.open = true;
      const h = body.scrollHeight;
      anim = body.animate(
        { height: opening ? ['0px', `${h}px`] : [`${h}px`, '0px'],
          opacity: opening ? [0, 1] : [1, 0] },
        { duration: 300, easing: 'cubic-bezier(.4, 0, .2, 1)' }
      );
      body.style.overflow = 'hidden';
      anim.onfinish = () => {
        if (!opening) details.open = false;
        details.classList.remove('is-closing');
        body.style.overflow = '';
        anim = null;
      };
    });
  });


  /* ---------- 11. 自費頁：錨點自動展開 ----------
     selfpay.html 的項目（.selfpay-item）平常收合。
     ・網址帶有項目錨點（例如 selfpay.html#amct）
     ・或點了頁首的快速跳轉連結
     就自動展開該項目的「了解更多」，並捲動到該項目位置。
     其他頁面沒有 .selfpay-item，這段不會執行。 */
  if (document.querySelector('.selfpay-item')) {
    const openSelfpayItem = (hash, scroll) => {
      if (!hash || hash.length < 2) return;
      let target = null;
      try { target = document.getElementById(decodeURIComponent(hash.slice(1))); } catch (e) { return; }
      if (!target || !target.classList.contains('selfpay-item')) return;
      const details = target.querySelector('details.selfpay-detail');
      if (details && !details.open) details.open = true;
      if (scroll) requestAnimationFrame(() => target.scrollIntoView({ block: 'start' }));
    };
    openSelfpayItem(location.hash, true);                        // 從其他頁面帶錨點進來
    window.addEventListener('hashchange', () => openSelfpayItem(location.hash, false));
    document.addEventListener('click', (e) => {                  // 點頁內錨點連結（含重複點同一個）
      const link = e.target.closest('a[href^="#"]');
      if (link) openSelfpayItem(link.getAttribute('href'), false);
    });
  }


  /* ---------- 12. 自費頁：點圖放大 ----------
     沿用第 9 段「圖片放大燈箱」，不另寫一份：
     ・自動把 selfpay.html 每個項目的小圖（.selfpay-item .treat-photo）
       標記成可放大（加 data-lightbox），之後新增的項目也會自動套用
     ・再啟動第 9 段的燈箱（自費頁沒有最新消息列表，原本不會啟動）
     ・開啟時燈箱加上 .lightbox-selfpay，放大圖尺寸與細框見 style.css
       第 37 段，不影響首頁與 news.html 的門診表放大
     其他頁面沒有 .selfpay-item，這段不會執行。 */
  const selfpayPhotos = document.querySelectorAll('.selfpay-item .treat-photo');
  if (selfpayPhotos.length) {
    selfpayPhotos.forEach((frame) => {
      const img = frame.querySelector('img');
      if (!img) return;
      frame.dataset.lightbox = '';
      frame.classList.add('selfpay-zoom');
      frame.setAttribute('role', 'button');
      frame.setAttribute('tabindex', '0');                         // 鍵盤 Tab 可移到小圖
      frame.setAttribute('aria-label', `放大圖片：${img.alt || ''}`);
      frame.addEventListener('keydown', (e) => {                   // Enter／空白鍵放大
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); frame.click(); }
      });
    });
    setupLightbox();
    document.addEventListener('click', (e) => {                    // 第 9 段開啟燈箱後，加上自費頁專用 class
      if (!e.target.closest('.selfpay-zoom')) return;
      const box = document.querySelector('.lightbox');
      if (box) box.classList.add('lightbox-selfpay');
    });
  }
})();
