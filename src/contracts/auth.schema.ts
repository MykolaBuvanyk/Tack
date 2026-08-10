import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Введіть коректну email-адресу")),
  password: z.string().min(1, "Введіть пароль"),
});

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Введіть ім’я")
      .max(60, "Ім’я не може перевищувати 60 символів"),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.email("Введіть коректну email-адресу")),
    password: z
      .string()
      .min(8, "Пароль повинен містити щонайменше 8 символів")
      .max(72, "Пароль не може перевищувати 72 символи"),
    confirmPassword: z.string(),
  })
  .refine(({ confirmPassword, password }) => confirmPassword === password, {
    message: "Паролі не збігаються",
    path: ["confirmPassword"],
  });

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
