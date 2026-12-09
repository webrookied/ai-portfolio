import { redirect } from "next/navigation";

/** 首页即今日任务 */
export default function HomePage() {
  redirect("/daily");
}
