export interface FoundItem {
  url: string;
  title: string;
  publishedAt: Date | null;
  summary: string | null;
}

export interface SourceAdapter {
  /** Matches sources.key in the database. */
  key: string;
  /** Bills are written up as proposals. */
  isBill?: boolean;
  /** Recent items, newest first. Errors are caught per source so one broken site doesn't stop the run. */
  list(): Promise<FoundItem[]>;
  /** Full text used for writing and checking. Defaults to fetching the item URL as HTML. */
  fullText?(item: FoundItem): Promise<string>;
}
