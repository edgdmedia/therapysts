import React from 'react';
import { profilePath } from '../../config/domains';
import type { AdminPublicProfile } from './adminTypes';

/** A therapist's profile address: a link when it is live, plain text with its status when it isn't. */
export function ProfileHandle({ profile }: { profile: AdminPublicProfile }) {
  const url = profilePath(profile.handle);
  const address = url.replace(/^https?:\/\//, '');
  if (profile.status !== 'PUBLISHED') {
    return (
      <span className="block text-[11.5px] text-[var(--desk-text-subtle)] break-all">
        {address} · {profile.status.charAt(0) + profile.status.slice(1).toLowerCase()}
      </span>
    );
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="block text-[11.5px] font-semibold underline text-[var(--desk-pine-600)] break-all">
      {address}
    </a>
  );
}
