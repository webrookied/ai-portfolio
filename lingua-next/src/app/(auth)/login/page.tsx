import type { Metadata } from "next";

import { LoginForm } from "@/components/auth/LoginForm";
import { Momo } from "@/components/journal/Momo";

export const metadata: Metadata = {
  title: "登录 · LINGUA 语灵纪元",
};

/**
 * 登录页（日光手账封面）。
 * 左侧是手账封面式介绍，右侧是可登录/注册的胶带纸卡；
 * 鉴权逻辑全部在 LoginForm → /api/auth/* → auth-service，这里只负责版式。
 */
export default function LoginPage() {
  return (
    <section className="journal-auth">
      <div className="journal-auth__hero">
        <div className="journal-auth__brand">
          <span className="journal-auth__mark">L</span>
          <div>
            <b>LINGUA</b>
            <small>语灵纪元</small>
          </div>
        </div>

        <p className="journal-kicker">DAILY JOURNAL · 日光手账</p>
        <h1 className="journal-auth__headline">
          把今天学的词，
          <br />
          写进<span className="journal-hl">手账</span>里。
        </h1>
        <p className="journal-auth__lead">
          登录后翻开今天这一页：先复习到期的词，再认识几张新词，最后用一组小测把它们钉牢。
          答完就结算，不留尾巴。
        </p>

        <ol className="journal-auth__steps">
          <li>
            <span>01</span>
            <b>复习词</b>
            <small>到期的词先来报到</small>
          </li>
          <li>
            <span>02</span>
            <b>新词</b>
            <small>每天补几张新卡片</small>
          </li>
          <li>
            <span>03</span>
            <b>小测</b>
            <small>答完即结算墨点</small>
          </li>
        </ol>

        <div className="journal-auth__momo">
          <Momo className="journal-auth__momo-art" />
          <p className="journal-bubble">我是纸灵 Momo，今天也一起翻一页吧。</p>
        </div>
      </div>

      <div className="journal-auth__panel">
        <LoginForm />
      </div>
    </section>
  );
}
