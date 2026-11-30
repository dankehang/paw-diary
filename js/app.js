/* ============ 爪印记 · 应用逻辑 ============ */
(() => {
  'use strict';

  /* ---------- 配置 ---------- */
  const CHECKIN_TYPES = {
    feed:   { label: '喂食', icon: 'bowl',   color: 'c-orange', unit: '餐',   hint: '吃了什么' },
    walk:   { label: '遛狗', icon: 'paw',    color: 'c-mint',   unit: '分钟', hint: '散步时长' },
    bath:   { label: '洗澡', icon: 'drop',   color: 'c-blue',   unit: '',     hint: '' },
    weight: { label: '体重', icon: 'scale',  color: 'c-purple', unit: 'kg',   hint: '当前体重' },
    mood:   { label: '心情', icon: 'mood',   color: 'c-pink',   unit: '',     hint: '' },
    play:   { label: '玩耍', icon: 'bone',   color: 'c-yellow', unit: '分钟', hint: '玩耍时长' }
  };
  const HEALTH_TYPES = {
    vaccine:  { label: '疫苗', icon: 'syringe', color: 'c-blue' },
    deworm:   { label: '驱虫', icon: 'pill',    color: 'c-purple' },
    visit:    { label: '就医', icon: 'stetho',  color: 'c-red' },
    checkup:  { label: '体检', icon: 'shield',  color: 'c-mint' },
    medicine: { label: '用药', icon: 'pill',    color: 'c-yellow' },
    other:    { label: '其他', icon: 'info',    color: 'c-gray' }
  };
  const MOODS = ['😊 开心', '😌 平静', '🥰 撒娇', '😴 贪睡', '🤤 馋嘴', '😠 生气'];
  const WEEK = ['一', '二', '三', '四', '五', '六', '日'];

  /* ---------- 工具 ---------- */
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (id, cls = '') => `<svg class="${cls}"><use href="#i-${id}"/></svg>`;
  const pad = (n) => String(n).padStart(2, '0');
  const dateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => dateStr(new Date());
  const nowTime = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const daysUntil = (s) => {
    if (!s) return Infinity;
    const a = new Date(s + 'T00:00:00'), b = new Date(today() + 'T00:00:00');
    return Math.round((a - b) / 86400000);
  };
  const fmtCN = (s) => { if (!s) return ''; const [y, m, d] = s.split('-'); return `${y}年${+m}月${+d}日`; };
  const relTime = (s) => {
    if (!s) return '';
    const diff = daysUntil(s);
    if (diff === 0) return '今天';
    if (diff === -1) return '昨天';
    if (diff === -2) return '前天';
    return fmtCN(s);
  };
  function calcAge(birth) {
    if (!birth) return '';
    const b = new Date(birth + 'T00:00:00'), n = new Date();
    if (isNaN(b)) return '';
    let y = n.getFullYear() - b.getFullYear(), m = n.getMonth() - b.getMonth(), d = n.getDate() - b.getDate();
    if (d < 0) m--;
    if (m < 0) { y--; m += 12; }
    if (y > 0) return `${y}岁${m > 0 ? m + '个月' : ''}`;
    if (m > 0) return `${m}个月${d > 0 ? d + '天' : ''}`;
    return '出生不久';
  }
  function avatarHTML(dog, cls = '') {
    if (dog && dog.avatar) return `<div class="hero-avatar ${cls}"><img src="${dog.avatar}" alt="头像"></div>`;
    return `<div class="hero-avatar ${cls}">${icon('paw')}</div>`;
  }
  let toastTimer;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2000);
  }

  /* ---------- 弹窗 ---------- */
  function openModal(title, html, onMount) {
    $('#modal-title').textContent = title;
    $('#modal-body').innerHTML = html;
    $('#modal-mask').classList.add('show');
    if (onMount) onMount();
  }
  function closeModal() { $('#modal-mask').classList.remove('show'); $('#modal-body').innerHTML = ''; }
  function confirmDialog(title, msg, onConfirm) {
    openModal(title, `<p style="font-size:13.5px;color:var(--muted);line-height:1.7;margin-bottom:8px">${esc(msg)}</p>
      <div class="modal-actions"><button class="btn btn-ghost" id="cf-cancel">取消</button><button class="btn btn-danger" id="cf-ok">确认删除</button></div>`, () => {
      $('#cf-cancel').onclick = closeModal;
      $('#cf-ok').onclick = () => { closeModal(); onConfirm(); };
    });
  }

  /* ---------- 图片压缩 ---------- */
  function compressImage(file, max = 1280, quality = 0.72) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, max / Math.max(img.width, img.height));
          const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
          const c = document.createElement('canvas'); c.width = w; c.height = h;
          c.getContext('2d').drawImage(img, 0, 0, w, h);
          resolve(c.toDataURL('image/jpeg', quality));
        };
        img.onerror = reject; img.src = e.target.result;
      };
      reader.onerror = reject; reader.readAsDataURL(file);
    });
  }

  /* ---------- 页面切换 ---------- */
  let currentPage = 'home';
  let calYear = new Date().getFullYear(), calMonth = new Date().getMonth();
  let selectedDate = today();
  let healthFilter = 'all';
  function go(page) {
    currentPage = page;
    $$('.page').forEach((p) => p.classList.toggle('active', p.id === `page-${page}`));
    $$('.tab[data-page]').forEach((t) => t.classList.toggle('active', t.dataset.page === page));
    renderPage(page);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  function renderPage(page) {
    ({ home: renderHome, checkin: renderCheckin, album: renderAlbum, health: renderHealth, profile: renderProfile }[page] || renderHome)();
  }
  function renderAll() { Object.keys({ home: 1, checkin: 1, album: 1, health: 1, profile: 1 }).forEach(renderPage); }

  /* ---------- 首页 ---------- */
  function renderHome() {
    const dog = Store.getDog();
    const hero = $('#hero-card');
    if (!dog) {
      hero.innerHTML = `<div class="hero-empty">${avatarHTML(null)}
        <h3>还没有毛孩子信息</h3><p>创建档案，开始记录它的每一天</p>
        <button class="btn btn-primary" style="max-width:220px" data-action="new-dog">创建档案</button></div>`;
    } else {
      const checkins = Store.getCheckins(), photos = Store.getPhotos(), health = Store.getHealth();
      const days = new Set(checkins.map((c) => c.date)).size;
      const gender = dog.gender === 'male' ? '<span class="gender male">♂</span>' : dog.gender === 'female' ? '<span class="gender female">♀</span>' : '';
      hero.innerHTML = `<div class="hero-main">
          ${avatarHTML(dog)}
          <div class="hero-info">
            <div class="hero-name">${esc(dog.name || '毛孩子')} ${gender}</div>
            <div class="hero-meta">${esc(dog.breed || '可爱的狗狗')}${dog.birthday ? ' · ' + calcAge(dog.birthday) : ''}</div>
          </div>
          <button class="hero-edit" data-action="edit-dog" aria-label="编辑档案">${icon('edit')}</button>
        </div>
        <div class="hero-stats">
          <div class="hero-stat"><b>${days}</b><span>打卡天数</span></div>
          <div class="hero-stat"><b>${photos.length}</b><span>照片</span></div>
          <div class="hero-stat"><b>${health.length}</b><span>健康记录</span></div>
        </div>`;
    }
    $('#today-date').textContent = fmtCN(today());

    // 今日快捷打卡（喂食/遛狗/洗澡/心情）
    const todayChecks = Store.getCheckins().filter((c) => c.date === today());
    const quick = ['feed', 'walk', 'bath', 'mood'];
    $('#quick-checkin').innerHTML = quick.map((k) => {
      const t = CHECKIN_TYPES[k], done = todayChecks.some((c) => c.type === k);
      return `<button class="quick-item ${done ? 'done' : ''}" data-quick="${k}">
        <div class="quick-icon ${t.color}">${icon(t.icon)}${done ? `<span class="quick-check">${icon('check')}</span>` : ''}</div>
        <div class="quick-label">${t.label}</div></button>`;
    }).join('');

    // 健康提醒
    const reminders = Store.getHealth().filter((h) => h.nextDate).map((h) => ({ h, diff: daysUntil(h.nextDate) }))
      .filter((x) => x.diff <= 30).sort((a, b) => a.diff - b.diff).slice(0, 3);
    const remBox = $('#home-reminders');
    if (!reminders.length) {
      remBox.innerHTML = `<div class="reminder-card"><div class="reminder-icon c-mint">${icon('shield')}</div>
        <div class="reminder-info"><div class="reminder-title">一切安好</div><div class="reminder-desc">近期没有需要提醒的健康事项</div></div></div>`;
    } else {
      remBox.innerHTML = reminders.map(({ h, diff }) => {
        const badge = diff < 0 ? `<span class="badge danger">逾期${-diff}天</span>` : diff === 0 ? '<span class="badge danger">今天到期</span>' : diff <= 7 ? `<span class="badge warn">${diff}天后</span>` : `<span class="badge ok">${diff}天后</span>`;
        return `<div class="reminder-card"><div class="reminder-icon ${HEALTH_TYPES[h.type]?.color || 'c-gray'}">${icon(HEALTH_TYPES[h.type]?.icon || 'heart')}</div>
          <div class="reminder-info"><div class="reminder-title">${esc(h.title || HEALTH_TYPES[h.type]?.label)}</div>
          <div class="reminder-desc">${fmtCN(h.nextDate)} · ${esc(h.vet || '提醒事项')}</div></div>${badge}</div>`;
      }).join('');
    }

    // 最近动态
    const feed = [];
    Store.getCheckins().forEach((c) => feed.push({ sort: c.date + (c.time || ''), icon: CHECKIN_TYPES[c.type]?.icon || 'paw', color: CHECKIN_TYPES[c.type]?.color || 'c-gray', title: `${CHECKIN_TYPES[c.type]?.label || '打卡'}${c.value ? ' ' + c.value + (CHECKIN_TYPES[c.type]?.unit || '') : ''}`, note: c.note, time: relTime(c.date) + (c.time ? ' ' + c.time : '') }));
    Store.getHealth().forEach((h) => feed.push({ sort: h.date + '23:59', icon: HEALTH_TYPES[h.type]?.icon || 'heart', color: HEALTH_TYPES[h.type]?.color || 'c-gray', title: `${HEALTH_TYPES[h.type]?.label || '健康'} · ${esc(h.title || '')}`, note: h.note, time: relTime(h.date) }));
    Store.getPhotos().forEach((p) => feed.push({ sort: p.date + '12:00', icon: 'camera', color: 'c-pink', title: '记录了新照片', note: p.caption, time: relTime(p.date) }));
    feed.sort((a, b) => b.sort.localeCompare(a.sort));
    $('#home-timeline').innerHTML = feed.length ? feed.slice(0, 5).map((f) => `<div class="timeline-item">
        <div class="timeline-dot ${f.color}">${icon(f.icon)}</div>
        <div class="timeline-body"><div class="timeline-title">${f.title}</div>
          ${f.note ? `<div class="timeline-note">${esc(f.note)}</div>` : ''}<div class="timeline-time">${f.time}</div></div></div>`).join('')
      : `<div class="empty"><div class="empty-icon">${icon('paw')}</div><p>还没有记录，去打卡第一笔吧</p></div>`;
  }

  /* ---------- 打卡页 ---------- */
  function streakCount() {
    const dates = new Set(Store.getCheckins().map((c) => c.date));
    let n = 0, d = new Date();
    if (!dates.has(dateStr(d))) d.setDate(d.getDate() - 1);
    while (dates.has(dateStr(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function renderCheckin() {
    const list = Store.getCheckins();
    const monthPrefix = `${calYear}-${pad(calMonth + 1)}`;
    const monthCount = list.filter((c) => c.date.startsWith(monthPrefix)).length;
    $('#checkin-stats').innerHTML = [
      [new Set(list.map((c) => c.date)).size, '累计天数'], [monthCount, '本月打卡'], [streakCount(), '连续天数']
    ].map(([b, l]) => `<div class="stat-card"><b>${b}</b><span>${l}</span></div>`).join('');

    $('#checkin-grid').innerHTML = Object.entries(CHECKIN_TYPES).map(([k, t]) => `<button class="checkin-item" data-checkin="${k}">
      <div class="ci-icon ${t.color}">${icon(t.icon)}</div><div class="ci-label">${t.label}</div></button>`).join('');

    $('#calendar-month').textContent = `${calYear}年${calMonth + 1}月`;
    const dates = new Set(list.map((c) => c.date));
    const firstDow = (new Date(calYear, calMonth, 1).getDay() + 6) % 7;
    const total = new Date(calYear, calMonth + 1, 0).getDate();
    let cells = WEEK.map((w) => `<div class="cal-dow">${w}</div>`).join('');
    for (let i = 0; i < firstDow; i++) cells += '<div></div>';
    for (let d = 1; d <= total; d++) {
      const ds = `${calYear}-${pad(calMonth + 1)}-${pad(d)}`;
      cells += `<div class="cal-day ${ds === today() ? 'today' : ''} ${dates.has(ds) ? 'has' : ''} ${ds === selectedDate ? 'today' : ''}" data-day="${ds}">${d}</div>`;
    }
    $('#calendar').innerHTML = `<div class="cal-head"><b>${calYear}年 ${calMonth + 1}月</b><div class="cal-nav">
      <button data-cal="-1" aria-label="上个月">${icon('back')}</button><button data-cal="1" aria-label="下个月">${icon('chevron')}</button></div></div>
      <div class="cal-grid">${cells}</div>`;

    const dayList = list.filter((c) => c.date === selectedDate).sort((a, b) => (b.time || '').localeCompare(a.time || ''));
    $('#checkin-list').innerHTML = `<div class="day-group-title">${relTime(selectedDate)} · ${dayList.length} 条</div>` +
      (dayList.length ? dayList.map((c) => {
        const t = CHECKIN_TYPES[c.type] || { label: '打卡', icon: 'paw', color: 'c-gray', unit: '' };
        return `<div class="record-row"><div class="record-icon ${t.color}">${icon(t.icon)}</div>
          <div class="record-main"><div class="record-title">${t.label}${c.value ? ' · ' + esc(c.value) + (t.unit || '') : ''}</div>
          <div class="record-sub">${esc(c.note || (c.time || '') + ' 记录')}</div></div>
          <div class="record-right">${c.time || ''}</div>
          <button class="record-del" data-del-checkin="${c.id}" aria-label="删除">${icon('trash')}</button></div>`;
      }).join('') : `<div class="empty"><div class="empty-icon">${icon('calendar')}</div><p>这一天还没有打卡记录</p></div>`);
  }

  /* ---------- 相册页 ---------- */
  function renderAlbum() {
    const photos = Store.getPhotos();
    const month = today().slice(0, 7);
    $('#album-summary').innerHTML = [
      [photos.length, '张照片'], [photos.filter((p) => p.date.startsWith(month)).length, '本月新增'], [new Set(photos.map((p) => p.date.slice(0, 7))).size, '个月份']
    ].map(([b, l]) => `<div class="stat-card"><b>${b}</b><span>${l}</span></div>`).join('');
    if (!photos.length) {
      $('#album-timeline').innerHTML = `<div class="empty"><div class="empty-icon">${icon('camera')}</div><p>还没有照片，点击右上角添加第一张吧</p></div>`;
      return;
    }
    const groups = {};
    photos.forEach((p) => { const k = p.date.slice(0, 7); (groups[k] = groups[k] || []).push(p); });
    $('#album-timeline').innerHTML = Object.keys(groups).sort().reverse().map((k) => {
      const [y, m] = k.split('-');
      return `<div class="album-group-label">${y}年${+m}月</div><div class="album-grid">${groups[k].map((p) => `<div class="album-card" data-photo="${p.id}">
        <img src="${p.data}" alt="${esc(p.caption || '照片')}" loading="lazy">
        <div class="album-cap">${esc(p.caption || '未命名瞬间')}<div class="album-date">${fmtCN(p.date)}</div></div>
        <button class="album-del" data-del-photo="${p.id}" aria-label="删除">${icon('trash')}</button></div>`).join('')}</div>`;
    }).join('');
  }

  /* ---------- 健康页 ---------- */
  function renderHealth() {
    const list = Store.getHealth();
    const pending = list.filter((h) => h.nextDate).map((h) => ({ h, diff: daysUntil(h.nextDate) })).filter((x) => x.diff <= 30).sort((a, b) => a.diff - b.diff);
    const alert = $('#health-alert');
    if (pending.length) {
      const { h, diff } = pending[0];
      const txt = diff < 0 ? `已逾期 ${-diff} 天` : diff === 0 ? '就在今天' : `还有 ${diff} 天`;
      alert.innerHTML = `<div class="health-banner">${icon('bell')}<div><b>「${esc(h.title || HEALTH_TYPES[h.type]?.label)}」${txt}</b><p>计划日期 ${fmtCN(h.nextDate)}，记得及时处理哦</p></div></div>`;
    } else {
      alert.innerHTML = `<div class="health-banner calm">${icon('shield')}<div><b>健康状况良好</b><p>暂无临近的疫苗或驱虫提醒</p></div></div>`;
    }
    const tabs = [['all', '全部'], ...Object.entries(HEALTH_TYPES).map(([k, t]) => [k, t.label])];
    $('#health-tabs').innerHTML = tabs.map(([k, l]) => `<button class="filter-tab ${healthFilter === k ? 'active' : ''}" data-health-tab="${k}">${l}</button>`).join('');
    const shown = (healthFilter === 'all' ? list : list.filter((h) => h.type === healthFilter)).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const box = $('#health-list');
    if (!shown.length) {
      box.innerHTML = `<div class="empty"><div class="empty-icon">${icon('heart')}</div><p>还没有${healthFilter === 'all' ? '' : HEALTH_TYPES[healthFilter].label}记录，点击右上角添加</p></div>`;
      return;
    }
    box.innerHTML = shown.map((h) => {
      const t = HEALTH_TYPES[h.type] || HEALTH_TYPES.other;
      const diff = h.nextDate ? daysUntil(h.nextDate) : null;
      const badge = h.nextDate ? (diff < 0 ? `<span class="badge danger">逾期${-diff}天</span>` : diff <= 7 ? `<span class="badge warn">${diff}天后提醒</span>` : `<span class="badge ok">${diff}天后</span>`) : '';
      return `<div class="health-card" data-health-edit="${h.id}">
        <div class="health-card-top"><div class="record-icon ${t.color}">${icon(t.icon)}</div>
          <div class="health-card-title">${esc(h.title || t.label)}</div>${badge}</div>
        <div class="health-card-meta">
          <span>${icon('calendar')} ${fmtCN(h.date)}</span>
          ${h.nextDate ? `<span>${icon('bell')} 下次 ${fmtCN(h.nextDate)}</span>` : ''}
          ${h.vet ? `<span>${icon('user')} ${esc(h.vet)}</span>` : ''}
          ${h.cost ? `<span>¥ ${esc(h.cost)}</span>` : ''}
        </div>
        ${h.note ? `<div class="health-card-note">${esc(h.note)}</div>` : ''}</div>`;
    }).join('');
  }

  /* ---------- 档案页 ---------- */
  function renderProfile() {
    const dog = Store.getDog();
    const box = $('#profile-content');
    if (!dog) {
      box.innerHTML = `<div class="empty"><div class="empty-icon">${icon('user')}</div><p>还没有档案</p><button class="btn btn-primary" style="max-width:220px;margin:14px auto 0" data-action="new-dog">创建档案</button></div>`;
    } else {
      const gender = dog.gender === 'male' ? '男孩 ♂' : dog.gender === 'female' ? '女孩 ♀' : '未填写';
      const rows = [
        ['品种', dog.breed || '未填写'], ['生日', dog.birthday ? `${fmtCN(dog.birthday)}（${calcAge(dog.birthday)}）` : '未填写'],
        ['性别', gender], ['毛色', dog.color || '未填写'], ['绝育', dog.neutered === 'yes' ? '已绝育' : dog.neutered === 'no' ? '未绝育' : '未填写'],
        ['体重', dog.weight ? dog.weight + ' kg' : '未填写'], ['芯片号', dog.chip || '未填写'], ['领养日', dog.adopted ? fmtCN(dog.adopted) : '未填写']
      ];
      box.innerHTML = `<div class="profile-hero">${avatarHTML(dog)}<div style="flex:1;min-width:0">
          <h3>${esc(dog.name || '毛孩子')}</h3><p>${esc(dog.breed || '可爱的狗狗')}${dog.birthday ? ' · ' + calcAge(dog.birthday) : ''}</p></div>
          <button class="hero-edit" data-action="edit-dog" style="background:rgba(255,255,255,.25);color:#fff">${icon('edit')}</button></div>
        <div class="info-card">${rows.map(([l, v]) => `<div class="info-row"><span class="info-label">${l}</span><span class="info-value">${esc(v)}</span></div>`).join('')}
          ${dog.note ? `<div class="info-row"><span class="info-label">备注</span><span class="info-value" style="text-align:right;max-width:65%">${esc(dog.note)}</span></div>` : ''}</div>`;
    }
    renderCloudCard();
  }

  /* ---------- 云同步卡片 ---------- */
  let cloudStatus = { state: 'off', msg: '未配置云同步' };
  function renderCloudCard() {
    const box = $('#cloud-card'); if (!box) return;
    const env = (typeof Cloud !== 'undefined' && Cloud.getEnv()) || '';
    const s = cloudStatus;
    const dotClass = s.state === 'ready' || s.state === 'synced' ? 'on' : s.state === 'syncing' ? 'syncing' : s.state === 'error' ? 'error' : '';
    const label = !env ? '尚未开启云同步' : s.state === 'ready' || s.state === 'synced' ? '云同步已开启' : s.state === 'syncing' ? '正在同步…' : s.state === 'error' ? '同步异常' : '云同步已配置';
    const desc = !env ? '配置腾讯云开发环境后，数据将自动备份到云端，换设备也能恢复'
      : s.state === 'error' ? esc(s.msg) : s.msg || '数据修改后会自动同步到云端';
    box.innerHTML = `<div class="cloud-top">
        <div class="cloud-icon ${env ? 'c-mint' : 'c-gray'}">${icon('cloud')}</div>
        <div class="cloud-info">
          <div class="cloud-status"><span class="cloud-dot ${dotClass}"></span>${label}</div>
          <div class="cloud-desc">${desc}</div>
        </div>
        <button class="cloud-btn" id="cloud-config-btn">${env ? '设置' : '开启'}</button>
      </div>
      ${env ? `<div class="cloud-actions">
        <button id="cloud-sync-now">立即同步</button>
        <button id="cloud-sync-off" class="primary">关闭云同步</button>
      </div>` : ''}`;
  }

  /* ---------- 云同步设置弹窗 ---------- */
  function openCloudSettings() {
    const env = (typeof Cloud !== 'undefined' && Cloud.getEnv()) || '';
    openModal('云同步设置', `
      <div style="background:var(--primary-soft);border-radius:14px;padding:14px;margin-bottom:18px">
        <div style="font-size:13px;font-weight:700;color:var(--primary-deep);margin-bottom:6px">如何开启？</div>
        <p style="font-size:12px;color:var(--text);line-height:1.8">
          1. 在腾讯云控制台开通「云开发」，创建一个环境（按量计费，个人用量通常免费）<br>
          2. 在「身份验证」中开启<b>匿名登录</b>；在「安全配置」中添加域名 <b>localhost</b> 到白名单<br>
          3. 新建集合 <b>paw_data</b>，权限设为「仅创建者可读写」<br>
          4. 填入环境 ID 点「连接并启用」，之后修改会自动同步
        </p>
      </div>
      <div class="field"><label class="field-label">环境 ID（envId）</label>
        <input class="input" id="cloud-env" value="${esc(env)}" placeholder="例如 pawdiary-1g8xxxxx"></div>
      <div class="modal-actions">
        <button class="btn btn-ghost" id="cloud-cancel">取消</button>
        <button class="btn btn-primary" id="cloud-connect">连接并启用</button>
      </div>`, () => {
      $('#cloud-cancel').onclick = closeModal;
      $('#cloud-connect').onclick = async () => {
        const val = $('#cloud-env').value.trim();
        if (!val) { toast('请填写环境 ID'); return; }
        closeModal();
        toast('正在连接云端…');
        Cloud.setEnv(val);
        const ok = await Cloud.init();
        if (!ok) { renderCloudCard(); toast('连接失败，请检查环境ID和匿名登录设置'); return; }
        // 连接成功后：拉取云端数据，按时间决定覆盖方向
        const remote = await Cloud.pull();
        const localMeta = Cloud.getLocalMeta();
        if (remote && remote.updatedAt && (!localMeta.lastSync || remote.updatedAt > localMeta.lastSync)) {
          Store.replaceAll(remote);
          Cloud.setLocalMeta({ lastSync: remote.updatedAt });
          renderAll();
          toast('已从云端恢复数据');
        } else {
          // 本地数据推送到云端
          await Cloud.push({ dog: Store.getDog(), checkins: Store.getCheckins(), health: Store.getHealth(), photos: Store.getPhotos() });
          Cloud.setLocalMeta({ lastSync: Date.now() });
          toast('云同步已开启，本地数据已备份');
        }
        renderCloudCard();
      };
    });
  }

  /* ---------- 表单：档案 ---------- */
  function openDogForm() {
    const d = Store.getDog() || {};
    const genders = [['', '未填写'], ['male', '男孩 ♂'], ['female', '女孩 ♀']];
    const neuters = [['', '未填写'], ['yes', '已绝育'], ['no', '未绝育']];
    openModal(Store.getDog() ? '编辑狗狗档案' : '创建狗狗档案', `
      <div style="text-align:center;margin-bottom:18px">
        <div id="avatar-preview" style="display:inline-block">${avatarHTML(d.avatar ? d : null)}</div>
        <button class="text-btn" id="pick-avatar" style="margin:8px auto 0">更换头像</button>
        <input type="file" id="dog-avatar-input" accept="image/*" hidden>
      </div>
      <div class="field"><label class="field-label">名字 *</label><input class="input" id="f-name" value="${esc(d.name)}" placeholder="它叫什么名字"></div>
      <div class="field-row">
        <div class="field"><label class="field-label">品种</label><input class="input" id="f-breed" value="${esc(d.breed)}" placeholder="如 柯基"></div>
        <div class="field"><label class="field-label">生日</label><input class="input" type="date" id="f-birthday" value="${esc(d.birthday || '')}"></div>
      </div>
      <div class="field-row">
        <div class="field"><label class="field-label">性别</label><select class="select" id="f-gender">${genders.map(([v, l]) => `<option value="${v}" ${d.gender === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="field"><label class="field-label">绝育</label><select class="select" id="f-neutered">${neuters.map(([v, l]) => `<option value="${v}" ${d.neutered === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      </div>
      <div class="field-row">
        <div class="field"><label class="field-label">毛色</label><input class="input" id="f-color" value="${esc(d.color)}" placeholder="如 奶油色"></div>
        <div class="field"><label class="field-label">体重 (kg)</label><input class="input" id="f-weight" type="number" step="0.1" value="${esc(d.weight || '')}" placeholder="如 12.5"></div>
      </div>
      <div class="field-row">
        <div class="field"><label class="field-label">芯片号</label><input class="input" id="f-chip" value="${esc(d.chip)}" placeholder="选填"></div>
        <div class="field"><label class="field-label">领养日</label><input class="input" type="date" id="f-adopted" value="${esc(d.adopted || '')}"></div>
      </div>
      <div class="field"><label class="field-label">备注 / 小故事</label><textarea class="textarea" id="f-note" placeholder="关于它的一些小习惯…">${esc(d.note)}</textarea></div>
      <div class="modal-actions"><button class="btn btn-ghost" id="dog-cancel">取消</button><button class="btn btn-primary" id="dog-save">保存</button></div>`, () => {
      let avatar = d.avatar || '';
      $('#pick-avatar').onclick = () => $('#dog-avatar-input').click();
      $('#dog-avatar-input').onchange = async (e) => {
        const file = e.target.files[0]; if (!file) return;
        try { avatar = await compressImage(file, 400, 0.8); $('#avatar-preview').innerHTML = `<div class="hero-avatar" style="width:80px;height:80px;margin:0"><img src="${avatar}"></div>`; }
        catch { toast('图片读取失败'); }
      };
      $('#dog-cancel').onclick = closeModal;
      $('#dog-save').onclick = () => {
        const name = $('#f-name').value.trim();
        if (!name) { toast('请填写名字'); return; }
        const dogData = { name, breed: $('#f-breed').value.trim(), birthday: $('#f-birthday').value, gender: $('#f-gender').value,
          neutered: $('#f-neutered').value, color: $('#f-color').value.trim(), weight: $('#f-weight').value, chip: $('#f-chip').value.trim(),
          adopted: $('#f-adopted').value, note: $('#f-note').value.trim(), avatar };
        if (!Store.setDog(dogData)) { toast('保存失败，存储空间可能已满'); return; }
        closeModal(); renderAll(); toast('档案已保存');
      };
    });
  }

  /* ---------- 表单：打卡 ---------- */
  function openCheckinForm(type) {
    const entries = Object.entries(CHECKIN_TYPES);
    openModal('新增打卡', `
      <div class="field"><label class="field-label">选择类型</label>
        <div class="type-picker" id="cp-types">${entries.map(([k, t]) => `<button class="type-option ${k === type ? 'active' : ''}" data-ctype="${k}">
          <div class="to-icon ${t.color}">${icon(t.icon)}</div><div class="to-label">${t.label}</div></button>`).join('')}</div></div>
      <div class="field-row">
        <div class="field"><label class="field-label">日期</label><input class="input" type="date" id="c-date" value="${selectedDate}"></div>
        <div class="field"><label class="field-label">时间</label><input class="input" type="time" id="c-time" value="${nowTime()}"></div>
      </div>
      <div class="field" id="c-value-field"><label class="field-label" id="c-value-label">数值（选填）</label><input class="input" id="c-value" placeholder="选填"></div>
      <div class="field"><label class="field-label">心情 / 备注</label><input class="input" id="c-mood" placeholder="例如：${esc(CHECKIN_TYPES[type]?.hint || '今天很开心')}"></div>
      <div class="modal-actions"><button class="btn btn-ghost" id="c-cancel">取消</button><button class="btn btn-primary" id="c-save">保存打卡</button></div>`, () => {
      let cur = type;
      const syncValue = () => {
        const t = CHECKIN_TYPES[cur];
        $('#c-value-label').textContent = t.unit ? `${t.hint || '数值'}（${t.unit}）` : '数值（选填）';
        $('#c-value').placeholder = t.unit ? `如 ${cur === 'weight' ? '12.5' : '20'}` : '选填';
        if (cur === 'mood') { $('#c-value-field').style.display = 'none'; }
        else $('#c-value-field').style.display = '';
      };
      syncValue();
      $('#cp-types').onclick = (e) => {
        const b = e.target.closest('[data-ctype]'); if (!b) return;
        cur = b.dataset.ctype;
        $$('#cp-types .type-option').forEach((x) => x.classList.toggle('active', x === b));
        syncValue();
      };
      $('#c-cancel').onclick = closeModal;
      $('#c-save').onclick = () => {
        const rec = { type: cur, date: $('#c-date').value || today(), time: $('#c-time').value, value: $('#c-value').value.trim(), note: $('#c-mood').value.trim() };
        if (!Store.addCheckin(rec)) { toast('保存失败'); return; }
        selectedDate = rec.date; calYear = +rec.date.slice(0, 4); calMonth = +rec.date.slice(5, 7) - 1;
        closeModal(); renderAll(); toast('打卡成功');
      };
    });
  }

  /* ---------- 表单：健康记录 ---------- */
  function openHealthForm(id) {
    const rec = id ? Store.getHealth().find((x) => x.id === id) : null;
    const d = rec || {};
    const entries = Object.entries(HEALTH_TYPES);
    openModal(rec ? '编辑健康记录' : '新增健康记录', `
      <div class="field"><label class="field-label">类型</label>
        <div class="type-picker" id="hp-types">${entries.map(([k, t]) => `<button class="type-option ${(d.type || 'vaccine') === k ? 'active' : ''}" data-htype="${k}">
          <div class="to-icon ${t.color}">${icon(t.icon)}</div><div class="to-label">${t.label}</div></button>`).join('')}</div></div>
      <div class="field"><label class="field-label">名称 *</label><input class="input" id="h-title" value="${esc(d.title)}" placeholder="如 狂犬疫苗 / 体内驱虫"></div>
      <div class="field-row">
        <div class="field"><label class="field-label">日期</label><input class="input" type="date" id="h-date" value="${esc(d.date || today())}"></div>
        <div class="field"><label class="field-label">下次提醒</label><input class="input" type="date" id="h-next" value="${esc(d.nextDate || '')}"></div>
      </div>
      <div class="field-row">
        <div class="field"><label class="field-label">医院 / 机构</label><input class="input" id="h-vet" value="${esc(d.vet)}" placeholder="选填"></div>
        <div class="field"><label class="field-label">费用 (¥)</label><input class="input" id="h-cost" type="number" step="0.01" value="${esc(d.cost || '')}" placeholder="选填"></div>
      </div>
      <div class="field"><label class="field-label">备注</label><textarea class="textarea" id="h-note" placeholder="症状、用药说明等…">${esc(d.note)}</textarea></div>
      <div class="modal-actions">${rec ? '<button class="btn btn-danger" id="h-delete" style="flex:0 0 88px">删除</button>' : ''}
        <button class="btn btn-ghost" id="h-cancel">取消</button><button class="btn btn-primary" id="h-save">保存</button></div>`, () => {
      let cur = d.type || 'vaccine';
      $('#hp-types').onclick = (e) => {
        const b = e.target.closest('[data-htype]'); if (!b) return;
        cur = b.dataset.htype; $$('#hp-types .type-option').forEach((x) => x.classList.toggle('active', x === b));
      };
      $('#h-cancel').onclick = closeModal;
      if (rec) $('#h-delete').onclick = () => confirmDialog('删除记录', '确定删除这条健康记录吗？此操作不可恢复。', () => { Store.removeHealth(rec.id); closeModal(); renderAll(); toast('已删除'); });
      $('#h-save').onclick = () => {
        const title = $('#h-title').value.trim();
        if (!title) { toast('请填写名称'); return; }
        const obj = { id: rec?.id, type: cur, title, date: $('#h-date').value || today(), nextDate: $('#h-next').value,
          vet: $('#h-vet').value.trim(), cost: $('#h-cost').value, note: $('#h-note').value.trim() };
        const ok = rec ? Store.updateHealth(obj) : Store.addHealth(obj);
        if (!ok) { toast('保存失败'); return; }
        closeModal(); renderAll(); toast('已保存');
      };
    });
  }

  /* ---------- 表单：照片 ---------- */
  function openPhotoForm(dataUrl) {
    openModal('记录照片', `
      <div style="text-align:center;margin-bottom:16px"><img src="${dataUrl}" style="max-width:100%;max-height:280px;border-radius:14px"></div>
      <div class="field"><label class="field-label">这一刻的说明</label><input class="input" id="p-caption" placeholder="如 第一次见到雪"></div>
      <div class="field"><label class="field-label">日期</label><input class="input" type="date" id="p-date" value="${today()}"></div>
      <div class="modal-actions"><button class="btn btn-ghost" id="p-cancel">取消</button><button class="btn btn-primary" id="p-save">保存</button></div>`, () => {
      $('#p-cancel').onclick = closeModal;
      $('#p-save').onclick = () => {
        const ok = Store.addPhoto({ data: dataUrl, caption: $('#p-caption').value.trim(), date: $('#p-date').value || today() });
        if (!ok) { toast('保存失败，存储空间可能已满，请删除部分旧照片或导出备份'); return; }
        closeModal(); renderAll(); toast('照片已收藏');
      };
    });
  }
  function viewPhoto(id) {
    const p = Store.getPhotos().find((x) => x.id === id); if (!p) return;
    openModal('照片详情', `<div style="text-align:center"><img src="${p.data}" style="max-width:100%;max-height:50vh;border-radius:14px">
      <p style="font-size:14px;font-weight:600;margin-top:14px">${esc(p.caption || '未命名瞬间')}</p>
      <p style="font-size:12px;color:var(--muted);margin-top:4px">${fmtCN(p.date)}</p></div>
      <div class="modal-actions"><button class="btn btn-danger" id="vp-del" style="flex:0 0 100px">删除</button><button class="btn btn-primary" id="vp-close">关闭</button></div>`, () => {
      $('#vp-close').onclick = closeModal;
      $('#vp-del').onclick = () => confirmDialog('删除照片', '确定删除这张照片吗？', () => { Store.removePhoto(id); closeModal(); renderAll(); toast('已删除'); });
    });
  }

  /* ---------- 快捷添加面板 ---------- */
  function openSheet() {
    const opts = [
      ['打卡', 'paw', 'c-mint'], ['照片', 'camera', 'c-pink'], ['健康', 'heart', 'c-blue'], ['档案', 'user', 'c-orange']
    ];
    $('#sheet-options').innerHTML = opts.map(([label, ic, color]) => `<button class="sheet-option" data-sheet="${label}"><div class="so-icon ${color}">${icon(ic)}</div><span>${label}</span></button>`).join('');
    $('#sheet-mask').classList.add('show');
  }
  function closeSheet() { $('#sheet-mask').classList.remove('show'); }

  /* ---------- 事件绑定 ---------- */
  function bindEvents() {
    // 底部导航
    $('#tabbar').addEventListener('click', (e) => {
      const tab = e.target.closest('.tab[data-page]'); if (tab) { go(tab.dataset.page); return; }
    });
    $('#tab-add').onclick = openSheet;
    // data-go
    document.addEventListener('click', (e) => {
      const g = e.target.closest('[data-go]'); if (g) go(g.dataset.go);
    });
    // 首页动作 / 快捷打卡
    document.addEventListener('click', (e) => {
      const a = e.target.closest('[data-action]');
      if (a) {
        if (a.dataset.action === 'new-dog' || a.dataset.action === 'edit-dog') openDogForm();
        return;
      }
      const q = e.target.closest('[data-quick]');
      if (q) { openCheckinForm(q.dataset.quick); }
    });
    // 打卡格子
    $('#checkin-grid').addEventListener('click', (e) => { const b = e.target.closest('[data-checkin]'); if (b) openCheckinForm(b.dataset.checkin); });
    // 日历
    $('#calendar').addEventListener('click', (e) => {
      const nav = e.target.closest('[data-cal]');
      if (nav) {
        calMonth += +nav.dataset.cal;
        if (calMonth < 0) { calMonth = 11; calYear--; } else if (calMonth > 11) { calMonth = 0; calYear++; }
        renderCheckin(); return;
      }
      const day = e.target.closest('[data-day]'); if (day) { selectedDate = day.dataset.day; renderCheckin(); }
    });
    // 删除打卡
    $('#checkin-list').addEventListener('click', (e) => {
      const b = e.target.closest('[data-del-checkin]'); if (b) confirmDialog('删除打卡', '确定删除这条打卡记录吗？', () => { Store.removeCheckin(b.dataset.delCheckin); renderAll(); toast('已删除'); });
    });
    // 健康
    $('#add-health-btn').onclick = () => openHealthForm();
    $('#health-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-health-tab]'); if (b) { healthFilter = b.dataset.healthTab; renderHealth(); } });
    $('#health-list').addEventListener('click', (e) => { const b = e.target.closest('[data-health-edit]'); if (b) openHealthForm(b.dataset.healthEdit); });
    // 相册
    $('#add-photo-btn').onclick = () => $('#photo-input').click();
    $('#photo-input').onchange = async (e) => {
      const file = e.target.files[0]; if (!file) return;
      try { openPhotoForm(await compressImage(file)); } catch { toast('图片读取失败'); }
      e.target.value = '';
    };
    $('#album-timeline').addEventListener('click', (e) => {
      const del = e.target.closest('[data-del-photo]');
      if (del) { e.stopPropagation(); confirmDialog('删除照片', '确定删除这张照片吗？', () => { Store.removePhoto(del.dataset.delPhoto); renderAll(); toast('已删除'); }); return; }
      const card = e.target.closest('[data-photo]'); if (card) viewPhoto(card.dataset.photo);
    });
    // 快捷面板
    $('#sheet-options').addEventListener('click', (e) => {
      const b = e.target.closest('[data-sheet]'); if (!b) return;
      closeSheet();
      ({ '打卡': () => openCheckinForm('feed'), '照片': () => $('#photo-input').click(), '健康': () => openHealthForm(), '档案': () => { go('profile'); openDogForm(); } })[b.dataset.sheet]();
    });
    $('#sheet-mask').addEventListener('click', (e) => { if (e.target.id === 'sheet-mask') closeSheet(); });
    // 弹窗关闭
    $('#modal-close').onclick = closeModal;
    $('#modal-mask').addEventListener('click', (e) => { if (e.target.id === 'modal-mask') closeModal(); });
    // 云同步卡片
    $('#cloud-card').addEventListener('click', async (e) => {
      if (e.target.closest('#cloud-config-btn')) { openCloudSettings(); return; }
      if (e.target.closest('#cloud-sync-now')) {
        toast('正在同步…');
        const remote = await Cloud.pull();
        if (remote && remote.updatedAt) {
          const localMeta = Cloud.getLocalMeta();
          if (remote.updatedAt > (localMeta.lastSync || 0)) {
            Store.replaceAll(remote); Cloud.setLocalMeta({ lastSync: remote.updatedAt }); renderAll();
            toast('已从云端拉取最新数据'); return;
          }
        }
        await Cloud.push({ dog: Store.getDog(), checkins: Store.getCheckins(), health: Store.getHealth(), photos: Store.getPhotos() });
        Cloud.setLocalMeta({ lastSync: Date.now() });
        toast('已同步到云端'); return;
      }
      if (e.target.closest('#cloud-sync-off')) {
        confirmDialog('关闭云同步', '关闭后数据仅保存在本机，云端备份不会被删除。确定关闭吗？', () => {
          Cloud.disable();
          cloudStatus = { state: 'off', msg: '未配置云同步' };
          renderCloudCard(); toast('云同步已关闭');
        });
        return;
      }
    });
    // 导入导出
    $('#export-btn').onclick = () => {
      const blob = new Blob([Store.exportJSON()], { type: 'application/json' });
      const url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = `爪印记备份-${today()}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000); toast('备份已导出');
    };
    $('#import-btn').onclick = () => $('#import-input').click();
    $('#import-input').onchange = (e) => {
      const file = e.target.files[0]; if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        confirmDialog('导入数据', '导入会覆盖当前所有数据，确定继续吗？', () => {
          try { Store.importJSON(ev.target.result); selectedDate = today(); renderAll(); toast('数据已导入'); }
          catch { toast('导入失败：文件格式不正确'); }
        });
      };
      reader.readAsText(file); e.target.value = '';
    };
  }

  /* ---------- 云同步启动 ---------- */
  async function initCloud() {
    if (typeof Cloud === 'undefined') return;
    Cloud.setStatusHandler((state, msg) => {
      cloudStatus = { state, msg };
      const card = $('#cloud-card');
      if (card && currentPage === 'profile') renderCloudCard();
    });
    const env = Cloud.getEnv();
    if (!env) return; // 未配置，保持本地模式
    cloudStatus = { state: 'syncing', msg: '正在连接云端…' };
    const ok = await Cloud.init();
    if (!ok) return;
    // 连接成功，拉取云端并按更新时间合并
    const remote = await Cloud.pull();
    if (remote && remote.updatedAt) {
      const localMeta = Cloud.getLocalMeta();
      if (remote.updatedAt > (localMeta.lastSync || 0)) {
        Store.replaceAll(remote);
        Cloud.setLocalMeta({ lastSync: remote.updatedAt });
        renderAll();
        toast('已从云端同步最新数据');
      }
    } else {
      // 云端尚无数据，把本地数据作为初始备份上传
      const hasLocal = Store.getDog() || Store.getCheckins().length || Store.getHealth().length || Store.getPhotos().length;
      if (hasLocal) await Cloud.push({ dog: Store.getDog(), checkins: Store.getCheckins(), health: Store.getHealth(), photos: Store.getPhotos() });
    }
  }

  /* ---------- 启动 ---------- */
  function init() {
    bindEvents();
    renderAll();
    go('home');
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
    initCloud();
  }
  document.addEventListener('DOMContentLoaded', init);
})();
