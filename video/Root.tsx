import React from "react";
import { Composition } from "remotion";
import { MarginDemo } from "./MarginDemo";
import { Thumbnail } from "./Thumbnail";
import timing from "./timing.json";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="MarginDemo"
        component={MarginDemo}
        durationInFrames={timing.totalFrames}
        fps={timing.fps}
        width={1920}
        height={1080}
      />
      <Composition
        id="MarginThumbnail"
        component={Thumbnail}
        durationInFrames={1}
        fps={30}
        width={1280}
        height={720}
      />
    </>
  );
};
