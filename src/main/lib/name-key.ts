/**
 * The comparison key of a family or class name: NFC, then lowercase. Names
 * are unique without regard to case (D11), and SQLite's `COLLATE NOCASE`
 * folds only ASCII letters (https://www.sqlite.org/datatype3.html#collation),
 * so services compare these keys and the database index is the backstop
 * (owner decision, Phase 6).
 */
export function nameKey(name: string): string {
  return name.normalize("NFC").toLowerCase();
}
