import { GithubIcon } from "@/components/github-icon";
import { REPO_URL } from "@/lib/site";

export function Footer() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:px-6">
        <span className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="" width={18} height={18} />
          DeltaDeck · Made for reviewing AI work
        </span>
        <span className="flex gap-4 sm:ml-auto">
          <a
            href={REPO_URL}
            className="inline-flex items-center gap-1.5 hover:text-foreground"
          >
            <GithubIcon className="size-3.5" /> GitHub
          </a>
          <a
            href={`${REPO_URL}/blob/main/LICENSE`}
            className="hover:text-foreground"
          >
            MIT License
          </a>
        </span>
      </div>
    </footer>
  );
}
