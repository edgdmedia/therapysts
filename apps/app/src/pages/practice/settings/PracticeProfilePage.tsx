import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Save, Info } from 'lucide-react';
import { Eyebrow, Page, PageHeader, PRACTICE_HOME_LAYOUTS, PROFILE_THEMES, Toggle, practiceHomeLayoutOf, useToast, type PracticeHomeLayoutKey } from '@therapysts/ui';
import { PaletteSwatches } from '../../practice/profile/AppearancePicker';
import { api } from '../../../utils/apiClient';
import { HeroPhotoField } from './HeroPhotoField';

type PracticeProfile = {
  name?: string;
  shortName?: string;
  welcomeMessage?: string;
  tagline?: string;
  welcomeTitle?: string;
  publicEmail?: string;
  publicPhone?: string;
  city?: string;
  address?: string;
  category?: string;
  /** §6.17: a solo practice can use its owner's profile for its page. */
  useProfileForPractice?: boolean;
  /** From the API: whether this practice is solo, and what the profile fills in. Not saved. */
  solo?: boolean;
  /** From the API: the owner's published profile is the page clients see, so its words and look are edited there. */
  onePage?: boolean;
  share?: unknown;
  fromProfile?: { welcomeMessage?: string; tagline?: string; city?: string; logoUrl?: string };
  /** The practice's accent; the Look picker writes the chosen palette's accent here. */
  primaryColor?: string;
  /** §6.16: what the practice address shows at / while solo. Null means the owner's profile. Saved on its own. */
  homePage?: 'PROFILE' | 'PRACTICE' | null;
 /** The homepage template (classic/welcome/team/menu/story); Classic is today's page and the default. */
 homeLayoutKey?: string | null;
 /** Reviews appear on the homepage only when the practice switches them on. Off by default. */
 showReviewsOnHome?: boolean;
 /** The photo behind the Story template's headline; empty means the brand colour shows instead. */
 homeHeroImageUrl?: string | null;
};

/** The owner's public profile look, shown read-only while a solo practice uses its profile. */
type ProfileLook = { themeKey: string; brandColor: string | null };
/** The owner's profile as /v1/practitioner-profile/me returns it: only what this page reads. */
type OwnProfile = { themeKey?: string; brandColor?: string | null; status?: string };

/** Which palette a stored practice accent belongs to; anything else is the Custom colour. */
function lookFromAccent(accent: string | null | undefined): ProfileLook {
  const hex = (accent ?? '').toUpperCase();
  const match = PROFILE_THEMES.find((t) => t.colors.accent.toUpperCase() === hex);
  return match ? { themeKey: match.key, brandColor: null } : { themeKey: 'custom', brandColor: accent ?? null };
}

/** What to store on the practice brand for the chosen palette. */
function accentFromLook(look: ProfileLook): string | undefined {
  if (look.themeKey === 'custom') return look.brandColor ?? undefined;
  return PROFILE_THEMES.find((t) => t.key === look.themeKey)?.colors.accent;
}

const inputCls = 'h-[46px] w-full px-[14px] rounded-[14px] bg-[var(--desk-surface)] border border-[var(--desk-border)] text-sm text-[var(--desk-text)] outline-none focus:bg-white focus:border-[var(--desk-border-strong)]';

