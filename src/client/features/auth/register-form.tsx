"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { getAuthErrorMessage } from "@/client/features/auth/auth-error";
import { createSupabaseBrowserClient } from "@/client/shared/api/supabase-browser";
import { registerSchema, type RegisterInput } from "@/contracts/auth.schema";

export function RegisterForm() {
  const router = useRouter();
  const [requestError, setRequestError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = handleSubmit(async (input) => {
    setRequestError(null);
    setSuccessMessage(null);

    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase.auth.signUp({
        email: input.email,
        password: input.password,
        options: {
          data: { name: input.name },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        setRequestError(getAuthErrorMessage(error));
        return;
      }

      if (data.session) {
        router.replace("/");
        router.refresh();
        return;
      }

      setSuccessMessage("Перевірте пошту та підтвердьте реєстрацію.");
    } catch {
      setRequestError("Сервіс авторизації недоступний. Спробуйте ще раз.");
    }
  });

  return (
    <form className="auth-form" onSubmit={onSubmit} noValidate>
      <label className="field">
        <span>Ім’я</span>
        <input
          type="text"
          autoComplete="name"
          aria-invalid={Boolean(errors.name)}
          {...register("name")}
        />
        {errors.name ? <small>{errors.name.message}</small> : null}
      </label>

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
          autoComplete="new-password"
          aria-invalid={Boolean(errors.password)}
          {...register("password")}
        />
        {errors.password ? <small>{errors.password.message}</small> : null}
      </label>

      <label className="field">
        <span>Повторіть пароль</span>
        <input
          type="password"
          autoComplete="new-password"
          aria-invalid={Boolean(errors.confirmPassword)}
          {...register("confirmPassword")}
        />
        {errors.confirmPassword ? (
          <small>{errors.confirmPassword.message}</small>
        ) : null}
      </label>

      <p className="form-message" aria-live="polite">
        {requestError ?? successMessage}
      </p>

      <button className="primary-button" type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Створюємо…" : "Створити акаунт"}
      </button>

      <p className="auth-form__switch">
        Уже маєте акаунт? <Link href="/login">Увійти</Link>
      </p>
    </form>
  );
}
