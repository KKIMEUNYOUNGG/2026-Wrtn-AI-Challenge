import App from "@/components/App";

export default async function Page({ searchParams }: { searchParams: Promise<{ code?: string | string[] }> }) {
  const { code } = await searchParams;
  return <App inviteCode={typeof code === "string" ? code.slice(0, 6).toUpperCase() : ""} />;
}
