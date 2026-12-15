import "server-only";

import { z } from "zod";

import { DatabaseError, ValidationError } from "@/lib/errors";
import { createSupabaseClient } from "@/server/supabase/client";

/**
 * 鉴权用例层：邮箱密码注册/登录/登出。
 * 全部在服务端完成，浏览器既拿不到 key，也不直接和 Supabase Auth 通信。
 */

export const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email({ message: "邮箱格式不正确" }),
  password: z
    .string()
    .min(8, { message: "密码至少 8 位" })
    .max(72, { message: "密码过长" }),
});

export type Credentials = z.infer<typeof credentialsSchema>;

export interface AuthResult {
  userId: string | null;
  /** Supabase 项目若开启邮箱确认，注册后需要用户去收信 */
  needsEmailConfirm: boolean;
}

export async function signIn(credentials: Credentials): Promise<AuthResult> {
  const supabase = await createSupabaseClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: credentials.email,
    password: credentials.password,
  });

  if (error !== null) {
    // 凭据错误是用户输入问题（400），不能被包成 db_error 的 502，
    // 否则前端只能看到「服务暂时不可用」，也会误导用户。
    if (
      error.code === "invalid_credentials" ||
      error.message === "Invalid login credentials"
    ) {
      throw new ValidationError("邮箱或密码不正确");
    }
    throw new DatabaseError(`登录失败：${error.message}`, error);
  }

  return {
    userId: data.user?.id ?? null,
    needsEmailConfirm: data.session === null,
  };
}

export async function signUp(credentials: Credentials): Promise<AuthResult> {
  const supabase = await createSupabaseClient();
  const { data, error } = await supabase.auth.signUp({
    email: credentials.email,
    password: credentials.password,
  });

  if (error !== null) {
    throw new DatabaseError(`注册失败：${error.message}`, error);
  }

  return {
    userId: data.user?.id ?? null,
    needsEmailConfirm: data.session === null,
  };
}

export async function signOut(): Promise<void> {
  const supabase = await createSupabaseClient();
  const { error } = await supabase.auth.signOut();
  if (error !== null) {
    throw new DatabaseError(`退出登录失败：${error.message}`, error);
  }
}

/** 供页面层判断当前是否已登录（不抛错） */
export async function getCurrentUserId(): Promise<string | null> {
  const supabase = await createSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}

/** 当前账号的只读信息（我的页用）：邮箱与注册时刻，不读 user_metadata */
export interface AccountInfo {
  email: string | null;
  /** Supabase Auth 的 created_at（UTC ISO 字符串） */
  createdAt: string | null;
}

/** 供我的页读取账号信息（只读，不抛错；未登录时返回空字段） */
export async function getCurrentAccount(): Promise<AccountInfo> {
  const supabase = await createSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return {
    email: user?.email ?? null,
    createdAt: user?.created_at ?? null,
  };
}
