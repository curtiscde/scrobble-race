import { redirect } from "next/navigation";

// Temporary: the legacy single-file app is served from public/legacy/ until
// the React UI replaces it (see tasks/todo.md, PR 6).
export default function Home() {
  redirect("/legacy/index.html");
}