/** A small structural sketch of each homepage template, in neutral greys (as the profile layout thumbs). */
function HomeThumb({ layout }: { layout: PracticeHomeLayoutKey }) {
 const bar = (w: string, h = 5, bg: string = 'var(--desk-pine-200)'): React.CSSProperties => ({ width: w, height: h, borderRadius: 999, background: bg });
 return (
 <span aria-hidden className="h-[64px] rounded-[10px] bg-[var(--desk-surface-muted)] overflow-hidden flex flex-col p-1.5 gap-1">
 {layout === 'classic' && (
 <span className="flex gap-1 h-full">
 <span className="flex-1 flex flex-col gap-1 justify-center"><span style={bar('70%', 6, 'var(--desk-text-muted)')} /><span style={bar('90%')} /><span style={bar('60%', 7, 'var(--desk-text-subtle)')} /></span>
 <span className="w-[38%] rounded-[5px] bg-[var(--desk-surface)]" />
 </span>
 )}
 {layout === 'welcome' && (
 <span className="flex flex-col items-center gap-1 pt-1">
 <span style={bar('55%', 6, 'var(--desk-text-muted)')} />
 <span style={bar('75%')} />
 <span style={bar('40%', 7, 'var(--desk-text-subtle)')} />
 <span className="flex gap-1 w-full pt-0.5"><span className="flex-1 h-[10px] rounded-[3px] bg-[var(--desk-surface)]" /><span className="flex-1 h-[10px] rounded-[3px] bg-[var(--desk-surface)]" /></span>
 </span>
 )}
 {layout === 'team' && (
 <>
 <span style={bar('60%', 6, 'var(--desk-text-muted)')} />
 <span className="flex items-center gap-1"><span className="h-[12px] w-[12px] rounded-full bg-[var(--desk-text-subtle)]" /><span style={bar('50%')} /></span>
 <span className="flex items-center gap-1"><span className="h-[12px] w-[12px] rounded-full bg-[var(--desk-text-subtle)]" /><span style={bar('45%')} /></span>
 <span className="flex items-center gap-1"><span className="h-[12px] w-[12px] rounded-full bg-[var(--desk-text-subtle)]" /><span style={bar('55%')} /></span>
 </>
 )}
 {layout === 'menu' && (
 <>
 <span className="h-[18px] -mx-1.5 -mt-1.5 bg-[var(--desk-text-subtle)]" />
 <span className="flex justify-between items-center"><span style={bar('45%', 5, 'var(--desk-text-muted)')} /><span style={bar('18%')} /></span>
 <span className="flex justify-between items-center"><span style={bar('55%', 5, 'var(--desk-text-muted)')} /><span style={bar('18%')} /></span>
 <span className="flex justify-between items-center"><span style={bar('40%', 5, 'var(--desk-text-muted)')} /><span style={bar('18%')} /></span>
 </>
 )}
 {layout === 'story' && (
 <>
 <span className="h-[24px] -mx-1.5 -mt-1.5 bg-[var(--desk-text-subtle)]" />
 <span className="flex flex-col items-center gap-1 pt-0.5"><span style={bar('70%', 5, 'var(--desk-text-muted)')} /><span style={bar('50%')} /></span>
 <span className="flex gap-1 w-full"><span className="flex-1 h-[8px] rounded-[3px] bg-[var(--desk-surface)]" /><span className="flex-1 h-[8px] rounded-[3px] bg-[var(--desk-surface)]" /><span className="flex-1 h-[8px] rounded-[3px] bg-[var(--desk-surface)]" /></span>
 </>
 )}
 </span>
 );
}

/** What only the practice's own page shows: hidden, and never saved, while the owner's profile is the page. */
const PAGE_FIELDS = ['welcomeTitle', 'tagline', 'welcomeMessage', 'primaryColor', 'homeLayoutKey', 'showReviewsOnHome', 'useProfileForPractice'] as const;

/** While a solo practice uses its owner's profile, an empty field shows what will appear instead. */
function fromProfileHint(p: PracticeProfile, field: 'welcomeMessage' | 'tagline'): string | null {
  if (!p.solo || p.useProfileForPractice === false) return null;
  const v = p.fromProfile?.[field];
  return v ? `From your profile: ${v}` : null;
}

