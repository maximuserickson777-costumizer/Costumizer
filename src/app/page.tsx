import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function Home() {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (user) redirect("/dashboard");
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <section className="sticker max-w-md p-10 text-center">
        <p className="text-4xl" aria-hidden>✨🧵✨</p>
        <h1 className="font-display mt-3 text-4xl font-semibold">Cosplanner</h1>
        <p className="mt-2 text-lg">plan it, build it, wear it ✨</p>
        <div className="mt-8 flex justify-center gap-3">
          <Link
            href="/login"
            className="font-display rounded-full bg-candy px-6 py-2 font-medium text-ink shadow-[0_4px_0_rgb(59_47_92/0.15)] transition hover:-translate-y-0.5"
          >
            Log in
          </Link>
          <Link
            href="/signup"
            className="font-display rounded-full bg-lilac px-6 py-2 font-medium text-ink shadow-[0_4px_0_rgb(59_47_92/0.15)] transition hover:-translate-y-0.5"
          >
            Sign up
          </Link>
        </div>
      </section>
    </main>
  );
}
