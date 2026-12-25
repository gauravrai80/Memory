import cake from "@/assets/collage-cake.jpg.asset.json";
import cheers from "@/assets/collage-cheers.jpg.asset.json";
import desk from "@/assets/collage-desk.jpg.asset.json";
import karaoke from "@/assets/collage-karaoke.jpg.asset.json";
import lunch from "@/assets/collage-lunch.jpg.asset.json";
import picnic from "@/assets/collage-picnic.jpg.asset.json";
import rooftop from "@/assets/collage-rooftop.jpg.asset.json";
import selfie from "@/assets/collage-selfie.jpg.asset.json";
import train from "@/assets/collage-train.jpg.asset.json";
import trophy from "@/assets/collage-trophy.jpg.asset.json";
import walk from "@/assets/collage-walk.jpg.asset.json";
import whiteboard from "@/assets/collage-whiteboard.jpg.asset.json";

/** Stand-in prints that fill the home scene until the archive has enough real memories. */
export const SAMPLE_PRINTS = [
  { id: "sample-cake", src: cake.url, aspect: 3 / 4 },
  { id: "sample-walk", src: walk.url, aspect: 3 / 2 },
  { id: "sample-karaoke", src: karaoke.url, aspect: 4 / 5 },
  { id: "sample-picnic", src: picnic.url, aspect: 3 / 2 },
  { id: "sample-cheers", src: cheers.url, aspect: 4 / 5 },
  { id: "sample-rooftop", src: rooftop.url, aspect: 3 / 2 },
  { id: "sample-selfie", src: selfie.url, aspect: 3 / 4 },
  { id: "sample-lunch", src: lunch.url, aspect: 1 },
  { id: "sample-train", src: train.url, aspect: 3 / 2 },
  { id: "sample-trophy", src: trophy.url, aspect: 4 / 5 },
  { id: "sample-whiteboard", src: whiteboard.url, aspect: 1 },
  { id: "sample-desk", src: desk.url, aspect: 3 / 4 },
];

export interface ScenePrint {
  id: string;
  src: string;
  /** Width divided by height. */
  aspect: number;
  /** Shown while the print is hovered. */
  label: string;
  /** True for a real memory that opens in the viewer. */
  real: boolean;
}
