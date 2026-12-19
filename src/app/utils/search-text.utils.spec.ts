import { describe, expect, it } from 'vitest';
import {
  buildSearchableForms,
  normalizeSearchText,
  transliterateSerbianCyrillicToLatin,
} from './search-text.utils';

describe('search-text.utils', () => {
  describe('transliterateSerbianCyrillicToLatin', () => {
    it('should transliterate Serbian Cyrillic country names to Serbian Latin', () => {
      expect(transliterateSerbianCyrillicToLatin('Србија')).toBe('srbija');
      expect(transliterateSerbianCyrillicToLatin('Немачка')).toBe('nemačka');
      expect(transliterateSerbianCyrillicToLatin('Мађарска')).toBe('mađarska');
      expect(transliterateSerbianCyrillicToLatin('Швајцарска')).toBe('švajcarska');
      expect(transliterateSerbianCyrillicToLatin('Џибути')).toBe('džibuti');
      expect(transliterateSerbianCyrillicToLatin('Пољска')).toBe('poljska');
      expect(transliterateSerbianCyrillicToLatin('Босна и Херцеговина')).toBe(
        'bosna i hercegovina',
      );
      expect(transliterateSerbianCyrillicToLatin('Њујорк')).toBe('njujork');
      expect(transliterateSerbianCyrillicToLatin('Ћирилица')).toBe('ćirilica');
      expect(transliterateSerbianCyrillicToLatin('Жабљак')).toBe('žabljak');
    });

    it('should leave non-Cyrillic text lowercased without altering Latin characters', () => {
      expect(transliterateSerbianCyrillicToLatin('Germany')).toBe('germany');
      expect(transliterateSerbianCyrillicToLatin('Österreich')).toBe('österreich');
    });
  });

  describe('normalizeSearchText', () => {
    it('should fold Serbian Cyrillic and Latin diacritics to matching ASCII forms', () => {
      expect(normalizeSearchText('Немачка')).toBe('nemacka');
      expect(normalizeSearchText('Nemačka')).toBe('nemacka');
      expect(normalizeSearchText('Nemacka')).toBe('nemacka');
      expect(normalizeSearchText('Швајцарска')).toBe('svajcarska');
      expect(normalizeSearchText('Švajcarska')).toBe('svajcarska');
      expect(normalizeSearchText('Џибути')).toBe('dzibuti');
      expect(normalizeSearchText('Džibuti')).toBe('dzibuti');
      expect(normalizeSearchText('Мађарска')).toBe('madjarska');
      expect(normalizeSearchText('Mađarska')).toBe('madjarska');
    });

    it('should fold Polish and German special Latin characters', () => {
      expect(normalizeSearchText('Włochy')).toBe('wlochy');
      expect(normalizeSearchText('Österreich')).toBe('osterreich');
      expect(normalizeSearchText('Weißrussland')).toBe('weissrussland');
    });
  });

  describe('buildSearchableForms', () => {
    it('should return a single normalized form when no đ/ђ character is present', () => {
      expect(buildSearchableForms('Србија')).toEqual(['srbija']);
      expect(buildSearchableForms('Немачка')).toEqual(['nemacka']);
    });

    it('should include both dj and d variants when đ/ђ is present', () => {
      expect(buildSearchableForms('Мађарска')).toEqual(['madjarska', 'madarska']);
      expect(buildSearchableForms('Mađarska')).toEqual(['madjarska', 'madarska']);
    });
  });
});
