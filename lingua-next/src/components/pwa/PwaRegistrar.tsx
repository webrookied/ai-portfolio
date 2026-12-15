"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { useOnlineStatus } from "@/lib/online";

/**
 * PWA 运行时（V4 §1.6.3 / §1.6.4）。
 *
 * 三件事，都刻意做成「不打断答题」：
 *   1. 注册 service worker：/sw.js?b=<BUILD_ID>，scope "/"，updateViaCache "none"，
 *      启动时额外调一次 registration.update()。
 *   2. 更新提示：新 SW 进入 waiting → 顶部出现非模态纸卡；用户点「更新」并二次确认后
 *      才 postMessage(SKIP_WAITING) → 监听 controllerchange（一次性标记防循环）→ reload。
 *      用户不点就一直是旧版本，绝不自动刷新（否则未提交的输入会丢）。
 *   3. 离线提示：离线时顶部细条「当前离线，答题无法提交」，恢复后短暂提示「已恢复」。
 *
 * 不支持 SW / 注册失败：静默降级，只 console.warn，页面功能完全不受影响。
 */

const BUILD_ID = process.env.NEXT_PUBLIC_APP_BUILD_ID ?? "dev";

export function PwaRegistrar() {
  const online = useOnlineStatus();
  const [updateReady, setUpdateReady] = useState(false);
  const [updateHidden, setUpdateHidden] = useState(false);
  const [restored, setRestored] = useState(false);

  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const reloadingRef = useRef(false);
  const wasOnlineRef = useRef(true);

  // 在线状态迁移：断开立刻提示；恢复时提示「已恢复」并在 4 秒后自动收起。
  // setState 一律放在定时器回调里（不在 effect 体内同步执行），避免级联渲染。
  useEffect(() => {
    if (!online) {
      wasOnlineRef.current = false;
      const clear = window.setTimeout(() => setRestored(false), 0);
      return () => window.clearTimeout(clear);
    }
    if (wasOnlineRef.current) return undefined;
    wasOnlineRef.current = true;
    const show = window.setTimeout(() => setRestored(true), 0);
    const hide = window.setTimeout(() => setRestored(false), 4000);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
    };
  }, [online]);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) {
      console.warn("[pwa] 当前浏览器不支持 service worker，已降级为普通网页");
      return;
    }

    let disposed = false;

    const flagWaiting = (registration: ServiceWorkerRegistration): void => {
      // 没有 controller 说明是首次安装，不算「有新版本」
      if (registration.waiting !== null && navigator.serviceWorker.controller !== null) {
        setUpdateReady(true);
      }
    };

    const register = async (): Promise<void> => {
      try {
        const registration = await navigator.serviceWorker.register(
          `/sw.js?b=${encodeURIComponent(BUILD_ID)}`,
          { scope: "/", updateViaCache: "none" },
        );
        if (disposed) return;

        registrationRef.current = registration;
        flagWaiting(registration);

        registration.addEventListener("updatefound", () => {
          const installing = registration.installing;
          if (installing === null) return;
          installing.addEventListener("statechange", () => {
            if (
              installing.state === "installed" &&
              navigator.serviceWorker.controller !== null
            ) {
              setUpdateReady(true);
            }
          });
        });

        // 每次启动都主动查一次更新（浏览器自身最短间隔仍会生效）
        await registration.update().catch(() => undefined);
      } catch (error) {
        // 注册失败（隐私模式、旧浏览器、HTTP 非 localhost）不影响页面功能
        console.warn("[pwa] service worker 注册失败，已降级", error);
      }
    };

    void register();

    const handleControllerChange = (): void => {
      if (!reloadingRef.current) return;
      reloadingRef.current = false;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", handleControllerChange);

    return () => {
      disposed = true;
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        handleControllerChange,
      );
    };
  }, []);

  const applyUpdate = useCallback((): void => {
    const waiting = registrationRef.current?.waiting ?? null;
    if (waiting === null) {
      // 没有 waiting（例如 SW 已被别处更新）：直接刷新拿最新资源
      window.location.reload();
      return;
    }
    // 答题中途刷新会丢未提交的输入，因此必须由用户确认（V4-P14）
    const confirmed = window.confirm(
      "更新会重新加载这一页。已提交的答题记录保存在服务器，不会丢失；尚未提交的输入会清空。现在更新？",
    );
    if (!confirmed) return;
    reloadingRef.current = true;
    waiting.postMessage({ type: "SKIP_WAITING" });
  }, []);

  const hideUpdate = useCallback((): void => {
    // 不点更新就收起提示：本次会话不再打扰，下次冷启动仍会提示
    setUpdateHidden(true);
  }, []);

  return (
    // 固定在顶部的一列提示：容器本身 pointer-events: none，不挡下面的答题区，
    // 只有提示卡自己可点。离线条与更新卡叠在同一列，不会互相覆盖。
    <div className="journal-pwa-stack">
      {!online ? (
        <div className="journal-offline-bar" role="status" aria-live="polite">
          <span className="journal-offline-bar__dot" aria-hidden="true" />
          当前离线，答题无法提交
        </div>
      ) : restored ? (
        <div className="journal-offline-bar is-restored" role="status" aria-live="polite">
          <span className="journal-offline-bar__dot" aria-hidden="true" />
          已恢复网络
        </div>
      ) : null}

      {updateReady && !updateHidden ? (
        <div className="journal-update-card" role="status">
          <div className="journal-update-card__body">
            <b>有新版本</b>
            <p>更新后重新加载这一页，已答题目不会丢。</p>
          </div>
          <div className="journal-update-card__actions">
            <button
              type="button"
              className="journal-btn journal-btn--citrus journal-btn--sm"
              onClick={applyUpdate}
            >
              更新
            </button>
            <button
              type="button"
              className="journal-update-card__close"
              onClick={hideUpdate}
              aria-label="关闭更新提示"
            >
              ×
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default PwaRegistrar;
