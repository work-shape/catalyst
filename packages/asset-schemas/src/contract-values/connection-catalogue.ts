/** The parts a catalogue entry can bring: tools agents call, or a Knowledge Base source. */
export const CATALOGUE_PARTS = ["tools", "source"] as const;
export type CataloguePart = (typeof CATALOGUE_PARTS)[number];

/**
 * The categories a catalogue entry's card is filed under, by the work a person does with the
 * service: mail and calendar, files and documents, notes and knowledge, projects and tasks,
 * customers and sales, accounting, payments and banking, databases, and everything else. The
 * order is the one a picker shows its headings in. A value is only ever added: an entry
 * written against an earlier list keeps loading.
 */
export const CATALOGUE_CATEGORIES = [
  "mail",
  "files",
  "notes",
  "projects",
  "crm",
  "accounting",
  "payments",
  "databases",
  "other"
] as const;
export type CatalogueCategory = (typeof CATALOGUE_CATEGORIES)[number];
