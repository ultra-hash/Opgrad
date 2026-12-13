import type { Metadata } from "next";
import { MotionIntro } from "@/components/motion-intro";

export const metadata: Metadata = {
  title: "Intro — Opgrad",
  description:
    "A 45-second motion intro: how Opgrad turns scattered work into shipped releases.",
};

export default function IntroPage() {
  return <MotionIntro />;
}