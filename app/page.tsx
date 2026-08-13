"use client";

import { useRef, useState } from "react";
import AtmosphericBackdrop from "./components/AtmosphericBackdrop";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const assetPath = (path: string) => `${basePath}${path}`;

const liveFilms = [
  {
    title: "Apr. 24",
    meta: "完整现场录像 · 15:02",
    src: assetPath("/media/live-01-web.mp4"),
    poster: assetPath("/media/live-01.jpg"),
  },
  {
    title: "Apr. 26",
    meta: "完整现场录像 · 15:00",
    src: assetPath("/media/live-02-web.mp4"),
    poster: assetPath("/media/live-02.jpg"),
  },
];

function pauseOtherVideos(activeVideo: HTMLVideoElement | null) {
  if (!activeVideo) return;
  document.querySelectorAll<HTMLVideoElement>("video").forEach((video) => {
    if (video !== activeVideo && !video.paused) video.pause();
  });
}

function FilmPlayer({ film }: { film: (typeof liveFilms)[number] }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const togglePlayback = async () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      pauseOtherVideos(video);
      video.muted = false;
      video.volume = 0.85;
      await video.play();
    } else {
      video.pause();
    }
  };

  return (
    <div className="film-player">
      <video
        aria-label={`Live Visual ${film.title}，${film.meta}`}
        controls
        playsInline
        poster={film.poster}
        preload="metadata"
        ref={videoRef}
        src={film.src}
        onEnded={() => setIsPlaying(false)}
        onPause={() => setIsPlaying(false)}
        onPlay={() => {
          pauseOtherVideos(videoRef.current);
          setIsPlaying(true);
        }}
      />
      <button
        aria-label={isPlaying ? `暂停 ${film.title}` : `播放 ${film.title}`}
        className="play-action"
        onClick={togglePlayback}
        type="button"
      >
        <span aria-hidden="true">{isPlaying ? "Ⅱ" : "▶"}</span>
        {isPlaying ? "暂停" : "播放完整录像"}
      </button>
    </div>
  );
}

export default function Home() {
  return (
    <main id="top">
      <AtmosphericBackdrop />
      <div className="site-content">
      <nav aria-label="页面导航" className="side-rail">
        <a className="rail-name" href="#top">徐志杰</a>
        <div className="rail-links">
          <a aria-label="跳转到作品" href="#work">01</a>
          <a aria-label="跳转到个人档案" href="#profile">02</a>
          <a aria-label="跳转到联系方式" href="#contact">03</a>
        </div>
      </nav>

      <section className="hero" aria-labelledby="hero-title">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          alt="徐志杰参与的现场演出，舞台大屏展示人物视觉"
          className="hero-photo"
          fetchPriority="high"
          src={assetPath("/media/live-photo-01.jpg")}
        />
        <div className="hero-shade" aria-hidden="true" />
        <div className="hero-copy">
          <p className="hero-role">Live Visual Artist · 2023—2026</p>
          <h1 id="hero-title"><span>徐志</span><span>杰</span></h1>
          <div className="hero-index">
            <p>现场视觉 / VJ</p>
            <p>3 年工作经验</p>
            <p>21 岁</p>
            <p>艺名：VJ 小志</p>
          </div>
        </div>
        <a className="hero-scroll" href="#work">View work <span aria-hidden="true">↓</span></a>
        <p className="hero-caption">Live documentation / 2026</p>
      </section>

      <section className="work-intro" id="work">
        <p className="chapter-mark">Selected work</p>
        <h2>现场不是背景，<br />而是作品发生的地方。</h2>
      </section>

      <section className="demo-section">
        <div className="media-heading">
          <p>Demo / 00:11</p>
          <h3>Visual study</h3>
        </div>
        <div className="demo-cinema">
          <video
            aria-label="徐志杰现场视觉 Demo"
            controls
            playsInline
            poster={assetPath("/media/showreel.jpg")}
            preload="metadata"
            src={assetPath("/media/showreel.mp4")}
            onPlay={(event) => pauseOtherVideos(event.currentTarget)}
          />
        </div>
      </section>

      <section className="archive-section" aria-labelledby="archive-title">
        <header className="archive-heading">
          <h2 id="archive-title">Live archive</h2>
          <p>两段完整现场录像</p>
        </header>
        {liveFilms.map((film, index) => (
          <article className={index === 0 ? "archive-film" : "archive-film archive-film-offset"} key={film.src}>
            <div className="archive-copy">
              <p>Live visual</p>
              <h3>{film.title}</h3>
              <span>{film.meta}</span>
            </div>
            <FilmPlayer film={film} />
          </article>
        ))}
      </section>

      <section className="profile-section" id="profile">
        <div className="portrait-stage">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="徐志杰的个人照片" loading="lazy" src={assetPath("/profile/profile-01.jpg")} />
          <p>Portrait / 2026</p>
        </div>
        <div className="profile-record">
          <p className="chapter-mark">Profile</p>
          <h2>徐志杰</h2>
          <dl>
            <div><dt>艺名</dt><dd>VJ 小志</dd></div>
            <div><dt>职业方向</dt><dd>现场视觉 / VJ</dd></div>
            <div><dt>工作经验</dt><dd>3 年</dd></div>
            <div><dt>年龄</dt><dd>21</dd></div>
          </dl>
        </div>
      </section>

      <section className="contact-section" id="contact">
        <p className="chapter-mark">Contact</p>
        <h2>让作品进入<br />下一场现场。</h2>
        <div className="contact-lines">
          <div><span>微信</span><strong>azzz4333</strong></div>
          <a href="tel:19230567541"><span>电话</span><strong>192 3056 7541</strong></a>
        </div>
      </section>

      <footer>
        <p className="footer-statement">徐志杰<br />Live Visual Artist</p>
        <div className="footer-meta"><span>艺名 VJ 小志</span><span>Portfolio / 2026</span></div>
      </footer>
      </div>
    </main>
  );
}
