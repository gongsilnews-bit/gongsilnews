import { redirect } from "next/navigation";
import MobileNewsPage from "../news_gongsil/page";

interface SearchParams {
	author_name?: string;
	keyword?: string;
	sec?: string;
}

export default async function MobileAllNewsPage({
	searchParams,
}: {
	searchParams?: Promise<SearchParams> | SearchParams;
}) {
	const resolved = searchParams ? await searchParams : {};
	// [전체] 칸 없앰 (2026-12-22 사장님: 홈이 있으니까) — 검색어·기자 이름 없이 오면 공실뉴스 칸으로
	if (!resolved?.author_name && !resolved?.keyword) redirect("/m/news_gongsil");
	return MobileNewsPage({ searchParams: { ...(resolved || {}), sec: "all" } });
}
