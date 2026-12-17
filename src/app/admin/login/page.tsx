import Image from "next/image";
import Link from "next/link";
import { ROLE_INFO } from "@/lib/roles";
import LoginForm from "./LoginForm";

export const metadata = { title: "Sign in" };

/** One door for every kind of admin; what each sees afterwards follows from their role. */
export default function LoginPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-coal px-4 py-10 text-light">
      <div className="w-full max-w-md">
        <div className="mb-8 flex items-center gap-4">
          <Image src="/logo.jpg" alt="" width={64} height={64} className="h-16 w-16 rounded-full ring-2 ring-signal" priority />
          <div>
            <h1 className="font-display text-3xl font-bold leading-none">NRMU Admin</h1>
            <p className="mt-1 text-sm text-dim">Northern Railway Men&apos;s Union</p>
          </div>
        </div>
        <LoginForm />
        <p className="mt-4 text-center text-sm text-dim">{ROLE_INFO.map((r) => r.label).join(" · ")}</p>
        <p className="mt-4 text-center">
          <Link href="/en" className="inline-flex min-h-11 items-center text-sm font-semibold text-soft hover:underline">
            ← Back to the website
          </Link>
        </p>
      </div>
    </main>
  );
}
