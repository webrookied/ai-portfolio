"use client";

import { useCallback, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type Mode = "sign-in" | "sign-up";

interface ApiFailure {
  ok: false;
  error: { code: string; message: string };
}

function isFailure(payload: unknown): payload is ApiFailure {
  return (
    typeof payload === "object" &&
    payload !== null &&
    (payload as { ok?: unknown }).ok === false
  );
}

/** 登录 / 注册表单（浏览器不接触任何 Supabase key，只调用本站 API） */
export function LoginForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const handleSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setPending(true);
      setError(null);
      setHint(null);

      try {
        const response = await fetch(mode === "sign-in" ? "/api/auth/sign-in" : "/api/auth/sign-up", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const payload: unknown = await response.json();

        if (isFailure(payload)) {
          setError(payload.error.message);
          return;
        }

        const data = (payload as { data?: { needsEmailConfirm?: boolean } }).data;
        if (data?.needsEmailConfirm === true) {
          setHint("注册成功，请先到邮箱完成确认，再回来登录。");
          setMode("sign-in");
          return;
        }

        router.replace("/daily");
        router.refresh();
      } catch {
        setError("网络异常，请稍后重试");
      } finally {
        setPending(false);
      }
    },
    [email, mode, password, router],
  );

  return (
    <form className="auth-card" onSubmit={handleSubmit}>
      <h1 className="auth-card__title">
        {mode === "sign-in" ? "登录语灵纪元" : "注册新账号"}
      </h1>

      <div className="auth-field">
        <label className="auth-field__label" htmlFor="email">
          邮箱
        </label>
        <input
          id="email"
          name="email"
          className="auth-field__input"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </div>

      <div className="auth-field">
        <label className="auth-field__label" htmlFor="password">
          密码（至少 8 位）
        </label>
        <input
          id="password"
          name="password"
          className="auth-field__input"
          type="password"
          autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
          minLength={8}
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>

      {error !== null ? <p className="auth-error">{error}</p> : null}
      {hint !== null ? <p className="auth-hint">{hint}</p> : null}

      <button className="chip chip--gold" type="submit" disabled={pending}>
        {pending ? "处理中…" : mode === "sign-in" ? "登录" : "注册并登录"}
      </button>

      <button
        className="chip chip--violet"
        type="button"
        onClick={() => {
          setMode(mode === "sign-in" ? "sign-up" : "sign-in");
          setError(null);
          setHint(null);
        }}
      >
        {mode === "sign-in" ? "还没有账号？去注册" : "已有账号？去登录"}
      </button>
    </form>
  );
}
