import { RegisterForm } from "@/client/features/auth/register-form";
import { AuthPageShell } from "@/client/modules/auth-page/ui/auth-page-shell";

export function RegisterPage() {
  return (
    <AuthPageShell
      eyebrow="Новий простір"
      title="Створити акаунт"
      description="Зареєструйтеся, щоб створювати дошки та запрошувати команду."
    >
      <RegisterForm />
    </AuthPageShell>
  );
}
