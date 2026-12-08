import { DueList } from "./components/DueList";
import { Header } from "./components/Header";
import { Landing } from "./components/Landing";
import { Mock } from "./components/Mock";
import { Plan } from "./components/Plan";
import { QuestionList } from "./components/QuestionList";
import { SetMode } from "./components/SetMode";
import { SetsIndex } from "./components/SetsIndex";
import { TaskView } from "./components/TaskView";
import { useRoute } from "./lib/router";

export default function App() {
  const route = useRoute();
  return (
    <>
      <Header route={route} />
      <main className={`wrap-main ${route.name === "home" ? "wide" : ""}`}>
        {route.name === "home" && <Landing />}
        {route.name === "list" && <QuestionList />}
        {route.name === "task" && <TaskView key={route.id} id={route.id} />}
        {route.name === "due" && <DueList />}
        {route.name === "sets" && <SetsIndex />}
        {route.name === "set" && <SetMode key={route.set} set={route.set} />}
        {route.name === "mock" && <Mock />}
        {route.name === "plan" && <Plan />}
      </main>
    </>
  );
}
