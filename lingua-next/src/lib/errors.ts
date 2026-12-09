/**
 * 领域错误类型。路由层据此集中映射 HTTP 状态码，
 * 业务代码里不出现 next/server 的响应对象，保持分层干净。
 */
export type AppErrorCode =
  | "unauthorized"
  | "not_found"
  | "validation"
  | "conflict"
  | "db_error"
  | "internal";

const STATUS_BY_CODE: Record<AppErrorCode, number> = {
  unauthorized: 401,
  not_found: 404,
  validation: 400,
  conflict: 409,
  db_error: 502,
  internal: 500,
};

export class AppError extends Error {
  readonly code: AppErrorCode;
  override readonly cause?: unknown;

  constructor(code: AppErrorCode, message: string, cause?: unknown) {
    super(message);
    this.name = "AppError";
    this.code = code;
    if (cause !== undefined) {
      this.cause = cause;
    }
  }

  get status(): number {
    return STATUS_BY_CODE[this.code];
  }

  /** 对外暴露的安全信息：不把数据库内部细节漏给客户端 */
  toPublicJSON(): { code: AppErrorCode; message: string } {
    if (this.code === "db_error" || this.code === "internal") {
      return { code: this.code, message: "服务暂时不可用，请稍后重试" };
    }
    return { code: this.code, message: this.message };
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "请先登录") {
    super("unauthorized", message);
    this.name = "UnauthorizedError";
  }
}

export class NotFoundError extends AppError {
  constructor(message = "资源不存在") {
    super("not_found", message);
    this.name = "NotFoundError";
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super("validation", message);
    this.name = "ValidationError";
  }
}

export class DatabaseError extends AppError {
  constructor(message: string, cause?: unknown) {
    super("db_error", message, cause);
    this.name = "DatabaseError";
  }
}

export function isAppError(value: unknown): value is AppError {
  return value instanceof AppError;
}
