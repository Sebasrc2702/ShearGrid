import type { ReactNode } from 'react';

type Props = {
  titulo: string;
  descripcion: string;
  children?: ReactNode;
};

export function EstadoPortal({ titulo, descripcion, children }: Props) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-950 px-4 py-16 text-zinc-100">
      <section className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-900/70 p-8 text-center shadow-2xl">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.25em] text-amber-400">
          BarberFlow
        </p>
        <h1 className="text-2xl font-bold">{titulo}</h1>
        <p className="mt-3 text-sm leading-6 text-zinc-400">{descripcion}</p>
        <div className="mt-6">{children}</div>
      </section>
    </main>
  );
}
