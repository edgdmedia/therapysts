import React, { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Button, Input, ScaledPreview, Skeleton, Textarea, profileLayout, profileTheme } from '@therapysts/ui';
import { ProfilePreview } from '../../pages/practice/profile/AppearancePicker';
import { BookOnPublish, FrontPageNotice, useBookOnPublish } from '../../pages/practice/profile/BookOnPublish';
import { Counter, TermPicker } from '../../pages/practice/profile/PublicProfileEditor';
import { KIND_LABELS, profileApi, type Checklist, type OwnProfile, type PractitionerKind, type TaxonomyTerm } from '../../pages/practice/profile/profileApi';

const HEADLINE_MAX = 120;
const ABOUT_MIN = 150;
const ABOUT_MAX = 2000;

type Typed = Partial<Pick<OwnProfile, 'displayName' | 'headline' | 'about' | 'kind' | 'supervisedBy'>>;

/**
 * Setup's last question: publish the therapist's own page. Asks only for what
 * publishing still needs, plus profession, which starts as a guess.
 */
export function YourPageStep({
  profile,
  welcomeMessage,
  onSaved,
  onDone,
  onBack,
}: {
  profile: OwnProfile;
  /** The bio typed earlier in setup: the first draft of About. */
  welcomeMessage: string;
  onSaved: (profile: OwnProfile) => void;
  onDone: () => void;
  onBack: () => void;
}) {
  const [checklist, setChecklist] = useState<Checklist | null>(null);
  const [terms, setTerms] = useState<TaxonomyTerm[]>([]);
  const [asked, setAsked] = useState<Set<string>>(new Set());
  const [typed, setTyped] = useState<Typed>({});
  const [added, setAdded] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<'publish' | 'later' | 'back' | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const bookOnPublish = useBookOnPublish(profile.status);

  useEffect(() => {
    let live = true;
    Promise.all([profileApi.checklist(), profileApi.taxonomy()])
      .then(([c, t]) => {
        if (!live) return;
        setChecklist(c);
        setTerms(t);
        setAsked(new Set(c.blockers.map((b) => b.key)));
      })
      .catch((err) => live && setProblems([err instanceof Error ? err.message : 'Could not load your page.']))
      .finally(() => live && setLoaded(true));
    return () => {
      live = false;
    };
  }, []);

  const values = {
    displayName: typed.displayName ?? profile.displayName ?? '',
    headline: typed.headline ?? profile.headline ?? '',
    about: typed.about ?? (profile.about || welcomeMessage.trim().slice(0, ABOUT_MAX)),
    kind: typed.kind ?? profile.kind,
    supervisedBy: typed.supervisedBy ?? profile.supervisedBy ?? '',
  };
  const set = (change: Typed) => setTyped((t) => ({ ...t, ...change }));
  const toggle = (id: string) =>
    setAdded((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  async function save() {
    const fields: Record<string, unknown> = { kind: values.kind };
    if (asked.has('displayName') && values.displayName.trim()) fields.displayName = values.displayName.trim();
    if (asked.has('headline')) fields.headline = values.headline.trim() || null;
    if (asked.has('about')) fields.about = values.about.trim() || null;
    if (values.kind === 'TRAINEE') fields.supervisedBy = values.supervisedBy.trim() || null;
    let latest = await profileApi.update(fields);
    if (added.size) {
      // Replaces the whole list, so what is already there goes back with it.
      const kept = profile.taxonomy.filter((t) => !added.has(String(t.termId)));
      latest = await profileApi.setTaxonomy([
        ...kept.map((t) => ({ termId: String(t.termId), isPrimary: t.isPrimary })),
        ...[...added].map((termId) => ({ termId, isPrimary: false })),
      ]);
    }
    onSaved(latest);
  }

  async function run(what: 'publish' | 'later' | 'back') {
    setBusy(what);
    setProblems([]);
    try {
      await save();
      if (what === 'publish') onSaved((await bookOnPublish.publish()).profile);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Something went wrong. Please try again.';
      const missing = what === 'publish' ? await profileApi.checklist().then((c) => c.blockers, () => []) : [];
      setAsked((a) => new Set([...a, ...missing.map((b) => b.key)]));
      setProblems(missing.length ? missing.map((b) => b.message) : [message]);
      setBusy(null);
      return;
    }
    if (what === 'back') onBack();
    else onDone();
  }

  const picker = (kind: 'SPECIALTY' | 'LANGUAGE', title: string) => (
    <div className="space-y-2">
      <span className="block text-[11.5px] font-bold text-[var(--desk-text-body)]">{title}</span>
      <TermPicker kind={kind} terms={terms} selected={added} primary={new Set()} onToggle={toggle} />
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-[24px] font-extrabold tracking-tight text-[var(--desk-text)]">Your page</h2>
        <p className="mt-1 text-[13px] text-[var(--desk-text-muted)]">
          This is what clients see when you share your link. You can change it any time in My profile.
        </p>
      </div>

      {!loaded ? (
        <Skeleton className="h-[320px] w-full" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <div className="space-y-5 min-w-0">
            {asked.has('displayName') && <Input label="Name" value={values.displayName} onChange={(e: React.ChangeEvent<HTMLInputElement>) => set({ displayName: e.target.value })} />}
            <label className="flex flex-col gap-1.5">
              <span className="text-[11.5px] font-bold text-[var(--desk-text-body)]">I am a</span>
              <select
                aria-label="Practitioner type"
                className="h-[46px] px-3 rounded-[14px] border border-[var(--desk-border)] bg-white text-sm font-medium"
                value={values.kind}
                onChange={(e) => set({ kind: e.target.value as PractitionerKind })}
              >
                {Object.entries(KIND_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            {values.kind === 'TRAINEE' && (
              <Input
                label="Supervised by"
                optionalLabel="(shown as “Practising under supervision”)"
                value={values.supervisedBy}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => set({ supervisedBy: e.target.value })}
              />
            )}
            {asked.has('headline') && (
              <div className="flex flex-col gap-1.5">
                <Input
                  label="Headline"
                  placeholder="One line on who you help, and how"
                  value={values.headline}
                  maxLength={HEADLINE_MAX}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => set({ headline: e.target.value })}
                />
                <Counter value={values.headline} max={HEADLINE_MAX} />
              </div>
            )}
            {asked.has('about') && (
              <div className="flex flex-col gap-1.5">
                <Textarea
                  label="About you"
                  rows={7}
                  value={values.about}
                  maxLength={ABOUT_MAX}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => set({ about: e.target.value })}
                />
                <div className="flex items-center justify-between">
                  <Counter value={values.about} max={ABOUT_MAX} />
                  {values.about.trim().length < ABOUT_MIN && (
                    <span className="text-[11.5px] text-[var(--desk-text-muted)]">{`At least ${ABOUT_MIN} characters`}</span>
                  )}
                </div>
              </div>
            )}
            {asked.has('specialties') && picker('SPECIALTY', 'What do you help with?')}
            {asked.has('languages') && picker('LANGUAGE', 'Languages you work in')}
          </div>

          <ScaledPreview width={1180} minHeight={420} initialDevice="phone" showDeviceSwitch={false}>
            <ProfilePreview
              layout={profileLayout(profile.layoutKey).key}
              theme={profileTheme(profile.themeKey, profile.brandColor)}
              name={values.displayName}
              kindLabel={KIND_LABELS[values.kind]}
              headline={values.headline || null}
            />
          </ScaledPreview>
        </div>
      )}

      <BookOnPublish state={bookOnPublish} />
      <FrontPageNotice slug={checklist?.becomesFrontPageOf} />

      {problems.length > 0 && (
        <ul role="alert" className="space-y-1 text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-[14px] px-4 py-3">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}

      <div className="pt-6 flex flex-wrap items-center gap-3 border-t border-[var(--desk-border)]">
        <Button variant="secondary" disabled={busy !== null} onClick={() => void run('back')}>
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Back
        </Button>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          <Button variant="ghost" disabled={busy !== null} onClick={() => void run('later')}>
            {busy === 'later' ? 'Saving…' : 'Not now'}
          </Button>
          <Button disabled={busy !== null || !loaded} onClick={() => void run('publish')}>
            {busy === 'publish' ? 'Publishing…' : 'Publish my page'}
          </Button>
        </div>
      </div>
    </div>
  );
}
