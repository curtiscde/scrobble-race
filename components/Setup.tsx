'use client';

import { type FormEvent, useState } from 'react';
import { isValidUsername } from '@/lib/lastfm/validate';

export function Setup({
  initialUser,
  onSubmit,
}: {
  initialUser: string;
  onSubmit: (user: string) => void;
}) {
  const [user, setUser] = useState(initialUser);
  const [error, setError] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const u = user.trim();
    if (!u) return setError('Enter your Last.fm username.');
    if (!isValidUsername(u)) {
      return setError("That doesn't look like a Last.fm username.");
    }
    onSubmit(u);
  };

  return (
    <div className="stage">
      <form className="setup" onSubmit={submit} noValidate>
        <h3>Connect your Last.fm</h3>
        <p className="setup-p">
          Enter any Last.fm username to race its listening history. Your
          username and fetched plays stay in this browser only (localStorage).
        </p>
        <label htmlFor="suUser">Last.fm username</label>
        <input
          id="suUser"
          type="text"
          autoComplete="username"
          spellCheck={false}
          placeholder="your_username"
          value={user}
          onChange={(e) => setUser(e.target.value)}
        />
        <button type="submit">Start the race</button>
        <p className="setup-err" role="alert">
          {error}
        </p>
      </form>
    </div>
  );
}
