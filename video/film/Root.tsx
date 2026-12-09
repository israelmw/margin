import React from "react";
import { Composition } from "remotion";
import { FilmThumbnail, MarginFilm } from "./MarginFilm";
import timing from "./timing.json";

export function FilmRoot() {
  return (
    <>
      <Composition
        id="MarginFilm"
        component={MarginFilm}
        durationInFrames={timing.totalFrames}
        fps={timing.fps}
        width={1920}
        height={1080}
      />
      <Composition
        id="MarginFilmThumbnail"
        component={FilmThumbnail}
        durationInFrames={1}
        fps={30}
        width={1280}
        height={720}
      />
    </>
  );
}
