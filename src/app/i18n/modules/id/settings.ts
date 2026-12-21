// Indonesian settings translations
export const settings = {
  SETTINGS: {
    TITLE: 'Pengaturan Rumah Tangga',
    THEME_TITLE: 'Tampilan',
    THEME_LABEL: 'Tema',
    THEME_LIGHT: 'Terang',
    THEME_SAND: 'Pasir',
    THEME_DARK: 'Gelap',
    THEME_SYSTEM: 'Sistem',
    NATURE_TREE_TITLE: 'Pohon Alam Musiman',
    NATURE_TREE_DESC: 'Tampilkan pohon musiman beranimasi di latar belakang ruang kerja.',
    NATURE_TREE_SEASON_LABEL: 'Musim',
    NATURE_TREE_AUTO: 'Otomatis',
    NATURE_TREE_PAUSED_TITLE: 'Pohon Alam Musiman dijeda',
    NATURE_TREE_PAUSED_MESSAGE:
      'Pohon animasi di latar belakang dimatikan secara otomatis karena beban komputasi yang tinggi pada perangkat Anda agar aplikasi tetap lancar. Anda dapat mengaktifkannya kembali kapan saja.',
    NATURE_TREE_PAUSED_TOAST:
      'Dimatikan otomatis karena beban komputasi tinggi agar aplikasi tetap responsif.',
    NATURE_TREE_RETRY: 'Coba Lagi',
    ADDRESS_TITLE: 'Alamat Rumah Tangga',
    FAMILY_TITLE: 'Anggota Keluarga',
    STREET_NAME: 'Nama Jalan',
    NUMBER: 'Nomor',
    CITY: 'Kota',
    ZIP_CODE: 'Kode Pos',
    COUNTRY: 'Negara',
    SAVE_ADDRESS: 'Simpan Alamat',
    EDIT_ADDRESS: 'Ubah Alamat',
    CANCEL: 'Batal',
    ADDRESS_SAVED: 'Alamat berhasil disimpan!',
    SEARCH_COUNTRY: 'Ketik untuk mencari negara...',
    ADD_MEMBER_TITLE: 'Tambah Anggota Keluarga',
    NAME: 'Nama',
    SURNAME: 'Nama Belakang',
    TYPE: 'Tipe',
    GENDER: 'Jenis Kelamin',
    SELECT_AVATAR: 'Pilih Avatar Pahlawan',
    ADD_MEMBER: 'Tambah Anggota',
    CURRENT_MEMBERS: 'Anggota Saat Ini',
    NO_MEMBERS: 'Belum ada anggota yang ditambahkan.',
    REMOVE: 'Hapus',
    EDIT_FAMILY: 'Ubah Keluarga',
    SAVE_FAMILY: 'Simpan Keluarga',
    FAMILY_SAVED: 'Keluarga berhasil disimpan!',
    EDIT_MEMBER: 'Ubah',
    SAVE_MEMBER: 'Simpan Perubahan',
    UPLOAD_PICTURE: 'Pilih',
    CUSTOM_PICTURE: 'Gambar Kustom',
    OR_SELECT_AVATAR: 'Atau pilih avatar',
    EXPORT_FAMILY: 'Ekspor Keluarga',
    IMPORT_FAMILY: 'Impor Keluarga',
    SHOW_ADD_MEMBER_FORM: 'Tambah Anggota Keluarga',
    DELETE_MEMBER_CONFIRM_TITLE: 'Konfirmasi Penghapusan',
    DELETE_MEMBER_CONFIRM_MESSAGE:
      'Apakah Anda yakin ingin menghapus anggota keluarga ini? Tindakan ini tidak dapat dibatalkan.',
    DELETE_MEMBER_BUTTON: 'Hapus Anggota',
    UNSAVED_CHANGES_TITLE: 'Perubahan Belum Disimpan',
    UNSAVED_CHANGES_MESSAGE:
      'Anda memiliki perubahan yang belum disimpan pada anggota keluarga. Jika Anda keluar sekarang, perubahan Anda akan hilang.',
    UNSAVED_CHANGES_MESSAGE_GENERIC:
      'Ada perubahan yang belum disimpan. Jika Anda keluar sekarang, perubahan akan hilang.',
    UNSAVED_CHANGES_LEAVE: 'Keluar Tanpa Menyimpan',
    UNSAVED_CHANGES_STAY: 'Tetap dan Simpan',
    TYPES: {
      ADULT: 'Dewasa',
      KID: 'Anak-anak',
      OTHER: 'Lainnya',
    },
    ERRORS: {
      TOO_SHORT: 'Terlalu pendek',
      TOO_LONG: 'Nilai terlalu panjang (maksimal 50 karakter)',
      STREET_TOO_LONG: 'Nama jalan terlalu panjang (maksimal 50 karakter)',
      NUMBER_TOO_LONG: 'Nomor terlalu panjang',
      CITY_TOO_LONG: 'Nama kota terlalu panjang (maksimal 50 karakter)',
      ZIP_TOO_LONG: 'Kode pos terlalu panjang',
      MUST_CONTAIN_LETTERS: 'Harus mengandung setidaknya satu huruf',
      NUMBER_ONLY: 'Hanya angka',
      INVALID_STREET_NUMBER: 'Format tidak valid',
      INVALID_COUNTRY: 'Silakan pilih negara yang valid',
      INVALID_DATA_TYPE: 'Tipe data tidak valid (teks diharapkan)',
    },
    EXPORT_ADDRESS: 'Ekspor Alamat',
    IMPORT_ADDRESS: 'Impor Alamat',
    IMPORT_SUCCESS: 'Alamat berhasil diimpor!',
    IMPORT_ERROR:
      'Gagal mengimpor alamat. File tidak valid. Pastikan file berisi nama jalan, nomor, kota, kode pos, dan negara.',
    IMPORT_FAMILY_CONFIRM_TITLE: 'Konfirmasi Impor',
    IMPORT_FAMILY_CONFIRM_MESSAGE:
      'Mengimpor akan mengganti semua anggota keluarga saat ini. Apakah Anda yakin ingin melanjutkan?',
    IMPORT_FAMILY_ERROR_TITLE: 'Impor Gagal',
    IMPORT_FAMILY_INVALID_FILE_TYPE:
      'Tipe file tidak valid. Silakan pilih file JSON (.json) untuk mengimpor data keluarga.',
    IMPORT_FAMILY_INVALID_FILE_TYPE_INSTRUCTION_1: 'Pastikan file memiliki ekstensi .json',
    IMPORT_FAMILY_INVALID_FILE_TYPE_INSTRUCTION_2:
      'Ekspor data keluarga terlebih dahulu untuk mendapatkan format file JSON yang valid',
    DUPLICATE_MEMBER_ERROR: 'Anggota keluarga dengan nama ini sudah ada',
    DUPLICATE_MEMBER_NAME: 'Duplikat: {{name}} {{surname}}',
    DUPLICATE_MEMBER_INSTRUCTION_1:
      'Gunakan nama depan atau belakang yang berbeda untuk anggota ini',
    DUPLICATE_MEMBER_INSTRUCTION_2:
      'Tambahkan nama tengah atau nama panggilan untuk membedakan mereka',
    DUPLICATE_MEMBER_INSTRUCTION_3:
      'Ubah anggota yang ada jika Anda ingin memperbarui informasi mereka',
    MAX_MEMBERS_ERROR: 'Batas maksimum anggota keluarga tercapai',
    MAX_MEMBERS_MESSAGE:
      'Anda dapat menambah hingga {{max}} anggota keluarga. Silakan hapus anggota sebelum menambah lagi.',
    MAX_MEMBERS_INSTRUCTION_1: 'Hapus anggota keluarga yang sudah ada terlebih dahulu',
    MAX_MEMBERS_INSTRUCTION_2:
      'Atau ekspor data saat ini sebagai cadangan sebelum melakukan perubahan',
    IMPORT_FAMILY_INVALID_DATA:
      'File yang diimpor berisi data anggota keluarga yang tidak valid. Silakan periksa masalah berikut:',
    IMPORT_FAMILY_INVALID_FORMAT:
      'Gagal mengimpor keluarga. File tidak berisi data keluarga yang valid. Pastikan Anda mengimpor file keluarga dengan array anggota, masing-masing memiliki field nama, nama belakang, tipe, dan jenis kelamin.',
    IMPORT_FAMILY_ERROR_NOT_OBJECT:
      'Setiap anggota harus berupa objek dengan field nama, nama belakang, tipe, dan jenis kelamin',
    IMPORT_FAMILY_ERROR_MISSING_NAME:
      'Setiap anggota harus memiliki nama yang valid (bukan string kosong)',
    IMPORT_FAMILY_ERROR_MISSING_SURNAME:
      'Setiap anggota harus memiliki nama belakang yang valid (bukan string kosong)',
    IMPORT_FAMILY_ERROR_INVALID_TYPE: 'Tipe anggota harus "adult", "kid", atau "other"',
    IMPORT_FAMILY_ERROR_INVALID_GENDER: 'Jenis kelamin harus "male", "female", atau "other"',
    IMPORT_FAMILY_ERROR_NO_VALID_MEMBERS:
      'Tidak ada anggota keluarga valid yang ditemukan di file yang diimpor',
    IMPORT_ADDRESS_CONFIRM_TITLE: 'Konfirmasi Impor',
    IMPORT_ADDRESS_CONFIRM_MESSAGE:
      'Mengimpor akan mengganti alamat Anda saat ini. Apakah Anda yakin ingin melanjutkan?',
    VALIDATION_FAILED: 'Validasi Gagal',
    GENDERS: {
      MALE: 'Laki-laki',
      FEMALE: 'Perempuan',
      OTHER: 'Lainnya',
    },
    EXCEL_TITLE: 'Integrasi Excel',
    EXCEL_ENABLED: 'Aktifkan Integrasi Excel',
    EXCEL_COLUMN_MAPPING: 'Konfigurasi Pemetaan Kolom',
    EXPAND_COLUMN_MAPPING: 'Perluas pemetaan kolom',
    COLLAPSE_COLUMN_MAPPING: 'Ciutkan pemetaan kolom',
    EXCEL_WATER_MAPPING_TITLE: 'Konsumsi Air',
    EXCEL_HEATING_MAPPING_TITLE: 'Konsumsi Pemanas',
    EXCEL_ELECTRICITY_MAPPING_TITLE: 'Konsumsi Listrik',
    EXCEL_COLUMN_DATE_NAME: 'Nama Kolom Tanggal',
    EXCEL_COLUMN_KITCHEN_WARM_NAME: 'Nama Kolom Air Panas Dapur',
    EXCEL_COLUMN_KITCHEN_COLD_NAME: 'Nama Kolom Air Dingin Dapur',
    EXCEL_COLUMN_BATHROOM_WARM_NAME: 'Nama Kolom Air Panas Kamar Mandi',
    EXCEL_COLUMN_BATHROOM_COLD_NAME: 'Nama Kolom Air Dingin Kamar Mandi',
    EXCEL_COLUMN_ELECTRICITY_VALUE_NAME: 'Nama Kolom Nilai Listrik',
    EXCEL_COLUMN_LIVING_ROOM_NAME: 'Nama Kolom Ruang Tamu',
    EXCEL_COLUMN_BEDROOM_NAME: 'Nama Kolom Kamar Tidur',
    EXCEL_COLUMN_KITCHEN_NAME: 'Nama Kolom Dapur',
    EXCEL_COLUMN_BATHROOM_NAME: 'Nama Kolom Kamar Mandi',
    EXCEL_COLUMN_FOR_ROOM: 'Kolom untuk {{name}}',
    EXCEL_SAVE_SETTINGS: 'Simpan Pengaturan Excel',
    EXCEL_RESET_DEFAULTS: 'Reset ke Default',
    EXCEL_SETTINGS_SAVED: 'Pengaturan kolom Excel disimpan!',
    EXCEL_SETTINGS_IMPORT_SUCCESS: 'Pengaturan Excel berhasil diimpor!',
    EDIT_EXCEL_SETTINGS: 'Ubah Pengaturan Excel',
    EXPORT_EXCEL_SETTINGS: 'Ekspor Pengaturan',
    IMPORT_EXCEL_SETTINGS: 'Impor Pengaturan',
    IMPORT_EXCEL_SETTINGS_SUCCESS: 'Pengaturan Excel berhasil diimpor!',
    IMPORT_EXCEL_SETTINGS_ERROR: 'Gagal mengimpor pengaturan Excel: {{error}}',
    IMPORT_EXCEL_SETTINGS_CONFIRM_TITLE: 'Konfirmasi Impor',
    IMPORT_EXCEL_SETTINGS_CONFIRM_MESSAGE:
      'Mengimpor akan mengganti pengaturan kolom Excel Anda saat ini. Apakah Anda yakin ingin melanjutkan?',
    IMPORT_EXCEL_SETTINGS_ERROR_TITLE: 'Impor Gagal',
    IMPORT_EXCEL_INVALID_ENABLED: 'Pengaturan aktif tidak valid (harus boolean)',
    IMPORT_EXCEL_INVALID_ENABLED_HINT: 'Field "enabled" harus true atau false',
    IMPORT_EXCEL_MISSING_WATER: 'Data mapping air hilang atau tidak valid',
    IMPORT_EXCEL_MISSING_WATER_HINT:
      'File harus berisi objek "waterMapping" dengan field tanggal, kitchenWarm, kitchenCold, bathroomWarm, dan bathroomCold',
    IMPORT_EXCEL_MISSING_HEATING: 'Data mapping pemanas hilang atau tidak valid',
    IMPORT_EXCEL_MISSING_HEATING_HINT:
      'File harus berisi objek "heatingMapping" dengan field tanggal, livingRoom, bedroom, kitchen, dan bathroom',
    IMPORT_EXCEL_SETTINGS_INVALID_FORMAT:
      'Gagal mengimpor pengaturan. File tidak berisi pengaturan Excel yang valid. Pastikan Anda mengimpor file pengaturan Excel dengan status aktif, waterMapping, dan heatingMapping.',
    IMPORT_ADDRESS_INVALID_FILE_TYPE:
      'Tipe file tidak valid. Silakan pilih file JSON (.json) untuk mengimpor data alamat.',
    IMPORT_ADDRESS_INVALID_FILE_TYPE_INSTRUCTION_1: 'Pastikan file memiliki ekstensi .json',
    IMPORT_ADDRESS_INVALID_FILE_TYPE_INSTRUCTION_2:
      'Ekspor data alamat terlebih dahulu untuk mendapatkan format file JSON yang valid',
    IMPORT_EXCEL_SETTINGS_INVALID_FILE_TYPE:
      'Tipe file tidak valid. Silakan pilih file JSON (.json) untuk mengimpor pengaturan Excel.',
    IMPORT_EXCEL_SETTINGS_INVALID_FILE_TYPE_INSTRUCTION_1: 'Pastikan file memiliki ekstensi .json',
    IMPORT_EXCEL_SETTINGS_INVALID_FILE_TYPE_INSTRUCTION_2:
      'Ekspor pengaturan Excel terlebih dahulu untuk mendapatkan format file JSON yang valid',
    IMPORT_EXCEL_CROSS_SECTION_DUPLICATES:
      'Konflik nama kolom: {{columns}} digunakan di bagian Air dan Pemanas',
    IMPORT_EXCEL_CROSS_SECTION_DUPLICATES_HINT:
      'Setiap nama kolom harus unik di semua bagian. Gunakan nama yang berbeda untuk kolom air dan pemanas.',
    IMPORT_EXCEL_MISSING_ROOMS: 'Objek "rooms" hilang atau tidak valid di mapping pemanas',
    IMPORT_EXCEL_MISSING_ROOMS_HINT:
      'heatingMapping harus berisi objek "rooms" dengan ID ruangan sebagai kunci dan nama kolom sebagai nilai',
    IMPORT_EXCEL_EMPTY_ROOMS: 'Objek "rooms" di mapping pemanas kosong',
    IMPORT_EXCEL_EMPTY_ROOMS_HINT:
      'Tambah setidaknya satu ruangan ke objek "rooms" di heatingMapping',
    IMPORT_EXCEL_UNEXPECTED_FIELDS: 'Field tak terduga di mapping pemanas: {{fields}}',
    IMPORT_EXCEL_UNEXPECTED_FIELDS_HINT:
      'heatingMapping seharusnya hanya berisi field "date" dan "rooms". Hapus field lama seperti livingRoom, bedroom, dll.',
    IMPORT_EXCEL_UNKNOWN_ROOMS: 'ID ruangan tidak dikenal di impor: {{rooms}}',
    IMPORT_EXCEL_UNKNOWN_ROOMS_HINT:
      'File yang diimpor berisi ruangan yang belum dikonfigurasi. Tambahkan ruangan yang hilang di pengaturan Pemanas dulu, atau ekspor pengaturan saat ini untuk mendapatkan ID ruangan yang benar.',
    IMPORT_EXCEL_MISSING_ROOM_MAPPINGS:
      'Mapping kolom hilang untuk ruangan yang dikonfigurasi: {{rooms}}',
    IMPORT_EXCEL_MISSING_ROOM_MAPPINGS_HINT:
      'File yang diimpor harus berisi mapping kolom untuk semua ruangan yang dikonfigurasi.',
    FAMILY_HELP_TITLE: 'Cara Mengelola Anggota Keluarga',
    FAMILY_HELP_STEP_1_TITLE: 'Mengapa Menambah Anggota Keluarga?',
    FAMILY_HELP_STEP_1_DESC:
      'Menambah anggota keluarga membuka fitur perbandingan yang kuat! Lihat bagaimana konsumsi air, pemanas, dan listrik Anda jika dibanding dengan rata-rata nasional.',
    FAMILY_HELP_STEP_2_TITLE: 'Wawasan Per Orang',
    FAMILY_HELP_STEP_2_DESC:
      'Lacak konsumsi air, pemanas, dan listrik per orang dan identifikasi peluang hemat. Semakin akurat jumlah keluarga Anda, semakin baik data perbandingannya!',
    FAMILY_HELP_STEP_3_TITLE: 'Langkah 1: Masuk Mode Ubah',
    FAMILY_HELP_STEP_3_DESC:
      'Klik tombol "Ubah Keluarga" untuk mulai menambah atau mengubah anggota keluarga.',
    FAMILY_HELP_STEP_4_TITLE: 'Langkah 2: Isi Detail',
    FAMILY_HELP_STEP_4_DESC:
      'Masukkan nama depan dan belakang untuk anggota keluarga. Anda juga dapat memilih tipe (Dewasa/Anak) dan gender jika ingin.',
    FAMILY_HELP_STEP_5_TITLE: 'Langkah 3: Pilih Avatar',
    FAMILY_HELP_STEP_5_DESC:
      'Pilih gambar avatar yang lucu untuk setiap orang, atau unggah foto Anda sendiri!',
    FAMILY_HELP_STEP_6_TITLE: 'Langkah 4: Simpan Perubahan',
    FAMILY_HELP_STEP_6_DESC:
      'Klik tombol "Simpan Keluarga" untuk menyimpan semua perubahan Anda. Jangan lupakan langkah ini!',
    FAMILY_HELP_STEP_7_TITLE: 'Langkah 5: Cadangkan & Pulihkan',
    FAMILY_HELP_STEP_7_DESC:
      'Gunakan "Ekspor" untuk menyimpan cadangan keluarga ke file. Gunakan "Impor" untuk memuat data keluarga dari file cadangan.',
    FAMILY_HELP_PREVIOUS: 'Sebelumnya',
    FAMILY_HELP_NEXT: 'Berikutnya',
    FAMILY_HELP_DONE: 'Mengerti!',
    ADDRESS_HELP_TITLE: 'Cara Mengelola Alamat Anda',
    ADDRESS_HELP_STEP_1_TITLE: 'Mengapa Mengatur Alamat?',
    ADDRESS_HELP_STEP_1_DESC:
      'Alamat Anda membantu mempersonalisasi pengalaman manajemen rumah. Negara Anda digunakan untuk membandingkan penggunaan air, pemanas, dan listrik dengan rata-rata nasional.',
    ADDRESS_HELP_STEP_2_TITLE: 'Langkah 1: Isi Detail',
    ADDRESS_HELP_STEP_2_DESC:
      'Isi nama jalan, nomor, kota, kode pos, dan negara. Gunakan pencarian negara untuk menemukan negara Anda dengan cepat!',
    ADDRESS_HELP_STEP_3_TITLE: 'Langkah 2: Simpan Alamat',
    ADDRESS_HELP_STEP_3_DESC:
      'Klik tombol "Simpan Alamat" untuk menyimpan informasi Anda. Anda bisa mengubahnya kapan saja dengan mengklik "Ubah Alamat".',
    ADDRESS_HELP_STEP_4_TITLE: 'Langkah 3: Cadangkan & Pulihkan',
    ADDRESS_HELP_STEP_4_DESC:
      'Gunakan "Ekspor Alamat" untuk menyimpan file cadangan. Gunakan "Impor Alamat" untuk memulihkan dari cadangan. Bagus untuk pindah ke perangkat baru!',
    HELP: 'Bantuan',
    EXCEL_HELP_TITLE: 'Cara Menggunakan Integrasi Excel',
    EXCEL_HELP_STEP_1_TITLE: 'Apa itu Integrasi Excel?',
    EXCEL_HELP_STEP_1_DESC:
      'Integrasi Excel memungkinkan Anda mengimpor dan mengekspor data air, pemanas, dan listrik Anda langsung dari spreadsheet Excel. Cocok untuk pengguna tingkat lanjut!',
    EXCEL_HELP_STEP_2_TITLE: 'Langkah 1: Aktifkan Integrasi',
    EXCEL_HELP_STEP_2_DESC:
      'Aktifkan switch "Aktifkan Integrasi Excel" untuk mengaktifkan fitur ini. Ini akan membuka tombol impor/ekspor Excel.',
    EXCEL_HELP_STEP_3_TITLE: 'Langkah 2: Konfigurasi Kolom',
    EXCEL_HELP_STEP_3_DESC:
      'Klik "Ubah Pengaturan Excel" untuk menyesuaikan nama kolom. Cocokkan nama ini dengan header file Excel Anda untuk pemetaan data otomatis.',
    EXCEL_HELP_STEP_4_TITLE: 'Langkah 3: Impor Data Anda',
    EXCEL_HELP_STEP_4_DESC:
      'Buka halaman Air, Pemanas, atau Listrik dan gunakan "Impor dari Excel" untuk memuat spreadsheet Anda. Aplikasi akan membaca data dari kolom yang dikonfigurasi!',
  },
};
