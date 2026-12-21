import { activeCampaigns, type Campaign } from "./content";
import collection from "./valentines.json";

export function valentinesFor(stories: Campaign[], now = Date.now()) {
  const active = activeCampaigns(stories, now).filter(
    (s) =>
      !s.member_only &&
      !s.branch_names.length &&
      (!s.segment || s.segment === "all"),
  );
  // Give a single occasion the carousel. Other campaigns stay in Stories.
  // Content arrives newest first, so a duplicate variation never creates two tabs.
  const featured = active.filter(
    (s) =>
      s.occasion &&
      s.creative &&
      (s.placement === "carousel" || s.placement === "invitation"),
  );
  const newest = featured[0];
  if (newest) {
    return [0, 1, 2].flatMap((variation) => {
      const story = featured.find(
        (s) =>
          s.occasion === newest.occasion && (s.variation ?? 0) === variation,
      );
      if (!story?.creative) return [];
      return [
        {
          id: story.id,
          recipient: story.creative.label,
          note: story.description,
          story,
        },
      ];
    });
  }
  return collection.flatMap((item) => {
    const story = active.find((s) => s.id === item.id && !s.occasion);
    return story ? [{ ...item, story }] : [];
  });
}
export type Valentine = ReturnType<typeof valentinesFor>[number];
export function seasonalPalette(
  dark: boolean,
  creative?: Campaign["creative"],
) {
  if (creative) {
    const { ink, accent } = creative;
    const blend = (a: string, b: string, weight: number) =>
      "#" +
      [1, 3, 5]
        .map((i) =>
          Math.round(
            parseInt(a.slice(i, i + 2), 16) * (1 - weight) +
              parseInt(b.slice(i, i + 2), 16) * weight,
          )
            .toString(16)
            .padStart(2, "0"),
        )
        .join("");
    const shade = (t: number) =>
      dark ? blend("#121216", ink, t) : blend("#FFFFFF", accent, t);
    return {
      background: shade(0.16),
      surface: shade(0.07),
      surfaceRaised: shade(0.03),
      surfaceTint: shade(0.35),
      brandStrong: dark ? accent : ink,
      brandLight: shade(0.46),
      action: ink,
      border: dark ? blend(ink, accent, 0.28) : blend("#FFFFFF", ink, 0.18),
      ink: dark ? "#FFFDFB" : blend("#17151A", ink, 0.25),
      muted: dark ? "#D7D4DA" : "#594F58",
    };
  }
  return dark
    ? {
        background: "#1E1019",
        surface: "#301520",
        surfaceRaised: "#3C1D2B",
        surfaceTint: "#452033",
        brandStrong: "#FFADC0",
        brandLight: "#51192D",
        action: "#A5123D",
        border: "#583141",
        ink: "#FFF3F4",
        muted: "#E6C4CC",
      }
    : {
        background: "#FFF4F3",
        surface: "#FFFCFA",
        surfaceRaised: "#FFFFFF",
        surfaceTint: "#FFE0E5",
        brandStrong: "#9C1036",
        brandLight: "#FFE3E7",
        action: "#9F0C32",
        border: "#EED0D7",
        ink: "#420C20",
        muted: "#704751",
      };
}
