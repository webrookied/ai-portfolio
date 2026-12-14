"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";

/** 退出登录：调用服务端接口清会话，再回登录页 */
export function SignOutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  const handleClick = useCallback(async () => {
    setPending(true);
    try {
      await fetch("/api/auth/sign-out", { method: "POST" });
    } finally {
      setPending(false);
      router.replace("/login");
      router.refresh();
    }
  }, [router]);

  return (
    <button
      type="button"
      className="journal-btn journal-btn--ghost journal-btn--sm"
      onClick={() => {
        void handleClick();
      }}
      disabled={pending}
    >
      {pending ? "退出中…" : "退出登录"}
    </button>
  );
}
