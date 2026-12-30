import { Composition } from "remotion";
import { FULL, Full } from "./Full";
import { FPS, totalFrames, Video, VIDEOS } from "./Video";

export const RemotionRoot: React.FC = () => (
  <>
    {Object.entries(VIDEOS).map(([name, parts]) => (
      <Composition
        key={name}
        id={name}
        component={Video}
        defaultProps={{ name }}
        durationInFrames={totalFrames(parts)}
        fps={FPS}
        width={1080}
        height={1920}
      />
    ))}
    <Composition
      id="Full"
      component={Full}
      durationInFrames={totalFrames(FULL)}
      fps={FPS}
      width={1080}
      height={1920}
    />
  </>
);
