import { LoginForm } from "@/client/features/auth/login-form";
import { AuthPageShell } from "@/client/modules/auth-page/ui/auth-page-shell";

type LoginPageProps = Readonly<{
  hasCallbackError: boolean;
}>;

export function LoginPage({ hasCallbackError }: LoginPageProps) {
  return (
    <AuthPageShell
      eyebrow="З поверненням"
      title="Увійти в Tack"
      description="Продовжуйте роботу зі своїми спільними дошками."
    >
      <LoginForm hasCallbackError={hasCallbackError} />
    </AuthPageShell>
  );
}
