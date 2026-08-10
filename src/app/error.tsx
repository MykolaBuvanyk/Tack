"use client";

type GlobalErrorProps = Readonly<{
  reset: () => void;
}>;

export default function GlobalError({ reset }: GlobalErrorProps) {
  return (
    <main className="home">
      <section className="home__card">
        <h1>Сталася помилка</h1>
        <button type="button" onClick={reset}>
          Спробувати ще раз
        </button>
      </section>
    </main>
  );
}
