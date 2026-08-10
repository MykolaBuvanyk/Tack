import type { AuthError } from "@supabase/supabase-js";

const AUTH_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  invalid_credentials: "Неправильна email-адреса або пароль.",
  email_not_confirmed: "Підтвердьте email-адресу перед входом.",
  user_already_exists: "Акаунт із цією email-адресою вже існує.",
  weak_password: "Оберіть надійніший пароль.",
  over_email_send_rate_limit: "Забагато листів. Спробуйте пізніше.",
};

export function getAuthErrorMessage(error: AuthError) {
  return (
    AUTH_ERROR_MESSAGES[error.code ?? ""] ??
    "Не вдалося виконати запит. Спробуйте ще раз."
  );
}
