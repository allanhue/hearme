"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { api, ApiError, Post, Profile } from "../../../lib/api";
import { Spinner } from "../../../components/elements";
import { FollowButton, levelFor, PostCard } from "../../../components/community";

export default function ProfilePage() {
  const { username } = useParams<{ username: string }>();
  const [result, setResult] = useState<{ username: string; profile: Profile; posts: Post[] } | null>(null);
  const [failure, setFailure] = useState<{ username: string; message: string } | null>(null);

  useEffect(() => {
    let live = true;
    Promise.all([api.getProfile(username), api.userPosts(username)])
      .then(([nextProfile, nextPosts]) => {
        if (live) {
          setResult({ username, profile: nextProfile, posts: nextPosts });
          setFailure(null);
        }
      })
      .catch(err => {
        if (live) {
          setFailure({
            username,
            message: err instanceof ApiError ? err.message : "Could not load this profile",
          });
        }
      });
    return () => { live = false; };
  }, [username]);

  const current = result?.username === username ? result : null;
  const error = failure?.username === username ? failure.message : "";

  if (!current && !error) return <Spinner />;
  if (error || !current) {
    return <p className="card text-sm" style={{ color: "var(--muted)" }}>{error || "Profile not found"}</p>;
  }

  const { profile, posts } = current;
  const level = levelFor(profile.Hearts);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/ui/home" className="text-sm font-semibold" style={{ color: "var(--brand)" }}>
        ← Back to community
      </Link>

      <section className="card space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">{profile.username}</h1>
            <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
              <span className="inline-flex items-center gap-1">
                <Heart size={14} style={{ color: "var(--brand)" }} />
                {profile.Hearts} Hearts
              </span>
              {" · "}{level.name} · Member since {new Date(profile.joined).toLocaleDateString()}
            </p>
          </div>
          {!profile.is_me && (
            <FollowButton
              key={profile.username}
              kind="user"
              id={profile.username}
              initial={profile.is_following}
              onChange={following => setResult(current => current?.username === username
                ? {
                    ...current,
                    profile: {
                      ...current.profile,
                      is_following: following,
                      followers: current.profile.followers + (following ? 1 : -1),
                    },
                  }
                : current)}
            />
          )}
        </div>

        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div><dt style={{ color: "var(--muted)" }}>Posts</dt><dd className="font-semibold">{profile.posts}</dd></div>
          <div><dt style={{ color: "var(--muted)" }}>Comments</dt><dd className="font-semibold">{profile.comments}</dd></div>
          <div><dt style={{ color: "var(--muted)" }}>Followers</dt><dd className="font-semibold">{profile.followers}</dd></div>
          <div><dt style={{ color: "var(--muted)" }}>Following</dt><dd className="font-semibold">{profile.following}</dd></div>
        </dl>
      </section>

      <section className="space-y-4">
        <h2 className="font-semibold">Posts</h2>
        {posts.length === 0 ? (
          <p className="card text-sm" style={{ color: "var(--muted)" }}>No posts yet.</p>
        ) : posts.map(post => (
          <PostCard
            key={post.id}
            post={post}
            onDeleted={id => setResult(current => current?.username === username
              ? { ...current, posts: current.posts.filter(item => item.id !== id) }
              : current)}
          />
        ))}
      </section>
    </div>
  );
}
