import { Composition } from "remotion";
import { FPS, Install, totalFrames } from "./Install";

export const RemotionRoot: React.FC = () => (
  <Composition
    id="Install"
    component={Install}
    durationInFrames={totalFrames}
    fps={FPS}
    width={1080}
    height={1920}
  />
);
