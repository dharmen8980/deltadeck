import { Section } from "@/components/layout/section";
import { FEATURES } from "@/content/features";

export function Features() {
  return (
    <Section
      id="features"
      title="Built for reviewing AI work"
      intro="For tech leads and developers who spend the day checking what agents wrote. PMs reading the docs are welcome too."
    >
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(({ icon: Icon, title, body }) => (
          <li key={title} className="rounded-xl border bg-card p-5">
            <Icon className="size-5 text-muted-foreground" aria-hidden />
            <h3 className="mt-3 font-semibold">{title}</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {body}
            </p>
          </li>
        ))}
        <li className="rounded-xl border border-dashed p-5 text-sm leading-6 text-muted-foreground">
          <h3 className="text-base font-semibold text-foreground">
            Opens what agents touch
          </h3>
          <p className="mt-2">
            Markdown with mermaid, Word .docx, source code with an outline,
            JSON, CSV and xlsx tables, images, PDFs and large logs. Markdown and
            .docx export to PDF.
          </p>
          <p className="mt-2">
            Big tables and files stay quick: tables page through every row and
            only what is on screen is drawn. Code themes (Default, Dracula,
            Dark+), back / forward and keyboard shortcuts.
          </p>
        </li>
      </ul>
    </Section>
  );
}
