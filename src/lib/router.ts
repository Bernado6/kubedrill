import { useEffect, useState } from "react";

// Hash routing keeps the app a single static file set.
//   #/            home (landing)
//   #/questions   list
//   #/q/<id>      task
//   #/review      due queue ("misses come back")
//   #/mistakes    every trap in the bank by kind, with the ones you hit
//   #/tutor       primers: Kubernetes ideas and Linux skills under the tasks
//   #/sets        mock exams: readiness report + set picker
//   #/set/<n>     set mode
//   #/mock        mixed-domain mock exam
//   #/plan        study plan

export type Route =
  | { name: "home" }
  | { name: "list" }
  | { name: "task"; id: string }
  | { name: "due" }
  | { name: "mistakes" }
  | { name: "tutor" }
  | { name: "sets" }
  | { name: "set"; set: number }
  | { name: "mock" }
  | { name: "plan" };

export function parseHash(hash: string): Route {
  const path = hash.replace(/^#/, "").replace(/^\/+/, "");
  const [head, tail] = path.split("/");
  if (head === "questions") return { name: "list" };
  if (head === "q" && tail) return { name: "task", id: decodeURIComponent(tail) };
  if (head === "review") return { name: "due" };
  if (head === "mistakes") return { name: "mistakes" };
  if (head === "tutor") return { name: "tutor" };
  if (head === "sets") return { name: "sets" };
  if (head === "set" && tail && /^\d+$/.test(tail)) return { name: "set", set: Number(tail) };
  if (head === "mock") return { name: "mock" };
  if (head === "plan") return { name: "plan" };
  return { name: "home" };
}

export const hrefFor = (route: Route): string => {
  switch (route.name) {
    case "home":
      return "#/";
    case "list":
      return "#/questions";
    case "task":
      return `#/q/${encodeURIComponent(route.id)}`;
    case "due":
      return "#/review";
    case "mistakes":
      return "#/mistakes";
    case "tutor":
      return "#/tutor";
    case "sets":
      return "#/sets";
    case "set":
      return `#/set/${route.set}`;
    case "mock":
      return "#/mock";
    case "plan":
      return "#/plan";
  }
};

export function navigate(route: Route): void {
  window.location.hash = hrefFor(route);
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => {
      setRoute(parseHash(window.location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return route;
}
