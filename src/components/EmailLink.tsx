/** A person's e-mail address, shown the same way everywhere a person is listed. A long address wraps inside its box. */
export default function EmailLink({ email, className = "" }: { email: string; className?: string }) {
  return (
    <a href={`mailto:${email}`} className={`flex min-h-9 max-w-full items-center gap-1.5 text-sm font-medium text-ink hover:text-brand ${className}`}>
      <span aria-hidden>✉</span>
      <span className="min-w-0 text-[0.8125rem] [overflow-wrap:anywhere] sm:text-sm">
        {email.slice(0, email.indexOf("@"))}
        <wbr />
        {email.slice(email.indexOf("@"))}
      </span>
    </a>
  );
}
