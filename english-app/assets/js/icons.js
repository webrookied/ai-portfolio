/* ============================================================
   LINGUA · 语灵纪元 — 图标 / 插画库
   全部为内联 SVG，无外部资源依赖，离线可用
   ============================================================ */
(function () {
  'use strict';

  const P = {
    compass: '<circle cx="12" cy="12" r="9"/><path d="M15.8 8.2l-2.2 5.6-5.6 2.2 2.2-5.6z"/>',
    map: '<path d="M3 6.5 9 3l6 3.5L21 3v14.5L15 21l-6-3.5L3 21z"/><path d="M9 3v14.5M15 6.5V21"/>',
    book: '<path d="M4 19.5V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2.5z"/><path d="M4 19.5A2 2 0 0 1 6 17.5h13"/><path d="M8 7h7"/>',
    chart: '<path d="M4 20V11M10 20V4M16 20v-6M2 20h20"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
    users: '<circle cx="9" cy="8" r="3.4"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16.5 5.2a3.4 3.4 0 0 1 0 5.6"/><path d="M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/>',
    trophy: '<path d="M8 21h8M12 17v4"/><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3"/>',
    flame: '<path d="M12 22c3.9 0 6.5-2.7 6.5-6.2 0-3.2-2-5.4-3.2-7.4-.6-1-.9-2.2-1-3.4-2 .9-3.4 2.6-3.8 4.6-.9-.7-1.5-1.7-1.7-2.8C7.2 8.6 5.5 11.4 5.5 15.8 5.5 19.3 8.1 22 12 22z"/><path d="M12 22c-1.9 0-3.2-1.3-3.2-3.1 0-1.6 1-2.6 1.7-3.9.5-.8.8-1.6.9-2.5 1 .6 1.8 1.5 2.2 2.6.4-1 .4-2 .3-3 1.6 1.4 2.6 3.4 2.6 5.6 0 2.4-1.7 4.3-4.5 4.3z"/>',
    gem: '<path d="M6.5 3h11L22 9.5 12 21 2 9.5z"/><path d="M2 9.5h20M6.5 3 9 9.5 12 3l3 6.5L17.5 3"/>',
    heart: '<path d="M12 21s-7.2-4.6-9.4-8.5C.8 9.1 2.6 5 6.6 5c2 0 3.5 1.1 4.4 2.6C11.9 6.1 13.4 5 15.4 5c4 0 5.8 4.1 4 7.5C17.2 16.4 12 21 12 21z"/>',
    bolt: '<path d="M13 2 4.5 14H10l-1 8 8.5-12H12z"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2.4"/><path d="M8 10V7.2a4 4 0 0 1 8 0V10"/><circle cx="12" cy="15.2" r="1.4" fill="currentColor" stroke="none"/>',
    star: '<path d="m12 2.6 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5L2.5 9.5l6.6-.9z"/>',
    chest: '<rect x="3" y="9" width="18" height="12" rx="2"/><path d="M3 9 5 4h14l2 5"/><path d="M3 13h18"/><rect x="10" y="11.5" width="4" height="5" rx="1"/>',
    crown: '<path d="M3 18h18l1.2-9.4-6.1 3.9L12 4.8 7.9 12.5 1.8 8.6z"/><path d="M3 18v2.2h18V18"/>',
    skull: '<path d="M12 2.8c-4.6 0-8 3.3-8 7.6 0 2.6 1.2 4.4 3 5.7v3.1c0 .6.5 1.1 1.1 1.1h7.8c.6 0 1.1-.5 1.1-1.1v-3.1c1.8-1.3 3-3.1 3-5.7 0-4.3-3.4-7.6-8-7.6z"/><circle cx="9" cy="11.3" r="1.7" fill="currentColor" stroke="none"/><circle cx="15" cy="11.3" r="1.7" fill="currentColor" stroke="none"/><path d="M10.7 16.5v3M13.3 16.5v3"/>',
    play: '<path d="M8 4.5 19.5 12 8 19.5z"/>',
    mic: '<rect x="9" y="2.5" width="6" height="11.5" rx="3"/><path d="M5 11.5a7 7 0 0 0 14 0"/><path d="M12 18.5V22M8.5 22h7"/>',
    headphones: '<path d="M4 14.5v-2.2a8 8 0 0 1 16 0v2.2"/><rect x="2.6" y="14" width="4.4" height="7" rx="2.2"/><rect x="17" y="14" width="4.4" height="7" rx="2.2"/>',
    pen: '<path d="M12 20.5h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4.2 1.2L4 16z"/>',
    volume: '<path d="M4 9.2h3.4L13 4.2v15.6l-5.6-5H4z"/><path d="M16.6 8.4a5 5 0 0 1 0 7.2M19.2 5.6a9 9 0 0 1 0 12.8"/>',
    check: '<path d="m4 12.6 5.4 5.4L20 6.5"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    arrowRight: '<path d="M4 12h16M14 6l6 6-6 6"/>',
    arrowLeft: '<path d="M20 12H4M10 6l-6 6 6 6"/>',
    chevronRight: '<path d="m9 5 7 7-7 7"/>',
    chevronDown: '<path d="m5 9 7 7 7-7"/>',
    chevronUp: '<path d="m5 15 7-7 7 7"/>',
    settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.4"/><circle cx="7" cy="17" r="2.4"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 16.5 4.5-4.5L16 7.5"/><path d="M20.5 12H9"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    send: '<path d="M21 3 10.5 13.5"/><path d="M21 3 14.5 21l-4-7.5L3 9.5z"/>',
    message: '<path d="M21 11.5a7.8 7.8 0 0 1-8.2 7.8 8.6 8.6 0 0 1-3.4-.8L4 20l1.4-4.2A7.5 7.5 0 0 1 4.5 11.5 7.8 7.8 0 0 1 12.6 3.7 7.8 7.8 0 0 1 21 11.5z"/>',
    like: '<path d="M7 21V9.5l5-7.2a2.2 2.2 0 0 1 2 3.3L12.4 9h5.9a2.6 2.6 0 0 1 2.5 3.2l-1.8 7A2.6 2.6 0 0 1 16.5 21z"/><path d="M7 9.5H3v11.5h4"/>',
    share: '<circle cx="18" cy="5.5" r="2.7"/><circle cx="6" cy="12" r="2.7"/><circle cx="18" cy="18.5" r="2.7"/><path d="m8.4 10.7 7.2-3.7M8.4 13.3l7.2 3.7"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.4l3.4 2"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2.4"/><path d="M8 2.8v4M16 2.8v4M3 10h18"/>',
    shield: '<path d="M12 22s8-3.4 8-10V5.2L12 2 4 5.2V12c0 6.6 8 10 8 10z"/><path d="m8.6 11.6 2.5 2.5 4.6-4.8"/>',
    sparkles: '<path d="m12 3 1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z"/><path d="M18.5 15.5l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.4 4 5.6 4 9s-1.4 6.6-4 9c-2.6-2.4-4-5.6-4-9s1.4-6.6 4-9z"/>',
    bell: '<path d="M18 8.5a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8z"/><path d="M13.7 20.5a2 2 0 0 1-3.4 0"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="m3 3 18 18"/><path d="M10.6 5.1A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.3 6.4C3.7 8.2 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 4.3-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2.4"/><path d="m3.6 6.5 8.4 6 8.4-6"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/>',
    key: '<circle cx="7.5" cy="15.5" r="4"/><path d="m10.5 12.5 8.5-8.5M16 5.5 19 8.5M18 3.5 21 6.5"/>',
    google: '<path d="M21.5 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.4a4.7 4.7 0 0 1-2 3v2.5h3.3c1.9-1.8 2.8-4.4 2.8-7.4z" fill="currentColor" stroke="none"/><path d="M12 22c2.7 0 5-.9 6.7-2.4l-3.3-2.5c-.9.6-2 1-3.4 1a6 6 0 0 1-5.6-4.1H3v2.6A10 10 0 0 0 12 22z" fill="currentColor" stroke="none" opacity=".75"/><path d="M6.4 14a6 6 0 0 1 0-4V7.4H3a10 10 0 0 0 0 9.2z" fill="currentColor" stroke="none" opacity=".5"/><path d="M12 6a5.4 5.4 0 0 1 3.8 1.5l2.9-2.9A9.6 9.6 0 0 0 3 7.4L6.4 10A6 6 0 0 1 12 6z" fill="currentColor" stroke="none" opacity=".9"/>',
    apple: '<path d="M16.4 12.7c0-2.4 2-3.6 2.1-3.7a4.5 4.5 0 0 0-3.6-1.9c-1.5-.2-3 .9-3.7.9-.8 0-2-.9-3.3-.9a4.8 4.8 0 0 0-4 2.5c-1.7 3-.4 7.4 1.2 9.8.8 1.2 1.8 2.5 3.1 2.4 1.2 0 1.7-.8 3.2-.8s1.9.8 3.2.8c1.3 0 2.2-1.2 3-2.4a10 10 0 0 0 1.4-2.9 4.4 4.4 0 0 1-2.6-3.8z"/><path d="M14.5 5.6a4.4 4.4 0 0 0 1-3.2 4.5 4.5 0 0 0-3 1.5 4.2 4.2 0 0 0-1 3.1 3.7 3.7 0 0 0 3-1.4z"/>',
    wechat: '<path d="M8.8 4.2C4.9 4.2 2 6.7 2 9.8c0 1.8 1 3.4 2.6 4.4l-.7 2.2 2.5-1.3c.7.2 1.5.3 2.4.3h.4a5.3 5.3 0 0 1-.2-1.4c0-3.2 3-5.7 6.8-5.7h.5c-.6-2.4-3.3-4.1-6.5-4.1z"/><path d="M22 14.2c0-2.7-2.5-4.8-5.6-4.8s-5.6 2.1-5.6 4.8 2.5 4.8 5.6 4.8c.7 0 1.4-.1 2-.3l2.1 1.1-.6-1.9c1.3-.9 2.1-2.2 2.1-3.7z"/><circle cx="6.7" cy="8.8" r="1" fill="currentColor" stroke="none"/><circle cx="11" cy="8.8" r="1" fill="currentColor" stroke="none"/><circle cx="14.8" cy="13.4" r=".9" fill="currentColor" stroke="none"/><circle cx="18.2" cy="13.4" r=".9" fill="currentColor" stroke="none"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.5-4.5L3 9"/><path d="M3 4v5h5"/><path d="M4 13a8 8 0 0 0 14.5 4.5L21 15"/><path d="M21 20v-5h-5"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4 4"/>',
    wand: '<path d="m14 4 6 6M4 20 16.5 7.5"/><path d="M6.5 4.5 7 6.5M4.5 9l2 .5M16 17.5l.5 2M19.5 15l2 .5"/>',
    sword: '<path d="M14.5 3H21v6.5L10 20.5l-3.5.9.9-3.5z"/><path d="m13 5 6 6M5 15l4 4"/>',
    potion: '<path d="M9 3h6M10 3v5.2L5.5 16a4 4 0 0 0 3.6 5.8h5.8A4 4 0 0 0 18.5 16L14 8.2V3"/><path d="M7.4 14h9.2"/>',
    sound: '<path d="M4 9.2h3.4L13 4.2v15.6l-5.6-5H4z"/><path d="M16.6 8.4a5 5 0 0 1 0 7.2"/>',
    mute: '<path d="M4 9.2h3.4L13 4.2v15.6l-5.6-5H4z"/><path d="m16.5 9.5 5 5M21.5 9.5l-5 5"/>',
    edit: '<path d="M11 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-6"/><path d="M17.5 3.5a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4z"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M5 6l1 15h12l1-15M10 11v6M14 11v6"/>',
    medal: '<circle cx="12" cy="15" r="6"/><path d="m8 2 3 5.5M16 2l-3 5.5"/><path d="m12 12.3 1 2 2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.5 2.2-.3z" fill="currentColor" stroke="none"/>',
    flag: '<path d="M5 22V3"/><path d="M5 4h12l-2.4 4L17 12H5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><circle cx="12" cy="7.8" r="1.1" fill="currentColor" stroke="none"/>',
    layers: '<path d="m12 2.5 9 5-9 5-9-5z"/><path d="m3 12.5 9 5 9-5"/><path d="m3 17.5 9 5 9-5"/>',
    brain: '<path d="M12 3.5a3 3 0 0 0-3 3 3 3 0 0 0-1.5 5.6A3 3 0 0 0 9 17.5a3 3 0 0 0 3 3z"/><path d="M12 3.5a3 3 0 0 1 3 3 3 3 0 0 1 1.5 5.6A3 3 0 0 1 15 17.5a3 3 0 0 1-3 3z"/><path d="M9 9h6M9 14h6"/>',
    playlist: '<path d="M3 6h12M3 11h12M3 16h8"/><circle cx="18" cy="16" r="3"/><path d="M21 16V5l-3 1"/>',
    door: '<path d="M4 21V4a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v17"/><path d="M2 21h20"/><circle cx="15" cy="12" r="1" fill="currentColor" stroke="none"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>',
    upload: '<path d="M12 21V9M7 14l5-5 5 5M4 4h16"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
    pin: '<path d="M12 22s7-6.4 7-12A7 7 0 0 0 5 10c0 5.6 7 12 7 12z"/><circle cx="12" cy="9.8" r="2.6"/>',
    rocket: '<path d="M12 15.5 8.5 12c1.4-4.8 5-8.4 9.8-9.8L20 3.4c-1.4 4.8-5 8.4-9.8 9.8z"/><path d="M8.5 12 4 13.5 3 17l3.5-1M12 15.5 10.5 20 14 21l1-4.5"/><circle cx="15.5" cy="7.5" r="1.4"/>',
    hourglass: '<path d="M6 2.5h12M6 21.5h12M7 2.5v3.2c0 3 5 4.3 5 6.3s-5 3.3-5 6.3v3.2M17 2.5v3.2c0 3-5 4.3-5 6.3s5 3.3 5 6.3v3.2"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1.2"/><path d="M5 12v8.5h14V12M12 8v12.5"/><path d="M12 8S10.5 3 8 3a2.5 2.5 0 0 0 0 5zM12 8s1.5-5 4-5a2.5 2.5 0 0 1 0 5z"/>',
    firework: '<path d="M12 12v-2M12 14v2M9 12H7M17 12h-2M9.9 9.9 8.5 8.5M15.5 15.5l-1.4-1.4M14.1 9.9l1.4-1.4M8.5 15.5l1.4-1.4"/><circle cx="12" cy="12" r="2.4"/>',
    hand: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12M11 12V4.5a1.5 1.5 0 0 1 3 0V12M14 12V6.5a1.5 1.5 0 0 1 3 0v8.5a6 6 0 0 1-6 6h-1a6 6 0 0 1-5.2-3L3.5 15a1.6 1.6 0 0 1 2.6-1.8L8 15"/>'
  };

  function icon(name, cls, extra) {
    const body = P[name] || P.sparkles;
    return '<svg class="ico ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (extra || '') + '>' + body + '</svg>';
  }
  window.ICON = icon;

  /* ---------- 语言世界纹章（每种语言一个几何徽记） ---------- */
  const CRESTS = {
    en: '<path d="M32 6 52 14v18c0 12-8.5 20.5-20 26-11.5-5.5-20-14-20-26V14z" fill="url(#cg1)" opacity=".22"/><path d="M32 6 52 14v18c0 12-8.5 20.5-20 26-11.5-5.5-20-14-20-26V14z" fill="none" stroke="url(#cg1)" stroke-width="2"/><path d="M24 40c0-9 3.6-17 8-21 4.4 4 8 12 8 21" fill="none" stroke="url(#cg1)" stroke-width="2.4" stroke-linecap="round"/><circle cx="32" cy="27" r="3.4" fill="url(#cg1)"/>',
    ja: '<circle cx="32" cy="32" r="20" fill="none" stroke="url(#cg1)" stroke-width="2"/><path d="M32 15c5 0 8 3.4 8 7.6 0 5-5 6.8-5 11.2 0 3 2 5.2 5 5.2M32 15c-5 0-8 3.4-8 7.6 0 5 5 6.8 5 11.2 0 3-2 5.2-5 5.2M25 26h14" fill="none" stroke="url(#cg1)" stroke-width="2.4" stroke-linecap="round"/>',
    es: '<path d="M12 32c0-11 9-20 20-20 5 0 9.6 1.8 13 4.8M52 32c0 11-9 20-20 20-5 0-9.6-1.8-13-4.8" fill="none" stroke="url(#cg1)" stroke-width="2.4"/><circle cx="32" cy="32" r="7" fill="none" stroke="url(#cg1)" stroke-width="2.4"/><circle cx="32" cy="32" r="2.4" fill="url(#cg1)"/>',
    fr: '<path d="M32 10 50 42H14z" fill="none" stroke="url(#cg1)" stroke-width="2.2" stroke-linejoin="round"/><path d="M24 34h16M32 10v24" stroke="url(#cg1)" stroke-width="2" opacity=".7"/><circle cx="32" cy="24" r="2.6" fill="url(#cg1)"/>',
    ko: '<circle cx="32" cy="32" r="19" fill="none" stroke="url(#cg1)" stroke-width="2"/><path d="M32 15v17l9 6M23 40l9-8" fill="none" stroke="url(#cg1)" stroke-width="2.4" stroke-linecap="round"/><circle cx="20" cy="20" r="1.6" fill="url(#cg1)"/><circle cx="44" cy="44" r="1.6" fill="url(#cg1)"/>'
  };
  window.crestArt = function (langId, gid) {
    return '<svg viewBox="0 0 64 64" class="crest-svg" aria-hidden="true"><defs><linearGradient id="cg1" x1="0" y1="0" x2="1" y2="1"><stop stop-color="var(--crest-a, #8f7bff)"/><stop offset="1" stop-color="var(--crest-b, #3fe0d0)"/></linearGradient></defs>' + (CRESTS[langId] || CRESTS.en) + '</svg>';
  };

  /* ---------- 语灵宠物（可通过颜色参数化） ---------- */
  let spiritUid = 0;
  window.spiritArt = function (mood, colors) {
    const uid = 'sp' + (++spiritUid);
    const c = colors || ['#b9a5ff', '#8f7bff', '#5f7bff'];
    const glow = c[1];
    const eyeShapes = mood === 'wink'
      ? '<path d="M70 82q6-7 12 0" fill="none" stroke="#1b2344" stroke-width="4" stroke-linecap="round"/><circle cx="105" cy="84" r="6" fill="#1b2344"/>'
      : mood === 'star'
        ? '<path d="M66 84l5-6 5 6-5 5zM99 84l5-6 5 6-5 5z" fill="#1b2344"/>'
        : mood === 'sleep'
          ? '<path d="M66 85q7 5 14 0M99 85q7 5 14 0" fill="none" stroke="#1b2344" stroke-width="4" stroke-linecap="round"/>'
          : '<ellipse cx="73" cy="84" rx="6.4" ry="8" fill="#1b2344"/><ellipse cx="105" cy="84" rx="6.4" ry="8" fill="#1b2344"/><circle cx="75" cy="81" r="2.2" fill="#fff"/><circle cx="107" cy="81" r="2.2" fill="#fff"/>';
    return `
<svg viewBox="0 0 180 180" class="spirit-svg" aria-hidden="true">
  <defs>
    <linearGradient id="${uid}-body" x1=".2" y1="0" x2=".8" y2="1">
      <stop stop-color="${c[0]}"/><stop offset=".45" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/>
    </linearGradient>
    <linearGradient id="${uid}-belly" x1="0" y1="0" x2="1" y2="1">
      <stop stop-color="#f6f2ff"/><stop offset="1" stop-color="#dbe6ff"/>
    </linearGradient>
    <radialGradient id="${uid}-glow" cx=".5" cy=".5" r=".5">
      <stop stop-color="${glow}" stop-opacity=".6"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="${uid}-horn" x1="0" y1="0" x2="0" y2="1">
      <stop stop-color="#ffe9a8"/><stop offset="1" stop-color="#ffb84d"/>
    </linearGradient>
  </defs>
  <ellipse cx="90" cy="96" rx="74" ry="70" fill="url(#${uid}-glow)"/>
  <ellipse cx="90" cy="160" rx="40" ry="7" fill="#0a0f22" opacity=".45"/>
  <path d="M56 37c-6-14 2-22 10-24-1 10 2 17 8 20z" fill="url(#${uid}-horn)"/>
  <path d="M124 37c6-14-2-22-10-24 1 10-2 17-8 20z" fill="url(#${uid}-horn)"/>
  <path d="M90 24c-27 0-46 17-46 42 0 8 2 13 2 20 0 15-7 22-7 33 0 17 22 27 51 27s51-10 51-27c0-11-7-18-7-33 0-7 2-12 2-20 0-25-19-42-46-42z" fill="url(#${uid}-body)"/>
  <path d="M90 96c-17 0-31 10-31 25 0 12 14 20 31 20s31-8 31-20c0-15-14-25-31-25z" fill="url(#${uid}-belly)" opacity=".92"/>
  <path d="M38 96c-9 2-15 9-14 17 1 7 7 11 14 10" fill="${c[1]}" opacity=".85"/>
  <path d="M142 96c9 2 15 9 14 17-1 7-7 11-14 10" fill="${c[1]}" opacity=".85"/>
  <ellipse cx="90" cy="70" rx="13" ry="9" fill="#ffd0e0" opacity=".28"/>
  ${eyeShapes}
  <path d="M86 97q4 4 8 0" fill="none" stroke="#6c5f9e" stroke-width="3" stroke-linecap="round"/>
  <ellipse cx="55" cy="103" rx="8" ry="5" fill="#ff9ec4" opacity=".45"/>
  <ellipse cx="125" cy="103" rx="8" ry="5" fill="#ff9ec4" opacity=".45"/>
  <path d="M90 18v-8M90 10l-6-4M90 10l6-4" stroke="#ffd97a" stroke-width="3" stroke-linecap="round"/>
  <circle cx="90" cy="8" r="3" fill="#ffe9a8"/>
  <path d="M56 64c-3-6-9-8-13-6 2 5 7 8 13 6zM124 64c3-6 9-8 13-6-2 5-7 8-13 6z" fill="${c[2]}" opacity=".8"/>
</svg>`;
  };

  /* ---------- 头像纹章 ---------- */
  const RUNE = {
    leaf: '<path d="M32 52c-10-2-18-10-18-22 12 0 20 8 22 18M14 30c8 0 16 6 18 16M26 40c6-14 20-18 32-12-2 12-14 20-26 18" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
    bolt: '<path d="M36 8 18 38h12l-4 18 20-32H34z" fill="#fff" opacity=".92"/>',
    moon: '<path d="M40 10a22 22 0 1 0 0 44 26 26 0 0 1 0-44z" fill="#fff" opacity=".9"/>',
    flame: '<path d="M32 52c10 0 16-7 16-16 0-8-5-13-8-19-1 5-4 7-7 9 1-6-1-12-5-16 0 9-12 14-12 26 0 9 7 16 16 16z" fill="#fff" opacity=".9"/>',
    wave: '<path d="M10 34c6-8 12-8 18 0s12 8 18 0 12-8 16 0M10 44c6-8 12-8 18 0s12 8 18 0 12-8 16 0" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>',
    star: '<path d="m32 12 6 13 14 2-10 10 2 14-12-7-12 7 2-14-10-10 14-2z" fill="#fff" opacity=".9"/>'
  };
  window.avatarArt = function (av) {
    return '<svg viewBox="0 0 64 64" class="avatar-svg" aria-hidden="true"><defs><linearGradient id="av-' + av.id + '" x1="0" y1="0" x2="1" y2="1"><stop stop-color="' + av.c1 + '"/><stop offset="1" stop-color="' + av.c2 + '"/></linearGradient></defs><rect width="64" height="64" fill="url(#av-' + av.id + ')"/><circle cx="32" cy="32" r="26" fill="#0b1022" opacity=".18"/><g>' + (RUNE[av.rune] || RUNE.star) + '</g></svg>';
  };
})();
