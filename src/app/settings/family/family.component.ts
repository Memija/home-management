import {
  Component,
  signal,
  inject,
  effect,
  computed,
  HostListener,
  ChangeDetectionStrategy,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  LucideAngularModule,
  Pencil,
  Save,
  X,
  Trash2,
  Plus,
  Download,
  Upload,
  CircleQuestionMark,
  TriangleAlert,
  Users,
  UserPlus,
  TrendingUp,
  Image,
  Check,
} from 'lucide-angular';
import { HouseholdService, HouseholdMember } from '../../services/household.service';
import { LanguageService } from '../../services/language.service';
import { FormValidationService } from '../../services/form-validation.service';
import { FamilyImportService } from '../../services/family-import.service';
import { FileStorageService } from '../../services/file-storage.service';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { DeleteConfirmationModalComponent } from '../../shared/delete-confirmation-modal/delete-confirmation-modal.component';
import { ConfirmationModalComponent } from '../../shared/confirmation-modal/confirmation-modal.component';
import { ErrorModalComponent } from '../../shared/error-modal/error-modal.component';
import { HelpModalComponent, HelpStep } from '../../shared/help-modal/help-modal.component';
import {
  MemberEditorComponent,
  MemberEditData,
} from '../../shared/member-editor/member-editor.component';
import { FamilyMemberListComponent } from './family-member-list/family-member-list.component';
import { FamilyAddMemberModalComponent } from './family-add-member-modal/family-add-member-modal.component';
import { NavigationGuardState } from '../../utils/navigation-guard.utils';
import { secureRandomItem } from '../../utils/crypto.utils';

