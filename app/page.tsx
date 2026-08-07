"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const assetPath = (path: string) => `${basePath}${path}`;

const navItems = [
  { label: "影像", href: "#films" },
  { label: "现场", href: "#live" },
  { label: "关于", href: "#about" },
  { label: "联系", href: "#contact" },
];

const liveFilms = [
  {
    number: "01",
    title: "LIVE VISUAL / APR.24",
    subtitle: "现场视觉片段",
    src: assetPath("/media/live-01-web.mp4"),
    poster: assetPath("/media/live-01.jpg"),
    accent: "MAGENTA → RED",
    duration: "15:02 / FULL SET",
  },
  {
    number: "02",
    title: "LIVE VISUAL / APR.26",
    subtitle: "现场视觉片段",
    src: assetPath("/media/live-02-web.mp4"),
    poster: assetPath("/media/live-02.jpg"),
    accent: "BLUE → CYAN",
    duration: "15:00 / FULL SET",
  },
];

function pauseOtherVideos(activeVideo: HTMLVideoElement | null) {
  if (!activeVideo) return;

  document.querySelectorAll<HTMLVideoElement>("video").forEach((video) => {
    if (video !== activeVideo && !video.paused) video.pause();
  });
}

function LiveFilm({
  film,
  index,
}: {
  film: (typeof liveFilms)[number];
  index: number;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const togglePlayback = async () => {
    const video = videoRef.current;
    if (!video) return;

    if (video.paused) {
      video.muted = false;
      video.volume = 0.85;
      await video.play();
      setIsPlaying(true);
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  const handlePlay = () => {
    pauseOtherVideos(videoRef.current);
    setIsPlaying(true);
  };

  const updateSpotlight = (event: React.PointerEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty(
      "--spotlight-x",
      `${event.clientX - rect.left}px`,
    );
    event.currentTarget.style.setProperty(
      "--spotlight-y",
      `${event.clientY - rect.top}px`,
    );
  };

  return (
    <article
      className="film-card reveal"
      data-reveal
      onPointerMove={updateSpotlight}
      style={{ "--film-index": index } as CSSProperties}
    >
      <div className="film-media">
        <video
          aria-label={`${film.title}，${film.subtitle}`}
          controls
          playsInline
          poster={film.poster}
          preload="metadata"
          ref={videoRef}
          src={film.src}
          onEnded={() => setIsPlaying(false)}
          onPause={() => setIsPlaying(false)}
          onPlay={handlePlay}
        />
        <button
          aria-label={isPlaying ? `暂停 ${film.title}` : `播放 ${film.title}`}
          className="film-play"
          onClick={togglePlayback}
          type="button"
        >
          <span>{isPlaying ? "PAUSE" : "PLAY WITH SOUND"}</span>
          <span aria-hidden="true">{isPlaying ? "Ⅱ" : "▶"}</span>
        </button>
        <div className="film-scanline" aria-hidden="true" />
      </div>

      <div className="film-caption">
        <span className="film-number">{film.number}</span>
        <div>
          <h3>{film.title}</h3>
          <p>
            {film.subtitle} · {film.duration}
          </p>
        </div>
        <span className="film-accent">{film.accent}</span>
      </div>
    </article>
  );
}

export default function Home() {
  const showreelRef = useRef<HTMLVideoElement>(null);
  const [showreelMuted, setShowreelMuted] = useState(true);
  const [theme, setTheme] = useState<"cyan" | "magenta" | "acid">("cyan");
  const [energyBoost, setEnergyBoost] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    const handlePointerMove = (event: PointerEvent) => {
      root.style.setProperty("--pointer-x", `${event.clientX}px`);
      root.style.setProperty("--pointer-y", `${event.clientY}px`);
      root.style.setProperty(
        "--pointer-ratio-x",
        `${(event.clientX / window.innerWidth - 0.5).toFixed(3)}`,
      );
      root.style.setProperty(
        "--pointer-ratio-y",
        `${(event.clientY / window.innerHeight - 0.5).toFixed(3)}`,
      );
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      const burst = document.createElement("span");
      burst.className = "click-burst";
      burst.style.left = `${event.clientX}px`;
      burst.style.top = `${event.clientY}px`;

      for (let index = 0; index < 10; index += 1) {
        const particle = document.createElement("i");
        particle.style.setProperty("--particle-index", `${index}`);
        particle.style.setProperty(
          "--particle-distance",
          `${32 + (index % 4) * 12}px`,
        );
        burst.appendChild(particle);
      }

      document.body.appendChild(burst);
      window.setTimeout(() => burst.remove(), 760);
    };

    const revealElements = Array.from(
      document.querySelectorAll<HTMLElement>("[data-reveal]"),
    );
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.16 },
    );

    revealElements.forEach((element) => observer.observe(element));
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerdown", handlePointerDown, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerdown", handlePointerDown);
    };
  }, []);

  useEffect(() => {
    const video = showreelRef.current;
    if (!video) return;

    const playbackObserver = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          void video.play().catch(() => undefined);
        } else {
          video.pause();
        }
      },
      { threshold: 0.35 },
    );

    playbackObserver.observe(video);
    return () => playbackObserver.disconnect();
  }, []);

  const toggleShowreelSound = async () => {
    const video = showreelRef.current;
    if (!video) return;

    const nextMutedState = !video.muted;
    video.muted = nextMutedState;
    setShowreelMuted(nextMutedState);
    if (video.paused) await video.play();
  };

  return (
    <main
      data-energy={energyBoost ? "boost" : "normal"}
      data-theme={theme}
      id="top"
    >
      <div className="pointer-light" aria-hidden="true" />

      <aside className="visual-controls" aria-label="页面视觉控制">
        <span>VISUAL MODE</span>
        <div>
          {(["cyan", "magenta", "acid"] as const).map((color) => (
            <button
              aria-label={`切换为 ${color} 配色`}
              aria-pressed={theme === color}
              className={theme === color ? "is-active" : ""}
              key={color}
              onClick={() => setTheme(color)}
              type="button"
            >
              <i />
              {color}
            </button>
          ))}
        </div>
        <button
          aria-pressed={energyBoost}
          className={energyBoost ? "energy-button is-active" : "energy-button"}
          onClick={() => setEnergyBoost((current) => !current)}
          type="button"
        >
          ENERGY {energyBoost ? "MAX" : "NORMAL"}
        </button>
      </aside>

      <header className="site-header">
        <a className="wordmark" href="#top" aria-label="返回首页">
          <span>VJ</span>
          <span>小志</span>
        </a>

        <nav aria-label="主导航">
          {navItems.map((item) => (
            <a href={item.href} key={item.href}>
              {item.label}
            </a>
          ))}
        </nav>

        <span className="header-status">
          <i aria-hidden="true" />
          AVAILABLE
        </span>
      </header>

      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-photo" aria-hidden="true">
          <div
            className="hero-photo-image"
            style={
              {
                "--hero-image": `url("${assetPath("/media/live-photo-01.jpg")}")`,
              } as CSSProperties
            }
          />
          <div className="hero-photo-grid" />
        </div>

        <div className="hero-meta hero-meta-left">
          <span>VISUAL PERFORMANCE</span>
          <span>LIVE EXPERIENCE</span>
          <span>2023—2026</span>
        </div>

        <div className="hero-meta hero-meta-right">
          <span>徐志杰 / 21</span>
          <span>3 YEARS EXPERIENCE</span>
          <span>CHINA</span>
        </div>

        <div className="hero-title-wrap">
          <p className="hero-kicker">LIVE VISUAL ARTIST</p>
          <h1 aria-label="VJ 小志" id="hero-title">
            <span aria-hidden="true" className="hero-title-vj">
              VJ
            </span>
            <span aria-hidden="true" className="hero-title-divider">
              /
            </span>
            <span
              aria-hidden="true"
              className="hero-title-name"
              data-text="小志"
            >
              小志
            </span>
          </h1>
          <div className="hero-title-line">
            <span>MAKE</span>
            <span>THE</span>
            <span className="hero-title-outline">NIGHT</span>
            <span>MOVE.</span>
          </div>
        </div>

        <div className="hero-bottom">
          <a className="scroll-cue" href="#films">
            <span>向下探索</span>
            <span aria-hidden="true">↓</span>
          </a>
          <p>
            用节奏、光影与画面建立现场情绪
            <br />
            为音乐创造可被看见的能量。
          </p>
        </div>
      </section>

      <div className="motion-marquee" aria-hidden="true">
        <div>
          <span>LIVE VISUAL</span>
          <i />
          <span>REAL-TIME ENERGY</span>
          <i />
          <span>VJ XIAOZHI</span>
          <i />
          <span>LIVE VISUAL</span>
          <i />
          <span>REAL-TIME ENERGY</span>
          <i />
          <span>VJ XIAOZHI</span>
          <i />
        </div>
      </div>

      <section className="showreel-section" id="films">
        <div className="section-heading reveal" data-reveal>
          <span className="section-index">01 / SHOWREEL</span>
          <h2>
            动效是语言，
            <br />
            现场是答案。
          </h2>
          <p>
            一段短 Demo，展示画面在真实空间、灯光和人群中的即时反应。
          </p>
        </div>

        <div className="showreel-frame reveal" data-reveal>
          <video
            aria-label="VJ 小志 Demo 视频"
            loop
            muted
            playsInline
            poster={assetPath("/media/showreel.jpg")}
            preload="none"
            ref={showreelRef}
            src={assetPath("/media/showreel.mp4")}
            onPlay={() => pauseOtherVideos(showreelRef.current)}
          />
          <div className="showreel-frame-line" aria-hidden="true" />
          <span className="showreel-label">DEMO / 00:11</span>
          <button
            aria-label={showreelMuted ? "开启 Demo 声音" : "关闭 Demo 声音"}
            className="sound-toggle"
            onClick={toggleShowreelSound}
            type="button"
          >
            <span>{showreelMuted ? "开启声音 / SOUND OFF" : "声音开启 / SOUND ON"}</span>
            <span className={showreelMuted ? "sound-bars" : "sound-bars active"}>
              <i />
              <i />
              <i />
              <i />
            </span>
          </button>
        </div>
      </section>

      <section className="live-section" id="live">
        <div className="section-heading compact reveal" data-reveal>
          <span className="section-index">02 / LIVE ARCHIVE</span>
          <h2>现场切片</h2>
          <p>
            两段完整现场录像，均保留声音、播放进度与全屏控制。点击播放后会直接开启现场声音。
          </p>
        </div>

        <div className="film-grid">
          {liveFilms.map((film, index) => (
            <LiveFilm film={film} index={index} key={film.src} />
          ))}
        </div>

        <figure className="live-photo-block reveal" data-reveal>
          <div className="live-photo-wrap">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt="VJ 小志参与的现场演出，大屏幕播放人物视觉，舞台和观众区被蓝色与橙色灯光包围"
              src={assetPath("/media/live-photo-01.jpg")}
            />
            <div className="photo-chromatic" aria-hidden="true" />
          </div>
          <figcaption>
            <span>LIVE DOCUMENTATION</span>
            <span>现场照片 / 2026</span>
          </figcaption>
        </figure>
      </section>

      <section className="about-section" id="about">
        <div className="about-motion" aria-hidden="true">
          <i className="about-orb about-orb-one" />
          <i className="about-orb about-orb-two" />
          <i className="about-scan" />
          <i className="about-grid-motion" />
        </div>
        <div className="about-intro reveal" data-reveal>
          <span className="section-index">03 / PROFILE</span>
          <h2>
            我让音乐
            <br />
            <span>拥有形状。</span>
          </h2>
        </div>

        <div className="about-grid">
          <figure className="profile-portrait reveal" data-reveal>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={assetPath("/profile/profile-01.jpg")}
              alt="VJ 小志徐志杰的个人照片"
            />
            <figcaption className="profile-portrait-label">
              <span>PORTRAIT / 01</span>
              <small>VJ XIAOZHI / 2026</small>
            </figcaption>
          </figure>

          <div className="profile-copy reveal" data-reveal>
            <p className="profile-lead">
              我是徐志杰，艺名 VJ 小志，21
              岁。三年现场工作经验，专注于让视觉跟随音乐变化，并在真实空间中形成完整情绪。
            </p>
            <p>
              我的工作不是简单地播放素材，而是根据节奏、灯光和现场气氛做出即时选择。画面需要有冲击力，也需要给音乐留下呼吸。
            </p>

            <dl className="profile-facts">
              <div>
                <dt>艺名</dt>
                <dd>VJ 小志</dd>
              </div>
              <div>
                <dt>姓名</dt>
                <dd>徐志杰</dd>
              </div>
              <div>
                <dt>经验</dt>
                <dd>3 YEARS</dd>
              </div>
              <div>
                <dt>年龄</dt>
                <dd>21</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      <section className="statement-section" aria-label="个人理念">
        <p className="statement-top reveal" data-reveal>
          VISUALS SHOULD NOT JUST BE SEEN.
        </p>
        <p className="statement-main reveal" data-reveal>
          THEY SHOULD
          <span>BE FELT.</span>
        </p>
      </section>

      <section className="contact-section" id="contact">
        <div className="contact-copy reveal" data-reveal>
          <span className="section-index">04 / CONTACT</span>
          <h2>
            下一场，
            <br />
            一起制造现场。
          </h2>
        </div>

        <div className="contact-action reveal" data-reveal>
          <div className="contact-reserved">
            <span>CONTACT CHANNEL</span>
            <div className="contact-list">
              <div>
                <small>WECHAT / 微信</small>
                <p>azzz4333</p>
              </div>
              <a href="tel:19230567541">
                <small>PHONE / 电话</small>
                <p>192 3056 7541</p>
              </a>
            </div>
            <small>合作邀约 / 现场视觉演出</small>
          </div>
          <a className="magnetic-link" href="#top">
            <span>BACK TO TOP</span>
            <i aria-hidden="true">↗</i>
          </a>
        </div>
      </section>

      <footer>
        <span>VJ 小志 © 2026</span>
        <span>LIVE VISUAL ARTIST</span>
        <span>徐志杰 / PORTFOLIO</span>
      </footer>
    </main>
  );
}
