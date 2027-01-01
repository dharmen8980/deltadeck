import { GithubIcon } from "@/components/github-icon";
import { Button } from "@/components/ui/button";
import { NAV_LINKS } from "@/content/nav";
import { REPO_URL } from "@/lib/site";

const NAV_LINK_CLASS = "rounded-md px-2.5 py-1.5 text-muted-foreground hover:text-foreground";
const NAV_LINK_DESKTOP_CLASS = `hidden ${NAV_LINK_CLASS} sm:block`;

export function Header() {
  return (
    <header className="sticky top-0 z-20 border-b bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <a href="#top" className="flex items-center gap-2 font-semibold">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="" width={24} height={24} />
          DeltaDeck
        </a>
        <nav
          aria-label="Sections"
          className="ml-auto flex items-center gap-1 text-sm"
        >
          {NAV_LINKS.map(({ href, label, hideOnMobile }) => (
            <a
              key={href}
              href={href}
              className={hideOnMobile ? NAV_LINK_DESKTOP_CLASS : NAV_LINK_CLASS}
            >
              {label}
            </a>
          ))}
          <Button asChild variant="ghost" size="icon-sm">
            <a href={REPO_URL} aria-label="DeltaDeck on GitHub">
              <GithubIcon className="size-4" />
            </a>
          </Button>
        </nav>
      </div>
    </header>
  );
}
