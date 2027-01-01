import { ArrowRight } from "lucide-react";
import { GithubIcon } from "@/components/github-icon";
import { MockApp } from "@/components/mock-app";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DESCRIPTION, REPO_URL } from "@/lib/site";

export function Hero() {
  return (
    <section
      aria-labelledby="hero-title"
      className="mx-auto max-w-6xl px-4 pt-8 pb-8 sm:px-6 sm:pt-12"
    >
      <Badge
        variant="outline"
        className="mb-6 h-6 gap-1.5 px-2.5 text-muted-foreground"
      >
        <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden />{" "}
        Free, open source, local only
      </Badge>
      <h1
        id="hero-title"
        className="text-5xl font-semibold tracking-tight sm:text-6xl"
      >
        DeltaDeck
      </h1>
      <p className="mt-4 text-2xl font-medium tracking-tight sm:text-3xl">
        Every change,{" "}
        <span className="text-amber-600 dark:text-amber-400">stacked</span> for
        review.
      </p>
      <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted-foreground">
        {DESCRIPTION}
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button asChild size="lg" className="h-10 px-4">
          <a href="#install">
            Install <ArrowRight data-icon="inline-end" />
          </a>
        </Button>
        <Button asChild size="lg" variant="outline" className="h-10 px-4">
          <a href={REPO_URL}>
            <GithubIcon className="size-4" /> View on GitHub
          </a>
        </Button>
      </div>
      <div className="mt-14">
        <MockApp />
      </div>
    </section>
  );
}
