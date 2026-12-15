"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * 我的页「重新校准」：读取设备时区，写 lingua-tz cookie 后刷新。
 * 与 TimeZoneSync 使用同一个 cookie 名与有效期，成功/失败都给出明确文案，
 * 不静默假装成功。
 */

const COOKIE_NAME = "lingua-tz";
const MAX_AGE_DAYS = 365;

export function TimezoneRecalibrate({ current }: { current: string }) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const handleClick = useCallback(() => {
    let zone = "";
    try {
      zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      zone = "";
    }

    if (zone === "") {
      setFailed(true);
      setMessage("无法读取设备时区，请检查浏览器设置");
      return;
    }

    if (zone === current) {
      setFailed(false);
      setMessage(`当前已是最新：${zone}`);
      return;
    }

    const expires = new Date();
    expires.setDate(expires.getDate() + MAX_AGE_DAYS);
    document.cookie = `${COOKIE_NAME}=${encodeURIComponent(zone)}; path=/; expires=${expires.toUTCString()}; samesite=lax`;
    setFailed(false);
    setMessage(`已按设备时区校准：${zone}`);
    router.refresh();
  }, [current, router]);

  return (
    <div className="journal-setting">
      <div className="journal-setting__main">
        <p className="journal-setting__label">本地时区</p>
        <p className="journal-setting__desc">
          当前：{current}。换设备或旅行后，按设备时区重新校准。
        </p>
      </div>
      <div className="journal-setting__action">
        <button
          className="journal-btn journal-btn--ghost journal-btn--sm"
          onClick={handleClick}
          type="button"
        >
          重新校准
        </button>
      </div>
      {message === null ? null : (
        <p
          className={
            failed
              ? "journal-setting__status is-error"
              : "journal-setting__status"
          }
          role="status"
        >
          {message}
        </p>
      )}
    </div>
  );
}

export default TimezoneRecalibrate;
