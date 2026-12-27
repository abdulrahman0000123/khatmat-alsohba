import { Composition } from "remotion";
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
  </>
);
