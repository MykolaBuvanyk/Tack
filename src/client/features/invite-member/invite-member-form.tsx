"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { useInviteMember } from "@/client/features/invite-member/use-invite-member";
import {
  inviteBoardMemberSchema,
  type InviteBoardMemberInput,
} from "@/contracts/board.schema";

type InviteMemberFormProps = Readonly<{
  boardId: string;
}>;

export function InviteMemberForm({ boardId }: InviteMemberFormProps) {
  const inviteMember = useInviteMember(boardId);
  const {
    formState: { errors },
    handleSubmit,
    register,
    reset,
  } = useForm<InviteBoardMemberInput>({
    resolver: zodResolver(inviteBoardMemberSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = handleSubmit((input) => {
    inviteMember.mutate(input, { onSuccess: () => reset() });
  });

  return (
    <details className="invite-panel">
      <summary>Запросити editor</summary>
      <form className="invite-form" onSubmit={onSubmit} noValidate>
        <label className="field">
          <span>Email користувача</span>
          <input
            type="email"
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
            {...register("email")}
          />
          {errors.email ? <small>{errors.email.message}</small> : null}
        </label>
        <button
          className="secondary-button"
          type="submit"
          disabled={inviteMember.isPending}
        >
          {inviteMember.isPending ? "Запрошуємо…" : "Додати учасника"}
        </button>
        <p className="form-message" aria-live="polite">
          {inviteMember.error
            ? inviteMember.error.message
            : inviteMember.isSuccess
              ? "Учасника додано."
              : null}
        </p>
      </form>
    </details>
  );
}
