import { describe, it, expect } from 'vitest';
import { AutocompleteOption, filterAutocompleteOptions } from './autocomplete-input.utils';

describe('autocomplete-input.utils', () => {
  const germanOptions: readonly AutocompleteOption[] = [
    { id: 'washing', label: 'Waschmaschine (Keller)', badgeVariant: 'cold' },
    { id: 'basement', label: 'Keller', badgeVariant: 'cold' },
    { id: 'garden', label: 'Garten / Außenbereich', badgeVariant: 'cold' },
    { id: 'guest_wc', label: 'Gäste-WC', badgeVariant: 'cold' },
    { id: 'outdoor_tap', label: 'Außenwasserhahn / Bewässerung', badgeVariant: 'cold' },
  ];

  it('should return all options when query is empty or showAll is true', () => {
    expect(filterAutocompleteOptions(germanOptions, '')).toEqual(germanOptions);
    expect(filterAutocompleteOptions(germanOptions, '   ')).toEqual(germanOptions);
    expect(filterAutocompleteOptions(germanOptions, 'Keller', true)).toEqual(germanOptions);
  });

  it('should rank prefix matches ahead of word-start and substring matches', () => {
    const result = filterAutocompleteOptions(germanOptions, 'keller');
    expect(result.map((o) => o.id)).toEqual(['basement', 'washing']);
  });

  it('should match German umlauts and ß without diacritics', () => {
    expect(filterAutocompleteOptions(germanOptions, 'gaste').map((o) => o.id)).toEqual([
      'guest_wc',
    ]);
    expect(filterAutocompleteOptions(germanOptions, 'aussen').map((o) => o.id)).toEqual([
      'outdoor_tap',
      'garden',
    ]);
  });

  it('should match Serbian Cyrillic options using either Cyrillic or Latin input', () => {
    const serbianOptions: readonly AutocompleteOption[] = [
      { id: 'garden', label: 'Башта / Спољашњи део' },
      { id: 'pool', label: 'Базен / Ђакузи' },
      { id: 'boiler', label: 'Котларница' },
    ];

    expect(filterAutocompleteOptions(serbianOptions, 'basta').map((o) => o.id)).toEqual(['garden']);
    expect(filterAutocompleteOptions(serbianOptions, 'башта').map((o) => o.id)).toEqual(['garden']);
    expect(filterAutocompleteOptions(serbianOptions, 'djakuzi').map((o) => o.id)).toEqual(['pool']);
    expect(filterAutocompleteOptions(serbianOptions, 'dakuzi').map((o) => o.id)).toEqual(['pool']);
  });

  it('should match Polish special characters without diacritics', () => {
    const polishOptions: readonly AutocompleteOption[] = [
      { id: 'guest_bath', label: 'Łazienka dla gości' },
      { id: 'boiler', label: 'Kotłownia' },
    ];

    expect(filterAutocompleteOptions(polishOptions, 'lazienka').map((o) => o.id)).toEqual([
      'guest_bath',
    ]);
    expect(filterAutocompleteOptions(polishOptions, 'kotlownia').map((o) => o.id)).toEqual([
      'boiler',
    ]);
  });

  it('should return an empty list when no option matches', () => {
    expect(filterAutocompleteOptions(germanOptions, 'nonexistent')).toEqual([]);
  });
});
