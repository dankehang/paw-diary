/* ============ 云同步模块（腾讯云开发 CloudBase） ============
 * 未配置 envId 时自动降级为纯本地模式，App 功能不受影响。
 * 配置方式：App 内「云同步设置」页填入环境 ID，保存到 localStorage。
 */
const Cloud = (() => {
  const ENV_KEY = 'paw_cloud_env';
  const DOC_ID = 'paw_data';       // 云数据库集合中的固定文档（匿名登录后每用户独立）
  const COLLECTION = 'paw_data';   // 云数据库集合名
  const META_KEY = 'paw_cloud_meta'; // 本地记录的同步时间戳

  let app = null, db = null, ready = false, enabled = false, syncing = false;
  let pushTimer = null;
  let onChange = null; // 状态回调 (status, msg)

  const getEnv = () => { try { return localStorage.getItem(ENV_KEY) || ''; } catch { return ''; } };
  const setEnv = (v) => { try { v ? localStorage.setItem(ENV_KEY, v) : localStorage.removeItem(ENV_KEY); } catch {} };
  const emit = (status, msg) => { if (onChange) onChange(status, msg); };
  const status = () => ({ enabled, ready, env: getEnv() });

  function setStatusHandler(fn) { onChange = fn; }

  // 初始化：仅在配置了 envId 时尝试连接
  async function init() {
    const env = getEnv();
    if (!env) { enabled = false; ready = false; emit('off', '未配置云同步'); return false; }
    if (typeof cloudbase === 'undefined') { emit('error', '云SDK未加载'); return false; }
    try {
      app = cloudbase.init({ env });
      const auth = app.auth();
      // 匿名登录（无感）：若未登录则登录
      const loginState = auth.getLoginState();
      if (!loginState) await auth.signInAnonymously();
      db = app.database();
      enabled = true; ready = true;
      emit('ready', '云同步已连接');
      return true;
    } catch (e) {
      console.warn('云同步初始化失败', e);
      enabled = false; ready = false;
      emit('error', '连接失败：' + (e.message || '请检查环境ID与匿名登录设置'));
      return false;
    }
  }

  async function ensureAuth() {
    const auth = app.auth();
    if (!auth.getLoginState()) await auth.signInAnonymously();
  }

  // 从云端拉取数据，返回 {data, updatedAt} 或 null
  async function pull() {
    if (!ready) return null;
    try {
      await ensureAuth();
      const res = await db.collection(COLLECTION).doc(DOC_ID).get();
      if (res && res.data && res.data.length) return res.data[0];
      return null;
    } catch (e) {
      console.warn('云端拉取失败', e);
      return null;
    }
  }

  // 推送数据到云端
  async function push(payload) {
    if (!ready) return false;
    try {
      await ensureAuth();
      const doc = db.collection(COLLECTION).doc(DOC_ID);
      const body = { ...payload, updatedAt: Date.now() };
      // 先尝试更新，不存在则创建
      try {
        await doc.update(body);
      } catch (e) {
        await db.collection(COLLECTION).add({ ...body, _id: DOC_ID });
      }
      setLocalMeta({ lastSync: body.updatedAt });
      emit('synced', '已同步至云端');
      return true;
    } catch (e) {
      console.warn('云端推送失败', e);
      emit('error', '同步失败：' + (e.message || '网络异常'));
      return false;
    }
  }

  // 防抖推送：数据变更后延迟 800ms 统一上传，避免频繁写
  function schedulePush(getPayload) {
    if (!ready) return;
    clearTimeout(pushTimer);
    emit('syncing', '同步中…');
    pushTimer = setTimeout(async () => {
      if (syncing) return;
      syncing = true;
      await push(getPayload());
      syncing = false;
    }, 800);
  }

  function getLocalMeta() {
    try { return JSON.parse(localStorage.getItem(META_KEY)) || {}; } catch { return {}; }
  }
  function setLocalMeta(meta) {
    try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch {}
  }

  function disable() {
    setEnv('');
    ready = false; enabled = false; app = null; db = null;
    clearTimeout(pushTimer);
    emit('off', '云同步已关闭');
  }

  return {
    init, pull, push, schedulePush, setStatusHandler, status, setEnv, getEnv,
    getLocalMeta, setLocalMeta, disable,
    isReady: () => ready,
    isEnabled: () => enabled
  };
})();
