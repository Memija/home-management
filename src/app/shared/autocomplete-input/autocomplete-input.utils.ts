import { buildSearchableForms, normalizeSearchText } from '../../utils/search-text.utils';

export type AutocompleteBadgeVariant = 'cold' | 'warm' | 'both' | 'neutral';

export interface AutocompleteOption {
  readonly id: string;
  readonly label: string;
  readonly badgeLabel?: string;
  readonly badgeVariant?: AutocompleteBadgeVariant;
}

const WORD_BOUNDARY_REGEX = /[\s/()-]+/;

function getMatchRank(label: string, normalizedQuery: string): number {
  const forms = buildSearchableForms(label);
  if (forms.some((form) => form.startsWith(normalizedQuery))) {
    return 0;
  }
  if (
    forms.some((form) =>
      form.split(WORD_BOUNDARY_REGEX).some((word) => word.startsWith(normalizedQuery)),
    )
  ) {
    return 1;
  }
  if (forms.some((form) => form.includes(normalizedQuery))) {
    return 2;
  }
  return -1;
}

/**
 * Filters and ranks autocomplete options using script- and diacritic-insensitive matching.
 * Prefix matches rank first, followed by word-start matches, then substring matches.
 */
export function filterAutocompleteOptions(
  options: readonly AutocompleteOption[],
  query: string,
  showAll = false,
): AutocompleteOption[] {
  if (showAll) {
    return [...options];
  }

  const normalizedQuery = normalizeSearchText(query.trim());
  if (!normalizedQuery) {
    return [...options];
  }

  const ranked: { option: AutocompleteOption; rank: number; index: number }[] = [];
  for (let i = 0; i < options.length; i++) {
    const option = options[i];
    const rank = getMatchRank(option.label, normalizedQuery);
    if (rank >= 0) {
      ranked.push({ option, rank, index: i });
    }
  }

  ranked.sort((a, b) => a.rank - b.rank || a.index - b.index);
  return ranked.map((entry) => entry.option);
}
