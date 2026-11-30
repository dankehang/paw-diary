/* ============ 数据层：localStorage 持久化 + 云同步 ============ */
const Store = (() => {
  const KEY = 'pawdiary_v1';
  const DEFAULT = { dog: null, checkins: [], health: [], photos: [] };
  let data = load();

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return structuredClone(DEFAULT);
      const parsed = JSON.parse(raw);
      return { ...structuredClone(DEFAULT), ...parsed };
    } catch (e) {
      console.warn('读取本地数据失败', e);
      return structuredClone(DEFAULT);
    }
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      scheduleCloudPush();
      return true;
    } catch (e) {
      console.warn('保存失败（可能容量不足）', e);
      return false;
    }
  }

  // 数据变更后在后台推送到云端
  function scheduleCloudPush() {
    if (typeof Cloud !== 'undefined' && Cloud.isReady()) {
      Cloud.schedulePush(() => ({
        dog: data.dog, checkins: data.checkins, health: data.health, photos: data.photos
      }));
    }
  }

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const todayStr = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  return {
    get data() { return data; },
    getDog: () => data.dog,
    setDog: (dog) => { data.dog = dog; return save(); },

    getCheckins: () => data.checkins,
    addCheckin: (rec) => { rec.id = uid(); rec.date = rec.date || todayStr(); data.checkins.unshift(rec); return save(); },
    removeCheckin: (id) => { data.checkins = data.checkins.filter((x) => x.id !== id); return save(); },

    getHealth: () => data.health,
    addHealth: (rec) => { rec.id = uid(); data.health.unshift(rec); return save(); },
    updateHealth: (rec) => { const i = data.health.findIndex((x) => x.id === rec.id); if (i > -1) data.health[i] = rec; return save(); },
    removeHealth: (id) => { data.health = data.health.filter((x) => x.id !== id); return save(); },

    getPhotos: () => data.photos,
    addPhoto: (rec) => { rec.id = uid(); rec.date = rec.date || todayStr(); data.photos.unshift(rec); return save(); },
    removePhoto: (id) => { data.photos = data.photos.filter((x) => x.id !== id); return save(); },

    // 用云端数据覆盖本地（登录/启动时调用）
    replaceAll: (obj) => {
      data = {
        dog: obj.dog || null,
        checkins: Array.isArray(obj.checkins) ? obj.checkins : [],
        health: Array.isArray(obj.health) ? obj.health : [],
        photos: Array.isArray(obj.photos) ? obj.photos : []
      };
      try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {}
      return true;
    },

    exportJSON: () => JSON.stringify({ _app: 'pawdiary', _ver: 1, ...data }, null, 2),
    importJSON: (text) => {
      const obj = JSON.parse(text);
      if (!obj || typeof obj !== 'object') throw new Error('格式不正确');
      data = { ...structuredClone(DEFAULT), dog: obj.dog || null, checkins: obj.checkins || [], health: obj.health || [], photos: obj.photos || [] };
      save();
      return true;
    },
    clearAll: () => { data = structuredClone(DEFAULT); return save(); },
    uid, todayStr, save
  };
})();
