import type { PracticeHomeLayoutKey } from '@therapysts/ui';
import { ClassicHome } from './ClassicHome';
import { WelcomeHome } from './WelcomeHome';
import { TeamHome } from './TeamHome';
import { MenuHome } from './MenuHome';
import { StoryHome } from './StoryHome';
import type { HomeComponent } from './types';

/** Register order matches PRACTICE_HOME_LAYOUTS (classic first). A sixth layout is one entry here plus one component. */
export const HOMES: Record<PracticeHomeLayoutKey, HomeComponent> = {
  classic: ClassicHome,
  welcome: WelcomeHome,
  team: TeamHome,
  menu: MenuHome,
  story: StoryHome,
};

export type { HomeProps, HomeTenantInfo, HomeTherapist, HomeAvailability, HomeReviewsPayload, HomeComponent, TeamTherapist, PublicService } from './types';
