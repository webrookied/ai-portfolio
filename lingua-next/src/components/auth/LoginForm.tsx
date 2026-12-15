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

/**
 * 登录 / 注册表单（浏览器不接触任何 Supabase key，只调用本站 API）。
 * 提交逻辑与旧版保持一致：成功走 router.replace('/daily')，
 * 需要邮箱确认时切回登录态并给出提示。
 */
export function LoginForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const switchMode = useCallback((next: Mode) => {
    setMode(next);
    setError(null);
    setHint(null);
  }, []);

  const handleSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setPending(true);
      setError(null);
      setHint(null);

      try {
        const response = await fetch(
          mode === "sign-in" ? "/api/auth/sign-in" : "/api/auth/sign-up",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password }),
          },
        );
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
    <form className="journal-auth-card" onSubmit={handleSubmit}>
      <span className="journal-auth-card__stamp" aria-hidden="true">
        DAILY
        <br />
        JOURNAL
      </span>

      <p className="journal-kicker">LINGUA · 手账 No.01</p>
      <h2 className="journal-auth-card__title">
        {mode === "sign-in" ? "欢迎回来" : "新建一本手账"}
      </h2>
      <p className="journal-auth-card__sub">
        {mode === "sign-in"
          ? "登录后继续写今天这一页。"
          : "注册一个账号，学习进度会跟着你走。"}
      </p>

      <div className="journal-tabs" role="group" aria-label="登录或注册">
        <button
          type="button"
          className={`journal-tabs__btn ${mode === "sign-in" ? "is-active" : ""}`}
          aria-pressed={mode === "sign-in"}
          onClick={() => switchMode("sign-in")}
        >
          登录
        </button>
        <button
          type="button"
          className={`journal-tabs__btn ${mode === "sign-up" ? "is-active" : ""}`}
          aria-pressed={mode === "sign-up"}
          onClick={() => switchMode("sign-up")}
        >
          注册
        </button>
      </div>

      <div className="journal-field">
        <label className="journal-field__label" htmlFor="email">
          邮箱
        </label>
        <input
          id="email"
          name="email"
          className="journal-input"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </div>

      <div className="journal-field">
        <label className="journal-field__label" htmlFor="password">
          密码（至少 8 位）
        </label>
        <input
          id="password"
          name="password"
          className="journal-input"
          type="password"
          autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
          minLength={8}
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>

      {error !== null ? (
        <p className="journal-error" role="alert">
          {error}
        </p>
      ) : null}
      {hint !== null ? <p className="journal-hint">{hint}</p> : null}

      <button
        className="journal-btn journal-btn--citrus journal-btn--block"
        type="submit"
        disabled={pending}
      >
        {pending ? "处理中…" : mode === "sign-in" ? "翻开今日手账" : "注册并进入"}
      </button>

      <p className="journal-auth-card__legal">账号只用于保存你的学习进度。</p>
    </form>
  );
}
