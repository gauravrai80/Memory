import { describe, expect, it } from "vitest";

import {
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
  ZIP_NAME,
  downloadName,
  formatMemoryDate,
  isArchiveDate,
  memoryMediaType,
  validateFile,
  zipPaths,
} from "@/lib/archive";

describe("upload file rules", () => {
  it("accepts JPG, JPEG, PNG, WEBP photos and MP4, MOV videos", () => {
    const accepted = [
      ["a.jpg", "image/jpeg", "photo"],
      ["a.jpeg", "image/jpeg", "photo"],
      ["a.png", "image/png", "photo"],
      ["a.webp", "image/webp", "photo"],
      ["a.mp4", "video/mp4", "video"],
      ["a.mov", "video/quicktime", "video"],
    ] as const;
    for (const [name, type, kind] of accepted) {
      expect(validateFile({ name, type, size: 1000 })).toMatchObject({ ok: true, kind });
    }
  });

  it("falls back to the extension when the browser reports no type", () => {
    expect(validateFile({ name: "clip.MOV", type: "", size: 1000 })).toMatchObject({
      ok: true,
      kind: "video",
      contentType: "video/quicktime",
    });
  });

  it("rejects other file types", () => {
    expect(validateFile({ name: "a.gif", type: "image/gif", size: 1000 }).ok).toBe(false);
    expect(validateFile({ name: "a.pdf", type: "application/pdf", size: 1000 }).ok).toBe(false);
    expect(validateFile({ name: "a.heic", type: "", size: 1000 }).ok).toBe(false);
  });

  it("limits photos to 25 MB and videos to 200 MB", () => {
    expect(validateFile({ name: "a.jpg", type: "image/jpeg", size: MAX_IMAGE_BYTES }).ok).toBe(true);
    expect(validateFile({ name: "a.jpg", type: "image/jpeg", size: MAX_IMAGE_BYTES + 1 }).ok).toBe(false);
    expect(validateFile({ name: "a.mp4", type: "video/mp4", size: MAX_VIDEO_BYTES }).ok).toBe(true);
    expect(validateFile({ name: "a.mp4", type: "video/mp4", size: MAX_VIDEO_BYTES + 1 }).ok).toBe(false);
    expect(MAX_IMAGE_BYTES).toBe(25 * 1024 * 1024);
    expect(MAX_VIDEO_BYTES).toBe(200 * 1024 * 1024);
  });
});

describe("memory dates", () => {
  it("only allows real days in 2026", () => {
    expect(isArchiveDate("2026-01-01")).toBe(true);
    expect(isArchiveDate("2026-12-31")).toBe(true);
    expect(isArchiveDate("2025-12-31")).toBe(false);
    expect(isArchiveDate("2027-01-01")).toBe(false);
    expect(isArchiveDate("2026-02-30")).toBe(false);
    expect(isArchiveDate("")).toBe(false);
  });

  it("formats a date without shifting the day", () => {
    expect(formatMemoryDate("2026-03-14")).toBe("14 March 2026");
    expect(formatMemoryDate("2026-03-14", "short")).toBe("14 Mar");
  });
});

describe("memory media type", () => {
  it("is mixed when photos and videos are posted together", () => {
    expect(memoryMediaType(["photo", "photo"])).toBe("photo");
    expect(memoryMediaType(["video"])).toBe("video");
    expect(memoryMediaType(["photo", "video"])).toBe("mixed");
  });
});

describe("download names", () => {
  const photo = {
    mediaId: "ab12cd34-0000-0000-0000-000000000000",
    kind: "photo" as const,
    storagePath: "user/memory/file.PNG",
    memoryDate: "2026-03-14",
    contributorName: "Gaurav Rai",
    title: "Summer Offsite, day 1!",
  };
  const video = { ...photo, mediaId: "ff00ee11-0000-0000-0000-000000000000", kind: "video" as const, storagePath: "user/memory/clip.mov", title: null };

  it("names a download after its date, contributor and title, keeping the original format", () => {
    expect(downloadName(photo)).toBe("2026-Archive_2026-03-14_Gaurav-Rai_Summer-Offsite-day-1_ab12cd.png");
    expect(downloadName(video)).toBe("2026-Archive_2026-03-14_Gaurav-Rai_ff00ee.mov");
  });

  it("puts photos and videos in their own ZIP folders and never repeats a name", () => {
    expect(zipPaths([photo, video, photo])).toEqual([
      "Photos/2026-Archive_2026-03-14_Gaurav-Rai_Summer-Offsite-day-1_ab12cd.png",
      "Videos/2026-Archive_2026-03-14_Gaurav-Rai_ff00ee.mov",
      "Photos/2026-Archive_2026-03-14_Gaurav-Rai_Summer-Offsite-day-1_ab12cd-2.png",
    ]);
    expect(ZIP_NAME).toBe("The-2026-Archive-Memories.zip");
  });
});
