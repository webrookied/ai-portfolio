import type { Metadata } from "next";

import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "登录 · LINGUA 语灵纪元",
};

export default function LoginPage() {
  return (
    <section className="auth-screen">
      <LoginForm />
    </section>
  );
}
