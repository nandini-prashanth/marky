"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { RealtimePostgresChangesPayload, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

type Bookmark = {
  id: string;
  created_at: string;
  title: string;
  url: string;
  user_id: string;
};

const isValidUrl = (value: string) => {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol);
  } catch {
    return false;
  }
};

export default function BookmarkManager() {
  const [user, setUser] = useState<User | null>(null);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sortedBookmarks = useMemo(
    () => [...bookmarks].sort((a, b) => (a.created_at < b.created_at ? 1 : -1)),
    [bookmarks],
  );

  useEffect(() => {
    const init = async () => {
      const {
        data: { user: currentUser },
      } = await supabase.auth.getUser();
      setUser(currentUser);

      if (currentUser) {
        await loadBookmarks(currentUser.id);
      }

      setLoading(false);
    };

    void init();

    const {
      data: { subscription: authSubscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      setError(null);

      if (!nextUser) {
        setBookmarks([]);
        return;
      }

      await loadBookmarks(nextUser.id);
    });

    return () => {
      authSubscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user) {
      return;
    }

    const channel = supabase
      .channel(`bookmarks-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "bookmarks",
          filter: `user_id=eq.${user.id}`,
        },
        (payload: RealtimePostgresChangesPayload<Bookmark>) => {
          const { eventType } = payload;

          setBookmarks((current) => {
            if (eventType === "INSERT") {
              return [payload.new as Bookmark, ...current.filter((b) => b.id !== payload.new.id)];
            }

            if (eventType === "DELETE") {
              return current.filter((bookmark) => bookmark.id !== payload.old.id);
            }

            if (eventType === "UPDATE") {
              return current.map((bookmark) =>
                bookmark.id === payload.new.id ? (payload.new as Bookmark) : bookmark,
              );
            }

            return current;
          });
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [user]);

  const loadBookmarks = async (userId: string) => {
    const { data, error: queryError } = await supabase
      .from("bookmarks")
      .select("id, created_at, title, url, user_id")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (queryError) {
      setError(queryError.message);
      return;
    }

    setBookmarks(data ?? []);
  };

  const signInWithGoogle = async () => {
    setError(null);
    const { error: authError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: window.location.origin,
      },
    });

    if (authError) {
      setError(authError.message);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
  };

  const addBookmark = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    const trimmedTitle = title.trim();
    const trimmedUrl = url.trim();

    if (!trimmedTitle || !trimmedUrl) {
      setError("Both title and URL are required.");
      return;
    }

    if (!isValidUrl(trimmedUrl)) {
      setError("Enter a valid URL including http:// or https://");
      return;
    }

    setBusy(true);

    const { error: insertError } = await supabase.from("bookmarks").insert({
      title: trimmedTitle,
      url: trimmedUrl,
      user_id: user?.id,
    });

    if (insertError) {
      setError(insertError.message);
    } else {
      setTitle("");
      setUrl("");
    }

    setBusy(false);
  };

  const deleteBookmark = async (id: string) => {
    setError(null);

    const { error: deleteError } = await supabase
      .from("bookmarks")
      .delete()
      .eq("id", id)
      .eq("user_id", user?.id ?? "");

    if (deleteError) {
      setError(deleteError.message);
    }
  };

  if (loading) {
    return <div className="mx-auto max-w-2xl p-6">Loading...</div>;
  }

  if (!user) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center p-6 text-center">
        <h1 className="mb-4 text-4xl font-bold">Marky</h1>
        <p className="mb-8 text-slate-300">
          Private, real-time bookmarks with Next.js + Supabase.
        </p>
        <button
          type="button"
          onClick={signInWithGoogle}
          className="rounded-lg bg-indigo-500 px-5 py-3 font-medium text-white transition hover:bg-indigo-400"
        >
          Continue with Google
        </button>
        {error && <p className="mt-4 text-sm text-red-400">{error}</p>}
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-3xl p-6">
      <header className="mb-8 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Your Bookmarks</h1>
          <p className="text-sm text-slate-400">Signed in as {user.email}</p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800"
        >
          Sign out
        </button>
      </header>

      <form onSubmit={addBookmark} className="mb-8 grid gap-3 rounded-xl border border-slate-800 p-4">
        <input
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 outline-none ring-indigo-500 focus:ring"
          placeholder="Bookmark title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={120}
        />
        <input
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 outline-none ring-indigo-500 focus:ring"
          placeholder="https://example.com"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-emerald-500 px-4 py-2 font-medium text-emerald-950 transition hover:bg-emerald-400 disabled:opacity-50"
        >
          {busy ? "Adding..." : "Add Bookmark"}
        </button>
      </form>

      {error && <p className="mb-4 text-sm text-red-400">{error}</p>}

      <ul className="space-y-3">
        {sortedBookmarks.map((bookmark) => (
          <li
            key={bookmark.id}
            className="flex items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4"
          >
            <div className="min-w-0">
              <p className="truncate font-medium">{bookmark.title}</p>
              <a
                className="truncate text-sm text-indigo-300 hover:text-indigo-200"
                href={bookmark.url}
                target="_blank"
                rel="noreferrer"
              >
                {bookmark.url}
              </a>
            </div>
            <button
              type="button"
              onClick={() => deleteBookmark(bookmark.id)}
              className="rounded-lg border border-red-400/40 px-3 py-1 text-sm text-red-300 hover:bg-red-500/10"
            >
              Delete
            </button>
          </li>
        ))}
      </ul>

      {!sortedBookmarks.length && (
        <p className="mt-8 rounded-xl border border-dashed border-slate-700 p-6 text-center text-slate-400">
          No bookmarks yet. Add your first one above.
        </p>
      )}
    </main>
  );
}
