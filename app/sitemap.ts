import type { MetadataRoute } from "next";
import { factoryUpdatesReviewed } from "../data/factory-updates";
import { siteUrl } from "../lib/site";

const routes = ["", "/framework", "/architecture", "/factory-engineering", "/in-5-minutes", "/manifesto", "/mission-control", "/specification", "/maturity", "/benchmarks", "/enterprise", "/deploy", "/start", "/factory-skills", "/lab", "/simulator", "/updates", "/about"];

export default function sitemap(): MetadataRoute.Sitemap {
  return routes.map((route) => ({
    url: `${siteUrl}${route}`,
    ...(route === "/updates" ? { lastModified: new Date(`${factoryUpdatesReviewed}T00:00:00Z`) } : {}),
    changeFrequency: "weekly",
    priority: route === "" ? 1 : route === "/framework" ? .9 : .7,
  }));
}