@Component({
  selector: 'app-family',
  standalone: true,
  imports: [
    FormsModule,
    LucideAngularModule,
    TranslatePipe,
    DeleteConfirmationModalComponent,
    ConfirmationModalComponent,
    ErrorModalComponent,
    HelpModalComponent,
    MemberEditorComponent,
    FamilyMemberListComponent,
    FamilyAddMemberModalComponent,
  ],
  templateUrl: './family.component.html',
  styleUrl: './family.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FamilyComponent {
  // Maximum number of family members allowed
  protected readonly MAX_FAMILY_MEMBERS = 9;

  protected readonly languageService = inject(LanguageService);
  protected readonly householdService = inject(HouseholdService);
  protected readonly fileStorage = inject(FileStorageService);
  private readonly validationService = inject(FormValidationService);
  private readonly familyImportService = inject(FamilyImportService);

  // Icons
  protected readonly UsersIcon = Users;
  protected readonly CheckIcon = Check;
  protected readonly EditIcon = Pencil;
  protected readonly SaveIcon = Save;
  protected readonly CancelIcon = X;
  protected readonly DeleteIcon = Trash2;
  protected readonly AddIcon = Plus;
  protected readonly ExportIcon = Download;
  protected readonly ImportIcon = Upload;
  protected readonly WarningIcon = TriangleAlert;
  protected readonly HelpIcon = CircleQuestionMark;

  // State
  protected readonly isEditing = signal(false);
  protected readonly showSaveConfirmation = signal(false);
  protected readonly showAddMemberForm = signal(false);
  protected readonly showDeleteModal = signal(false);
  protected readonly memberToDelete = signal<string | null>(null);
  private readonly navGuard = new NavigationGuardState();
  public readonly showUnsavedChangesModal = this.navGuard.showModal;
  public readonly pendingNavigation = this.navGuard.pendingNavigation;
  protected readonly showImportConfirmModal = signal(false);
  protected readonly showHelpModal = signal(false);

  protected readonly helpSteps: HelpStep[] = [
    {
      titleKey: 'SETTINGS.FAMILY_HELP_STEP_1_TITLE',
      descriptionKey: 'SETTINGS.FAMILY_HELP_STEP_1_DESC',
      icon: Users,
    },
    {
      titleKey: 'SETTINGS.FAMILY_HELP_STEP_2_TITLE',
      descriptionKey: 'SETTINGS.FAMILY_HELP_STEP_2_DESC',
      icon: TrendingUp,
    },
    {
      titleKey: 'SETTINGS.FAMILY_HELP_STEP_3_TITLE',
      descriptionKey: 'SETTINGS.FAMILY_HELP_STEP_3_DESC',
      icon: UserPlus,
    },
    {
      titleKey: 'SETTINGS.FAMILY_HELP_STEP_4_TITLE',
      descriptionKey: 'SETTINGS.FAMILY_HELP_STEP_4_DESC',
      icon: Pencil,
    },
    {
      titleKey: 'SETTINGS.FAMILY_HELP_STEP_5_TITLE',
      descriptionKey: 'SETTINGS.FAMILY_HELP_STEP_5_DESC',
      icon: Image,
    },
    {
      titleKey: 'SETTINGS.FAMILY_HELP_STEP_6_TITLE',
      descriptionKey: 'SETTINGS.FAMILY_HELP_STEP_6_DESC',
      icon: Save,
    },
    {
      titleKey: 'SETTINGS.FAMILY_HELP_STEP_7_TITLE',
      descriptionKey: 'SETTINGS.FAMILY_HELP_STEP_7_DESC',
      icon: Download,
    },
  ];

  // Error modal state
  protected readonly showImportErrorModal = signal(false);
  protected readonly importErrorMessage = signal('');
  protected readonly importErrorInstructions = signal<string[]>([]);

  // Safe computed for template - ensures array for NgFor
  protected safeMembers = computed(() => {
    const members = this.householdService.members();
    return Array.isArray(members) ? members : [];
  });

  // Individual member edit state
  protected readonly editingMemberId = signal<string | null>(null);

  // Computed signal for the member currently being edited
  protected editingMember = computed(() => {
    const id = this.editingMemberId();
    if (!id) return null;
    const list = this.draftMembers().length > 0 ? this.draftMembers() : this.safeMembers();
    return list.find((m) => m.id === id) ?? null;
  });

  // Draft state for editing
  protected readonly draftMembers = signal<HouseholdMember[]>([]);

  // New Member Form Signals
  protected readonly newMemberName = signal('');
  protected readonly newMemberSurname = signal('');
  protected readonly newMemberType = signal<'adult' | 'kid' | 'other' | undefined>(undefined);
  protected readonly newMemberGender = signal<'male' | 'female' | 'other' | undefined>(undefined);
  protected readonly selectedAvatar = signal<string | undefined>(undefined);
  protected readonly newMemberPicturePreview = signal<string | null>(null);

  // Validation Signals
  protected readonly newMemberNameError = signal('');
  protected readonly newMemberSurnameError = signal('');

  // Duplicate member error state
  protected readonly showDuplicateMemberError = signal(false);
  protected readonly duplicateMemberName = signal('');
  protected readonly duplicateMemberErrorMessage = computed(() => {
    this.languageService.currentLang();
    const [name = '', surname = ''] = this.duplicateMemberName().split(' ');
    return this.languageService.translate('SETTINGS.DUPLICATE_MEMBER_NAME', {
      name,
      surname,
    });
  });

  // Max members limit check
  protected isAtMaxMembers = computed(() => this.draftMembers().length >= this.MAX_FAMILY_MEMBERS);
  protected readonly showMaxMembersError = signal(false);
  protected readonly maxMembersErrorMessage = computed(() => {
    this.languageService.currentLang();
    return this.languageService.translate('SETTINGS.MAX_MEMBERS_MESSAGE', {
      max: this.MAX_FAMILY_MEMBERS,
    });
  });

  protected readonly duplicateMemberInstructions: string[] = [
    'SETTINGS.DUPLICATE_MEMBER_INSTRUCTION_1',
    'SETTINGS.DUPLICATE_MEMBER_INSTRUCTION_2',
    'SETTINGS.DUPLICATE_MEMBER_INSTRUCTION_3',
  ];

  protected readonly maxMembersInstructions: string[] = [
    'SETTINGS.MAX_MEMBERS_INSTRUCTION_1',
    'SETTINGS.MAX_MEMBERS_INSTRUCTION_2',
  ];

  constructor() {
    effect(() => {
      const currentMembers = this.householdService.members();
      if (!this.isEditing()) {
        this.draftMembers.set(Array.isArray(currentMembers) ? [...currentMembers] : []);
      }
    });
  }

  // Helper to show save confirmation temporarily
  private showTemporarySaveConfirmation(): void {
    this.showSaveConfirmation.set(true);
    setTimeout(() => this.showSaveConfirmation.set(false), 3000);
  }

  // Computed property to check if there are unsaved changes
  public hasUnsavedChanges = computed(() => {
    if (!this.isEditing()) return false;

    // Check if adding a new member and fields are populated
    if (this.showAddMemberForm() && (this.newMemberName() || this.newMemberSurname())) {
      return true;
    }

    // Check if inline editing is active
    if (this.editingMemberId()) {
      return true;
    }

    const savedMembers = this.householdService.members();
    const draft = this.draftMembers();
    if (!Array.isArray(savedMembers) || !Array.isArray(draft)) return false;
    if (savedMembers.length !== draft.length) return true;
    return !savedMembers.every((saved, index) => {
      const draftMember = draft[index];
      return (
        saved.id === draftMember.id &&
        saved.name === draftMember.name &&
        saved.surname === draftMember.surname &&
        saved.type === draftMember.type &&
        saved.gender === draftMember.gender &&
        saved.avatar === draftMember.avatar
      );
    });
  });

  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(event: BeforeUnloadEvent): string | undefined {
    if (event.defaultPrevented) return undefined;
    if (this.hasUnsavedChanges()) {
      event.preventDefault();
      return '';
    }
    return undefined;
  }

  editFamily() {
    this.draftMembers.set([...this.householdService.members()]);
    this.isEditing.set(true);
    this.showSaveConfirmation.set(false);
  }

  cancelEdit() {
    if (this.hasUnsavedChanges()) {
      this.pendingNavigation.set(() => {
        this.isEditing.set(false);
        this.resetForm();
      });
      this.showUnsavedChangesModal.set(true);
    } else {
      this.isEditing.set(false);
      this.resetForm();
    }
  }

  confirmLeaveWithoutSaving() {
    this.navGuard.confirmLeave();
  }

  stayAndSave() {
    this.navGuard.stay();
  }

  public triggerNavigationWarning(onLeave: () => void): boolean {
    return this.navGuard.triggerWarning(this.hasUnsavedChanges(), onLeave);
  }

  saveFamily() {
    this.householdService.updateMembers(this.draftMembers());
    this.isEditing.set(false);
    this.showTemporarySaveConfirmation();
    this.resetForm();
  }

  addMember() {
    // Use validation service
    const nameError = this.validationService.getNameError(this.newMemberName());
    const surnameError = this.validationService.getSurnameError(this.newMemberSurname());
    this.newMemberNameError.set(nameError);
    this.newMemberSurnameError.set(surnameError);

    if (nameError || surnameError) return;

    if (this.newMemberName() && this.newMemberSurname()) {
      // Check for duplicate
      const newName = this.newMemberName().trim().toLowerCase();
      const newSurname = this.newMemberSurname().trim().toLowerCase();
      const existingMember = this.draftMembers().find(
        (m) => m.name.toLowerCase() === newName && m.surname.toLowerCase() === newSurname,
      );

      if (existingMember) {
        this.duplicateMemberName.set(`${existingMember.name} ${existingMember.surname}`);
        this.showDuplicateMemberError.set(true);
        return;
      }

      const avatar =
        this.newMemberPicturePreview() ||
        this.selectedAvatar() ||
        secureRandomItem(this.householdService.avatars) ||
        this.householdService.avatars[0];

      const newMember: HouseholdMember = {
        id: crypto.randomUUID(),
        name: this.newMemberName().trim(),
        surname: this.newMemberSurname().trim(),
        type: this.newMemberType(),
        gender: this.newMemberGender(),
        avatar: avatar,
      };

      this.draftMembers.update((members) => [...members, newMember]);
      if (!this.isEditing()) {
        this.householdService.updateMembers(this.draftMembers());
        this.showTemporarySaveConfirmation();
      }
      this.resetForm();
    }
  }

  onNameChange(value: string) {
    this.newMemberName.set(value);
    this.newMemberNameError.set(this.validationService.getNameError(value));
  }

  onSurnameChange(value: string) {
    this.newMemberSurname.set(value);
    this.newMemberSurnameError.set(this.validationService.getSurnameError(value));
  }

  removeMember(id: string) {
    if (this.draftMembers().length === 0) {
      this.draftMembers.set([...this.householdService.members()]);
    }
    this.memberToDelete.set(id);
    this.showDeleteModal.set(true);
  }

  confirmDelete() {
    const memberId = this.memberToDelete();
    if (memberId) {
      this.draftMembers.update((members) => members.filter((m) => m.id !== memberId));
      if (!this.isEditing()) {
        this.householdService.updateMembers(this.draftMembers());
        this.showTemporarySaveConfirmation();
      }
    }
    this.showDeleteModal.set(false);
    this.memberToDelete.set(null);
  }

  cancelDelete() {
    this.showDeleteModal.set(false);
    this.memberToDelete.set(null);
  }

  selectAvatar(avatar: string) {
    this.selectedAvatar.set(avatar);
  }

  openAddMemberModal() {
    if (this.isAtMaxMembers()) {
      this.showMaxMembersError.set(true);
      return;
    }
    if (this.draftMembers().length === 0) {
      this.draftMembers.set([...this.householdService.members()]);
    }
    this.showAddMemberForm.set(true);
  }

  closeAddMemberModal() {
    this.showAddMemberForm.set(false);
    this.resetForm();
  }

  startEditMember(member: HouseholdMember) {
    if (this.draftMembers().length === 0) {
      this.draftMembers.set([...this.householdService.members()]);
    }
    const id = member.id || crypto.randomUUID();
    member.id = id;
    this.draftMembers.update((list) =>
      list.map((m) =>
        m === member || (!m.id && m.name === member.name && m.surname === member.surname)
          ? { ...m, id }
          : m,
      ),
    );
    this.editingMemberId.set(id);
  }

  cancelEditMember() {
    this.editingMemberId.set(null);
  }

  onMemberEditorSave(data: MemberEditData) {
    this.draftMembers.update((members) =>
      members.map((m) =>
        m.id === data.id
          ? {
              ...m,
              name: data.name,
              surname: data.surname,
              type: data.type,
              gender: data.gender,
              avatar: data.avatar,
            }
          : m,
      ),
    );
    if (!this.isEditing()) {
      this.householdService.updateMembers(this.draftMembers());
      this.showTemporarySaveConfirmation();
    }
    this.editingMemberId.set(null);
  }

  handleNewMemberFileUpload(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file?.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e) => {
        this.newMemberPicturePreview.set(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  }

  toggleAddMemberForm() {
    this.showAddMemberForm.set(!this.showAddMemberForm());
  }

  async exportFamily() {
    await this.familyImportService.exportMembers(this.householdService.members());
  }

  importFamily(): void {
    this.showImportConfirmModal.set(true);
  }

  async confirmImportFamily() {
    const result = await this.familyImportService.importFromFile();

    if (!result.success) {
      if (result.errorMessage) {
        this.importErrorMessage.set(result.errorMessage);
        this.importErrorInstructions.set(result.errorInstructions || []);
        this.showImportErrorModal.set(true);
      }
      this.showImportConfirmModal.set(false);
      return;
    }

    if (result.members) {
      this.householdService.updateMembers(result.members);
      this.showTemporarySaveConfirmation();
    }
    this.showImportConfirmModal.set(false);
  }

  cancelImportFamily() {
    this.showImportConfirmModal.set(false);
  }

  closeImportErrorModal() {
    this.showImportErrorModal.set(false);
    this.importErrorMessage.set('');
    this.importErrorInstructions.set([]);
  }

  closeDuplicateMemberError() {
    this.showDuplicateMemberError.set(false);
    this.duplicateMemberName.set('');
  }

  private resetForm() {
    this.newMemberName.set('');
    this.newMemberNameError.set('');
    this.newMemberSurname.set('');
    this.newMemberSurnameError.set('');
    this.newMemberType.set(undefined);
    this.newMemberGender.set(undefined);
    this.selectedAvatar.set(undefined);
    this.newMemberPicturePreview.set(null);
    this.showAddMemberForm.set(false);
  }

  showHelp() {
    this.showHelpModal.set(true);
  }

  closeHelp() {
    this.showHelpModal.set(false);
  }
}
