export const TOUR_STORAGE_KEY = 'postla_panel_tour_seen_v1';
export const TOUR_START_EVENT = 'postla:start-tour';

export type TourPlacement = 'top' | 'bottom' | 'left' | 'right' | 'center';

export interface TourStep {
  id: string;
  selector: string | null;
  placement: TourPlacement;
  titleKey: string;
  titleFallback: string;
  descriptionKey: string;
  descriptionFallback: string;
  padding?: number;
}

export const PANEL_TOUR_STEPS: TourStep[] = [
  {
    id: 'welcome',
    selector: null,
    placement: 'center',
    titleKey: 'tour_welcome_title',
    titleFallback: 'Welcome to Postla!',
    descriptionKey: 'tour_welcome_desc',
    descriptionFallback:
      'Take a quick 30-second tour to learn how to connect channels, schedule posts, and navigate your workspace. You can replay this tour anytime from the top bar.',
  },
  {
    id: 'add-channel',
    selector: '[data-tour="add-channel"]',
    placement: 'right',
    titleKey: 'tour_add_channel_title',
    titleFallback: 'Connect Your Channels',
    descriptionKey: 'tour_add_channel_desc',
    descriptionFallback:
      'Connect YouTube, Instagram, X, LinkedIn, and 28+ platforms here. This is the first step to start scheduling.',
    padding: 8,
  },
  {
    id: 'create-post',
    selector: '[data-tour="create-post"]',
    placement: 'right',
    titleKey: 'tour_create_post_title',
    titleFallback: 'Create & Schedule Posts',
    descriptionKey: 'tour_create_post_desc',
    descriptionFallback:
      'Compose, preview, and schedule text, images, or videos across your connected channels from one place.',
    padding: 8,
  },
  {
    id: 'calendar-area',
    selector: '[data-tour="calendar-area"]',
    placement: 'top',
    titleKey: 'tour_calendar_title',
    titleFallback: 'Content Calendar',
    descriptionKey: 'tour_calendar_desc',
    descriptionFallback:
      'Track all scheduled and published posts in day, week, month, or list view — and drag & drop to reschedule.',
    padding: 8,
  },
  {
    id: 'sidebar-nav',
    selector: '[data-tour="sidebar-nav"]',
    placement: 'right',
    titleKey: 'tour_sidebar_title',
    titleFallback: 'Workspace Navigation',
    descriptionKey: 'tour_sidebar_desc',
    descriptionFallback:
      'Switch quickly between Calendar, Köpük (AI Assistant), Analytics, Media Library, and Settings from here.',
    padding: 8,
  },
  {
    id: 'topbar-controls',
    selector: '[data-tour="topbar-controls"]',
    placement: 'bottom',
    titleKey: 'tour_topbar_title',
    titleFallback: 'Theme, Language & Quick Tour',
    descriptionKey: 'tour_topbar_desc',
    descriptionFallback:
      'Switch dark/light mode or language here, and click the guide icon anytime to replay this tour.',
    padding: 8,
  },
];

export function hasSeenPanelTour(): boolean {
  if (typeof window === 'undefined') {
    return true;
  }
  try {
    return window.localStorage.getItem(TOUR_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markPanelTourSeen(): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(TOUR_STORAGE_KEY, '1');
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export function openPanelTour(): void {
  if (typeof window === 'undefined') {
    return;
  }
  window.dispatchEvent(new CustomEvent(TOUR_START_EVENT));
}
