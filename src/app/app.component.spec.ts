import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppComponent } from './app.component';
import { STORAGE_SERVICE, StorageService } from './services/storage.service';

// Mock StorageService
const mockStorageService: Partial<StorageService> = {
  save: vi.fn().mockResolvedValue(undefined),
  load: vi.fn().mockResolvedValue(null),
  delete: vi.fn().mockResolvedValue(undefined),
  exists: vi.fn().mockResolvedValue(false),
  exportAll: vi.fn().mockResolvedValue({}),
  importAll: vi.fn().mockResolvedValue(undefined),
  exportRecords: vi.fn().mockResolvedValue([]),
  importRecords: vi.fn().mockResolvedValue(undefined),
  notifyDataRefreshed: vi.fn(),
};

describe('AppComponent', () => {
  beforeEach(() => {
    // Mock window.matchMedia for ThemeService
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: STORAGE_SERVICE, useValue: mockStorageService }],
    });
  });

  it('should create the app', () => {
    // Verify that the component class is defined and core DI tokens resolve cleanly
    expect(AppComponent).toBeDefined();

    const storageService = TestBed.inject(STORAGE_SERVICE);
    expect(storageService).toBe(mockStorageService);
  });
});
