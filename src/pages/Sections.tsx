import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ProgramCard } from "../components/Cards";
import { categories, channels, getChannel, getProgram, programs, type Program } from "../data";
import { Avatar } from "../components/Media";
import { useTitle } from "../hooks";
import { likedIds, playlistIds } from "../library";
import { loadResume } from "../resume";
import { Missing } from "./Missing";

export function Premium() {
  useTitle("Premium Content");
  const items = programs.filter((program) => program.premium);
  return <Grid title="Premium Content" kicker="Videos" items={items} />;
}

export function Photos() {
  useTitle("Photos");
  return (
    <div className="feed">
      <h1 className="feed-title">Photos</h1>
      <p className="empty">No photos in this view.</p>
    </div>
  );
}

export function Channels() {
  useTitle("Channels");
  return (
    <div className="feed">
      <h1 className="feed-title">Channels</h1>
      <div className="channel-list">
        {channels.map((channel) => {
          const count = programs.filter((program) => program.channel === channel.slug).length;
          return (
            <Link key={channel.slug} to={`/channel/${channel.slug}`}>
              <span className="avatar">
                <Avatar slug={channel.slug} name={channel.name} />
              </span>
              <strong>{channel.name}</strong>
              <small>
                {count} {count === 1 ? "video" : "videos"}
              </small>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export function ChannelPage() {
  const { slug = "" } = useParams();
  const channel = getChannel(slug);
  const items = programs.filter((program) => program.channel === slug);
  useTitle(channel?.name ?? "Channel");
  if (!channel) return <Missing />;
  return <Grid title={channel.name} kicker="Channel" items={items} />;
}

export function CategoriesPage() {
  useTitle("Categories");
  return (
    <div className="feed">
      <h1 className="feed-title">Categories</h1>
      <div className="chips">
        {categories.map((category) => (
          <Link key={category.slug} className="chip" to={`/categories/${category.slug}`}>
            {category.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

export function CategoryPage() {
  const { slug = "" } = useParams();
  const category = categories.find((item) => item.slug === slug);
  useTitle(category?.label ?? "Category");
  if (!category) return <Missing />;
  const items =
    slug === "top-picks-vr"
      ? programs.filter((program) => program.topPick)
      : slug === "fraff-vr"
        ? programs.filter((program) => program.section === "FRAFF" || program.featured)
        : [];
  return <Grid title={category.label} kicker="Categories" items={items} />;
}

export function Plain({ title, kicker }: { title: string; kicker: string }) {
  useTitle(title);
  return (
    <div className="feed">
      <p className="kicker">{kicker}</p>
      <h1 className="feed-title">{title}</h1>
    </div>
  );
}

export function Saved({ title, source }: { title: string; source: "liked" | "playlists" | "history" }) {
  const [ids] = useState(() => {
    if (source === "liked") return likedIds();
    if (source === "playlists") return playlistIds();
    const saved = loadResume();
    return saved ? [saved.id] : [];
  });
  useTitle(title);
  const items = ids.flatMap((id) => {
    const program = getProgram(id);
    return program ? [program] : [];
  });
  return <Grid title={title} kicker="Library" items={items} />;
}

export function Join() {
  useTitle("Get Premium");
  return (
    <div className="feed">
      <h1 className="feed-title">Get Premium</h1>
      <p className="join-copy">Exclusive high-bitrate releases, early access and ad-free playback.</p>
      <Link className="btn fill" to="/login">
        Sign In to continue
      </Link>
    </div>
  );
}

function Grid({ title, kicker, items }: { title: string; kicker: string; items: Program[] }) {
  const videos = items;
  return (
    <div className="feed">
      <p className="kicker">{kicker}</p>
      <h1 className="feed-title">{title}</h1>
      {videos.length === 0 ? <p className="empty">No videos in this view.</p> : null}
      <div className="cards">
        {videos.map((program) => (
          <ProgramCard key={program.id} program={program} />
        ))}
      </div>
    </div>
  );
}
