// Polish settings translations
export const settings = {
  SETTINGS: {
    TITLE: 'Ustawienia Gospodarstwa',
    THEME_TITLE: 'Wygląd',
    THEME_LABEL: 'Motyw',
    THEME_LIGHT: 'Jasny',
    THEME_SAND: 'Piaskowy',
    THEME_DARK: 'Ciemny',
    THEME_SYSTEM: 'Systemowy',
    NATURE_TREE_TITLE: 'Sezonowe drzewo natury',
    NATURE_TREE_DESC: 'Wyświetl animowane drzewo sezonowe w tle obszaru roboczego.',
    NATURE_TREE_SEASON_LABEL: 'Pora roku',
    NATURE_TREE_AUTO: 'Automatycznie',
    NATURE_TREE_PAUSED_TITLE: 'Sezonowe drzewo natury wstrzymane',
    NATURE_TREE_PAUSED_MESSAGE:
      'Animowane drzewo w tle zostało automatycznie wyłączone z powodu wysokiego obciążenia zasobów obliczeniowych urządzenia, aby zachować płynność aplikacji. Możesz spróbować włączyć je ponownie w dowolnym momencie.',
    NATURE_TREE_PAUSED_TOAST:
      'Wyłączono automatycznie z powodu wysokiego obciążenia zasobów, aby zachować płynność aplikacji.',
    NATURE_TREE_RETRY: 'Spróbuj ponownie',
    ADDRESS_TITLE: 'Adres Gospodarstwa',
    FAMILY_TITLE: 'Członkowie Rodziny',
    STREET_NAME: 'Ulica',
    NUMBER: 'Numer',
    CITY: 'Miasto',
    ZIP_CODE: 'Kod pocztowy',
    COUNTRY: 'Kraj',
    SAVE_ADDRESS: 'Zapisz adres',
    EDIT_ADDRESS: 'Edytuj adres',
    CANCEL: 'Anuluj',
    ADDRESS_SAVED: 'Adres został zapisany pomyślnie!',
    SEARCH_COUNTRY: 'Wpisz, aby szukać kraju...',
    ADD_MEMBER_TITLE: 'Dodaj Członka Rodziny',
    NAME: 'Imię',
    SURNAME: 'Nazwisko',
    TYPE: 'Typ',
    GENDER: 'Płeć',
    SELECT_AVATAR: 'Wybierz awatar bohatera',
    ADD_MEMBER: 'Dodaj Członka',
    CURRENT_MEMBERS: 'Aktualni Członkowie',
    NO_MEMBERS: 'Nie dodano jeszcze żadnych członków.',
    REMOVE: 'Usuń',
    EDIT_FAMILY: 'Edytuj Rodzinę',
    SAVE_FAMILY: 'Zapisz Rodzinę',
    FAMILY_SAVED: 'Rodzina została zapisana pomyślnie!',
    EDIT_MEMBER: 'Edytuj',
    SAVE_MEMBER: 'Zapisz Zmiany',
    UPLOAD_PICTURE: 'Wybierz',
    CUSTOM_PICTURE: 'Własne zdjęcie',
    OR_SELECT_AVATAR: 'Lub wybierz awatar',
    EXPORT_FAMILY: 'Eksportuj Rodzinę',
    IMPORT_FAMILY: 'Importuj Rodzinę',
    SHOW_ADD_MEMBER_FORM: 'Dodaj Członka Rodziny',
    DELETE_MEMBER_CONFIRM_TITLE: 'Potwierdź Usunięcie',
    DELETE_MEMBER_CONFIRM_MESSAGE:
      'Czy na pewno chcesz usunąć tego członka rodziny? Tej operacji nie można cofnąć.',
    DELETE_MEMBER_BUTTON: 'Usuń Członka',
    UNSAVED_CHANGES_TITLE: 'Niezapisane Zmiany',
    UNSAVED_CHANGES_MESSAGE:
      'Masz niezapisane zmiany u członków rodziny. Jeśli wyjdziesz teraz, Twoje zmiany zostaną utracone.',
    UNSAVED_CHANGES_MESSAGE_GENERIC:
      'Masz niezapisane zmiany. Jeśli wyjdziesz teraz, Twoje zmiany zostaną utracone.',
    UNSAVED_CHANGES_LEAVE: 'Wyjdź bez zapisywania',
    UNSAVED_CHANGES_STAY: 'Zostań i zapisz',
    TYPES: {
      ADULT: 'Dorosły',
      KID: 'Dziecko',
      OTHER: 'Inny',
    },
    ERRORS: {
      TOO_SHORT: 'Zbyt krótkie',
      TOO_LONG: 'Wartość jest zbyt długa (maksymalnie 50 znaków)',
      STREET_TOO_LONG: 'Nazwa ulicy jest zbyt długa (maksymalnie 50 znaków)',
      NUMBER_TOO_LONG: 'Numer jest zbyt długi',
      CITY_TOO_LONG: 'Nazwa miasta jest zbyt długa (maksymalnie 50 znaków)',
      ZIP_TOO_LONG: 'Kod pocztowy jest zbyt długi',
      MUST_CONTAIN_LETTERS: 'Musi zawierać co najmniej jedną literę',
      NUMBER_ONLY: 'Tylko cyfry',
      INVALID_STREET_NUMBER: 'Nieprawidłowy format',
      INVALID_COUNTRY: 'Proszę wybrać poprawny kraj',
      INVALID_DATA_TYPE: 'Nieprawidłowy typ danych (oczekiwany tekst)',
    },
    EXPORT_ADDRESS: 'Eksportuj Adres',
    IMPORT_ADDRESS: 'Importuj Adres',
    IMPORT_SUCCESS: 'Adres został zaimportowany pomyślnie!',
    IMPORT_ERROR:
      'Nie udało się zaimportować adresu. Plik nie zawiera poprawnych danych adresowych. Upewnij się, że importujesz plik adresu z polami: ulica, numer, miasto, kod pocztowy i kraj.',
    IMPORT_FAMILY_CONFIRM_TITLE: 'Potwierdź Import',
    IMPORT_FAMILY_CONFIRM_MESSAGE:
      'Import spowoduje zastąpienie wszystkich obecnych członków rodziny. Czy na pewno chcesz kontynuować?',
    IMPORT_FAMILY_ERROR_TITLE: 'Import nie powiódł się',
    IMPORT_FAMILY_INVALID_FILE_TYPE:
      'Nieprawidłowy typ pliku. Wybierz plik JSON (.json), aby zaimportować dane rodziny.',
    IMPORT_FAMILY_INVALID_FILE_TYPE_INSTRUCTION_1: 'Upewnij się, że plik ma rozszerzenie .json',
    IMPORT_FAMILY_INVALID_FILE_TYPE_INSTRUCTION_2:
      'Najpierw wyeksportuj dane rodziny, aby uzyskać poprawny format pliku JSON',
    DUPLICATE_MEMBER_ERROR: 'Członek rodziny o tym imieniu już istnieje',
    DUPLICATE_MEMBER_NAME: 'Duplikat: {{name}} {{surname}}',
    DUPLICATE_MEMBER_INSTRUCTION_1: 'Użyj innego imienia lub nazwiska dla tego członka',
    DUPLICATE_MEMBER_INSTRUCTION_2: 'Dodaj drugie imię lub pseudonim, aby ich odróżnić',
    DUPLICATE_MEMBER_INSTRUCTION_3:
      'Edytuj istniejącego członka, jeśli chcesz zaktualizować jego informacje',
    MAX_MEMBERS_ERROR: 'Osiągnięto maksymalną liczbę członków rodziny',
    MAX_MEMBERS_MESSAGE:
      'Możesz dodać maksymalnie {{max}} członków rodziny. Usuń członka przed dodaniem kolejnego.',
    MAX_MEMBERS_INSTRUCTION_1: 'Najpierw usuń istniejącego członka rodziny',
    MAX_MEMBERS_INSTRUCTION_2:
      'Lub wyeksportuj obecne dane rodziny jako kopię zapasową przed wprowadzeniem zmian',
    IMPORT_FAMILY_INVALID_DATA:
      'Zaimportowany plik zawiera nieprawidłowe dane członków rodziny. Sprawdź następujące problemy:',
    IMPORT_FAMILY_INVALID_FORMAT:
      'Nie udało się zaimportować rodziny. Plik nie zawiera poprawnych danych rodziny. Upewnij się, że importujesz plik rodziny z tablicą członków, z których każdy posiada pola: imię, nazwisko, typ i płeć.',
    IMPORT_FAMILY_ERROR_NOT_OBJECT:
      'Każdy członek rodziny musi być obiektem z polami: imię, nazwisko, typ i płeć',
    IMPORT_FAMILY_ERROR_MISSING_NAME:
      'Każdy członek rodziny musi mieć poprawne imię (niepusty ciąg znaków)',
    IMPORT_FAMILY_ERROR_MISSING_SURNAME:
      'Każdy członek rodziny musi mieć poprawne nazwisko (niepusty ciąg znaków)',
    IMPORT_FAMILY_ERROR_INVALID_TYPE: 'Typ członka musi być "adult", "kid" lub "other"',
    IMPORT_FAMILY_ERROR_INVALID_GENDER: 'Płeć członka musi być "male", "female" lub "other"',
    IMPORT_FAMILY_ERROR_NO_VALID_MEMBERS:
      'W zaimportowanym pliku nie znaleziono żadnych poprawnych członków rodziny',
    IMPORT_ADDRESS_CONFIRM_TITLE: 'Potwierdź Import',
    IMPORT_ADDRESS_CONFIRM_MESSAGE:
      'Import spowoduje zastąpienie obecnego adresu. Czy na pewno chcesz kontynuować?',
    VALIDATION_FAILED: 'Walidacja nie powiodła się',
    GENDERS: {
      MALE: 'Mężczyzna',
      FEMALE: 'Kobieta',
      OTHER: 'Inna',
    },
    EXCEL_TITLE: 'Integracja z Excelem',
    EXCEL_ENABLED: 'Włącz integrację z Excelem',
    EXCEL_COLUMN_MAPPING: 'Konfiguracja Mapowania Kolumn',
    EXPAND_COLUMN_MAPPING: 'Rozwiń mapowanie kolumn',
    COLLAPSE_COLUMN_MAPPING: 'Zwiń mapowanie kolumn',
    EXCEL_WATER_MAPPING_TITLE: 'Zużycie Wody',
    EXCEL_HEATING_MAPPING_TITLE: 'Zużycie Ogrzewania',
    EXCEL_ELECTRICITY_MAPPING_TITLE: 'Zużycie Energii',
    EXCEL_COLUMN_DATE_NAME: 'Nazwa Kolumny Daty',
    EXCEL_COLUMN_KITCHEN_WARM_NAME: 'Kuchnia Ciepła Woda - Nazwa Kolumny',
    EXCEL_COLUMN_KITCHEN_COLD_NAME: 'Kuchnia Zimna Woda - Nazwa Kolumny',
    EXCEL_COLUMN_BATHROOM_WARM_NAME: 'Łazienka Ciepła Woda - Nazwa Kolumny',
    EXCEL_COLUMN_BATHROOM_COLD_NAME: 'Łazienka Zimna Woda - Nazwa Kolumny',
    EXCEL_COLUMN_ELECTRICITY_VALUE_NAME: 'Wartość Energii - Nazwa Kolumny',
    EXCEL_COLUMN_LIVING_ROOM_NAME: 'Salon - Nazwa Kolumny',
    EXCEL_COLUMN_BEDROOM_NAME: 'Sypialnia - Nazwa Kolumny',
    EXCEL_COLUMN_KITCHEN_NAME: 'Kuchnia - Nazwa Kolumny',
    EXCEL_COLUMN_BATHROOM_NAME: 'Łazienka - Nazwa Kolumny',
    EXCEL_COLUMN_FOR_ROOM: 'Kolumna dla {{name}}',
    EXCEL_SAVE_SETTINGS: 'Zapisz Ustawienia Excela',
    EXCEL_RESET_DEFAULTS: 'Przywróć Domyślne',
    EXCEL_SETTINGS_SAVED: 'Ustawienia kolumn Excela zostały zapisane!',
    EXCEL_SETTINGS_IMPORT_SUCCESS: 'Ustawienia Excela zostały pomyślnie zaimportowane!',
    EDIT_EXCEL_SETTINGS: 'Edytuj Ustawienia Excela',
    EXPORT_EXCEL_SETTINGS: 'Eksportuj Ustawienia',
    IMPORT_EXCEL_SETTINGS: 'Importuj Ustawienia',
    IMPORT_EXCEL_SETTINGS_SUCCESS: 'Ustawienia Excela zostały pomyślnie zaimportowane!',
    IMPORT_EXCEL_SETTINGS_ERROR: 'Nie udało się zaimportować ustawień Excela: {{error}}',
    IMPORT_EXCEL_SETTINGS_CONFIRM_TITLE: 'Potwierdź Import',
    IMPORT_EXCEL_SETTINGS_CONFIRM_MESSAGE:
      'Import spowoduje zastąpienie obecnych ustawień kolumn Excela. Czy na pewno chcesz kontynuować?',
    IMPORT_EXCEL_SETTINGS_ERROR_TITLE: 'Import nie powiódł się',
    IMPORT_EXCEL_INVALID_ENABLED:
      'Nieprawidłowe ustawienie włączenia (musi być wartością logiczną)',
    IMPORT_EXCEL_INVALID_ENABLED_HINT: 'Pole "enabled" musi mieć wartość true lub false',
    IMPORT_EXCEL_MISSING_WATER: 'Brakujące lub nieprawidłowe dane mapowania wody',
    IMPORT_EXCEL_MISSING_WATER_HINT:
      'Plik musi zawierać obiekt "waterMapping" z polami date, kitchenWarm, kitchenCold, bathroomWarm i bathroomCold',
    IMPORT_EXCEL_MISSING_HEATING: 'Brakujące lub nieprawidłowe dane mapowania ogrzewania',
    IMPORT_EXCEL_MISSING_HEATING_HINT:
      'Plik musi zawierać obiekt "heatingMapping" z polami date, livingRoom, bedroom, kitchen i bathroom',
    IMPORT_EXCEL_SETTINGS_INVALID_FORMAT:
      'Nie udało się zaimportować ustawień. Plik nie zawiera poprawnych ustawień Excela. Upewnij się, że importujesz plik ustawień Excela ze statusem włączenia oraz mapowaniami wody i ogrzewania.',
    IMPORT_ADDRESS_INVALID_FILE_TYPE:
      'Nieprawidłowy typ pliku. Wybierz plik JSON (.json), aby zaimportować dane adresowe.',
    IMPORT_ADDRESS_INVALID_FILE_TYPE_INSTRUCTION_1: 'Upewnij się, że plik ma rozszerzenie .json',
    IMPORT_ADDRESS_INVALID_FILE_TYPE_INSTRUCTION_2:
      'Najpierw wyeksportuj dane adresowe, aby uzyskać poprawny format pliku JSON',
    IMPORT_EXCEL_SETTINGS_INVALID_FILE_TYPE:
      'Nieprawidłowy typ pliku. Wybierz plik JSON (.json), aby zaimportować ustawienia Excela.',
    IMPORT_EXCEL_SETTINGS_INVALID_FILE_TYPE_INSTRUCTION_1:
      'Upewnij się, że plik ma rozszerzenie .json',
    IMPORT_EXCEL_SETTINGS_INVALID_FILE_TYPE_INSTRUCTION_2:
      'Najpierw wyeksportuj ustawienia Excela, aby uzyskać poprawny format pliku JSON',
    IMPORT_EXCEL_CROSS_SECTION_DUPLICATES:
      'Konflikt nazw kolumn: {{columns}} jest używane zarówno w sekcji Wody, jak i Ogrzewania',
    IMPORT_EXCEL_CROSS_SECTION_DUPLICATES_HINT:
      'Każda nazwa kolumny musi być unikalna we wszystkich sekcjach. Użyj różnych nazw dla kolumn wody i ogrzewania.',
    IMPORT_EXCEL_MISSING_ROOMS: 'Brakujący lub nieprawidłowy obiekt "rooms" w mapowaniu ogrzewania',
    IMPORT_EXCEL_MISSING_ROOMS_HINT:
      'heatingMapping musi zawierać obiekt "rooms" z identyfikatorami pokojów jako kluczami i nazwami kolumn jako wartościami',
    IMPORT_EXCEL_EMPTY_ROOMS: 'Obiekt "rooms" w mapowaniu ogrzewania jest pusty',
    IMPORT_EXCEL_EMPTY_ROOMS_HINT:
      'Dodaj przynajmniej jeden pokój do obiektu "rooms" w heatingMapping',
    IMPORT_EXCEL_UNEXPECTED_FIELDS: 'Nieoczekiwane pola w mapowaniu ogrzewania: {{fields}}',
    IMPORT_EXCEL_UNEXPECTED_FIELDS_HINT:
      'heatingMapping powinno zawierać tylko pola "date" i "rooms". Usuń przestarzałe pola, takie jak livingRoom, bedroom itp.',
    IMPORT_EXCEL_UNKNOWN_ROOMS: 'Nieznane identyfikatory pokojów w imporcie: {{rooms}}',
    IMPORT_EXCEL_UNKNOWN_ROOMS_HINT:
      'Zaimportowany plik zawiera pokoje, które nie są skonfigurowane. Najpierw dodaj brakujące pokoje w ustawieniach Ogrzewania lub wyeksportuj obecne ustawienia, aby uzyskać poprawne identyfikatory pokojów.',
    IMPORT_EXCEL_MISSING_ROOM_MAPPINGS:
      'Brakujące mapowania kolumn dla skonfigurowanych pokojów: {{rooms}}',
    IMPORT_EXCEL_MISSING_ROOM_MAPPINGS_HINT:
      'Zaimportowany plik musi zawierać mapowania kolumn dla wszystkich skonfigurowanych pokojów.',
    FAMILY_HELP_TITLE: 'Jak Zarządzać Członkami Rodziny',
    FAMILY_HELP_STEP_1_TITLE: 'Dlaczego Dodawać Członków Rodziny?',
    FAMILY_HELP_STEP_1_DESC:
      'Dodanie członków rodziny odblokowuje potężne funkcje porównawcze! Zobacz, jak Twoje zużycie wody, ogrzewania i prądu wypada na tle średniej krajowej dla rodzin Twojej wielkości.',
    FAMILY_HELP_STEP_2_TITLE: 'Wgląd na Osobę',
    FAMILY_HELP_STEP_2_DESC:
      'Śledź zużycie wody, ogrzewania i energii elektrycznej na osobę i zidentyfikuj możliwości oszczędności. Im dokładniejsza liczba członków rodziny, tym lepsze dane porównawcze!',
    FAMILY_HELP_STEP_3_TITLE: 'Krok 1: Wejdź w Tryb Edycji',
    FAMILY_HELP_STEP_3_DESC:
      'Kliknij przycisk „Edytuj Rodzinę”, aby rozpocząć dodawanie lub zmianę członków rodziny.',
    FAMILY_HELP_STEP_4_TITLE: 'Krok 2: Wypełnij Szczegóły',
    FAMILY_HELP_STEP_4_DESC:
      'Wprowadź imię i nazwisko dla każdego członka rodziny. Możesz również wybrać ich typ (Dorosły/Dziecko) i płeć, jeśli chcesz.',
    FAMILY_HELP_STEP_5_TITLE: 'Krok 3: Wybierz Awatar',
    FAMILY_HELP_STEP_5_DESC: 'Wybierz zabawny awatar dla każdej osoby lub wgraj własne zdjęcie!',
    FAMILY_HELP_STEP_6_TITLE: 'Krok 4: Zapisz Zmiany',
    FAMILY_HELP_STEP_6_DESC:
      'Kliknij przycisk „Zapisz Rodzinę”, aby zachować wszystkie zmiany. Nie zapomnij o tym kroku!',
    FAMILY_HELP_STEP_7_TITLE: 'Krok 5: Kopia Zapasowa i Przywracanie',
    FAMILY_HELP_STEP_7_DESC:
      'Użyj „Eksportuj”, aby zapisać kopię zapasową rodziny do pliku. Użyj „Importuj”, aby załadować dane rodziny z pliku kopii zapasowej.',
    FAMILY_HELP_PREVIOUS: 'Poprzedni',
    FAMILY_HELP_NEXT: 'Następny',
    FAMILY_HELP_DONE: 'Rozumiem!',
    ADDRESS_HELP_TITLE: 'Jak Zarządzać Swoim Adresem',
    ADDRESS_HELP_STEP_1_TITLE: 'Dlaczego warto ustawić adres?',
    ADDRESS_HELP_STEP_1_DESC:
      'Twój adres pomaga spersonalizować Twoje doświadczenie w zarządzaniu domem. Twój kraj jest używany do porównywania zużycia wody, ogrzewania i energii elektrycznej ze średnimi krajowymi.',
    ADDRESS_HELP_STEP_2_TITLE: 'Krok 1: Wprowadź Dane',
    ADDRESS_HELP_STEP_2_DESC:
      'Wpisz nazwę ulicy, numer, miasto, kod pocztowy i kraj. Skorzystaj z wyszukiwarki krajów, aby szybko znaleźć swój kraj!',
    ADDRESS_HELP_STEP_3_TITLE: 'Krok 2: Zapisz Adres',
    ADDRESS_HELP_STEP_3_DESC:
      'Kliknij przycisk „Zapisz adres”, aby zapisać swoje informacje. Możesz je edytować w dowolnym momencie, klikając „Edytuj adres”.',
    ADDRESS_HELP_STEP_4_TITLE: 'Krok 3: Kopia Zapasowa i Przywracanie',
    ADDRESS_HELP_STEP_4_DESC:
      'Użyj „Eksportuj adres”, aby zapisać plik kopii zapasowej. Użyj „Importuj adres”, aby przywrócić dane z kopii zapasowej. Idealne przy przenoszeniu na nowe urządzenie!',
    HELP: 'Pomoc',
    EXCEL_HELP_TITLE: 'Jak Korzystać z Integracji z Excelem',
    EXCEL_HELP_STEP_1_TITLE: 'Co to jest Integracja z Excelem?',
    EXCEL_HELP_STEP_1_DESC:
      'Integracja z Excelem pozwala na bezpośredni import i eksport danych wody, ogrzewania i energii elektrycznej z arkuszy kalkulacyjnych Excel. Idealne dla zaawansowanych użytkowników!',
    EXCEL_HELP_STEP_2_TITLE: 'Krok 1: Włącz Integrację',
    EXCEL_HELP_STEP_2_DESC:
      'Przełącz przełącznik „Włącz integrację z Excelem”, aby aktywować funkcję. Odblokuje to przyciski importu/eksportu Excela.',
    EXCEL_HELP_STEP_3_TITLE: 'Krok 2: Skonfiguruj Kolumny',
    EXCEL_HELP_STEP_3_DESC:
      'Kliknij „Edytuj Ustawienia Excela”, aby dostosować nazwy kolumn. Dopasuj te nazwy do nagłówków swojego pliku Excel dla automatycznego mapowania danych.',
    EXCEL_HELP_STEP_4_TITLE: 'Krok 3: Zaimportuj Swoje Dane',
    EXCEL_HELP_STEP_4_DESC:
      'Przejdź do strony Wody, Ogrzewania lub Energii i użyj opcji „Importuj z Excela”, aby załadować arkusz. Aplikacja odczyta dane ze skonfigurowanych przez Ciebie kolumn!',
  },
};
