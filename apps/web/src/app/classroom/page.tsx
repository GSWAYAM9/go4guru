import { redirect } from "next/navigation";

// Live Classroom was removed (ADR-022); old links and bookmarks go to the Live Whiteboard.
export default function ClassroomPage() {
  redirect("/whiteboard");
}
