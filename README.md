# 爪印记 · 我的狗狗成长日记

一款记录狗狗生活的移动端 App，采用 Capacitor 封装为 Android 应用（也支持直接在浏览器运行）。数据默认保存在本机，可接入腾讯云开发实现无感云同步。

## 功能

- **狗狗档案**：名字、品种、生日（自动计算年龄）、性别、毛色、绝育、体重、芯片号、领养日、头像
- **健康管理**：疫苗 / 驱虫 / 就医 / 体检 / 用药记录，支持设置下次提醒日期，首页自动显示临近与逾期提醒
- **日常打卡**：喂食 / 遛狗 / 洗澡 / 体重 / 心情 / 玩耍，含打卡日历、连续天数与统计
- **成长相册**：拍照或选图上传（自动压缩），按月份分组的时间线
- **数据备份**：JSON 导出 / 导入
- **云同步（可选）**：接入腾讯云开发 CloudBase，匿名登录 + 自动同步

## 目录结构

```
paw-diary/
├── index.html            # 页面结构
├── manifest.json         # PWA 配置
├── sw.js                 # Service Worker（离线缓存）
├── css/style.css         # 样式
├── js/
│   ├── cloudbase-sdk.js  # 腾讯云开发 SDK（打包后的单文件）
│   ├── store.js          # 本地数据层
│   ├── cloud.js          # 云同步模块
│   └── app.js            # 业务逻辑与交互
└── icons/                # 应用图标
```

## 本地运行

```bash
cd paw-diary
python3 -m http.server 8000
```

浏览器打开 `http://localhost:8000`。

## 打包 Android APK

项目使用 Capacitor 6 封装。大致步骤：

```bash
npm init -y
npm i @capacitor/core @capacitor/android @capacitor/cli
npx cap init paw-diary com.pawdiary.app --web-dir=paw-diary
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug
```

APK 输出在 `android/app/build/outputs/apk/debug/`。

## 开启云同步

1. 在 [腾讯云云开发控制台](https://console.cloud.tencent.com/tcb) 开通云开发并创建环境，记下环境 ID（envId）
2. 在「身份验证」中开启**匿名登录**
3. 在「安全配置」中将域名 `localhost` 加入白名单
4. 新建集合 `paw_data`，权限设为「仅创建者可读写」
5. 在 App「档案 → 云同步 → 开启」中填入 envId 并连接

配置后，数据修改会自动同步到云端；未配置时 App 以纯本地模式运行，功能不受影响。

## 数据说明

数据默认仅保存在设备本机浏览器中（localStorage），不会上传。云同步为可选功能，需用户自行配置。建议定期使用「导出备份」保存 JSON 副本。

## License

MIT
