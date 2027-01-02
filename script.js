/* ============================================================
   清渠中醫診所｜互動效果 script.js
   ------------------------------------------------------------
   1. 圖片缺漏時顯示佔位框
   2. 手機版選單
   3. 平滑滾動
   4. 滾動視差（Parallax）
   5. 捲動漸進浮現（Scroll Reveal）
   6. 頁尾年份自動更新
   7. 最新消息（讀取 data/news.json、分類篩選、展開內文；7-3 醫師請假／代診）
   8. 頂部臨時公告列
   9. 圖片放大燈箱
   ------------------------------------------------------------
   一般改文字、換圖片不需要動這個檔案。
   要發「臨時公告」請到 Pages CMS 後台的「頂部公告列」（data/announcement.json）。
   ============================================================ */


/* ╔══════════════════════════════════════════════════════════════╗
   ║  【頂部臨時公告列 設定】所有頁面共用這一則公告                     ║
   ║                                                                  ║
   ║  ✏️ 公告列文字已改到後台（data/announcement.json）               ║
   ║     到 Pages CMS 後台「頂部公告列」編輯，不需要改這個檔案         ║
   ║                                                                  ║
   ║  欄位說明：                                                       ║
   ║     enabled  顯示公告列（勾選＝顯示；取消勾選＝整條不出現）        ║
   ║     text     公告文字，例如：12/31（三）晚診休診，造成不便敬請見諒 ║
   ║     link     「詳情 →」要去的網址（選填）                         ║
   ║                連到最新消息頁：      news.html                    ║
   ║                直接展開某一則消息：  news.html#news-2026-12-10-1  ║
   ║                  （# 後面是「news-日期-1」；同一天有兩則時，      ║
   ║                    在 data/news.json 裡排在上面的是 -1）          ║
   ║                沒填就不顯示「詳情 →」                             ║
   ║     end_date 自動下架日期 YYYY-MM-DD（選填，台灣時間）             ║
   ║                當天還會顯示，隔天起自動不顯示；沒填就一直顯示      ║
   ║                                                                  ║
   ║  ⚠️ 注意事項：                                                     ║
   ║     ・沒勾選、沒寫文字、已過下架日期、或檔案讀不到時，             ║
   ║       公告列完全不出現，不會留下空白                               ║
   ║     ・訪客按 × 關掉後，這次瀏覽期間不會再出現；                     ║
   ║       只要公告文字有改，就會重新顯示給所有人                        ║
   ║     ・文案請避免「治癒」「保證」「根治」等字眼（醫療法規範）          ║
   ║     ・程式在檔案下方第 8 段                                        ║
   ╚══════════════════════════════════════════════════════════════╝ */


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


  // 插入頂部臨時公告列（程式在檔案最下方第 8 段）：從 data/announcement.json 讀取
  loadNotice();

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


  /* ---------- 6-1. 後台（Pages CMS）資料整理小工具 ----------
     後台存檔時，沒填的欄位可能是 ""、null 或 []；這裡統一當成「沒填」
     ・cmsText：有內容才回傳文字，否則回傳 ''（不會出現「null」）
     ・cmsPath：圖片路徑；去掉開頭的 /（正式網站在 /qingqu-clinic/ 底下，
                開頭有 / 會找不到圖），例如 /images/uploads/a.webp → images/uploads/a.webp
     ・cmsDate：只取 YYYY-MM-DD（後台若存成含時間的格式也能正常顯示） */
  const cmsText = (v) => (v == null ? '' : String(v).trim());
  const cmsPath = (v) => {
    const p = cmsText(v);
    return /^(https?:)?\/\//i.test(p) ? p : p.replace(/^\/+/, '');
  };
  const cmsDate = (v) => {
    const d = cmsText(v);
    const m = d.match(/^\d{4}-\d{2}-\d{2}/);
    return m ? m[0] : d;
  };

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

    // no-cache：後台改完，網站盡快看到新內容（不拿瀏覽器的舊快取）
    const getJson = (url) => fetch(url, { cache: 'no-cache' })
      .then((res) => { if (!res.ok) throw new Error(res.status); return res.json(); });

    Promise.all([
      getJson('data/news.json'),
      getJson('data/leaves.json').catch(() => null),   // 醫師請假：讀不到就當作沒有請假（其他消息照常）
      // ⚠️ data/duty.json 是門診班表，用來自動找「對診醫師」代診；
      //    改班表時（醫師頁、門診總表）這個檔案要一起改。讀不到：請假公告照常，只是不自動帶代診
      getJson('data/duty.json').catch(() => null),
    ])
      .then(([json, leavesJson, dutyJson]) => {
        const data = json && json.news;
        if (!Array.isArray(data)) throw new Error('format');
        let leaveItems = [];
        try { leaveItems = buildLeaveItems(leavesJson, dutyJson); }
        catch (e) { console.warn('[醫師請假] 資料處理失敗，請假公告暫不顯示：', e); }
        buildNews(lists, data, leaveItems);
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
  function buildNews(lists, data, leaveItems = []) {

    // 依日期由新到舊排序，並給每則一個固定的 id（首頁連結會用到）
    const seen = {};
    const newsItems = data
      .filter((n) => n && cmsDate(n.date) && cmsText(n.title))
      .map((n) => ({ ...n, date: cmsDate(n.date) }))
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((n) => {
        seen[n.date] = (seen[n.date] || 0) + 1;
        // body：一段文字，每一行（換行）是一個段落；也接受清單格式（每一項一段）；沒填就是空的
        const lines = Array.isArray(n.body) ? n.body.map(cmsText) : cmsText(n.body).split(/\r?\n/);
        return {
          id: `news-${n.date}-${seen[n.date]}`,
          date: n.date,
          category: cmsText(n.category),
          title: cmsText(n.title),
          content: lines.map((p) => p.trim()).filter(Boolean),
          pinned: n.pinned === true,
          image: cmsPath(n.image),
          imageAlt: cmsText(n.image_alt) || cmsText(n.title),
        };
      })
      // 置頂的消息排到最前面（置頂之間仍依日期新到舊）
      .sort((a, b) => Number(b.pinned) - Number(a.pinned));

    // 排列：置頂消息 → 醫師請假公告（日期近的在前，見 7-3）→ 一般消息
    const items = [
      ...newsItems.filter((n) => n.pinned),
      ...leaveItems,
      ...newsItems.filter((n) => !n.pinned),
    ];

    const formatDate = (d) => d.replace(/-/g, '.');

    function el(tag, className, text) {
      const node = document.createElement(tag);
      if (className) node.className = className;
      if (text != null) node.textContent = text;
      return node;
    }

    /* ----- 7-2. 公告信紙版型（只用在 news.html） -----
       ・套用條件：分類是「門診公告」或「休診」，而且沒有圖片（只有文字）
       ・有圖片的消息、其他分類、首頁：維持原本的顯示方式
       ・信紙由上到下：● NOTICE＋日期 → 標題（去掉前後【】）→ 青綠短線
               → 內文（**文字** 顯示成青綠色粗體）→ 右下角 Logo
       ✏️ 想讓其他分類也套信紙：在下面 LETTER_CATS 加上分類名稱
       🖼️ 右下角 Logo：images/logo-full.svg（樣式在 style.css 第 39 段） */
    const LETTER_CATS = ['門診公告', '休診'];
    const isLetter = (n) => LETTER_CATS.includes(n.category) && !n.image && n.content.length > 0;

    // 一段文字：把 **文字** 換成青綠色粗體（星號不顯示），其他照原樣
    function letterParagraph(text) {
      const p = el('p', 'notice-letter-p');
      text.split(/\*\*(.+?)\*\*/).forEach((part, i) => {
        if (!part) return;
        p.append(i % 2 ? el('strong', 'notice-letter-em', part) : document.createTextNode(part));
      });
      return p;
    }

    function letterCard(n) {
      const card = el('div', 'notice-letter');

      const meta = el('p', 'notice-letter-meta');
      const time = el('time', 'notice-letter-date', formatDate(n.date));
      time.dateTime = n.date;
      meta.append(el('span', 'notice-letter-label', 'NOTICE'), time);

      const title = el('h3', 'notice-letter-title', n.title.replace(/^\s*【\s*/, '').replace(/\s*】\s*$/, ''));
      const rule = el('span', 'notice-letter-rule');
      rule.setAttribute('aria-hidden', 'true');

      const body = el('div', 'notice-letter-text');
      n.content.forEach((text) => body.append(letterParagraph(text)));

      const sign = el('div', 'notice-letter-sign');
      const logo = el('img', 'notice-letter-logo');
      logo.src = 'images/logo-full.svg';
      logo.alt = '清渠中醫';
      logo.addEventListener('error', () => { sign.hidden = true; });   // Logo 檔不見時不顯示破圖
      sign.append(logo);

      card.append(meta, title, rule, body, sign);
      return card;
    }

    // news.html 展開區的內容：符合條件放信紙，其他照原本（內文段落＋圖片）
    function fillNewsBody(body, n) {
      if (n.leave) {                                   // 醫師請假：請假專用卡片（7-3）
        body.classList.add('news-body-letter', 'news-body-leave');
        body.append(leaveCard(n.leave));
        return;
      }
      if (isLetter(n)) {
        body.classList.add('news-body-letter');
        body.append(letterCard(n));
        return;
      }
      n.content.forEach((p) => body.append(el('p', null, p)));
      if (n.image) body.append(newsFigure(n));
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
          if (n.pinned && (n.content.length || n.image || n.leave)) {
            // 置頂：永遠展開，沒有「＋／－」，點標題也不會收合
            li.classList.add('is-open', 'is-fixed');
            const row = el('div', 'news-row is-static');
            rowContent(row, n, 'date');
            const body = el('div', 'news-body is-visible');
            fillNewsBody(body, n);
            li.append(row, body);
          } else if (n.content.length || n.image || n.leave) {
            // 有內文或圖片（或是請假公告）：可展開
            const btn = el('button', 'news-row');
            btn.type = 'button';
            btn.setAttribute('aria-expanded', 'false');
            btn.setAttribute('aria-controls', `${n.id}-body`);
            rowContent(btn, n, 'date');
            btn.append(el('span', 'news-toggle'));

            const body = el('div', 'news-body');
            body.id = `${n.id}-body`;
            body.hidden = true;
            fillNewsBody(body, n);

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

  /* ╔══════════════════════════════════════════════════════════════╗
     ║  7-3. 最新消息：醫師請假／代診                                   ║
     ║  資料：data/leaves.json（Pages CMS 後台「醫師請假／代診」填寫）  ║
     ║        data/duty.json （門診班表，自動找對診醫師用）             ║
     ║  ・一筆請假 → 自動變成一則「門診公告」，排在置頂消息後面          ║
     ║  ・公告日期（列表左邊的日期）＝開始顯示的日期，取下面兩者較晚的：║
     ║      請假日前 LEAVE_MONTHS_AHEAD 個月的同一天                    ║
     ║      （那個月沒有同一天就用該月最後一天）                        ║
     ║      後台填的「發布日期」published（臨時請假請填當天）           ║
     ║    published 留空、格式不對或晚於請假日：當作沒填                ║
     ║    從公告日期 00:00 起顯示，請假日當天整天都看得到，             ║
     ║    隔天 00:00 起自動下架（一律台灣時間）                          ║
     ║  ・代診：後台選醫師 → 全部診別由他代診；選「無代診」→ 不寫代診；  ║
     ║    留空 → 每一診自動帶同一天同一診的另一位醫師（對方也請假就不帶）║
     ║  ✏️ 公告的標題與句子：改下面 LEAVE_TEXT                          ║
     ║  ✏️ 提前幾個月顯示：改下面 LEAVE_MONTHS_AHEAD（目前 1 個月）      ║
     ║  🖼️ 卡片信紙底圖：images/notice-letter-a4.webp（樣式 style.css   ║
     ║     第 41 段；同檔名覆蓋即可換圖）                               ║
     ╚══════════════════════════════════════════════════════════════╝ */
  const LEAVE_MONTHS_AHEAD = 1;              // ✏️ 提前幾個月開始顯示
  const LEAVE_TEXT = {                       // ✏️ 公告的標題與句子（用字一律「請假」）
    category: '門診公告',                                          // 分類
    title: (doctor, date, sessions) => `${doctor}醫師 ${date}${sessions}請假`,   // 列表標題
    cardTitle: '醫師請假',                                         // 卡片左側直排標題
    off: '請假',                                                   // 診別後面的黑字
    subAll: (name) => `由${name}醫師代診，`,                       // 全部診別同一位代診
    subPart: (sessions, name) => `${sessions}由${name}醫師代診，`, // 各診代診不同／部分有代診
    closing: '造成不便，敬請見諒。',                               // 結尾
  };
  const LEAVE_SESSIONS = ['早診', '午診', '晚診'];
  const WEEKDAYS = '日一二三四五六';

  // 今天的日期（台灣時間），格式 YYYY-MM-DD；不用訪客電腦的時區
  function taipeiToday() {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(new Date());
  }
  const pad2 = (n) => String(n).padStart(2, '0');

  // 解析 YYYY-MM-DD；不是真的日期（例如 2027-02-30）就回傳 null
  function parseYmd(str) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str || '');
    if (!m) return null;
    const y = +m[1], mo = +m[2], d = +m[3];
    const dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return { y, mo, d, wd: WEEKDAYS[dt.getUTCDay()] };
  }

  // 往前推 n 個日曆月的同一天；那個月沒有同一天時用該月最後一天（3/31 → 2/28，閏年 2/29）
  function monthsBefore(p, n) {
    let y = p.y, mo = p.mo - n;
    while (mo < 1) { mo += 12; y -= 1; }
    const last = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    return `${y}-${pad2(mo)}-${pad2(Math.min(p.d, last))}`;
  }

  function buildLeaveItems(leavesJson, dutyJson) {
    const raw = leavesJson && Array.isArray(leavesJson.leaves) ? leavesJson.leaves : [];
    const duty = dutyJson && dutyJson.duty && typeof dutyJson.duty === 'object' ? dutyJson.duty : null;
    const today = taipeiToday();

    // 1. 整理資料：doctor、date、sessions 缺一項就略過
    const entries = [];
    raw.forEach((r, i) => {
      if (!r || typeof r !== 'object') return;
      const doctor = cmsText(r.doctor);
      const date = cmsDate(r.date);
      const list = Array.isArray(r.sessions) ? r.sessions : (r.sessions == null ? [] : [r.sessions]);
      const picked = list.map(cmsText);
      const sessions = LEAVE_SESSIONS.filter((s) => picked.includes(s));   // 依早、午、晚排序
      const p = parseYmd(date);
      const missing = [!doctor && '請假醫師', !p && '請假日期', !sessions.length && '診別'].filter(Boolean);
      if (missing.length) {
        console.warn(`[醫師請假] 第 ${i + 1} 筆沒有顯示：${missing.join('、')}沒填或格式不正確`, r);
        return;
      }
      let sub = cmsText(r.substitute);
      if (sub.startsWith('無代診')) sub = 'none';                 // 「無代診」「無代診（休診）」都當作無代診
      else if (sub === doctor) {
        console.warn(`[醫師請假] 第 ${i + 1} 筆：代診醫師選成請假醫師本人（${doctor}），當作沒有填代診`);
        sub = '';
      }
      // 公告日期：「請假日前 N 個月」和「後台填的發布日期」取較晚的；發布日期晚於請假日就不用
      let post = monthsBefore(p, LEAVE_MONTHS_AHEAD);
      const pub = cmsDate(r.published);
      if (cmsText(r.published) && !parseYmd(pub)) {
        console.warn(`[醫師請假] 第 ${i + 1} 筆：發布日期格式不正確（${cmsText(r.published)}），改用請假日前一個月`);
      } else if (parseYmd(pub) && pub > date) {
        console.warn(`[醫師請假] 第 ${i + 1} 筆：發布日期 ${pub} 晚於請假日 ${date}，改用請假日前一個月`);
      } else if (parseYmd(pub) && pub > post) {
        post = pub;
      }
      entries.push({ doctor, date, p, sessions, sub, post });
    });

    // 同一天同一診請假的醫師（找對診醫師時排除）
    const onLeave = new Set();
    entries.forEach((e) => e.sessions.forEach((s) => onLeave.add(`${e.date}|${s}|${e.doctor}`)));

    // 2. 每一診的代診醫師
    function autoSub(e, session) {
      if (!duty) return '';                                      // 讀不到班表：不自動帶
      const names = ((duty[session] || {})[e.p.wd] || []).map(cmsText).filter(Boolean);
      if (!names.includes(e.doctor)) {
        console.warn(`[醫師請假] ${e.doctor} ${e.date}（${e.p.wd}）${session}在班表上本來就沒有門診，不自動帶代診`);
        return '';
      }
      return names.find((n) => n !== e.doctor && !onLeave.has(`${e.date}|${session}|${n}`)) || '';
    }

    // 3. 只留顯示期間內的，轉成消息
    const count = {};
    return entries
      .filter((e) => e.post <= today && today <= e.date)
      .sort((a, b) => a.date.localeCompare(b.date))               // 日期近的在前
      .map((e) => {
        const subs = e.sessions.map((s) => (e.sub === 'none' ? '' : (e.sub || autoSub(e, s))));
        const lines = [];
        const first = subs[0];
        if (first && subs.every((x) => x === first)) {
          lines.push(LEAVE_TEXT.subAll(first));
        } else {
          [...new Set(subs.filter(Boolean))].forEach((name) => {
            const ss = e.sessions.filter((s, k) => subs[k] === name);
            lines.push(LEAVE_TEXT.subPart(ss.join('、'), name));
          });
        }
        lines.push(LEAVE_TEXT.closing);

        const dateLabel = `${e.p.mo} 月 ${e.p.d} 日（${e.p.wd}）`;
        count[e.date] = (count[e.date] || 0) + 1;
        return {
          id: `news-leave-${e.date}-${count[e.date]}`,
          date: e.post,                                           // 列表左邊顯示公告日期（不是請假日期）
          category: LEAVE_TEXT.category,
          title: LEAVE_TEXT.title(e.doctor, dateLabel, e.sessions.join('、')),
          content: [],
          pinned: false,
          image: '',
          imageAlt: '',
          leave: { doctor: e.doctor, dateLabel, sessions: e.sessions, lines },
        };
      });
  }

  // 請假專用卡片（news.html 展開區）
  function leaveCard(lv) {
    const mk = (tag, cls, text) => {
      const node = document.createElement(tag);
      if (cls) node.className = cls;
      if (text != null) node.textContent = text;
      return node;
    };
    const card = mk('article', 'leave-card');
    const inner = mk('div', 'leave-card-inner');
    const body = mk('div', 'leave-card-body');

    const doctor = mk('p', 'leave-card-doctor', lv.doctor);
    doctor.append(mk('small', null, '醫師'));
    const when = mk('p', 'leave-card-when');
    lv.sessions.forEach((s) => when.append(mk('span', 'leave-card-session', s)));
    when.append(mk('span', 'leave-card-off', LEAVE_TEXT.off));   // 「請假」只寫一次，放最後
    const text = mk('p', 'leave-card-text');
    lv.lines.forEach((line) => text.append(mk('span', null, line)));

    body.append(doctor, mk('p', 'leave-card-date', lv.dateLabel), when, text);
    inner.append(mk('h3', 'leave-card-title', LEAVE_TEXT.cardTitle), body);
    card.append(inner);
    return card;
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
     公告內容由後台編輯：data/announcement.json（enabled、text、link、end_date）
     ・沒勾選、沒文字、已過下架日期（台灣時間）、讀取失敗：整條不出現
     ・公告列放在頁面最上方，會跟著頁面捲走
     ・Header 依公告列高度往下讓位，捲動時平順回到最頂端
     ・關閉後記在 sessionStorage（這次瀏覽期間有效），公告文字改了就重新顯示 */
  function loadNotice() {
    fetch('data/announcement.json', { cache: 'no-cache' })
      .then((res) => { if (!res.ok) throw new Error(res.status); return res.json(); })
      .then((data) => {
        if (!data || data.enabled !== true) return;              // 沒勾選「顯示公告列」
        const end = cmsDate(data.end_date);
        if (/^\d{4}-\d{2}-\d{2}$/.test(end)) {
          // 今天的日期（台灣時間），格式 YYYY-MM-DD
          const today = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit',
          }).format(new Date());
          if (today > end) return;                               // 已過下架日期
        }
        let link = cmsText(data.link);
        if (/^\s*(javascript|data|vbscript):/i.test(link)) link = '';   // 不安全的網址不使用
        setupNotice(cmsText(data.text), link);
      })
      .catch(() => { /* 讀不到或格式錯誤：不顯示公告列，頁面其他部分照常 */ });
  }

  function setupNotice(text, link) {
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

    // 資料讀到時訪客已往下捲：直接放好不播動畫，並補回捲動位置避免畫面跳動
    const startY = window.scrollY;
    const animate = !reduceMotion.matches && startY === 0;

    // 出現：由上往下滑入，Header 跟著平順下移
    root.style.setProperty('--notice-h', '0px');
    root.style.setProperty('--notice-offset', '0px');
    root.classList.add('has-notice');
    if (animate) root.classList.add('notice-animating');
    void bar.offsetHeight;                                   // 讓瀏覽器先套用起始狀態
    measure();
    bar.classList.add('is-shown');
    if (animate) setTimeout(() => root.classList.remove('notice-animating'), 600);
    if (startY > 0) window.scrollTo(0, startY + barHeight);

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


  /* ---------- 13. 衛教專欄：列表頁與文章頁 ----------
     資料來源：data/articles.json（{ "articles": [ 每篇文章, ... ] }，之後由 Pages CMS 後台編輯）
     ・首頁：<ul data-articles-home data-limit="3">  列最新幾篇標題，連到文章頁
     ・articles.html：<ul data-articles-list>  全部文章卡片＋分類篩選（分類由文章自動收集）
     ・article.html?id=文章代號：文章內頁
     ・讀取失敗時只顯示一行小字「文章載入中，請稍後重新整理」，頁面其他部分照常
     ✏️ 新增醫師時，在下面 ARTICLE_DOCTORS 加一行（姓名、職稱、個人頁） */
  const ARTICLE_DOCTORS = {
    '王雨薇': { title: '院長', page: 'doctor-wang.html' },
    '呂桓毅': { title: '醫師', page: 'doctor-lu.html' },
    '許千慧': { title: '醫師', page: 'doctor-xu.html' },
    '林運芸': { title: '醫師', page: 'doctor-lin.html' },
    '黃盟嵐': { title: '醫師', page: 'doctor-huang.html' },
    '陳廷陽': { title: '醫師', page: 'doctor-chen.html' },
  };

  const artHome = document.querySelector('[data-articles-home]');
  const artList = document.querySelector('[data-articles-list]');
  const artPage = document.querySelector('[data-article-body]');

  if (artHome || artList || artPage) {
    fetch('data/articles.json', { cache: 'no-cache' })
      .then((res) => { if (!res.ok) throw new Error(res.status); return res.json(); })
      .then((json) => {
        const data = json && json.articles;
        if (!Array.isArray(data)) throw new Error('format');
        renderArticles(normalizeArticles(data));
      })
      .catch(() => {
        const msg = '<p class="news-empty">文章載入中，請稍後重新整理</p>';
        if (artHome) artHome.insertAdjacentHTML('afterend', msg);
        if (artList) artList.insertAdjacentHTML('afterend', msg);
        if (artPage) {
          const status = document.querySelector('[data-article-status]');
          if (status) status.textContent = '文章載入中，請稍後重新整理';
        }
      });
  }

  // 整理資料：必填欄位不完整的文章略過；依日期新到舊排列
  function normalizeArticles(data) {
    return data
      .filter((a) => a && cmsText(a.id) && cmsText(a.title) && cmsDate(a.date))
      .map((a) => ({
        id: cmsText(a.id),
        title: cmsText(a.title),
        date: cmsDate(a.date),
        category: cmsText(a.category),
        author: cmsText(a.author),
        cover: cmsPath(a.cover),
        coverAlt: cmsText(a.cover_alt) || cmsText(a.title),
        summary: cmsText(a.summary),
        body: cmsText(a.body),
        tags: Array.isArray(a.tags) ? a.tags.map(cmsText).filter(Boolean) : [],   // 空的標籤不顯示
      }))
      .sort((a, b) => b.date.localeCompare(a.date));
  }

  function artEl(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }
  const artDate = (d) => d.replace(/-/g, '.');
  const artUrl = (a) => `article.html?id=${encodeURIComponent(a.id)}`;

  // 首頁與「同分類文章」共用的一列標題（沿用首頁 .article-list 樣式）
  function articleRow(a) {
    const li = artEl('li', 'reveal');
    const link = artEl('a');
    link.href = artUrl(a);
    const time = artEl('time', null, artDate(a.date));
    time.dateTime = a.date;
    link.append(time, artEl('span', 'article-tag', a.category), artEl('span', 'article-title', a.title));
    li.append(link);
    return li;
  }

  // 內文（HTML）安全整理：只保留文章會用到的標籤，移除可能執行程式的內容
  function cleanArticleHtml(html) {
    const allowed = ['H2', 'H3', 'P', 'UL', 'OL', 'LI', 'STRONG', 'EM', 'B', 'I', 'A', 'BLOCKQUOTE', 'IMG', 'BR'];
    const drop = ['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'FORM', 'INPUT', 'BUTTON', 'TEXTAREA', 'SELECT', 'LINK', 'META'];
    const safeUrl = (u) => !/^\s*(javascript|data|vbscript):/i.test(u || '');
    const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
    const root = doc.body.firstElementChild;
    (function walk(node) {
      [...node.children].forEach((child) => {
        const tag = child.tagName;
        if (drop.includes(tag)) { child.remove(); return; }
        walk(child);
        if (!allowed.includes(tag)) { child.replaceWith(...child.childNodes); return; }   // 不認識的標籤：只留文字
        [...child.attributes].forEach((attr) => {
          const keep = (tag === 'A' && attr.name === 'href') || (tag === 'IMG' && (attr.name === 'src' || attr.name === 'alt'));
          if (!keep || !safeUrl(attr.value)) child.removeAttribute(attr.name);
        });
        if (tag === 'IMG') {
          const src = cmsPath(child.getAttribute('src'));
          if (!src) { child.remove(); return; }              // 沒有圖片路徑：不顯示破圖
          child.setAttribute('src', src);
        }
        if (tag === 'A' && !child.getAttribute('href')) { child.replaceWith(...child.childNodes); return; }   // 沒有網址的連結：只留文字
        if (tag === 'A' && /^https?:/i.test(child.getAttribute('href') || '')) {
          child.target = '_blank'; child.rel = 'noopener';        // 外部連結開新分頁
        }
        if (tag === 'IMG') child.loading = 'lazy';
        if (tag === 'BLOCKQUOTE') child.className = 'verse hn-verse';   // 沿用首頁詩句的 verse 樣式
      });
    })(root);
    return root.innerHTML;
  }

  function renderArticles(items) {
    const fresh = [];   // 新產生、要套浮現效果的元素

    // ----- 首頁：最新幾篇標題 -----
    if (artHome) {
      const limit = parseInt(artHome.dataset.limit, 10) || 3;
      const shown = items.slice(0, limit);
      if (!shown.length) artHome.insertAdjacentHTML('afterend', '<p class="news-empty">文章準備中，敬請期待</p>');
      shown.forEach((a) => { const li = articleRow(a); artHome.append(li); fresh.push(li); });
    }

    // ----- articles.html：卡片列表＋分類篩選 -----
    if (artList) {
      if (!items.length) {
        artList.insertAdjacentHTML('afterend', '<p class="news-empty">文章準備中，敬請期待</p>');
      }
      items.forEach((a) => {
        const li = artEl('li', 'hn-card reveal');
        li.dataset.category = a.category;
        const link = artEl('a');
        link.href = artUrl(a);
        if (a.cover) {                                   // 沒有封面：不顯示圖片框
          const frame = artEl('div', 'photo-frame ratio-3x2 hn-card-cover');
          const img = artEl('img');
          img.src = a.cover; img.alt = a.coverAlt; img.loading = 'lazy';
          frame.append(img);
          link.append(frame);
        }
        const meta = artEl('div', 'article-meta');
        if (a.category) meta.append(artEl('span', 'article-tag', a.category));   // 沒填分類：不顯示分類
        const time = artEl('time', null, artDate(a.date));
        time.dateTime = a.date;
        meta.append(time);
        link.append(meta, artEl('h2', 'hn-card-title', a.title));
        if (a.summary) link.append(artEl('p', 'hn-card-summary', a.summary));
        link.append(artEl('span', 'read-more', '閱讀全文 →'));
        li.append(link);
        artList.append(li);
        fresh.push(li);
      });

      // 分類篩選：只列出有文章的分類；用到的分類少於 2 類時不顯示
      const bar = document.querySelector('[data-articles-filter]');
      const cats = [...new Set(items.map((a) => a.category).filter(Boolean))];
      if (bar && cats.length >= 2) {
        ['全部', ...cats].forEach((c, idx) => {
          const btn = artEl('button', null, c);
          btn.type = 'button';
          btn.dataset.filter = idx === 0 ? 'all' : c;
          btn.setAttribute('aria-pressed', String(idx === 0));
          bar.append(btn);
        });
        bar.hidden = false;
        bar.addEventListener('click', (e) => {
          const btn = e.target.closest('button[data-filter]');
          if (!btn) return;
          bar.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
          artList.querySelectorAll('.hn-card').forEach((li) => {
            const match = btn.dataset.filter === 'all' || li.dataset.category === btn.dataset.filter;
            li.hidden = !match;
            if (match) li.classList.add('is-visible');
          });
        });
      }
    }

    // ----- article.html：文章內頁 -----
    if (artPage) {
      const id = new URLSearchParams(location.search).get('id') || '';
      const a = items.find((x) => x.id === id);
      const head = document.querySelector('[data-article-head]');
      const crumb = document.querySelector('[data-article-crumb]');
      head.textContent = '';

      if (!a) {
        // 找不到這篇文章
        head.append(artEl('h1', 'page-title hn-article-title', '找不到這篇文章'));
        const p = artEl('p', 'hn-article-missing');
        const back = artEl('a', 'hn-back-link', '← 回到衛教專欄');
        back.href = 'articles.html';
        p.append(back);
        head.append(p);
        if (crumb) crumb.textContent = '找不到文章';
        document.title = '找不到這篇文章｜清渠中醫診所';
        document.querySelector('.hn-back')?.setAttribute('hidden', '');
        return void watchReveal(fresh);
      }

      document.title = `${a.title}｜清渠中醫診所`;
      if (crumb) crumb.textContent = a.title;
      const desc = document.querySelector('meta[name="description"]');
      if (desc && a.summary) desc.setAttribute('content', a.summary);

      // 分類・日期 → 標題 → 作者
      const meta = artEl('div', 'article-meta hn-article-meta');
      if (a.category) meta.append(artEl('span', 'article-tag', a.category));
      const time = artEl('time', null, artDate(a.date));
      time.dateTime = a.date;
      meta.append(time);
      head.append(meta, artEl('h1', 'page-title hn-article-title', a.title));
      if (a.author) {
        const doc = ARTICLE_DOCTORS[a.author];
        const by = artEl('p', 'hn-author');
        by.append(document.createTextNode('文／'));
        if (doc) {
          const link = artEl('a', 'hn-author-link', `${a.author} ${doc.title}`);
          link.href = doc.page;
          by.append(link);
        } else {
          by.append(document.createTextNode(a.author));   // 對照表裡沒有的姓名：只顯示文字
        }
        head.append(by);
      }

      // 封面 → 內文 → 標籤
      if (a.cover) {
        const frame = artEl('figure', 'photo-frame ratio-3x2 hn-article-cover');
        const img = artEl('img');
        img.src = a.cover; img.alt = a.coverAlt;
        frame.append(img);
        artPage.append(frame);
      }
      const prose = artEl('div', 'hn-prose');
      prose.innerHTML = cleanArticleHtml(a.body);
      artPage.append(prose);
      if (a.tags.length) {
        const tags = artEl('ul', 'tag-list hn-article-tags');
        a.tags.forEach((t) => tags.append(artEl('li', null, t)));
        artPage.append(tags);
      }

      // 同分類的其他文章（最多 3 篇）
      const related = a.category ? items.filter((x) => x.category === a.category && x !== a).slice(0, 3) : [];
      if (related.length) {
        const box = document.querySelector('[data-article-related]');
        const list = document.querySelector('[data-article-related-list]');
        related.forEach((r) => { const li = articleRow(r); list.append(li); fresh.push(li); });
        box.hidden = false;
      }
    }

    watchReveal(fresh);
  }
})();
