"use client";

import { useSyncExternalStore } from "react";

/**
 * 在线状态（单点实现）。
 * 今日页需要它禁用提交，PwaRegistrar 需要它显示离线提示条；
 * 两处共用同一个订阅，避免各自写一份监听后状态不一致。
 *
 * 服务端渲染与首帧hydration 一律返回 true：SSR 拿不到 navigator.onLine，
 * 若首帧就按离线渲染会造成 hydration 不匹配；真实断网时 hydrate 后立刻纠正。
 */
function subscribe(onStoreChange: () => void): () => void {
  window.addEventListener("online", onStoreChange);
  window.addEventListener("offline", onStoreChange);
  return () => {
    window.removeEventListener("online", onStoreChange);
    window.removeEventListener("offline", onStoreChange);
  };
}

function getSnapshot(): boolean {
  return navigator.onLine;
}

function getServerSnapshot(): boolean {
  return true;
}

export function useOnlineStatus(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
