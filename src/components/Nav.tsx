"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function Nav() {
  const router = useRouter();

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <nav className="border-b bg-white">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="text-lg font-bold text-orange-600">
          My Recipes
        </Link>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <Link href="/pantry" className="hover:text-orange-600">
            Pantry ingredients
          </Link>
          <Link href="/what-can-i-make" className="hover:text-orange-600">
            What can I make?
          </Link>
          <Link
            href="/recipes/new"
            className="rounded-lg bg-orange-600 px-3 py-1.5 font-medium text-white"
          >
            + Add recipe
          </Link>
          <button onClick={signOut} className="text-gray-500 hover:text-gray-800">
            Sign out
          </button>
        </div>
      </div>
    </nav>
  );
}
