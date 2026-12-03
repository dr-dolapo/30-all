import { Redirect } from "expo-router";
import { useSession } from "@/lib/session";

/** Where the app opens: Matches when signed in, onboarding mid-sign-up, otherwise the welcome screen. */
export default function Index() {
  const { me } = useSession();
  if (me?.status === "active") return <Redirect href="/matches" />;
  if (me?.status === "onboarding") return <Redirect href="/onboarding" />;
  return <Redirect href="/welcome" />;
}