export function PracticeProfilePage() {
  const toast = useToast();
  const [profile, setProfile] = useState<PracticeProfile>({});
  const [profileLook, setProfileLook] = useState<ProfileLook | null>(null);
  const [profilePublished, setProfilePublished] = useState(false);
  const [savingHome, setSavingHome] = useState(false);
  const [look, setLook] = useState<ProfileLook>({ themeKey: 'custom', brandColor: null });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadProfile() {
      setLoading(true);
      try {
        const [data, own] = await Promise.all([
          api.get<PracticeProfile>('/v1/tenant/brand'),
          // The owner's public profile: a solo practice's page borrows its look.
          api.get<OwnProfile | null>('/v1/practitioner-profile/me').catch(() => null),
        ]);
        if (cancelled) return;
        setProfile(data);
        setLook(lookFromAccent(data.primaryColor));
        if (own && typeof own === 'object') {
          setProfileLook({ themeKey: own.themeKey ?? 'calm', brandColor: own.brandColor ?? null });
          setProfilePublished(own.status === 'PUBLISHED');
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load practice profile');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadProfile();
    return () => { cancelled = true; };
  }, []);

  /**
   * §6.16 opt-out, saved at once: keep a separate practice page (PRACTICE), or
   * let the owner's profile be the page (PROFILE). Only the owner may change
   * it; a refusal leaves the switch where it was.
   */
  async function keepSeparatePage(keep: boolean) {
    const homePage = keep ? 'PRACTICE' : 'PROFILE';
    setSavingHome(true);
    setError(null);
    try {
      await api.patch('/v1/tenant/home-page', { homePage });
      // The API decides what clients see now. Take only that, so unsaved edits stay.
      const fresh = await api.get<PracticeProfile>('/v1/tenant/brand').catch(() => null);
      setProfile((p) => ({ ...p, homePage, onePage: fresh ? fresh.onePage : !keep && profilePublished }));
      toast.success(keep ? 'Clients see your practice page' : profilePublished ? 'Clients see your profile' : 'Your profile becomes your page once you publish it');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change what clients see');
    } finally {
      setSavingHome(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      // The hero photo saves on its own (HeroPhotoField), so it is not part of this save.
      const { solo: _solo, onePage, share: _share, fromProfile: _from, homePage: _home, homeHeroImageUrl: _hero, ...editable } = profile;
      if (onePage) for (const key of PAGE_FIELDS) delete editable[key];
      // A solo practice using its profile takes its look from there, so the
      // practice-accent picker is not shown and must not overwrite it.
      const usesProfileLook = onePage || (profile.solo && profile.useProfileForPractice !== false);
      const accent = usesProfileLook ? undefined : accentFromLook(look);
      await api.patch('/v1/tenant/brand', { ...editable, ...(accent ? { primaryColor: accent } : {}) });
      toast.success('Practice profile saved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save the practice profile');
      setError(err instanceof Error ? err.message : 'Unable to save practice profile');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Page
      header={
        <PageHeader
          eyebrow="PRACTICE"
          title="Practice profile"
          actions={
            <button onClick={() => void handleSave()} className="os-brand-btn h-[44px] px-5 rounded-[14px] font-bold text-sm flex items-center gap-2 text-white cursor-pointer disabled:opacity-60" style={{ backgroundColor: '#0F3A53' }} disabled={saving || loading}>
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save changes'}
            </button>
          }
        />
      }
    >
      <p className="text-xs text-[var(--desk-text-muted)] font-medium">Public practice details shown on your booking page.</p>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_372px] gap-[20px] items-start">
        <div className="space-y-5">
          {error ? <div className="rounded-[18px] border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</div> : null}
          {loading ? <div className="rounded-[24px] border border-[var(--desk-border)] bg-white px-6 py-10 text-sm font-medium text-[var(--desk-text-muted)]">Loading practice profile...</div> : (
            <>
              {profile.onePage ? (
                <div className="bg-white rounded-[24px] border border-[var(--desk-border)] p-[20px_26px]">
                  <p className="text-[14px] font-bold text-[var(--desk-text)]">Clients see your profile</p>
                  <p className="text-[12.5px] text-[var(--desk-text-muted)] mt-0.5">
                    Your words, photo and colours are all in{' '}
                    <Link to="/dashboard/profile" className="font-bold text-[var(--desk-pine-600)] underline">My profile</Link>. Here you keep the business details.
                  </p>
                </div>
              ) : null}

              {!profile.onePage ? (<>
              <div className="bg-[var(--desk-surface)] rounded-[24px] border border-[var(--desk-border)] p-[24px_26px]">
                <Eyebrow className="mb-1">LOOK</Eyebrow>
                {profile.solo && profile.useProfileForPractice !== false ? (
                  <>
                    <p className="text-[12.5px] text-[var(--desk-text-muted)] mt-1">
                      Your page uses the look from{' '}
                      <Link to="/dashboard/profile" className="font-bold text-[var(--desk-text)] underline">My profile</Link>.
                      Change the palette or custom colour there.
                    </p>
                    <div className="mt-3">
                      <PaletteSwatches
                        themeKey={profileLook?.themeKey ?? 'calm'}
                        brandColor={profileLook?.brandColor ?? null}
                        readOnly
                      />
                    </div>
                    <Link
                      to="/dashboard/profile"
                      className="mt-3 inline-flex h-[38px] items-center rounded-[12px] border border-[var(--desk-border)] px-4 text-[12.5px] font-bold text-[var(--desk-text)]"
                    >
                      Change in your profile
                    </Link>
                  </>
                ) : (
                  <>
                    <p className="text-[12.5px] text-[var(--desk-text-muted)] mt-1">
                      The palette for your booking page and your practice page.
                    </p>
                    <span className="mt-3 block text-[9px] font-black tracking-[0.22em] uppercase text-[var(--desk-text-subtle)]" id="palette-label">
                      Colour palette
                    </span>
                    <div className="mt-2">
                      <PaletteSwatches
                        themeKey={look.themeKey}
                        brandColor={look.brandColor}
                        onPick={(change) =>
                          setLook({ themeKey: change.themeKey, brandColor: change.brandColor ?? null })
                        }
                      />
                    </div>
                  </>
                )}
              </div>

              <div className="bg-white rounded-[24px] border border-[var(--desk-border)] p-[24px_26px]">
 <Eyebrow className="mb-1">HOMEPAGE</Eyebrow>
 <p className="text-[12.5px] text-[var(--desk-text-muted)] mt-1">
 The page clients see at your practice address. Every template shows the same details — your words, sessions, therapists and times — arranged differently.
 </p>
 <span className="mt-3 block text-[9px] font-black tracking-[0.22em] uppercase text-[var(--desk-text-subtle)]" id="home-layout-label">Template</span>
 <div className="mt-2 grid grid-cols-2 gap-2" role="radiogroup" aria-labelledby="home-layout-label">
 {PRACTICE_HOME_LAYOUTS.map((l) => {
 const chosen = practiceHomeLayoutOf(profile.homeLayoutKey) === l.key;
 return (
 <button
 key={l.key}
 type="button"
 role="radio"
 aria-checked={chosen}
 onClick={() => setProfile((p) => ({ ...p, homeLayoutKey: l.key }))}
 className={`flex flex-col gap-1.5 p-2 rounded-[14px] border bg-[var(--desk-surface)] cursor-pointer text-left ${
 chosen ? 'border-[var(--desk-text)] ring-2 ring-[var(--desk-text)]/20' : 'border-[var(--desk-border)]'
 }`}
 >
 <HomeThumb layout={l.key} />
 <span className="text-[13px] font-bold text-[var(--desk-text)]">{l.key === 'classic' ? 'Classic (current)' : l.label}</span>
 <span className="text-[11.5px] leading-snug text-[var(--desk-text-muted)]">{l.description}</span>
 </button>
 );
 })}
 </div>
 <div className="mt-4 flex items-start gap-4 border-t border-[var(--desk-border)] pt-4">
 <Toggle
 width={48}
 checked={profile.showReviewsOnHome === true}
 onChange={(next: boolean) => setProfile((p) => ({ ...p, showReviewsOnHome: next }))}
 aria-label="Show reviews on your homepage"
 />
 <div>
 <p className="text-[14px] font-bold text-[var(--desk-text)]">Show reviews on your homepage</p>
 <p className="text-[12.5px] text-[var(--desk-text-muted)] mt-0.5">
 Published client reviews appear on your homepage. Off by default, and reviews you haven't published never appear.
 </p>
 </div>
 </div>
  <div className="mt-4 border-t border-[var(--desk-border)] pt-4">
  <span className="block text-[11.5px] font-bold text-[var(--desk-text-body)] mb-1.5">Hero photo</span>
  <HeroPhotoField
  value={profile.homeHeroImageUrl}
  onChange={(url) => setProfile((p) => ({ ...p, homeHeroImageUrl: url }))}
  />
  <p className="text-[12.5px] text-[var(--desk-text-muted)] mt-1">
  The photo behind the headline on the Story template. It saves as soon as you choose it. Leave it empty and the headline sits on your brand colour.
  </p>
  </div>
 </div>
              </>) : null}

 <div className="bg-white rounded-[24px] border border-[var(--desk-border)] p-[24px_26px]">
                <Eyebrow className="mb-1">PRACTICE IDENTITY</Eyebrow>
                <div className="grid grid-cols-2 gap-4 mt-4">
                  <div><label className="block text-[11.5px] font-bold text-[var(--desk-text-body)] mb-1.5">Practice name</label><input className={inputCls} value={profile.name || ''} onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))} /></div>
                  <div><label className="block text-[11.5px] font-bold text-[var(--desk-text-body)] mb-1.5">Short name</label><input className={inputCls} value={profile.shortName || ''} onChange={(e) => setProfile((p) => ({ ...p, shortName: e.target.value }))} /></div>
                </div>
                {!profile.onePage ? (<>
                <div className="mt-4"><label className="block text-[11.5px] font-bold text-[var(--desk-text-body)] mb-1.5">Welcome headline</label><input className="h-[46px] w-full px-[14px] rounded-[14px] bg-[var(--desk-surface)] border border-[var(--desk-border)] text-sm font-medium text-[var(--desk-text)] outline-none focus:bg-white focus:border-[var(--desk-border-strong)]" value={profile.welcomeTitle || ''} maxLength={120} placeholder="Headline in the About section of your booking page" onChange={(e) => setProfile((p) => ({ ...p, welcomeTitle: e.target.value }))} /></div>
                <div className="mt-4"><label className="block text-[11.5px] font-bold text-[var(--desk-text-body)] mb-1.5">Tagline</label><input className="h-[46px] w-full px-[14px] rounded-[14px] bg-[var(--desk-surface)] border border-[var(--desk-border)] text-sm font-medium text-[var(--desk-text)] outline-none focus:bg-white focus:border-[var(--desk-border-strong)]" value={profile.tagline || ''} maxLength={120} placeholder={fromProfileHint(profile, 'tagline') ?? 'One line under your name on the booking page'} onChange={(e) => setProfile((p) => ({ ...p, tagline: e.target.value }))} /></div>
                <div className="mt-4"><label className="block text-[11.5px] font-bold text-[var(--desk-text-body)] mb-1.5">Welcome message</label><textarea rows={4} className="w-full px-[14px] py-3 rounded-[14px] bg-[var(--desk-surface)] border border-[var(--desk-border)] text-sm text-[var(--desk-text)] outline-none focus:bg-white focus:border-[var(--desk-border-strong)] resize-none leading-relaxed" value={profile.welcomeMessage || ''} placeholder={fromProfileHint(profile, 'welcomeMessage') ?? undefined} onChange={(e) => setProfile((p) => ({ ...p, welcomeMessage: e.target.value }))} /></div>
                </>) : null}
              </div>

              <div className="bg-white rounded-[24px] border border-[var(--desk-border)] p-[24px_26px]">
                <Eyebrow className="mb-1">CONTACT & LOCATION</Eyebrow>
                <div className="grid grid-cols-2 gap-4 mt-4">
                  <div><label className="block text-[11.5px] font-bold text-[var(--desk-text-body)] mb-1.5">Public email</label><input className={inputCls} value={profile.publicEmail || ''} onChange={(e) => setProfile((p) => ({ ...p, publicEmail: e.target.value }))} /></div>
                  <div><label className="block text-[11.5px] font-bold text-[var(--desk-text-body)] mb-1.5">Phone</label><input className={inputCls} value={profile.publicPhone || ''} onChange={(e) => setProfile((p) => ({ ...p, publicPhone: e.target.value }))} /></div>
                  <div className="col-span-2 text-[12.5px] text-[var(--desk-text-muted)]">Addresses moved to <Link to="/dashboard/settings/locations" className="font-bold text-[var(--desk-pine-600)] underline">Locations</Link> — add the places you see clients there.</div>
                  <div className="col-span-2"><label className="block text-[11.5px] font-bold text-[var(--desk-text-body)] mb-1.5">Practice category</label><input className={inputCls} value={profile.category || ''} onChange={(e) => setProfile((p) => ({ ...p, category: e.target.value }))} /></div>
                </div>
              </div>

              {profile.solo ? (
                <div className="bg-white rounded-[24px] border border-[var(--desk-border)] p-[24px_26px] space-y-4">
                  <Eyebrow>ADVANCED</Eyebrow>
                  <div className="flex items-start gap-4">
                    <Toggle
                      width={48}
                      checked={profile.homePage === 'PRACTICE'}
                      disabled={savingHome}
                      onChange={(next: boolean) => void keepSeparatePage(next)}
                      aria-label="Keep a separate practice page"
                    />
                    <div>
                      <p className="text-[14px] font-bold text-[var(--desk-text)]">Keep a separate practice page</p>
                      <p className="text-[12.5px] text-[var(--desk-text-muted)] mt-0.5">
                        {profilePublished
                          ? 'Your practice address shows a page with its own words, template and colours instead of your profile.'
                          : 'Once you publish your profile, it becomes the page at your practice address. Switch this on to keep this practice page there instead.'}
                      </p>
                    </div>
                  </div>
                  {profile.homePage === 'PRACTICE' ? (
                    <div className="flex items-start gap-4 border-t border-[var(--desk-border)] pt-4">
                      <Toggle
                        width={48}
                        checked={profile.useProfileForPractice !== false}
                        onChange={(next: boolean) => setProfile((p) => ({ ...p, useProfileForPractice: next }))}
                        aria-label="Use my profile for my practice page"
                      />
                      <div>
                        <p className="text-[14px] font-bold text-[var(--desk-text)]">Use my profile for my practice page</p>
                        <p className="text-[12.5px] text-[var(--desk-text-muted)] mt-0.5">
                          Fills anything you leave empty above from your profile, and uses its colours. Press Save changes to keep this.
                        </p>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </>
          )}
        </div>

        <div className="bg-white rounded-[24px] border border-[var(--desk-border)] p-[22px]">
          <Eyebrow className="mb-1">PUBLIC PROFILE</Eyebrow>
          <h3 className="text-[17px] font-bold tracking-[-0.01em] text-[var(--desk-text)] mb-3">What clients will see</h3>
          <div className="space-y-2 text-sm text-[var(--desk-text-body)] font-medium">
            <div><strong className="text-[var(--desk-text)]">Practice:</strong> {profile.name || 'Not set'}</div>
            <div><strong className="text-[var(--desk-text)]">Email:</strong> {profile.publicEmail || 'Not set'}</div>
            <div><strong className="text-[var(--desk-text)]">Locations:</strong> <Link to="/dashboard/settings/locations" className="text-[var(--desk-pine-600)] underline">Manage</Link></div>
          </div>
          <div className="mt-5 p-3.5 rounded-[14px] bg-[var(--desk-pending-bg)] text-[var(--desk-pending)] text-xs font-medium flex items-start gap-2.5 leading-relaxed">
            <Info className="h-4 w-4 shrink-0 mt-0.5" />
            <span>Changes go live on your booking page as soon as you save.</span>
          </div>
        </div>
      </div>
    </Page>
  );
}
