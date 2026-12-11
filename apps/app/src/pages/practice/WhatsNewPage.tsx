import { useEffect, useState } from "react";
import Markdown from "react-markdown";
import { Badge, Card, Page, PageHeader } from "@therapysts/ui";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../utils/apiClient";
import { compareVersions, type Kind, type Release } from "@therapysts/shared";
import { RELEASES } from "../../lib/changelog";

const KIND_LABEL: Record<Kind, { label: string; tone: string }> = {
  Breaking: { label: "Changed how it works", tone: "dark" },
  New: { label: "New", tone: "pine" },
  Improved: { label: "Improved", tone: "mint" },
  Fixed: { label: "Fixed", tone: "neutral" },
  Security: { label: "Security", tone: "secondary" },
};

const dateText = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

/** Links in the notes leave the app in a new tab; everything else is plain text styling. */
const NOTE_COMPONENTS = {
  ul: (props: any) => (
    <ul className="mt-2 space-y-1.5 list-disc pl-5 marker:text-[var(--desk-text-muted)]">
      {props.children}
    </ul>
  ),
  p: (props: any) => <p className="mt-2">{props.children}</p>,
  strong: (props: any) => (
    <strong className="font-semibold text-[var(--desk-text)]">
      {props.children}
    </strong>
  ),
  a: ({ node: _node, ...rest }: any) => (
    <a
      {...rest}
      target="_blank"
      rel="noreferrer"
      className="text-[var(--desk-pine-700)] underline underline-offset-2"
    />
  ),
};

function ReleaseCard({
  release,
  latest,
  unread,
}: {
  release: Release;
  latest: boolean;
  unread: boolean;
}) {
  const headingId = `release-${release.version}`;
  return (
    <section aria-labelledby={headingId}>
      <Card>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2
            id={headingId}
            className="text-[17px] font-bold tracking-[-0.01em] text-[var(--desk-text)]"
          >
            Version {release.version}
          </h2>
          {unread ? (
            <Badge tone="tenantSolid">New to you</Badge>
          ) : latest ? (
            <Badge tone="pine">Latest</Badge>
          ) : null}
          <time
            dateTime={release.date}
            className="text-[13px] text-[var(--desk-text-muted)]"
          >
            {dateText(release.date)}
          </time>
        </div>
        {release.summary ? (
          <p className="mt-2 text-[14px] text-[var(--desk-text-muted)]">
            {release.summary}
          </p>
        ) : null}
        {release.groups.map((g) => (
          <div key={g.kind} className="mt-4">
            <Badge tone={KIND_LABEL[g.kind].tone}>
              {KIND_LABEL[g.kind].label}
            </Badge>
            <div className="text-[14px] leading-relaxed text-[var(--desk-text)]">
              <Markdown skipHtml components={NOTE_COMPONENTS}>
                {g.notes}
              </Markdown>
            </div>
          </div>
        ))}
      </Card>
    </section>
  );
}

/**
 * What's new: every release's notes, newest first, from CHANGELOG.md. Opening
 * the page records the running version as read, which clears the mark on the
 * account menu on every device.
 */
export function WhatsNewPage({
  releases = RELEASES,
}: {
  releases?: Release[];
}) {
  const { profile, refreshProfile } = useAuth();
  // What this person had read when they arrived, so "New to you" stays put
  // after the visit is recorded.
  const [seenOnArrival] = useState(() => profile?.whatsNewSeenVersion ?? null);

  useEffect(() => {
    if (
      !profile ||
      compareVersions(profile.whatsNewSeenVersion, __APP_VERSION__) >= 0
    )
      return;
    void api
      .post("/v1/auth/me/whats-new-seen", { version: __APP_VERSION__ })
      .then(() => refreshProfile())
      .catch(() => undefined); // the mark stays and clears on the next visit
  }, [profile, refreshProfile]);

  return (
    <Page
      size="narrow"
      header={<PageHeader eyebrow="ACCOUNT" title="What's new" />}
    >
      <p className="text-[14px] text-[var(--desk-text-muted)]">
        You are on version {__APP_VERSION__}. New releases arrive on their own;
        reload the page if this one looks out of date.
      </p>
      {releases.map((release, i) => (
        <ReleaseCard
          key={release.version}
          release={release}
          latest={i === 0}
          unread={
            seenOnArrival !== null &&
            compareVersions(release.version, seenOnArrival) > 0
          }
        />
      ))}
    </Page>
  );
}
