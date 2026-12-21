import { HelpStep } from '../shared/help-modal/help-modal.component';
import { DemoWizardStep } from '../shared/demo-wizard/demo-wizard.component';
import { DemoTourStep } from '../shared/demo-tour/demo-tour.component';
import {
  ArrowUpDown,
  Calendar,
  ChartBar,
  Download,
  Droplet,
  FileText,
  Globe,
  Lightbulb,
  ListFilter,
  Pencil,
  Save,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-angular';

export const DEMO_WIZARD_STEPS: DemoWizardStep[] = [
  {
    titleKey: 'DEMO.WATER_STEP_1_TITLE',
    descriptionKey: 'DEMO.WATER_STEP_1_DESC',
    icon: ChartBar,
  },
  { titleKey: 'DEMO.WATER_STEP_2_TITLE', descriptionKey: 'DEMO.WATER_STEP_2_DESC', icon: Droplet },
  {
    titleKey: 'DEMO.WATER_STEP_3_TITLE',
    descriptionKey: 'DEMO.WATER_STEP_3_DESC',
    icon: TrendingUp,
  },
  { titleKey: 'DEMO.WATER_STEP_4_TITLE', descriptionKey: 'DEMO.WATER_STEP_4_DESC', icon: Download },
];

export const DEMO_TOUR_STEPS: DemoTourStep[] = [
  {
    selector: 'app-consumption-chart',
    titleKey: 'DEMO.TOUR_WATER_CHART_TITLE',
    descriptionKey: 'DEMO.TOUR_WATER_CHART_DESC',
  },
  {
    selector: 'app-comparison-note',
    titleKey: 'DEMO.TOUR_WATER_COMPARISON_TITLE',
    descriptionKey: 'DEMO.TOUR_WATER_COMPARISON_DESC',
  },
  {
    selector: 'app-detailed-records',
    titleKey: 'DEMO.TOUR_WATER_RECORDS_TITLE',
    descriptionKey: 'DEMO.TOUR_WATER_RECORDS_DESC',
  },
  {
    selector: 'app-consumption-input',
    titleKey: 'DEMO.TOUR_WATER_INPUT_TITLE',
    descriptionKey: 'DEMO.TOUR_WATER_INPUT_DESC',
  },
];

export const RECORD_HELP_STEPS: HelpStep[] = [
  {
    titleKey: 'HOME.RECORD_HELP_STEP_1_TITLE',
    descriptionKey: 'HOME.RECORD_HELP_STEP_1_DESC',
    icon: Droplet,
  },
  {
    titleKey: 'HOME.RECORD_HELP_STEP_2_TITLE',
    descriptionKey: 'HOME.RECORD_HELP_STEP_2_DESC',
    icon: Calendar,
  },
  {
    titleKey: 'HOME.RECORD_HELP_STEP_3_TITLE',
    descriptionKey: 'HOME.RECORD_HELP_STEP_3_DESC',
    icon: Pencil,
  },
  {
    titleKey: 'HOME.RECORD_HELP_STEP_4_TITLE',
    descriptionKey: 'HOME.RECORD_HELP_STEP_4_DESC',
    icon: Save,
  },
];

export const CHART_HELP_STEPS: HelpStep[] = [
  {
    titleKey: 'HOME.CHART_HELP_STEP_1_TITLE',
    descriptionKey: 'HOME.CHART_HELP_STEP_1_DESC',
    icon: ChartBar,
  },
  {
    titleKey: 'HOME.CHART_HELP_STEP_2_TITLE',
    descriptionKey: 'HOME.CHART_HELP_STEP_2_DESC',
    icon: SlidersHorizontal,
  },
  {
    titleKey: 'HOME.CHART_HELP_STEP_3_TITLE',
    descriptionKey: 'HOME.CHART_HELP_STEP_3_DESC',
    icon: Globe,
  },
  {
    titleKey: 'HOME.CHART_HELP_STEP_4_TITLE',
    descriptionKey: 'HOME.CHART_HELP_STEP_4_DESC',
    icon: Lightbulb,
  },
];

export const RECORDS_LIST_HELP_STEPS: HelpStep[] = [
  {
    titleKey: 'HOME.RECORDS_HELP_STEP_1_TITLE',
    descriptionKey: 'HOME.RECORDS_HELP_STEP_1_DESC',
    icon: FileText,
  },
  {
    titleKey: 'HOME.RECORDS_HELP_STEP_2_TITLE',
    descriptionKey: 'HOME.RECORDS_HELP_STEP_2_DESC',
    icon: ListFilter,
  },
  {
    titleKey: 'HOME.RECORDS_HELP_STEP_3_TITLE',
    descriptionKey: 'HOME.RECORDS_HELP_STEP_3_DESC',
    icon: Pencil,
  },
  {
    titleKey: 'HOME.RECORDS_HELP_STEP_4_TITLE',
    descriptionKey: 'HOME.RECORDS_HELP_STEP_4_DESC',
    icon: ArrowUpDown,
  },
];
