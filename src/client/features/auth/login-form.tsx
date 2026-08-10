"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { getAuthErrorMessage } from "@/client/features/auth/auth-error";
import { createSupabaseBrowserClient } from "@/client/shared/api/supabase-browser";
import { loginSchema, type LoginInput } from "@/contracts/auth.schema";

type LoginFormProps = Readonly<{
  hasCallbackError: boolean;
}>;

export function LoginForm({ hasCallbackError }: LoginFormProps) {
  const router = useRouter();
  const [requestError, setRequestError] = useState<string | null>(
    hasCallbackError
      ? "Посилання для входу недійсне або прострочене."
      : null,
  );
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = handleSubmit(async (input) => {
    setRequestError(null);

    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithPassword(input);

      if (error) {
        setRequestError(getAuthErrorMessage(error));
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setRequestError("Сервіс авторизації недоступний. Спробуйте ще раз.");
    }
  });

  return (
    <form className="auth-form" onSubmit={onSubmit} noValidate>
      <label className="field">
        <span>Email</span>
        <input
          type="email"
          autoComplete="email"
          aria-invalid={Boolean(errors.email)}
          {...register("email")}
        />
        {errors.email ? <small>{errors.email.message}</small> : null}
      </label>

      <label className="field">
        <span>Пароль</span>
        <input
          type="password"
          autoComplete="current-password"
          aria-invalid={Boolean(errors.password)}
          {...register("password")}
        />
        {errors.password ? <small>{errors.password.message}</small> : null}
      </label>

      <p className="form-message" aria-live="polite">
        {requestError}
      </p>

      <button className="primary-button" type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Входимо…" : "Увійти"}
      </button>

      <p className="auth-form__switch">
        Немає акаунта? <Link href="/register">Зареєструватися</Link>
      </p>
    </form>
  );
}
