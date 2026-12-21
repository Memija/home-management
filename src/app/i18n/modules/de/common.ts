// German common translations - shared across the app
export const common = {
  LANGUAGE: {
    CHOOSE: 'Sprache wählen',
  },
  APP: {
    TITLE: 'Wasserverbrauch Tracker',
    SETTINGS: 'Einstellungen',
    BACK: 'Zurück zur Startseite',
    LOADING_CHART: 'Diagramm wird geladen...',
    LOADING_RECORDS: 'Datensätze werden geladen...',
  },
  ACTIONS: {
    CLOSE: 'Schließen',
    CANCEL: 'Abbrechen',
    SAVE: 'Speichern',
    DELETE: 'Löschen',
    EDIT: 'Bearbeiten',
    OK: 'OK',
    EXPORT_MENU: 'Exportmenü',
    IMPORT_MENU: 'Importmenü',
    DECREASE_VALUE: 'Wert verringern',
    INCREASE_VALUE: 'Wert erhöhen',
  },
  MENU: {
    HOME: 'Startseite',
    WATER: 'Wasser',
    HEATING: 'Heizung',
    ELECTRICITY: 'Strom',
    SETTINGS: 'Einstellungen',
    CONTACT: 'Kontakt',
  },
  DASHBOARD: {
    TITLE: 'Haushaltsmanagement',
    SUBTITLE: 'Wählen Sie einen Tracker zur Verwaltung Ihres Verbrauchs',
    CONFIDENCE_INFO:
      'Gibt an, wie zuverlässig die Vorhersage basierend auf der Konsistenz Ihrer historischen Daten und der verfügbaren Datenmenge ist.',
    WATER_TRACKER: 'Wasserverbrauch',
    WATER_DESC: 'Verfolgen Sie Ihren Wasserverbrauch',
    HEATING_TRACKER: 'Heizungsverbrauch',
    HEATING_DESC: 'Überwachen Sie Ihren Heizenergieverbrauch',
    ELECTRICITY_TRACKER: 'Stromverbrauch',
    ELECTRICITY_DESC: 'Verfolgen Sie Ihren Stromverbrauch',
    BACK_TO_DASHBOARD: 'Zurück zum Dashboard',
  },
  CALENDAR: {
    TODAY: 'Heute',
    CLEAR: 'Löschen',
  },
  FOOTER: {
    APP_NAME: 'Haushaltsmanagement',
    TAGLINE: 'Private, lokale Erfassung von Wasserverbrauch, Heizungsverbrauch und Stromverbrauch.',
    SECTION_PRODUCT: 'Produkt',
    SECTION_PROJECT: 'Projekt',
    SECTION_LEGAL: 'Rechtliches',
    NAV_LABEL: 'Fußzeilennavigation',
    SUPPORT_PROJECT: 'Projekt unterstützen',
    BENCHMARKS: 'Ländervergleich',
    CHANGELOG: 'Änderungsprotokoll',
    RELEASE_PLAN: 'Kommende Funktionen',
    CONTRIBUTE: 'Mitwirken',
    PRIVACY_POLICY: 'Datenschutz & Rechtliches',
    VERSION: 'Version {{version}}',
  },
  CHANGELOG: {
    TITLE: 'Änderungsprotokoll',
    SUBTITLE: 'Eine Übersicht aller wichtigen Änderungen in jedem Release',
    CONFIDENCE_INFO:
      'Gibt an, wie zuverlässig die Vorhersage basierend auf der Konsistenz Ihrer historischen Daten und der verfügbaren Datenmenge ist.',
    V1_2_0_LABEL: 'Version 1.2.0',
    V1_1_0_LABEL: 'Version 1.1.0',
    SHIPPED: 'Veröffentlicht',
    USER_REQUEST: 'Nutzerwunsch',
  },
  RELEASE_PLAN: {
    TITLE: 'Kommende Funktionen',
    SUBTITLE:
      'Entdecken Sie, was in unserem nächsten Release kommt, um Ihr Haushaltsmanagement noch besser zu machen',
    COMING_SOON: 'Demnächst',
    NEW_FEATURE: 'Neu',
    ENHANCEMENT: 'Verbesserung',
    SMART: 'Intelligent',
    FILTER_ALL: 'Alle',
    FEATURE_1_TITLE: 'Nur-Kaltwasser-Modus',
    FEATURE_1_DESC:
      'Nicht jeder hat einen separaten Warmwasserzähler. Bald können Sie Ihren Gesamtwasserverbrauch erfassen, auch wenn keine Warmwassererfassung verfügbar ist, was Ihnen volle Flexibilität bei der Überwachung Ihres Verbrauchs bietet.',
    FEATURE_2_TITLE: 'Vollbild-Diagramme',
    FEATURE_2_DESC:
      'Erhalten Sie eine bessere Ansicht Ihrer Verbrauchsdaten mit der Möglichkeit, Diagramme im Vollbildmodus anzuzeigen. Perfekt für detaillierte Analysen und Präsentationen, um Trends und Muster in Ihrem Verbrauch leichter zu erkennen.',
    FEATURE_3_TITLE: 'Intelligente Verbrauchsprognosen',
    FEATURE_3_DESC:
      'Lassen Sie die App Ihre historischen Verbrauchsdaten analysieren und intelligente Vorhersagen für den zukünftigen Verbrauch erstellen. Planen Sie voraus, setzen Sie bessere Budgets und verstehen Sie Ihre Verbrauchsmuster wie nie zuvor.',
    FEATURE_4_TITLE: 'Zählerablesung per Foto',
    FEATURE_4_DESC:
      'Fotografieren Sie einfach Ihren Zähler und lassen Sie die App die Zahlen automatisch im Bild erkennen. Keine manuelle Eingabe mehr - einfach ein Foto machen und fertig!',
    FEATURE_5_TITLE: 'Performance & Qualitäts-Exzellenz',
    FEATURE_5_DESC:
      'Wir streben nach Perfektion. Unser nächstes Update zielt darauf ab, einen 100% Lighthouse-Score in den Bereichen Performance, Barrierefreiheit und SEO zu erreichen, um das reibungsloseste Erlebnis für alle zu gewährleisten.',
    FEATURE_6_TITLE: 'Code-Qualitäts-Exzellenz',
    FEATURE_6_DESC:
      'Wir verpflichten uns zur Einhaltung höchster Code-Standards. Unser nächstes Release wird sich auf eine tiefere SonarCloud-Integration und die Behebung aller gemeldeten Sonar-Probleme konzentrieren.',
    FEATURE_7_TITLE: 'Motivationsnachrichten zum Verbrauch',
    FEATURE_7_DESC:
      'Erhalten Sie personalisierte Motivationsnachrichten basierend auf Ihren Verbrauchstrends. Bekommen Sie positive Bestärkung beim Sparen und sanfte Erinnerungen bei Verbrauchsspitzen, um Ihre Nachhaltigkeitsziele im Blick zu behalten.',
    FEATURE_8_TITLE: 'Wetterbasierte Einblicke',
    FEATURE_8_DESC:
      'Die App ruft aktuelle Wetterdaten für Ihren Standort ab und liefert personalisierte Tipps und Motivation.',
    FEATURE_9_TITLE: 'Sprachgesteuerte Zählereingabe',
    FEATURE_9_DESC:
      'Sprechen Sie einfach Ihren Zählerstand laut aus und lassen Sie die App den Rest erledigen. Ihre Stimme wird in Echtzeit transkribiert und die intelligente Wertextraktion füllt automatisch die richtigen Felder aus – komplett freihändig, kein Tippen erforderlich.',
    FEATURE_10_TITLE: 'Unterstützung für Bulgarisch',
    FEATURE_10_DESC:
      'Wir erweitern unsere Sprachoptionen! Bald werden Sie die gesamte Anwendung auf Bulgarisch nutzen können, was die Hausverwaltung für unsere Nutzer in Bulgarien noch zugänglicher macht.',
    FEATURE_11_TITLE: 'Benutzerdefinierte Diagramm-Notizen',
    FEATURE_11_DESC:
      'Fügen Sie benutzerdefinierte Notizen direkt zu Ihren Diagrammen hinzu. Markieren Sie wichtige Ereignisse, Gewohnheitsänderungen oder den Austausch von Geräten, um den Kontext hinter Ihren Verbrauchsspitzen oder Verbrauchsrückgängen besser zu verstehen.',
    FEATURE_12_TITLE: 'Gamification & Erfolge',
    FEATURE_12_DESC:
      'Machen Sie das Sparen zu einem lustigen Spiel! Verdienen Sie Abzeichen für das Erreichen von Sparzielen und übertreffen Sie Ihre persönliche Bestleistung, um die Haushaltsführung noch spannender zu machen.',
    FEATURE_13_TITLE: 'Familienplaner und Schulplaner',
    FEATURE_13_DESC:
      'Organisieren Sie Familientermine, Schulstundenpläne und wiederkehrende Haushaltsroutinen an einem Ort. Weisen Sie Familienmitgliedern Pläne zu, um alle auf dem gleichen Stand zu halten und die tägliche Koordination zu erleichtern.',
    FEATURE_14_TITLE: 'Haushaltstagebuch und Familientagebuch',
    FEATURE_14_DESC:
      'Führen Sie ein gemeinsames chronologisches Tagebuch für Ihren gesamten Haushalt. Halten Sie besondere Familienmomente und Urlaubsreisen fest, verfassen Sie persönliche Einträge für einzelne Familienmitglieder und dokumentieren Sie Reparaturen, Renovierungen sowie Wartungsarbeiten übersichtlich an einem Ort.',
    FEATURE_15_TITLE: 'Zusätzliche individuelle Wasserzähler',
    FEATURE_15_DESC:
      'Erfassen Sie weitere Wasserzähler über Küche und Badezimmer hinaus, zum Beispiel für eine Waschmaschine im Keller, einen Gartenwasserhahn oder ein Gästebad. Fügen Sie Kaltwasserzähler, Warmwasserzähler oder kombinierte Zähler mit lokalisierten Standortvorschlägen hinzu, vollständig integriert in Diagramme, Verlaufsansicht, Prognosen sowie Excel-Exporte und PDF-Exporte.',
    CTA_TITLE: 'Gestalten Sie mit, was als Nächstes kommt',
    CTA_TEXT:
      'Ihre Unterstützung hilft uns, diese Funktionen schneller zu entwickeln. Danke, dass Sie Teil unserer Community sind!',
    BACK_TO_HOME: 'Zurück zur Startseite',
  },
  DEMO: {
    TITLE: 'Demo-Modus ausprobieren',
    DESCRIPTION: 'Erleben Sie die App mit Beispieldaten, um alle Funktionen in Aktion zu sehen.',
    TRY_BUTTON: 'Demo starten',
    ACTIVATE_BUTTON: 'Demo erleben',
    EXIT_BUTTON: 'Demo beenden',
    BANNER_TEXT: 'Sie sehen Demo-Daten',
    LOADING: 'Wird geladen...',
    WIZARD_TITLE: 'Diese Seite erkunden',
    WIZARD_GOT_IT: 'Verstanden!',
    WIZARD_BUTTON: 'Tour starten',
    STEP: 'Schritt',
    // Wasserzähler-Wizard (Normalmodus)
    WATER_STEP_1_TITLE: 'Interaktive Diagramme',
    WATER_STEP_1_DESC:
      'Wechseln Sie zwischen Gesamtansicht, Detailansicht, Raumansicht und Typansicht, um Ihren Wasserverbrauch aus verschiedenen Blickwinkeln zu analysieren.',
    WATER_STEP_2_TITLE: 'Küche und Badezimmer',
    WATER_STEP_2_DESC:
      'Erfassen Sie Warmwasser und Kaltwasser getrennt für Küche und Badezimmer. Scrollen Sie nach unten zum Eingabebereich.',
    WATER_STEP_3_TITLE: 'Ländervergleich',
    WATER_STEP_3_DESC:
      'Sehen Sie, wie Ihr Verbrauch im Vergleich zum nationalen Durchschnitt liegt. Der Vergleich passt sich an Ihre Adresseinstellungen an.',
    WATER_STEP_4_TITLE: 'Import und Export',
    WATER_STEP_4_DESC:
      'Exportieren Sie Ihre Daten als JSON, Excel oder PDF. Sie können auch Daten aus Dateien importieren, um Ihre Aufzeichnungen zu sichern.',
    // Wasserzähler Tour-Schritte (Demo-Modus)
    TOUR_WATER_CHART_TITLE: 'Interaktive Wasserdiagramme',
    TOUR_WATER_CHART_DESC:
      'Analysieren Sie Ihren Verbrauch hier. Nutzen Sie die Schaltflächen oben, um zwischen "Gesamt", "Detail" oder "Pro Raum" zu wechseln. Sie können auch Einträge in der Legende anklicken, um bestimmte Bereiche einzublenden oder auszublenden.',
    TOUR_WATER_COMPARISON_TITLE: 'Nationale Durchschnitte',
    TOUR_WATER_COMPARISON_DESC:
      'Dieses Panel vergleicht Ihren Verbrauch mit dem nationalen Durchschnitt. So sehen Sie sofort, ob Ihr Haushalt Wasser spart oder über dem Durchschnitt Ihres Landes liegt.',
    TOUR_WATER_RECORDS_TITLE: 'Ihre Ablesehistorie',
    TOUR_WATER_RECORDS_DESC:
      'Jede Ablesung wird hier gespeichert. Sie können ganz einfach nach Datum filtern, um bestimmte Einträge zu finden, und das Aktionsmenü nutzen, um Ihren Verlauf zu exportieren oder neue Datensätze zu importieren.',
    TOUR_WATER_INPUT_TITLE: 'Neue Ablesung hinzufügen',
    TOUR_WATER_INPUT_DESC:
      'Geben Sie hier Ihre Zählerstände ein. Wenn Sie Kaltwasser und Warmwasser getrennt erfassen, verarbeitet die App beides.',

    // Heizungs-Wizard (Normalmodus)
    HEATING_STEP_1_TITLE: 'Raumbasierte Erfassung',
    HEATING_STEP_1_DESC:
      'Erfassen Sie den Heizungsverbrauch pro Raum. Jeder Raum hat seinen eigenen Zählerstand für eine detaillierte Übersicht.',
    HEATING_STEP_2_TITLE: 'Raumkonfiguration',
    HEATING_STEP_2_DESC:
      'Klicken Sie auf das Zahnrad-Symbol im Eingabebereich, um Räume hinzuzufügen, umzubenennen oder zu entfernen. Jeder Raum erhält eine eigene Farbe.',
    HEATING_STEP_3_TITLE: 'Spitzenerkennung',
    HEATING_STEP_3_DESC:
      'Die App erkennt automatisch, wenn ein neuer Raum in Ihren Daten erscheint und benachrichtigt Sie, damit Ihre Diagramme genau bleiben.',
    HEATING_STEP_4_TITLE: 'Diagrammansichten',
    HEATING_STEP_4_DESC:
      'Wechseln Sie zwischen Gesamtheizungsverbrauch und Raumansicht. Nutzen Sie den inkrementellen Modus für monatliche Änderungen oder den Gesamtmodus für kumulative Werte.',
    // Heizungs Tour-Schritte (Demo-Modus)
    TOUR_HEATING_CHART_TITLE: 'Heizung nach Räumen',
    TOUR_HEATING_CHART_DESC:
      'Überwachen Sie den Energieverbrauch für jeden Raum. Ein Klick auf den Raumnamen in der Legende blendet diesen aus, was den Vergleich zwischen Wohnzimmer und Schlafzimmer erleichtert.',
    TOUR_HEATING_RECORDS_TITLE: 'Historische Ablesungen',
    TOUR_HEATING_RECORDS_DESC:
      'Hier finden Sie die Historie aller Heizungsablesungen. Sie können ganz einfach nach Datum filtern, um bestimmte Einträge zu finden, und das Aktionsmenü nutzen, um Ihren Verlauf zu exportieren oder neue Datensätze zu importieren.',
    TOUR_HEATING_INPUT_TITLE: 'Smartes Eingabeformular',
    TOUR_HEATING_INPUT_DESC:
      'Erfassen Sie Ablesungen für alle Räume gleichzeitig. Über das Zahnradsymbol können Sie Räume hinzufügen oder entfernen, und das Formular passt sich automatisch an.',

    // Strom-Wizard (Normalmodus)
    ELECTRICITY_STEP_1_TITLE: 'Einfache kWh-Erfassung',
    ELECTRICITY_STEP_1_DESC:
      'Erfassen Sie Ihren Stromzählerstand mit einem einzelnen Wert in kWh. Die App berechnet den Stromverbrauch zwischen den Ablesungen automatisch.',
    ELECTRICITY_STEP_2_TITLE: 'Visuelle Analyse',
    ELECTRICITY_STEP_2_DESC:
      'Sehen Sie Ihre Stromverbrauchstrends mit interaktiven Diagrammen. Vergleichen Sie monatlich, jährlich oder sehen Sie den kumulativen Gesamtverbrauch.',
    ELECTRICITY_STEP_3_TITLE: 'Zählerwechsel-Warnungen',
    ELECTRICITY_STEP_3_DESC:
      'Wenn Sie Ihren Stromzähler austauschen, erkennt die App den Werteabfall und lässt Sie den Wechsel bestätigen, um Ihre Daten korrekt zu halten.',
    ELECTRICITY_STEP_4_TITLE: 'Intelligenter Textimport',
    ELECTRICITY_STEP_4_DESC:
      'Fügen Sie Daten von der Website Ihres Energieversorgers ein und die App extrahiert automatisch Daten und Werte für einen schnellen Import.',
    // Strom Tour-Schritte (Demo-Modus)
    TOUR_ELECTRICITY_CHART_TITLE: 'Stromverbrauchsanalyse',
    TOUR_ELECTRICITY_CHART_DESC:
      'Verfolgen Sie Ihre Stromtrends. Wechseln Sie in den "Inkrementellen" Modus, um den monatlichen Verbrauch zu sehen, oder nutzen Sie "Gesamt" für die langfristige Übersicht.',
    TOUR_ELECTRICITY_COMPARISON_TITLE: 'Haushalts-Benchmarks',
    TOUR_ELECTRICITY_COMPARISON_DESC:
      'Vergleichen Sie Ihren Stromverbrauch mit typischen Werten für Haushalte Ihrer Größe. Dies hilft Ihnen, unnötige Stromfresser in Ihrem Zuhause zu identifizieren.',
    TOUR_ELECTRICITY_RECORDS_TITLE: 'Strom-Protokoll',
    TOUR_ELECTRICITY_RECORDS_DESC:
      'Eine chronologische Liste Ihrer Ablesungen. Sie können ganz einfach nach Datum filtern, um bestimmte Einträge zu finden, und das Aktionsmenü nutzen, um Ihren Verlauf zu exportieren oder neue Datensätze zu importieren.',
    TOUR_ELECTRICITY_INPUT_TITLE: 'Smarte Zählerfunktionen',
    TOUR_ELECTRICITY_INPUT_DESC:
      'Geben Sie einfach Ihren aktuellen Zählerstand ein. Wurde Ihr Zähler getauscht oder zurückgesetzt? Die App erkennt den niedrigeren Wert und bittet Sie um Bestätigung.',

    // Einstellungs-Wizard (Normalmodus)
    SETTINGS_STEP_1_TITLE: 'Adresse einrichten',
    SETTINGS_STEP_1_DESC:
      'Legen Sie eine Haushaltsadresse fest, um Verbrauchsvergleiche mit nationalen Durchschnittswerten auf allen Tracker-Seiten zu ermöglichen.',
    SETTINGS_STEP_2_TITLE: 'Familienmitglieder',
    SETTINGS_STEP_2_DESC:
      'Fügen Sie Ihre Haushaltsmitglieder hinzu. Dies ermöglicht die Berechnung des Pro-Kopf-Verbrauchs in den Diagrammen.',
    SETTINGS_STEP_3_TITLE: 'Excel-Integration',
    SETTINGS_STEP_3_DESC:
      'Aktivieren Sie den Excel-Import und Excel-Export, um Ihre Verbrauchsdaten in Tabellenkalkulationen zu bearbeiten. Konfigurieren Sie Spaltenzuordnungen für Ihr Format.',
    SETTINGS_STEP_4_TITLE: 'Datenspeicherung',
    SETTINGS_STEP_4_DESC:
      'Alles wird standardmäßig auf Ihrem Gerät gespeichert. Nutzen Sie "Export" für ein manuelles Backup oder "Mit Google anmelden", um Ihre Daten sicher zwischen all Ihren Geräten zu synchronisieren.',
    // Einstellungs Tour-Schritte (Demo-Modus)
    TOUR_SETTINGS_STORAGE_TITLE: 'Datenschutz & Speicherung',
    TOUR_SETTINGS_STORAGE_DESC:
      'Alles wird standardmäßig auf Ihrem Gerät gespeichert. Nutzen Sie "Export" für ein manuelles Backup oder "Mit Google anmelden", um Ihre Daten sicher zwischen all Ihren Geräten zu synchronisieren.',
    TOUR_SETTINGS_ADDRESS_TITLE: 'Standort & Kontext',
    TOUR_SETTINGS_ADDRESS_DESC:
      'Die Angabe einer Adresse ermöglicht Verbrauchsvergleiche mit nationalen Durchschnittswerten und sorgt für wesentlich genauere Diagramme und Auswertungen.',
    TOUR_SETTINGS_FAMILY_TITLE: 'Haushaltsmitglieder',
    TOUR_SETTINGS_FAMILY_DESC:
      'Geben Sie an, wie viele Personen im Haushalt leben. Dies ermöglicht die "Pro Kopf"-Ansicht, mit der Sie den Verbrauch unabhängig von der Haushaltsgröße vergleichen können.',
    TOUR_SETTINGS_EXCEL_TITLE: 'Benutzerdefinierte Excel-Formate',
    TOUR_SETTINGS_EXCEL_DESC:
      'Ordnen Sie Excel-Spalten individuell zu. So können Sie jahrelange Verlaufsdaten Ihres Energieversorgers in Sekunden importieren, ohne alles manuell abtippen zu müssen.',

    // Global Tour Strings
    TOUR_SKIP: 'Tour überspringen',
  },
  NOTIFICATIONS: {
    TITLE: 'Benachrichtigungen',
    NO_NOTIFICATIONS: 'Keine Benachrichtigungen',
    WATER_INITIAL_TITLE: 'Starten Sie mit der Wassererfassung',
    WATER_INITIAL_MESSAGE:
      'Fügen Sie Ihren ersten Zählerstand hinzu, um Ihren Wasserverbrauch zu verfolgen.',
    HEATING_INITIAL_TITLE: 'Starten Sie mit der Heizungserfassung',
    HEATING_INITIAL_MESSAGE:
      'Fügen Sie Ihren ersten Zählerstand hinzu, um Ihren Heizungsverbrauch zu verfolgen.',
    WATER_OVERDUE_TITLE: 'Zeit für einen Zählerstand',
    WATER_OVERDUE_MESSAGE:
      'Es sind {{days}} Tage seit Ihrer letzten Wasserablesung vergangen. Fügen Sie einen neuen Eintrag hinzu.',
    WATER_DUE_TITLE: 'Zeit für Ihre Wasserablesung',
    WATER_DUE_MESSAGE: 'Basierend auf Ihrem Zeitplan ist es Zeit für eine Wasserablesung.',
    HEATING_OVERDUE_TITLE: 'Zeit für eine Heizungsablesung',
    HEATING_OVERDUE_MESSAGE:
      'Es sind {{days}} Tage seit Ihrer letzten Heizungsablesung vergangen. Fügen Sie einen neuen Eintrag hinzu.',
    HEATING_DUE_TITLE: 'Zeit für Ihre Heizungsablesung',
    HEATING_DUE_MESSAGE: 'Basierend auf Ihrem Zeitplan ist es Zeit für eine Heizungsablesung.',
    ELECTRICITY_INITIAL_TITLE: 'Starten Sie mit der Stromerfassung',
    ELECTRICITY_INITIAL_MESSAGE:
      'Fügen Sie Ihren ersten Zählerstand hinzu, um Ihren Stromverbrauch zu verfolgen.',
    ELECTRICITY_OVERDUE_TITLE: 'Zeit für einen Stromzählerstand',
    ELECTRICITY_OVERDUE_MESSAGE:
      'Es sind {{days}} Tage seit Ihrer letzten Stromablesung vergangen. Fügen Sie einen neuen Eintrag hinzu.',
    ELECTRICITY_DUE_TITLE: 'Zeit für Ihre Stromablesung',
    ELECTRICITY_DUE_MESSAGE: 'Basierend auf Ihrem Zeitplan ist es Zeit für eine Stromablesung.',
    ADDRESS_MISSING_TITLE: 'Adresse hinzufügen',
    ADDRESS_MISSING_MESSAGE: 'Richten Sie Ihre Haushaltsadresse in den Einstellungen ein.',
    FAMILY_MISSING_TITLE: 'Familienmitglieder hinzufügen',
    FAMILY_MISSING_MESSAGE:
      'Fügen Sie Haushaltsmitglieder hinzu, um den Pro-Kopf-Verbrauch zu verfolgen.',
    GO_TO_TRACKER: 'Zum Tracker',
    GO_TO_SETTINGS: 'Zu Einstellungen',
    DISMISS: 'Schließen',
  },
  FACTS: {
    DID_YOU_KNOW: 'Wussten Sie schon?',
    ELECTRICITY_FALLBACK: 'Elektrizität hat das moderne Leben revolutioniert.',
  },
  IMPORT: {
    SUCCESS_TITLE: 'Import erfolgreich',
    JSON_SUCCESS: 'JSON-Daten erfolgreich importiert!',
    EXCEL_SUCCESS: 'Excel-Daten erfolgreich importiert!',
  },
  SMART_IMPORT: {
    TITLE: 'Intelligenter Textimport',
    INSTRUCTION:
      'Kopieren Sie den Tabelleninhalt von der Webseite und fügen Sie ihn hier ein. Wir extrahieren die Daten und Werte automatisch.',
    PLACEHOLDER: 'Text hier einfügen... (Beispiel: 01.01.2023   1234 kWh)',
    FOUND: 'Gefundene Einträge',
    DATE: 'Datum',
    VALUE: 'Wert (kWh)',
    NO_DATA_FOUND:
      'Im eingefügten Text konnten keine gültigen Daten gefunden werden. Bitte versuchen Sie, ein anderes Format zu kopieren.',
    ANALYZE: 'Text analysieren',
    BACK: 'Zurück zur Eingabe',
    IMPORT_BUTTON: 'Einträge importieren',
  },
  METER_READER: {
    TITLE: 'Zählerablesung per Foto',
    INSTRUCTION:
      'Fotografieren oder laden Sie ein Bild Ihres Zählers hoch, um den Stand automatisch zu scannen. Bitte überprüfen Sie die erkannten Zahlen, da die optische Zeichenerkennung (OCR) je nach Bildqualität variieren kann.',
    TAKE_PHOTO: 'Foto aufnehmen',
    CAMERA_HINT: 'Kamera verwenden',
    UPLOAD_IMAGE: 'Bild hochladen',
    UPLOAD_HINT: 'Aus Ihrer Galerie',
    CAPTURE: 'Aufnehmen',
    PROCESSING: 'Zählernummern werden gelesen...',
    DETECTED_VALUE: 'Erkannter Wert',
    EDIT_HINT: 'Sie können den Wert bei Bedarf bearbeiten',
    OTHER_VALUES: 'Weitere erkannte Werte:',
    NO_VALUE_FOUND:
      'Es konnten keine Zahlen erkannt werden. Bitte versuchen Sie es mit einem deutlicheren Bild.',
    RETRY: 'Erneut versuchen',
    USE_VALUE: 'Diesen Wert verwenden',
    SELECT_FIELD: 'Zu welchem Zähler gehört diese Ablesung?',
    CROP_INSTRUCTION:
      'Bitte schneiden Sie das Bild so zu, dass nur die Ziffern sichtbar sind, um eine bessere Genauigkeit zu erzielen.',
    CROP_DRAG_HINT: 'Klicken und ziehen Sie, um die Zählerziffern auszuwählen.',
    CROP_SELECTED: 'Auswahl bereit. Klicken Sie auf Auswahl scannen.',
    SKIP_CROP: 'Ganzes Bild verwenden',
    SCAN_SELECTION: 'Auswahl scannen',
    SCAN_FULL: 'Ganzes Bild scannen',
    NO_FIELDS_CONFIGURED:
      'Keine Zähler konfiguriert. Bitte richten Sie zuerst Ihre Räume oder Zähler ein.',
    CAMERA_ERROR:
      'Kamera konnte nicht gestartet werden. Bitte verwenden Sie stattdessen die Upload-Option.',
    STARTING_CAMERA: 'Kamera wird gestartet...',
    ASSIGN_TO: 'Zuordnen zu {{name}}',
  },
  // Month names for date parsing in Smart Import
  // When adding a new language, include these month names for automatic date parsing
  MONTHS: {
    JANUARY: 'Januar',
    FEBRUARY: 'Februar',
    MARCH: 'März',
    APRIL: 'April',
    MAY: 'Mai',
    JUNE: 'Juni',
    JULY: 'Juli',
    AUGUST: 'August',
    SEPTEMBER: 'September',
    OCTOBER: 'Oktober',
    NOVEMBER: 'November',
    DECEMBER: 'Dezember',
  },
  DAYS: {
    MONDAY: 'Montag',
    TUESDAY: 'Dienstag',
    WEDNESDAY: 'Mittwoch',
    THURSDAY: 'Donnerstag',
    FRIDAY: 'Freitag',
    SATURDAY: 'Samstag',
    SUNDAY: 'Sonntag',
  },
  SEASONS: {
    PREVIOUS: 'Vorherige Jahreszeit',
    NEXT: 'Nächste Jahreszeit',
    SPRING: {
      NAME: 'Frühling',
      TAGLINE: 'Blumen blühen, Allergien sprühen',
    },
    SUMMER: {
      NAME: 'Sommer',
      TAGLINE: 'Zu heiß zum Denken, perfekt zum Trinken',
    },
    AUTUMN: {
      NAME: 'Herbst',
      TAGLINE: 'Zu regnerisch zum Rausgehen, gemütlich drinnen',
    },
    WINTER: {
      NAME: 'Winter',
      TAGLINE: 'Zu kalt zum Bewegen, Zeit für heißen Kakao',
    },
  },
  PREDICTIONS: {
    BREAKDOWN: 'Kategorie-Aufschlüsselung',
    ACCURACY: 'Historische Genauigkeit',
    ACCURACY_INFO:
      'Zeigt, wie genau die Prognosen des Systems über Ihre gesamte Ablesehistorie hinweg waren.',
    AUTO_CORRECTED: 'Automatisch korrigiert um {{percent}}% basierend auf vergangenen Trends',
    AUTO_CORRECTED_INFO:
      'Das System vergleicht vergangene Prognosen mit Ihrem tatsächlichen Verbrauch. Es erkennt historische Abweichungen (wie z.B. ständiges Unterschätzen) und passt zukünftige Prognosen automatisch um genau diesen Prozentsatz an, um Ihre wahren Gewohnheiten widerzuspiegeln.',
    TITLE: 'Intelligente Prognosen',
    SUBTITLE: 'Basierend auf Ihrer Verbrauchshistorie',
    CONFIDENCE_INFO:
      'Gibt an, wie zuverlässig die Vorhersage basierend auf der Konsistenz Ihrer historischen Daten und der verfügbaren Datenmenge ist.',
    NEXT_30_DAYS: '30 Tage',
    NEXT_90_DAYS: '90 Tage',
    HALF_YEAR: 'Halbes Jahr',
    YEARLY: 'Jahr',
    DECADE: '10 Jahre',
    EXPECTED: 'Erwartet',
    MIN: 'Min.',
    MAX: 'Max.',
    PREDICTED_DAILY: 'Täglich prognostiziert',
    TREND_RISING: 'Verbrauch steigt',
    TREND_FALLING: 'Verbrauch sinkt',
    TREND_STABLE: 'Verbrauch ist stabil',
    TREND_INFO:
      'Vergleicht Ihren jüngsten Verbrauch mit älteren historischen Daten, um Veränderungen bei den Gewohnheiten zu erkennen.',
    CONFIDENCE: 'Zuverlässigkeit',
    CONFIDENCE_HIGH: 'Hoch',
    CONFIDENCE_MEDIUM: 'Mittel',
    CONFIDENCE_LOW: 'Niedrig',
    DAILY_AVERAGE: 'Tagesdurchschnitt',
    AVERAGE_DAILY_INFO:
      'Ihr gesamter durchschnittlicher Tagesverbrauch, berechnet über Ihre gesamte Ablesehistorie.',
    DAILY_UNIT: ' / Tag',
    NOT_ENOUGH_DATA:
      'Fügen Sie mindestens 4 Ablesungen hinzu, um intelligente Prognosen freizuschalten',
  },
  PDF: {
    DATE: 'Datum',
    GENERATED_ON: 'Erstellt am',
    DIFFERENCE: 'Differenz',
    PERIOD: 'Zeitraum',
    READINGS: 'Ablesungen',
    TOTAL_CONSUMPTION: 'Gesamtverbrauch',
    UNIT_LITERS: 'L',
  },
};
